<?php
// Basic JSON API for login. Adds CORS and avoids returning sensitive fields.
header("Content-Type: application/json; charset=utf-8");
// Allow requests from local dev clients/emulators. Adjust origin for production.
if (isset($_SERVER['HTTP_ORIGIN'])) {
    header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
} else {
    header('Access-Control-Allow-Origin: *');
}
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Allow-Methods: POST, OPTIONS, GET');

// Respond to preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// include DB using absolute path
require_once __DIR__ . '/db.php';

if (!isset($conn) || !($conn instanceof mysqli)) {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Database connection error"]);
    exit;
}

$raw = file_get_contents('php://input');
$data = json_decode($raw, true) ?: [];
$username = isset($data['username']) ? trim($data['username']) : '';
$password = isset($data['password']) ? $data['password'] : '';

if ($username === '' || $password === '') {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Missing credentials"]);
    exit;
}

// Query the actual `user` table (see your SQL dump)
$stmt = $conn->prepare("SELECT user_id, username, role, password FROM `user` WHERE username = ? LIMIT 1");
if (!$stmt) {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Server error preparing statement"]);
    exit;
}

$stmt->bind_param("s", $username);
if (!$stmt->execute()) {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Server error executing statement"]);
    $stmt->close();
    $conn->close();
    exit;
}

$result = $stmt->get_result();
$row = $result ? $result->fetch_assoc() : null;

if ($row) {
    if (password_verify($password, $row['password'])) {
        // remove password before sending
        unset($row['password']);
        // normalize field names to `id`/`username`/`role` for client convenience
        $user = [
            "id" => isset($row['user_id']) ? $row['user_id'] : null,
            "username" => isset($row['username']) ? $row['username'] : null,
            "role" => isset($row['role']) ? $row['role'] : null,
        ];
        echo json_encode(["success" => true, "user" => $user]);
    } else {
        http_response_code(401);
        echo json_encode(["success" => false, "message" => "Invalid password"]);
    }
} else {
    http_response_code(404);
    echo json_encode(["success" => false, "message" => "User not found"]);
}

$stmt->close();
$conn->close();
