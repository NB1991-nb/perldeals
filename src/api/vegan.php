<?php
declare(strict_types=1);
/*
 * Vegan-Finder (26.12.2026): Live-Suche nach vegan gekennzeichneten Lebensmitteln bei Open Food Facts (offene Datenbank, ODbL).
 * POST {"q":"schokocreme"} -> {"ok":true,"safe":[…],"maybe":[…]}
 *  safe  = Vegan-Kennzeichnung UND Zutatenprüfung der Datenbank sagen vegan, und unsere eigene Prüfung findet keine tierische Zutat
 *  maybe = nur eines von beidem (wird nur mit Vermerk gezeigt)
 * Suchwörter werden nicht gespeichert; der Zwischenspeicher enthält nur Ergebnisse unter einem gehashten Dateinamen.
 */
require __DIR__ . '/lib/bootstrap.php';
pd_method('POST');
pd_same_origin();

function vf_fetch(array $p): ?array {
    $c = curl_init('https://world.openfoodfacts.org/cgi/search.pl?' . http_build_query($p + ['json' => 1, 'action' => 'process', 'sort_by' => 'unique_scans_n',
        'tagtype_0' => 'countries', 'tag_contains_0' => 'contains', 'tag_0' => 'en:germany', 'fields' => 'code,product_name,product_name_de,brands,quantity,labels_tags,ingredients_analysis_tags,categories_tags,ingredients_text,ingredients_text_de,image_front_small_url']));
    $buf = '';
    curl_setopt_array($c, [CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 12, CURLOPT_ENCODING => '',
        CURLOPT_USERAGENT => 'perldeals-vegan-finder/1.0 (kontakt@perldeals.com)',
        CURLOPT_WRITEFUNCTION => function ($c, $d) use (&$buf) { $buf .= $d; return strlen($buf) > 3000000 ? 0 : strlen($d); }]);
    $ok = curl_exec($c);
    if ($ok === false || curl_getinfo($c, CURLINFO_RESPONSE_CODE) !== 200) return null;
    $j = json_decode($buf, true);
    return is_array($j['products'] ?? null) ? $j['products'] : null;
}

function vf_clean($v, int $n): string { return mb_substr(trim(preg_replace('/\s+/u', ' ', strip_tags(html_entity_decode(is_string($v) ? $v : '', ENT_QUOTES | ENT_HTML5, 'UTF-8')))), 0, $n); }

/* Zweite, eigene Prüfung: Die Datenbank wird von Freiwilligen gepflegt (dort trug auch echter Honig eine Vegan-Kennzeichnung). */
function vf_animal(string $name, array $p): bool {
    $re = '/honig|honey|\bmiel\b|molke|whey|lactos[ée]rum|(?:mager|voll|butter|kuh|schaf|ziegen)milch|milchpulver|milcheiwei|milchzucker|laktose(?!frei)|lactose(?!frei)|butterreinfett|butterfett|gelatine|karmin|carmin|cochenille|e ?120\b|schellack|shellac|e ?904\b|bienenwachs|beeswax|e ?901\b|h[üu]hnerei|eigelb|eiklar|vollei|casein|kasein|lanolin|wollfett|schmalz|kollagen|collagen|lab\b/iu';
    if (preg_match($re, $name) && !preg_match('/vegan|ohne|statt|frei/iu', $name)) return true;
    foreach (['ingredients_text_de', 'ingredients_text'] as $k) {
        $t = is_string($p[$k] ?? null) ? mb_scrub($p[$k]) : '';
        if (preg_match($re, preg_split('/spuren|traces|kann .{0,40}enthalten/iu', $t)[0])) return true;
    }
    return false;
}

function vf_pick(array $products, array $words, array $bad, int $max, bool $label, array &$seen): array {
    $out = [];
    foreach ($products as $p) {
        $name = vf_clean($p['product_name_de'] ?? '', 90) ?: vf_clean($p['product_name'] ?? '', 90);
        $brand = vf_clean(explode(',', (string)($p['brands'] ?? ''))[0], 40);
        $code = (string)($p['code'] ?? '');
        $L = (array)($p['labels_tags'] ?? []); $A = (array)($p['ingredients_analysis_tags'] ?? []);
        if ($name === '' || !preg_match('/^\d{8,14}$/', $code)) continue;
        if (in_array('en:non-vegan', $A, true)) continue;                       // Widerspruch zur Zutatenliste: nie zeigen
        $lab = in_array('en:vegan', $L, true); $ing = in_array('en:vegan', $A, true);
        if ($label ? !($lab && $ing) : !($lab || $ing)) continue;               // sicher nur, wenn Kennzeichnung UND Zutatenprüfung für vegan sprechen
        if (vf_animal($name, $p)) continue;
        // Normalerweise tierische Namen (Feta, Käse, Wurst …) brauchen einen pflanzlichen Hinweis in Name oder Marke
        if (preg_match('/g\.\s?u\b/iu', $name) || (preg_match('/feta|mozzarella|gouda|cheddar|parmesan|käse|cheese|salami|wurst|würst|schinken|aufschnitt|hack(?!e)|schnitzel|nuggets|filet|lachs|thunfisch|fischst|garnele|joghurt|jogurt|yogurt|quark|skyr|mayonnaise|remoulade|rührei|sahne|butter(?!keks)|lasagne|pudding|milch|\beis\b/iu', $name) && !preg_match('/vegan|veggie|veggy|vegetar|pflanz|plant|soja|soya|hafer|mandel|kokos|cashew|erdnuss|nuss|lupine|erbse|jackfruit|seitan|tofu|style|geschmack|flavour|alternativ|ersatz|like|statt|ohne|reis|kakaobutter|shea|alpro|simply v|violife|bedda|provamel|sojade|luve|oatly|rügenwalder|greenforce|garden gourmet|planted|endori|beyond|vemondo|butcher|berief|hofgut|dairy.?free|milchfrei|sorbet|frucht/iu', $name . ' ' . $brand))) continue;
        $hay = mb_strtolower($name . ' ' . $brand . ' ' . implode(' ', (array)($p['categories_tags'] ?? [])));
        $hit = 0; foreach ($words as $w) if (mb_strpos($hay, $w) !== false) $hit++;
        if ($words && !$hit) continue;
        foreach ($bad as $b) if (preg_match('/(?<![\w-])' . preg_quote($b, '/') . '(?![\w-])/iu', (string)($p['brands'] ?? ''))) continue 2;
        $key = mb_strtolower($brand . '|' . preg_replace('/[^\p{L}]+/u', '', $name));
        if (isset($seen[$key])) continue;
        $seen[$key] = true;
        $out[] = ['n' => $name, 'b' => $brand, 'q' => vf_clean($p['quantity'] ?? '', 20), 'c' => $code, 'l' => $lab, 'i' => preg_match('~^https://images\.openfoodfacts\.org/images/products/([\d/]+/front_[a-z]{2}\.\d+\.200\.jpg)$~D', (string)($p['image_front_small_url'] ?? ''), $im) ? $im[1] : '', 'h' => $hit];
    }
    usort($out, fn($a, $b) => $b['h'] <=> $a['h']);
    return array_map(function ($x) { unset($x['h']); return $x; }, array_slice($out, 0, $max));
}

try {
    $q = pd_body()['q'] ?? '';
    if (!is_string($q)) pd_fail(400, 'invalid');
    $q = mb_strtolower(trim(preg_replace('/[^\p{L}\p{N}\s-]+/u', ' ', $q)));
    $words = array_values(array_unique(array_filter(preg_split('/\s+/u', $q), fn($w) => mb_strlen($w) >= 3 && !preg_match('/^(vegan\w*|pflanzlich\w*|ohne|mit|und|oder|für|der|die|das|ein|eine|alternative\w*|ersatz)$/u', $w))));
    $words = array_slice($words, 0, 4); $term = implode(' ', $words);
    if ($term === '' || mb_strlen($term) > 60) pd_fail(400, 'invalid');
    if (!pd_rate('vegan|' . pd_ip_key(), 12, 60) || !pd_rate('vegan-h|' . pd_ip_key(), 90, 3600)) pd_fail(429, 'rate');
    $dir = pd_webroot() . '/private/vegan'; if (!is_dir($dir)) @mkdir($dir, 0700, true);
    $file = $dir . '/' . pd_hmac('vegan|4|' . $term) . '.json';
    if (is_file($file) && filemtime($file) > time() - 7 * 86400 && is_array($c = json_decode((string)file_get_contents($file), true))) pd_json($c + ['cache' => true]);
    if (!pd_rate('vegan-off', 8, 60)) pd_fail(429, 'busy'); // Open Food Facts erlaubt höchstens 10 Suchen je Minute
    $bad = json_decode((string)@file_get_contents(pd_webroot() . '/data/vegan-marken-nein.json'), true) ?: [];
    $seen = [];
    $ask = ['search_terms' => $term, 'page_size' => 60, 'tagtype_1' => 'labels', 'tag_contains_1' => 'contains', 'tag_1' => 'en:vegan'];
    $a = vf_fetch($ask);
    if ($a === null) { usleep(1500000); $a = vf_fetch($ask); } // die Suche dort ist manchmal kurz überlastet
    if ($a === null) pd_fail(502, 'upstream');
    $res = ['safe' => vf_pick($a, $words, $bad, 8, true, $seen), 'maybe' => []];
    if (count($res['safe']) < 3 && pd_rate('vegan-off', 8, 60)) {
        $b = vf_fetch(['search_terms' => $term, 'page_size' => 60]) ?? [];
        $res['maybe'] = vf_pick(array_merge($a, $b), $words, $bad, 4, false, $seen);
    }
    if (mt_rand(1, 50) === 1) foreach (glob($dir . '/*.json') ?: [] as $f) if (filemtime($f) < time() - 7 * 86400) @unlink($f);
    @file_put_contents($file, json_encode($res, JSON_UNESCAPED_UNICODE), LOCK_EX);
    pd_json($res);
} catch (Throwable $e) { error_log('vegan: ' . get_class($e)); pd_fail(500, 'server'); }
