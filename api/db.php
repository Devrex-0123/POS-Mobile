<?php
$host = "localhost";
$user = "root";
$pass = "";
$db   = "rexora";

$conn = new mysqli($host, $user, $pass, $db);

// Check connection
if ($conn->connect_error) {
    // Return JSON so client code can handle it
    header('Content-Type: application/json; charset=utf-8');
    die(json_encode(["success" => false, "message" => "Database connection failed: " . $conn->connect_error]));
}

// Use UTF-8 for consistent encoding
if (! $conn->set_charset('utf8mb4')) {
    // Not fatal — but log or return a JSON error in debug; here we set header only
    header('Content-Type: application/json; charset=utf-8');
    // Continue — most queries will still work, but we attempted to set charset.
}
?>
