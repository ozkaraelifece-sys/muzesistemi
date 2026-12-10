<?php
header('Access-Control-Allow-Origin: *');
$text = isset($_GET['q']) ? trim($_GET['q']) : '';
if ($text === '') {
    http_response_code(400);
    exit('Missing q parameter');
}

$url = 'https://translate.google.com/translate_tts?ie=UTF-8&q=' . rawurlencode($text) . '&tl=tr&client=tw-ob';

$audio = false;
if (function_exists('curl_init')) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_TIMEOUT => 12,
        CURLOPT_SSL_VERIFYPEER => false,
        CURLOPT_HTTPHEADER => [
            'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
            'Referer: https://translate.google.com/',
        ],
    ]);
    $res = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code === 200 && $res !== false && strlen($res) >= 100) {
        $audio = $res;
    }
}

if ($audio === false) {
    $ctx = stream_context_create([
        'http' => [
            'method' => 'GET',
            'header' => "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)\r\nReferer: https://translate.google.com/\r\n",
            'timeout' => 12,
        ],
        'ssl' => [
            'verify_peer' => false,
            'verify_peer_name' => false,
        ],
    ]);
    $audio = @file_get_contents($url, false, $ctx);
}

if ($audio === false || strlen($audio) < 100) {
    http_response_code(502);
    exit('TTS fetch failed');
}

header('Content-Type: audio/mpeg');
header('Cache-Control: public, max-age=86400');
echo $audio;
