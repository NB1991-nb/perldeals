<?php
declare(strict_types=1);
/*
 * Produktbild für den Vegan-Finder. Holt Bilder von Open Food Facts (CC BY-SA) über unseren Server und legt sie 30 Tage ab,
 * damit der Browser der Besucher keinen fremden Server anspricht. GET ?p=400/123/456/7890/front_de.12.200.jpg – nur dieses Pfadmuster ist erlaubt.
 */
require __DIR__ . '/lib/bootstrap.php';
pd_method('GET');
$p = $_GET['p'] ?? '';
if (!is_string($p) || !preg_match('~^(?:\d{1,13}/){1,5}front_[a-z]{2}\.\d{1,5}\.200\.jpg$~D', $p)) pd_fail(400, 'invalid');
$dir = pd_webroot() . '/private/vegan-bild'; if (!is_dir($dir)) @mkdir($dir, 0700, true);
$f = $dir . '/' . hash('sha256', $p) . '.jpg';
if (!is_file($f) || filemtime($f) < time() - 30 * 86400) {
    if (!pd_rate('vegan-bild|' . pd_ip_key(), 150, 60) || !pd_rate('vegan-bild-all', 600, 60)) pd_fail(429, 'rate');
    $buf = '';
    $c = curl_init('https://images.openfoodfacts.org/images/products/' . $p);
    curl_setopt_array($c, [CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 10,
        CURLOPT_USERAGENT => 'perldeals-vegan-finder/1.0 (kontakt@perldeals.com)', CURLOPT_WRITEFUNCTION => function ($c, $d) use (&$buf) { $buf .= $d; return strlen($buf) > 400000 ? 0 : strlen($d); }]);
    $ok = curl_exec($c) !== false && curl_getinfo($c, CURLINFO_RESPONSE_CODE) === 200;
    $i = $ok ? @getimagesizefromstring($buf) : false;
    if ($i && $i[2] === IMAGETYPE_JPEG && $i[0] <= 1000 && $i[1] <= 1000) @file_put_contents($f, $buf, LOCK_EX);
    elseif (!is_file($f)) pd_fail(404, 'none');
    if (mt_rand(1, 200) === 1) foreach (glob($dir . '/*.jpg') ?: [] as $g) if (filemtime($g) < time() - 60 * 86400) @unlink($g);
}
if (!is_file($f)) pd_fail(404, 'none');
header_remove('Pragma'); header('Content-Type: image/jpeg'); header('X-Content-Type-Options: nosniff'); header('Cache-Control: public, max-age=2592000'); header('Content-Length: ' . filesize($f));
readfile($f);
