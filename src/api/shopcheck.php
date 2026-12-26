<?php
declare(strict_types=1);
/*
 * Shop-Check: Einzelabfrage einer Shop-Adresse. POST {"d":"beispiel-shop.de"} -> Fakten (Warnlisten, Alter, Name).
 * Die Domain wird weder gespeichert noch protokolliert; gezählt werden nur Anfragen je gehashter IP (pd_rate).
 * Verwaltung (sofortige Ausnahme): POST {"ausnahme":"domain.de"} mit Header X-Cron-Key; {"ausnahme_weg":"domain.de"} nimmt sie zurück.
 */
require __DIR__ . '/lib/bootstrap.php';
require __DIR__ . '/lib/shopcheck.php';
pd_method('POST');
pd_same_origin();
try {
    $in = pd_body();
    if (isset($in['ausnahme']) || isset($in['ausnahme_weg'])) {
        $key = (string)($_SERVER['HTTP_X_CRON_KEY'] ?? ''); $exp = (string)(pd_config()['cron_key'] ?? '');
        if (!pd_rate('shopcheck-admin|' . pd_ip_key(), 10, 3600) || $exp === '' || strlen($key) < 32 || !hash_equals($exp, $key)) pd_fail(404, 'not_found');
        $h = sc_host((string)($in['ausnahme'] ?? $in['ausnahme_weg']));
        if ($h === null) pd_fail(400, 'invalid');
        $f = sc_dir() . '/ausnahmen.txt';
        $L = array_values(array_filter(array_map('trim', @file($f) ?: []), fn($x) => $x !== '' && $x !== $h));
        if (isset($in['ausnahme'])) $L[] = $h;
        if (@file_put_contents($f, implode("\n", $L) . "\n", LOCK_EX) === false) pd_fail(500, 'write');
        pd_json(['ausnahmen' => count($L)]);
    }
    if (!pd_rate('shopcheck|' . pd_ip_key(), 10, 60) || !pd_rate('shopcheck-h|' . pd_ip_key(), 60, 3600)) pd_fail(429, 'rate');
    $d = $in['d'] ?? '';
    $h = is_string($d) ? sc_host($d) : null;
    if ($h === null) pd_fail(400, 'invalid');
    // Normalerweise lädt der Cron die Listen; nur beim allerersten Aufruf hier.
    if (!sc_meta()) sc_refresh();
    pd_json(sc_check($h));
} catch (Throwable $e) { pd_fail(500, 'server'); }
