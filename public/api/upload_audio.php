<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

if (!isset($_FILES['audio']) || $_FILES['audio']['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode(['error' => 'Ses dosyası yüklenemedi.']);
    exit;
}

$salonId = isset($_POST['salonId']) ? preg_replace('/[^a-zA-Z0-9_-]/', '', $_POST['salonId']) : 'salon';
$origName = $_FILES['audio']['name'] ?? 'audio.mp3';
$ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
$allowed = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'webm'];
if (!in_array($ext, $allowed, true)) {
    http_response_code(400);
    echo json_encode(['error' => 'Desteklenmeyen ses formatı. MP3, WAV, OGG veya M4A yükleyin.']);
    exit;
}

$fileName = $salonId . '-' . time() . '.' . $ext;

// Save to dist/uploads/audio/ (where this script lives under dist/api/)
$distUploadDir = __DIR__ . '/../uploads/audio';
if (!is_dir($distUploadDir)) {
    @mkdir($distUploadDir, 0775, true);
}
$destPath = $distUploadDir . '/' . $fileName;

if (!move_uploaded_file($_FILES['audio']['tmp_name'], $destPath)) {
    http_response_code(500);
    echo json_encode(['error' => 'Dosya sunucuya kaydedilemedi.']);
    exit;
}

// Also copy to public/uploads/audio/ if running inside project root so rebuilds preserve it
$publicUploadDir = __DIR__ . '/../../public/uploads/audio';
if (is_dir(__DIR__ . '/../../public')) {
    if (!is_dir($publicUploadDir)) {
        @mkdir($publicUploadDir, 0775, true);
    }
    @copy($destPath, $publicUploadDir . '/' . $fileName);
}

echo json_encode([
    'url' => './uploads/audio/' . $fileName,
    'fileName' => $origName,
]);
