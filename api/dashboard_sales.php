<?php
// /REXORA/LoginForm/api/dashboard_sales.php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

include __DIR__ . "/db.php";

if (!isset($conn)) {
    echo json_encode(["success" => false, "message" => "Database connection not established."]);
    exit;
}

try {
    $limit = isset($_GET['limit']) ? intval($_GET['limit']) : 5;
    $order = (isset($_GET['order']) && strtolower($_GET['order']) === 'asc') ? 'ASC' : 'DESC';

    /* -------------------- 1️⃣ Recent Sales -------------------- */
    $sql = "
        SELECT 
            s.sale_id,
            s.sale_date,
            s.total_amount,
            GROUP_CONCAT(CONCAT(p.product_name, ' × ', si.quantity) SEPARATOR ', ') AS products
        FROM sales s
        LEFT JOIN sale_items si ON s.sale_id = si.sale_id
        LEFT JOIN add_product p ON si.product_id = p.product_id
        GROUP BY s.sale_id
        ORDER BY s.sale_date {$order}
        LIMIT ?
    ";
    $stmt = $conn->prepare($sql);
    if (!$stmt) throw new Exception("Prepare failed: " . $conn->error);
    $stmt->bind_param("i", $limit);
    $stmt->execute();
    $result = $stmt->get_result();

    $sales = [];
    while ($row = $result->fetch_assoc()) {
        $sales[] = [
            "sale_id" => (int)$row["sale_id"],
            "sale_date" => $row["sale_date"],
            "total_amount" => (float)$row["total_amount"],
            "products" => $row["products"] ?? ""
        ];
    }

    /* -------------------- 2️⃣ Dashboard Stats -------------------- */
    $today = date("Y-m-d");

    $todaySales = $conn->query("SELECT SUM(total_amount) AS total FROM sales WHERE DATE(sale_date) = '$today'");
    if (!$todaySales) throw new Exception("Today sales query failed: " . $conn->error);
    $todayTotal = (float)($todaySales->fetch_assoc()["total"] ?? 0);

    $brandQuery = $conn->query("SELECT COUNT(DISTINCT brand_name) AS total FROM add_categories");
    if (!$brandQuery) throw new Exception("Brand query failed: " . $conn->error);
    $brandTotal = (int)($brandQuery->fetch_assoc()["total"] ?? 0);

    $prodQuery = $conn->query("SELECT COUNT(*) AS total FROM add_product");
    if (!$prodQuery) throw new Exception("Product query failed: " . $conn->error);
    $productTotal = (int)($prodQuery->fetch_assoc()["total"] ?? 0);

    $stockQuery = $conn->query("SELECT SUM(stock) AS total FROM inventory");
    if (!$stockQuery) throw new Exception("Stock query failed: " . $conn->error);
    $stockTotal = (int)($stockQuery->fetch_assoc()["total"] ?? 0);

    /* -------------------- 3️⃣ Weekly Sales (for Chart) -------------------- */
    $weeklyQuery = $conn->query("
        SELECT 
            DATE(sale_date) AS date,
            SUM(total_amount) AS total
        FROM sales
        WHERE sale_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
        GROUP BY DATE(sale_date)
        ORDER BY DATE(sale_date) ASC
    ");
    if (!$weeklyQuery) throw new Exception("Weekly sales query failed: " . $conn->error);

    $weekData = [];
    $labels = [];
    $totals = [];
    $today = new DateTime();

    // Build last 7 days (even if missing)
    for ($i = 6; $i >= 0; $i--) {
        $day = clone $today;
        $day->modify("-$i day");
        $key = $day->format("Y-m-d");
        $labels[$key] = $day->format("D"); // Mon, Tue, etc.
        $totals[$key] = 0;
    }

    while ($row = $weeklyQuery->fetch_assoc()) {
        $key = $row["date"];
        if (isset($totals[$key])) {
            $totals[$key] = (float)$row["total"];
        }
    }

    $chartData = [
        "labels" => array_values($labels),
        "totals" => array_values($totals)
    ];

    /* -------------------- 4️⃣ Return JSON -------------------- */
    echo json_encode([
        "success" => true,
        "sales" => $sales,
        "stats" => [
            "today_sales" => $todayTotal,
            "brand_total" => $brandTotal,
            "product_total" => $productTotal,
            "stock_total" => $stockTotal
        ],
        "chart" => $chartData
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => $e->getMessage()]);
}
?>
