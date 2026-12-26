<?php
declare(strict_types=1);
/*
 * Shop-Check (26.12.2026): Warnlisten laden/abfragen, Domain-Alter per RDAP, Namens-Hinweise.
 * Der Server ruft die eingegebene Domain NIE auf. Feste Ziele: raw.githubusercontent.com, data.iana.org und die
 * RDAP-Dienste aus der IANA-Liste. Abgefragte Domains werden nicht gespeichert und nicht protokolliert.
 * Eigene Ausnahmen: shopcheck-ausnahmen.txt (Repo) und private/shopcheck/ausnahmen.txt (sofort, siehe shopcheck.php).
 */

const SC_LISTS = [
    'destroylist' => ['name' => 'PhishDestroy (destroylist)', 'min' => 50000,
        'url' => 'https://raw.githubusercontent.com/phishdestroy/destroylist/main/rootlist/formats/primary_active/domains.txt'],
    'scamblocklist' => ['name' => 'DurableNapkin (Scam Blocklist)', 'min' => 700,
        'url' => 'https://raw.githubusercontent.com/durablenapkin/scamblocklist/master/hosts.txt'],
];
const SC_IANA = 'https://data.iana.org/rdap/dns.json';
const SC_MAX_BYTES = 25000000;
// Endungen, unter denen fremde Anbieter Adressen vergeben (kein eigener Registry-Eintrag je Shop)
const SC_PSEUDO = ['de.com', 'eu.com', 'uk.com', 'us.com', 'gb.net', 'co.com', 'com.de', 'com.se', 'eu.org', 'gr.com', 'jp.net', 'ru.com', 'sa.com', 'za.com'];
const SC_PLATFORM = ['myshopify.com', 'wixsite.com', 'wixstudio.com', 'wordpress.com', 'blogspot.com', 'github.io', 'pages.dev', 'workers.dev', 'web.app', 'firebaseapp.com', 'netlify.app', 'vercel.app', 'weebly.com', 'square.site', 'webflow.io', 'jimdosite.com', 'jimdofree.com', 'strikingly.com', 'mystrikingly.com', 'godaddysites.com', 'mybigcommerce.com', 'company.site', 'replit.dev', 'repl.co', 'onrender.com', 'glitch.me', 'carrd.co', 'tumblr.com', 'webnode.page', 'webnode.com', 'yolasite.com', 'hop.clickbank.net'];
const SC_TWO = ['co.uk', 'org.uk', 'me.uk', 'ltd.uk', 'co.at', 'or.at', 'com.au', 'net.au', 'co.nz', 'com.tr', 'com.pl', 'net.pl', 'com.br', 'co.jp', 'com.cn', 'com.hk', 'com.sg', 'co.in', 'co.za', 'com.mx', 'com.es', 'com.pt', 'com.ua', 'com.ro', 'co.il', 'co.kr', 'com.tw', 'com.my', 'com.gr', 'com.cy', 'com.mt', 'com.co', 'com.ar', 'co.id', 'com.vn', 'com.ph'];

function sc_dir(): string {
    $d = pd_webroot() . '/private/shopcheck';
    if (!is_dir($d)) @mkdir($d, 0700, true);
    if (is_dir($d) && !is_file($d . '/.htaccess')) @file_put_contents($d . '/.htaccess', "Require all denied\n");
    return $d;
}

/** Eingabe auf den reinen Hostnamen kürzen. null = keine gültige Internetadresse. */
function sc_host(string $in): ?string {
    $s = trim($in);
    if ($s === '' || strlen($s) > 2000 || preg_match('/[\x00-\x1f\x7f]/', $s)) return null;
    $s = preg_replace('~^[a-z][a-z0-9+.-]*:/*~i', '', $s);
    $s = preg_split('~[/?#\\\\]~', $s, 2)[0];
    if (($p = strrpos($s, '@')) !== false) $s = substr($s, $p + 1);
    $s = preg_replace('/:\d*$/', '', $s);
    $s = rtrim(trim($s), '.');
    if (preg_match('/[^\x00-\x7f]/', $s)) {
        if (!function_exists('idn_to_ascii')) return null;
        $a = @idn_to_ascii(function_exists('mb_strtolower') ? mb_strtolower($s, 'UTF-8') : $s, IDNA_NONTRANSITIONAL_TO_ASCII, INTL_IDNA_VARIANT_UTS46);
        if ($a === false) return null;
        $s = $a;
    }
    $s = strtolower($s);
    if (str_starts_with($s, 'www.') && substr_count($s, '.') > 1) $s = substr($s, 4);
    if (strlen($s) > 253 || !preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/', $s)) return null;
    if (preg_match('/\.(?:local|localhost|internal|intranet|lan|home|corp|test|example|invalid|onion|arpa)$/', $s)) return null;
    return $s;
}

/** [registrierbare Domain, Art]: normal | pseudo (.de.com …) | platform (Baukasten/Hoster) */
function sc_reg(string $h): array {
    foreach (['platform' => SC_PLATFORM, 'pseudo' => SC_PSEUDO] as $kind => $L) foreach ($L as $s) {
        if ($h === $s) return [$h, 'normal'];
        if (str_ends_with($h, '.' . $s)) { $r = explode('.', substr($h, 0, -strlen($s) - 1)); return [end($r) . '.' . $s, $kind]; }
    }
    $p = explode('.', $h); $n = count($p);
    $k = $n > 2 && in_array($p[$n - 2] . '.' . $p[$n - 1], SC_TWO, true) ? 3 : 2;
    return [implode('.', array_slice($p, -$k)), 'normal'];
}

if (!function_exists('sc_public_ip')) {
    /** Öffentliche IPv4 eines festen Ziels; null, wenn (auch nur eine) Adresse intern ist. */
    function sc_public_ip(string $host): ?string {
        $ips = @gethostbynamel($host) ?: [];
        foreach ($ips as $ip) if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return null;
        return $ips[0] ?? null;
    }
}

/** GET nur per HTTPS an öffentliche Adressen; Weiterleitungen werden einzeln geprüft. Liefert [Status, Inhalt]. */
function sc_get(string $url, int $timeout, int $max, int $redirects = 0, string $accept = '*/*'): array {
    for ($i = 0; ; $i++) {
        $u = parse_url($url);
        if (($u['scheme'] ?? '') !== 'https' || empty($u['host']) || isset($u['user']) || (isset($u['port']) && $u['port'] !== 443)) return [0, ''];
        if (filter_var(trim($u['host'], '[]'), FILTER_VALIDATE_IP)) return [0, ''];
        $ip = sc_public_ip($u['host']);
        if ($ip === null) return [0, ''];
        $buf = ''; $loc = '';
        $c = curl_init($url);
        $opt = [
            CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_CONNECTTIMEOUT => min(3, $timeout), CURLOPT_TIMEOUT => $timeout,
            CURLOPT_USERAGENT => 'perldeals-shopcheck/1.0 (+https://perldeals.com/shop-check/)', CURLOPT_HTTPHEADER => ['Accept: ' . $accept], CURLOPT_ENCODING => '',
            CURLOPT_HEADERFUNCTION => function ($c, $h) use (&$loc) { if (stripos($h, 'location:') === 0) $loc = trim(substr($h, 9)); return strlen($h); },
            CURLOPT_WRITEFUNCTION => function ($c, $d) use (&$buf, $max) { $buf .= $d; return strlen($buf) > $max ? 0 : strlen($d); },
        ];
        if ($ip !== '') $opt[CURLOPT_RESOLVE] = [$u['host'] . ':443:' . $ip];
        curl_setopt_array($c, $opt);
        $ok = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_RESPONSE_CODE);
        if ($ok === false) return [0, ''];
        if ($code < 300 || $code >= 400 || $loc === '') return [$code, $buf];
        if ($i >= $redirects) return [0, ''];
        $url = $loc; // nur absolute https-Adressen, relative scheitern oben an der Prüfung
    }
}

/* ---------- Warnlisten ---------- */

/** Rohdatei -> [Zeilen mit je einer Domain, Stand]. Akzeptiert reine Domainlisten und hosts-Dateien. */
function sc_parse(string $raw): array {
    $stand = preg_match('/^#.*?(\d{4}-\d{2}-\d{2})(?: \d{2}:\d{2} UTC)?/m', substr($raw, 0, 600), $m) ? $m[1] : gmdate('Y-m-d');
    $out = [];
    foreach (preg_split('/\r?\n/', $raw) as $l) {
        $l = strtolower(trim(preg_replace('/#.*/', '', $l)));
        if ($l === '') continue;
        $w = preg_split('/\s+/', $l); $d = end($w);
        if (str_starts_with($d, 'www.')) $d = substr($d, 4);
        if (preg_match('/^(?:[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?\.)+[a-z0-9-]{2,63}$/', $d)) $out[$d] = 1;
    }
    return [array_keys($out), $stand];
}

function sc_meta(): array { $m = json_decode((string)@file_get_contents(sc_dir() . '/meta.json'), true); return is_array($m) ? $m : []; }

/** Höchstens ein Abruf je Quelle und Tag. Fehlschlag oder auffällig kleine Datei: alte Liste bleibt. */
function sc_refresh(): array {
    $dir = sc_dir(); $log = [];
    $lock = @fopen($dir . '/lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return ['gesperrt'];
    $meta = sc_meta(); $now = time();
    $save = function () use (&$meta, $dir) { $t = $dir . '/meta.tmp'; if (@file_put_contents($t, json_encode($meta)) !== false) @rename($t, $dir . '/meta.json'); };
    foreach (SC_LISTS as $id => $L) {
        $m = $meta[$id] ?? []; $file = "$dir/$id.txt";
        if ($now - (int)($m['try'] ?? 0) < 86400 - 600) continue;
        $meta[$id]['try'] = $now; $save();
        [$code, $raw] = sc_get($L['url'], 40, SC_MAX_BYTES);
        [$dom, $stand] = $code === 200 ? sc_parse($raw) : [[], ''];
        $n = count($dom); $old = is_file($file) ? (int)($m['n'] ?? 0) : 0;
        if ($n < $L['min'] || $n < $old * 0.5) { $log[] = "$id: behalten (HTTP $code, $n Domains, vorher $old)"; continue; }
        $tmp = $file . '.tmp';
        if (@file_put_contents($tmp, "\n" . implode("\n", $dom) . "\n") === false || !@rename($tmp, $file)) { $log[] = "$id: nicht speicherbar"; continue; }
        @chmod($file, 0600);
        $meta[$id] = ['try' => $now, 'ok' => $now, 'n' => $n, 'stand' => $stand]; $save();
        $log[] = "$id: $n Domains, Stand $stand";
    }
    if ($now - (int)($meta['rdap']['try'] ?? 0) >= 86400 * 7 - 600 || !is_file("$dir/rdap.json") && $now - (int)($meta['rdap']['try'] ?? 0) >= 86400 - 600) {
        $meta['rdap']['try'] = $now; $save();
        [$code, $raw] = sc_get(SC_IANA, 15, 3000000);
        $j = $code === 200 ? json_decode($raw, true) : null; $map = [];
        foreach ($j['services'] ?? [] as $s) foreach ($s[1] ?? [] as $u) if (is_string($u) && str_starts_with($u, 'https://')) { foreach ($s[0] as $t) $map[strtolower($t)] ??= rtrim($u, '/') . '/'; }
        if (count($map) > 300 && @file_put_contents("$dir/rdap.tmp", json_encode($map)) !== false && @rename("$dir/rdap.tmp", "$dir/rdap.json")) $log[] = 'rdap: ' . count($map) . ' Endungen';
        else $log[] = 'rdap: behalten';
    }
    flock($lock, LOCK_UN);
    return $log;
}

/** Adressen, die für einen Treffer zählen: der Host selbst und seine übergeordneten Adressen bis zur registrierten Domain. */
function sc_names(string $h, string $reg): array {
    $o = [$h];
    while ($h !== $reg && str_ends_with($h, '.' . $reg)) { $h = substr($h, strpos($h, '.') + 1); $o[] = $h; }
    return $o;
}

function sc_exempt(array $names): bool {
    $t = "\n" . @file_get_contents(__DIR__ . '/shopcheck-ausnahmen.txt') . "\n" . @file_get_contents(sc_dir() . '/ausnahmen.txt') . "\n";
    $t = strtolower(str_replace("\r", '', $t));
    foreach ($names as $n) if (str_contains($t, "\n$n\n")) return true;
    return false;
}

function sc_lists(array $names): array {
    $meta = sc_meta(); $dir = sc_dir(); $out = [];
    foreach (SC_LISTS as $id => $L) {
        $s = @file_get_contents("$dir/$id.txt");
        if ($s === false || $s === '') continue;
        $hit = null;
        foreach ($names as $n) if (str_contains($s, "\n$n\n")) { $hit = $n; break; }
        $out[] = ['id' => $id, 'name' => $L['name'], 'stand' => (string)($meta[$id]['stand'] ?? ''), 'hit' => $hit];
    }
    return $out;
}

/* ---------- Alter der Domain ---------- */

function sc_age(string $reg, string $kind): array {
    if ($kind !== 'normal') return ['s' => $kind];
    $map = json_decode((string)@file_get_contents(sc_dir() . '/rdap.json'), true);
    if (!is_array($map)) return ['s' => 'fail'];
    $base = $map[substr($reg, strrpos($reg, '.') + 1)] ?? null;
    if ($base === null) return ['s' => 'none'];
    [$code, $raw] = sc_get($base . 'domain/' . $reg, 5, 400000, 2, 'application/rdap+json');
    if ($code === 404) return ['s' => 'unknown'];
    if ($code !== 200) return ['s' => 'fail'];
    $j = json_decode($raw, true); if (!is_array($j)) return ['s' => 'fail'];
    foreach ($j['events'] ?? [] as $e) if (($e['eventAction'] ?? '') === 'registration' && ($t = strtotime((string)($e['eventDate'] ?? ''))) && $t > 300000000 && $t <= time() + 86400)
        return ['s' => 'ok', 'date' => gmdate('Y-m-d', $t), 'new' => $t > strtotime('-6 months')];
    return ['s' => 'none'];
}

/* ---------- Name ---------- */

function sc_name(string $h): array {
    $o = [];
    foreach (SC_PSEUDO as $p) if (str_ends_with($h, '.' . $p)) { $o[] = ['k' => 'endung', 'v' => '.' . $p]; break; }
    $label = substr($h, 0, (int)strrpos($h, '.'));
    if (preg_match('/outlet|ausverkauf|clearance|factory-?store/', $label, $m) || preg_match('/(?:^|[-.])(sale|sales|discount|rabatte?)(?=[-.]|$)/', $label, $m)) $o[] = ['k' => 'wort', 'v' => $m[1] ?? $m[0]];
    if (max(array_map(fn($l) => str_starts_with($l, 'xn--') ? 0 : substr_count($l, '-'), explode('.', $label))) >= 3) $o[] = ['k' => 'striche', 'v' => ''];
    if (str_contains($h, 'xn--')) {
        $u = function_exists('idn_to_utf8') ? @idn_to_utf8($h, IDNA_DEFAULT, INTL_IDNA_VARIANT_UTS46) : 'a';
        if ($u === false || !preg_match('/^[a-z0-9.äöüß-]+$/u', $u)) $o[] = ['k' => 'zeichen', 'v' => ''];
    }
    return $o;
}

function sc_check(string $h): array {
    [$reg, $kind] = sc_reg($h);
    $names = sc_names($h, $reg);
    $ex = sc_exempt($names);
    $lists = sc_lists($names);
    if ($ex) foreach ($lists as &$l) $l['hit'] = null;
    unset($l);
    return ['host' => $h, 'domain' => $reg, 'exempt' => $ex, 'lists' => $lists, 'name' => sc_name($h), 'age' => sc_age($reg, $kind)];
}
