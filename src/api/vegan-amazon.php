<?php
declare(strict_types=1);
/*
 * Vegan-Finder: Produkte live über die offizielle Amazon Creators API (kein Auslesen von amazon.de).
 * POST {"q":"butter"}            -> {"ok":true,"items":[…],"at":"26.12.2026, 10:15"}   schnelle Suche (1 Anfrage)
 * POST {"q":"butter","tief":1}   -> breitere Suche (bis 4 Anfragen). Ohne Treffer wird NUR das Suchwort mit Datum notiert (keine IP), damit die Redaktion nachträgt.
 * GET ?offen=1 bzw. POST {"erledigt":["…"]} mit Kopfzeile X-Stats-Key -> notierte Suchwörter ansehen bzw. abhaken.
 * Gezeigt wird nur, was der Anbieter selbst in Titel oder Produktmerkmalen „vegan“ nennt. Preise nur aus der API, mit Zeitstempel, höchstens 1 Stunde alt.
 */
require __DIR__ . '/lib/bootstrap.php';

function va_dir(): string { $d = pd_webroot() . '/private/vegan'; if (!is_dir($d)) @mkdir($d, 0700, true); return $d; }
function va_open(callable $fn): array {
    $h = fopen(va_dir() . '/offen.json', 'c+'); if (!$h) return [];
    flock($h, LOCK_EX); $L = json_decode((string)stream_get_contents($h), true) ?: [];
    $N = $fn($L); if ($N !== $L) { ftruncate($h, 0); rewind($h); fwrite($h, json_encode($N, JSON_UNESCAPED_UNICODE)); }
    flock($h, LOCK_UN); fclose($h); return $N;
}
const VA_KEY_SHA256 = 'e4b82795613d67f71b73f0a91b1d4c315f6a7503f8c7a9e17be64b956e60db9b'; // derselbe Schlüssel wie stats.php, hier als Kopfzeile X-Stats-Key
function va_admin(): bool { $k = (string)($_SERVER['HTTP_X_STATS_KEY'] ?? ''); return strlen($k) >= 32 && hash_equals(VA_KEY_SHA256, hash('sha256', $k)); }

function va_http(string $url, array $body, array $head = []): array {
    $c = curl_init($url);
    curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode($body), CURLOPT_HTTPHEADER => array_merge(['Content-Type: application/json; charset=utf-8', 'Accept: application/json'], $head),
        CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 10]);
    $r = curl_exec($c); return [(int)curl_getinfo($c, CURLINFO_RESPONSE_CODE), is_string($r) ? json_decode($r, true) : null];
}
function va_token(bool $new = false): ?string {
    $f = va_dir() . '/amz-token.json'; $t = json_decode((string)@file_get_contents($f), true);
    if (!$new && is_array($t) && ($t['bis'] ?? 0) > time() + 60) return $t['t'];
    $c = pd_config(); if (empty($c['amazon_id']) || empty($c['amazon_secret'])) return null;
    [$s, $j] = va_http('https://api.amazon.co.uk/auth/o2/token', ['grant_type' => 'client_credentials', 'client_id' => $c['amazon_id'], 'client_secret' => $c['amazon_secret'], 'scope' => 'creatorsapi::default']);
    if ($s !== 200 || empty($j['access_token'])) { error_log("vegan-amazon token $s"); return null; }
    @file_put_contents($f, json_encode(['t' => $j['access_token'], 'bis' => time() + (int)($j['expires_in'] ?? 3600)]), LOCK_EX); @chmod($f, 0600);
    return $j['access_token'];
}
/* höchstens eine Anfrage je Sekunde (Grenze der API), auch über mehrere Besucher hinweg */
function va_slot(): bool {
    $h = fopen(va_dir() . '/amz-takt', 'c+'); if (!$h) return false; flock($h, LOCK_EX);
    $last = (float)stream_get_contents($h); $now = microtime(true); $at = max($now, $last + 1.1);
    if ($at - $now > 4) { flock($h, LOCK_UN); fclose($h); return false; }
    ftruncate($h, 0); rewind($h); fwrite($h, sprintf('%.3f', $at)); flock($h, LOCK_UN); fclose($h);
    if ($at > $now) usleep((int)(($at - $now) * 1e6)); return true;
}
function va_search(string $kw, int $page = 1): ?array {
    if (!pd_rate('vegan-amz-tag', 4000, 86400)) return null;
    foreach ([0, 1] as $try) {
        $t = va_token(); if (!$t || !va_slot()) return null;
        [$s, $j] = va_http('https://creatorsapi.amazon/catalog/v1/searchItems', ['partnerTag' => 'boeketv-21', 'keywords' => $kw, 'searchIndex' => 'All', 'itemPage' => $page, 'itemCount' => 10, 'condition' => 'New', 'availability' => 'Available',
            'resources' => ['images.primary.medium', 'images.primary.large', 'itemInfo.title', 'itemInfo.byLineInfo', 'itemInfo.features', 'itemInfo.classifications', 'offersV2.listings.price', 'offersV2.listings.availability', 'offersV2.listings.isBuyBoxWinner']],
            ['x-marketplace: www.amazon.de', 'Authorization: Bearer ' . $t]);
        if ($s === 200) return $j['searchResult']['items'] ?? $j['SearchResult']['Items'] ?? [];
        if ($s === 404) return []; // keine Treffer
        if ($s === 401) { va_token(true); continue; }
        if ($s === 429) { usleep(1200000); continue; }
        error_log("vegan-amazon search $s"); return null;
    }
    return null;
}
function va_s($v, int $n): string { return mb_substr(trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags(is_string($v) ? $v : ''), ENT_QUOTES | ENT_HTML5, 'UTF-8'))), 0, $n); }

function va_pick(array $items, array $words, array $bad, array &$seen): array {
    $V = '/\bvegan(e|er|es|en|em)?\b|\bveganer(n|innen)?\b|für veganer|100\s?% pflanzlich|rein pflanzlich/iu';
    $NV = '/nicht (für )?vegan|not vegan|non[- ]vegan|kein(e|en)? vegan/iu';
    $TIER = '/\b(whey|molke|gelatine|honig|honey|merino|schurwolle|echtleder|wildleder|rindsleder|nubuk|daunen|bienenwachs|kollagen|collagen|lammfell|kaschmir|seide|milchpulver|casein)\b/iu';
    $out = [];
    foreach ($items as $it) {
        $a = (string)($it['asin'] ?? $it['ASIN'] ?? ''); if (!preg_match('/^[A-Z0-9]{10}$/', $a) || isset($seen[$a])) continue;
        $I = $it['itemInfo'] ?? []; $title = va_s($I['title']['displayValue'] ?? '', 400); if ($title === '') continue;
        $feat = va_s(implode(' • ', array_filter((array)($I['features']['displayValues'] ?? []), 'is_string')), 6000);
        $brand = va_s($I['byLineInfo']['brand']['displayValue'] ?? $I['byLineInfo']['manufacturer']['displayValue'] ?? '', 60);
        $group = va_s(($I['classifications']['productGroup']['displayValue'] ?? '') . ' ' . ($I['classifications']['binding']['displayValue'] ?? ''), 120);
        if (preg_match('/book|buch|bücher|kindle|taschenbuch|gebunden|audible|dvd|musik|music|video|poster|kalender/iu', $group)) continue;
        if (preg_match('/kochbuch|rezepte|t-shirt|tasse mit spruch|aufkleber/iu', $title)) continue;
        $inT = (bool)preg_match($V, $title); $inF = (bool)preg_match($V, $feat);
        if ((!$inT && !$inF) || preg_match($NV, $title . ' ' . $feat)) continue;
        // Tierisches im Titel: nur zeigen, wenn der Titel selbst „vegan“, „ohne“ oder „Ersatz“ sagt
        if (preg_match($TIER, $title) && !preg_match('/vegan|ohne|statt|ersatz|alternativ|frei\b/iu', $title)) continue;
        // Steht „vegan“ nur in der Beschreibung, darf der Titel nichts Tierisches nennen (sonst rutscht z. B. echtes Hähnchen durch)
        if (!$inT && preg_match('/hähnchen|huhn|hühn|pute|rind|schwein|fleisch|wurst|schinken|speck|salami|lachs|fisch|garnele|käse|milch|butter|sahne|joghurt|quark|honig|\bei(er)?\b|leder|pelz|woll|daune|feder|seide|vegetari|veggie/iu', $title) && !preg_match('/kunstleder|lederimitat|leather imitation|ersatz|alternative|pflanz|hafer|soja|mandel|kokos|erdnuss|kakaobutter|sheabutter/iu', $title)) continue;
        foreach ($bad as $b) if (preg_match('/(?<![\w-])' . preg_quote($b, '/') . '(?![\w-])/iu', $brand . ' | ' . mb_substr($title, 0, 40))) continue 2;
        $ls = $it['offersV2']['listings'] ?? []; $l = $ls[0] ?? []; foreach ($ls as $x) if (!empty($x['isBuyBoxWinner'])) { $l = $x; break; }
        if (preg_match('/OUT_OF_STOCK|UNAVAILABLE/i', (string)($l['availability']['type'] ?? ''))) continue;
        $img = $it['images']['primary']['large']['url'] ?? $it['images']['primary']['medium']['url'] ?? '';
        if (!is_string($img) || !str_starts_with($img, 'https://m.media-amazon.com/')) $img = '';
        $p = $l['price']['money']['amount'] ?? $l['price']['amount'] ?? null;
        $hay = mb_strtolower($title . ' ' . $brand); $hit = 0; foreach ($words as $w) if (mb_strpos($hay, mb_substr($w, 0, max(4, mb_strlen($w) - 2))) !== false) $hit++;
        $seen[$a] = true;
        $out[] = ['a' => $a, 't' => $title, 'b' => $brand, 'im' => $img, 'p' => is_numeric($p) ? (float)$p : null, 'v' => $inT ? 2 : 1, 'h' => $hit];
    }
    return $out;
}

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') { if (!va_admin()) pd_fail(404, 'none'); pd_json(['offen' => va_open(fn($L) => $L)]); }
    pd_method('POST');
    $b = pd_body();
    if (isset($b['erledigt'])) { if (!va_admin()) pd_fail(404, 'none'); $e = (array)$b['erledigt']; pd_json(['offen' => va_open(fn($L) => array_diff_key($L, array_flip(array_filter($e, 'is_string'))))]); }
    pd_same_origin();
    $q = $b['q'] ?? ''; if (!is_string($q)) pd_fail(400, 'invalid');
    $q = mb_strtolower(trim(preg_replace('/[^\p{L}\p{N}\s-]+/u', ' ', $q)));
    $words = array_slice(array_values(array_unique(array_filter(preg_split('/\s+/u', $q), fn($w) => mb_strlen($w) >= 2 && !preg_match('/^(vegan\w*|pflanzlich\w*|ohne|mit|und|oder|für|der|die|das|ein|eine|alternative\w*|ersatz)$/u', $w)))), 0, 5);
    $term = implode(' ', $words); if (mb_strlen($term) < 3 || mb_strlen($term) > 60) pd_fail(400, 'invalid');
    $deep = !empty($b['tief']);
    if (!pd_rate('vegan-a|' . pd_ip_key(), 20, 60) || !pd_rate('vegan-a-h|' . pd_ip_key(), 150, 3600) || ($deep && !pd_rate('vegan-a-t|' . pd_ip_key(), 10, 3600))) pd_fail(429, 'rate');
    $f = va_dir() . '/a-' . pd_hmac('va|2|' . ($deep ? 't|' : '') . $term) . '.json';
    if (is_file($f) && filemtime($f) > time() - 3300 && is_array($c = json_decode((string)file_get_contents($f), true))) pd_json($c);
    $bad = json_decode((string)@file_get_contents(pd_webroot() . '/data/vegan-marken-nein.json'), true) ?: [];
    $seen = []; $L = []; $ok = false;
    foreach ($deep ? [["vegan $term", 1], ["vegan $term", 2], ["$term vegan Alternative", 1], ["$term pflanzlich", 1]] : [["vegan $term", 1]] as [$kw, $pg]) {
        $r = va_search($kw, $pg); if ($r === null) { if (!$ok) break; continue; }
        $ok = true; $L = array_merge($L, va_pick($r, $words, $bad, $seen)); if (count($L) >= 12) break;
    }
    if (!$ok) pd_fail(502, 'upstream');
    usort($L, fn($x, $y) => [$y['h'] > 0, $y['v'], $y['h']] <=> [$x['h'] > 0, $x['v'], $x['h']]);
    $hits = array_values(array_filter($L, fn($x) => $x['h'] > 0)); if ($hits) $L = $hits;      // Treffer mit dem Suchwort gehen vor
    $L = array_map(function ($x) { unset($x['h']); return $x; }, array_slice($L, 0, $deep ? 12 : 9));
    if ($deep && !$L && pd_rate('vegan-offen', 200, 86400)) va_open(function ($O) use ($term) { if (count($O) < 300 || isset($O[$term])) $O[$term] = ['n' => ($O[$term]['n'] ?? 0) + 1, 'd' => date('Y-m-d')]; return $O; });
    $res = ['items' => $L, 'at' => (new DateTime('now', new DateTimeZone('Europe/Berlin')))->format('d.m.Y, H:i')];
    if (mt_rand(1, 40) === 1) foreach (glob(va_dir() . '/a-*.json') ?: [] as $g) if (filemtime($g) < time() - 7200) @unlink($g);
    @file_put_contents($f, json_encode($res, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
    pd_json($res);
} catch (Throwable $e) { error_log('vegan-amazon: ' . get_class($e)); pd_fail(500, 'server'); }
