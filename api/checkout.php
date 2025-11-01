<?php
header("Content-Type: application/json; charset=utf-8");

// CORS – allow any origin (adjust in production)
if (isset($_SERVER['HTTP_ORIGIN'])) {
    header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
} else {
    header('Access-Control-Allow-Origin: *');
}
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Allow-Methods: POST, OPTIONS');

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

/* ---------- 1. Read & validate JSON payload ---------- */
$raw = file_get_contents('php://input');
if ($raw === false || $raw === '') {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Empty request body"]);
    exit;
}

$data = json_decode($raw, true);
if (json_last_error() !== JSON_ERROR_NONE) {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Invalid JSON: " . json_last_error_msg()]);
    exit;
}

$items          = $data['items'] ?? null;
$total          = isset($data['total'])          ? floatval($data['total'])          : null;
$payment_raw    = isset($data['payment_method']) ? strtolower(trim($data['payment_method'])) : 'cash';
$paid           = isset($data['paid_amount'])   ? floatval($data['paid_amount'])   : 0.0;

if (!is_array($items) || $total === null) {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Missing items or total"]);
    exit;
}
if (empty($items)) {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Cart is empty"]);
    exit;
}

/* ---------- 2. Normalise payment method ---------- */
$payment_method = ($payment_raw === 'gcash' || $payment_raw === 'g-cash') ? 'G-Cash' : 'Cash';

try {
    $conn->autocommit(false);
    $conn->begin_transaction();

    /* ---- Stock validation (row-level lock) ---- */
    $stmtCheck = $conn->prepare(
        "SELECT quantity FROM add_product WHERE product_id = ? FOR UPDATE"
    );
    if (!$stmtCheck) {
        throw new Exception("Prepare check failed: " . $conn->error);
    }

    foreach ($items as $it) {
        $pid = (int)($it['id'] ?? 0);
        $qty = (int)($it['qty'] ?? 0);
        if ($qty < 1) throw new Exception("Invalid quantity for product $pid");

        $stmtCheck->bind_param("i", $pid);
        $stmtCheck->execute();
        $res = $stmtCheck->get_result();
        $row = $res->fetch_assoc();

        if (!$row) throw new Exception("Product not found: $pid");
        if ($qty > (int)$row['quantity']) {
            throw new Exception("Not enough stock for product $pid (available: {$row['quantity']})");
        }
    }
    $stmtCheck->close();

    /* ---- Insert sale record ---- */
    $stmtSale = $conn->prepare(
        "INSERT INTO sales (sale_date, total_amount, payment_method, paid_amount)
         VALUES (NOW(), ?, ?, ?)"
    );
    if (!$stmtSale) throw new Exception("Prepare sale failed: " . $conn->error);
    $stmtSale->bind_param("dsd", $total, $payment_method, $paid);
    $stmtSale->execute();
    $saleId = $conn->insert_id;
    $stmtSale->close();

    /* ---- Insert sale_items + update stock ---- */
    $stmtItem   = $conn->prepare(
        "INSERT INTO sale_items
         (sale_id, product_id, quantity, price, subtotal, payment_method)
         VALUES (?, ?, ?, ?, ?, ?)"
    );
    $stmtUpdate = $conn->prepare(
        "UPDATE add_product SET quantity = quantity - ? WHERE product_id = ?"
    );
    if (!$stmtItem || !$stmtUpdate) {
        throw new Exception("Prepare item/update failed: " . $conn->error);
    }

    foreach ($items as $it) {
        $pid      = (int)$it['id'];
        $qty      = (int)$it['qty'];
        $price    = (float)$it['price'];
        $subtotal = $qty * $price;

        // NOTE: if your `sale_items.payment_method` column is ENUM, use "s"
        $stmtItem->bind_param("iiidds", $saleId, $pid, $qty, $price, $subtotal, $payment_method);
        $stmtItem->execute();

        $stmtUpdate->bind_param("ii", $qty, $pid);
        $stmtUpdate->execute();
    }

    $stmtItem->close();
    $stmtUpdate->close();

    $conn->commit();
    $conn->autocommit(true);

    /* ---------- SUCCESS RESPONSE ---------- */
    echo json_encode([
        "success" => true,
        "sale_id" => $saleId,
        "message" => "Sale recorded successfully"
    ]);
    exit;

} catch (Exception $e) {
    $conn->rollback();
    $conn->autocommit(true);
    http_response_code(400);
    echo json_encode(["success" => false, "message" => $e->getMessage()]);
    exit;
}
?>