<?php
declare(strict_types=1);
/*
 * Shop melden (Formular auf /shop-check/#shop-melden, Nico 26.12.2026). Nachweis und Bestätigung „nach bestem Wissen und Gewissen“ sind PFLICHT.
 * POST multipart/form-data: shop, was, text, email, datum?, nachweis[] (1–3 Dateien, zusammen max. 10 MB: PDF, JPG, PNG, HEIC), gewissen=1, consent=1, website (Honeypot)
 * Die Meldung geht nur per Mail an uns. Es wird nichts gespeichert, nichts veröffentlicht und die gemeldete Adresse nie aufgerufen.
 */
require __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/mailer.php';
require_once __DIR__ . '/lib/shopcheck.php';

pd_method('POST');
pd_same_origin();
$fail = function (string $why) { header('Location: /shop-check/?fehler=' . rawurlencode($why) . '#shop-melden', true, 303); exit; };
if (trim((string)($_POST['website'] ?? '')) !== '') { header('Location: /shop-check/gemeldet/', true, 303); exit; } // Bot
if (!$_POST) $fail('datei-gross'); // Server verwirft zu große Anfragen komplett
if (!pd_rate('shopmelden|' . pd_ip_key(), 4, 3600) || !pd_rate('shopmelden-day|' . pd_ip_key(), 8, 86400) || !pd_rate('shopmelden-all', 100, 86400)) $fail('limit');

$clip = fn(string $k, int $n) => is_string($_POST[$k] ?? null) ? mb_substr(trim(str_replace(["\r\n", "\r"], "\n", mb_scrub($_POST[$k]))), 0, $n) : '';
$host = sc_host($clip('shop', 2000));
if (!$host) $fail('shop');
$arten = ['ware' => 'Bezahlt, aber keine Ware bekommen', 'falsch' => 'Falsche oder gefälschte Ware bekommen', 'geld' => 'Widerrufen oder zurückgeschickt, aber kein Geld zurück', 'daten' => 'Daten oder Zahlungsdaten missbraucht', 'sonst' => 'Etwas anderes'];
$was = $clip('was', 10); if (!isset($arten[$was])) $fail('felder');
$text = $clip('text', 3000); if (mb_strlen($text) < 30) $fail('text');
$email = pd_email($_POST['email'] ?? null); if (!$email) $fail('email');
$datum = preg_match('/^20\d\d-\d\d-\d\d$/', $clip('datum', 10)) ? implode('.', array_reverse(explode('-', $clip('datum', 10)))) : '-';
if (($_POST['gewissen'] ?? '') !== '1') $fail('gewissen');
if (($_POST['consent'] ?? '') !== '1') $fail('consent');

$F = $_FILES['nachweis'] ?? null; $att = []; $sum = 0;
if (!is_array($F) || !is_array($F['name'] ?? null)) $fail('nachweis');
$ok = ['application/pdf' => 'pdf', 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/heic' => 'heic', 'image/heif' => 'heif'];
foreach ($F['name'] as $i => $_) {
    $err = $F['error'][$i] ?? UPLOAD_ERR_NO_FILE;
    if ($err === UPLOAD_ERR_NO_FILE) continue;
    if ($err === UPLOAD_ERR_INI_SIZE || $err === UPLOAD_ERR_FORM_SIZE) $fail('datei-gross');
    if ($err !== UPLOAD_ERR_OK || !is_uploaded_file($F['tmp_name'][$i])) $fail('datei');
    if (count($att) >= 3) $fail('datei-anzahl');
    $size = (int)filesize($F['tmp_name'][$i]); $sum += $size;
    if ($size < 500) $fail('datei-typ');                     // leere oder Alibi-Datei
    if ($sum > 10 * 1024 * 1024) $fail('datei-gross');
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($F['tmp_name'][$i]);
    if (!isset($ok[$mime])) $fail('datei-typ');
    if (in_array($mime, ['image/jpeg', 'image/png'], true) && @getimagesize($F['tmp_name'][$i]) === false) $fail('datei-typ');
    $att[] = ['name' => 'nachweis-' . (count($att) + 1) . '.' . $ok[$mime], 'type' => $mime, 'data' => file_get_contents($F['tmp_name'][$i])];
}
if (!$att) $fail('nachweis');

// Punkte ersetzen, damit kein Mailprogramm aus der gemeldeten Adresse einen Link macht
$show = str_replace('.', '[.]', $host);
$body = implode("\n", ['Neue Shop-Meldung über perldeals.com/shop-check', '', "Shop: $show", 'Vorfall: ' . $arten[$was], "Datum des Kaufs: $datum", "E-Mail der meldenden Person: $email",
    'Nachweise: ' . count($att) . ' Datei(en) im Anhang', '', 'Beschreibung:', $text, '', 'Bestätigt: Angaben nach bestem Wissen und Gewissen: ja', 'Einwilligung Datenschutz: ja', 'Zeit: ' . gmdate('d.m.Y H:i') . ' UTC', '',
    'Hinweis: Das ist eine ungeprüfte Behauptung. Nichts wurde veröffentlicht. Die Adresse nicht anklicken und Anhänge nur in der Vorschau öffnen.']);
try {
    $m = PdMailer::fromConfig();
    $m->send(PD_FROM, "Shop-Meldung: $show", $body, '<pre style="font:14px/1.5 monospace;white-space:pre-wrap">' . pd_e($body) . '</pre>', ['Reply-To' => $email], $att);
    $m->close();
} catch (Throwable $e) { error_log('shop-melden mail: ' . get_class($e)); $fail('mail'); }
header('Location: /shop-check/gemeldet/', true, 303);
exit;
