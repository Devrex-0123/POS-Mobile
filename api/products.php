<?php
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

// Build absolute base URL for images (adjust path if your assets folder differs)
$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$host = $_SERVER['HTTP_HOST'];
$baseImages = $scheme . '://' . $host . '/MyPOS/uploads/';

// Query products and join brand name
$sql = "SELECT p.product_id, p.product_name, p.price, p.quantity, p.photo_url, c.brand_name
        FROM add_product p
        LEFT JOIN add_categories c ON p.brand_id = c.brand_id
        WHERE p.status = 'Available' OR p.status = ''";

$result = $conn->query($sql);
if ($result === false) {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Query failed: " . $conn->error]);
    $conn->close();
    exit;
}

$products = [];
while ($row = $result->fetch_assoc()) {
    $photo = isset($row['photo_url']) && $row['photo_url'] !== '' ? $baseImages . $row['photo_url'] : null;
    $products[] = [
        "product_id" => (int)$row['product_id'],
        "product_name" => $row['product_name'],
        "price" => (float)$row['price'],
        "quantity" => (int)($row['quantity'] ?? 0),
        "photo_url" => $photo,
        "brand_name" => $row['brand_name'] ?? null,
    ];
}

echo json_encode(["success" => true, "products" => $products]);
$conn->close();
