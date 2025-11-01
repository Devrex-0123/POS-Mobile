<?php
date_default_timezone_set('Asia/Manila');

header("Content-Type: application/json; charset=utf-8");
if (isset($_SERVER['HTTP_ORIGIN'])) {
    header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
} else {
    header('Access-Control-Allow-Origin: *');
}
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Allow-Methods: GET, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once __DIR__ . '/db.php';
if (!isset($conn) || !($conn instanceof mysqli)) {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Database connection error"]);
    exit;
}

// Parse date range
$start = $_GET['start_date'] ?? null;
$end   = $_GET['end_date']   ?? null;

try {
    $end_dt   = $end   ? new DateTime($end)   : new DateTime('today');
    $start_dt = $start ? new DateTime($start) : (clone $end_dt)->sub(new DateInterval('P6D'));
} catch (Exception $e) {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Invalid date format"]);
    exit;
}

$start_str = $start_dt->format('Y-m-d') . " 00:00:00";
$end_str   = $end_dt->format('Y-m-d')   . " 23:59:59";

try {
    // === 1. GET EACH SALE (TRANSACTION) WITH PRODUCTS ===
    $sql = "
        SELECT 
            s.sale_id,
            s.sale_date,
            s.total_amount,
            GROUP_CONCAT(CONCAT(p.product_name, ' x', si.quantity) SEPARATOR ', ') AS products_summary
        FROM sales s
        LEFT JOIN sale_items si ON si.sale_id = s.sale_id
        LEFT JOIN add_product p ON si.product_id = p.product_id
        WHERE s.sale_date BETWEEN ? AND ?
        GROUP BY s.sale_id
        ORDER BY s.sale_date DESC";

    $stmt = $conn->prepare($sql);
    if (!$stmt) throw new Exception($conn->error);
    $stmt->bind_param("ss", $start_str, $end_str);
    $stmt->execute();
    $result = $stmt->get_result();

    $transactions = [];
    $grandTotal = 0;
    $grandCount = 0;

    while ($row = $result->fetch_assoc()) {
        $transactions[] = [
            "sale_id"          => (int)$row['sale_id'],
            "datetime"         => date('Y-m-d H:i', strtotime($row['sale_date'])),
            "total_amount"     => (float)$row['total_amount'],
            "products_summary" => $row['products_summary'] ?? ""
        ];
        $grandTotal += (float)$row['total_amount'];
        $grandCount++;
    }
    $stmt->close();

    // === 2. TOP PRODUCTS (optional) ===
    $sqlProd = "
        SELECT p.product_name, SUM(si.quantity) AS total_qty
        FROM sale_items si
        INNER JOIN sales s ON si.sale_id = s.sale_id
        INNER JOIN add_product p ON si.product_id = p.product_id
        WHERE s.sale_date BETWEEN ? AND ?
        GROUP BY si.product_id
        ORDER BY total_qty DESC";

    $stmtProd = $conn->prepare($sqlProd);
    $stmtProd->bind_param("ss", $start_str, $end_str);
    $stmtProd->execute();
    $resProd = $stmtProd->get_result();

    $products = [];
    while ($r = $resProd->fetch_assoc()) {
        $products[] = [
            "product_name" => $r['product_name'],
            "total_qty"    => (int)$r['total_qty']
        ];
    }
    $stmtProd->close();

    echo json_encode([
        "success" => true,
        "range"   => [
            "start_date" => $start_dt->format('Y-m-d'),
            "end_date"   => $end_dt->format('Y-m-d')
        ],
        "summary" => [
            "total_transactions" => $grandCount,
            "total_amount"       => round($grandTotal, 2)
        ],
        "transactions" => $transactions,  // ← NEW: per sale
        "products"     => $products
    ]);
    exit;

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => $e->getMessage()]);
    exit;
}
?>