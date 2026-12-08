<?php
declare(strict_types=1);
/*
 * Deal-Bewertung „Guter Deal“ (Nico 08.12.2026): anonymer Zähler je Deal-ID.
 * Keine Cookies, keine IP-Speicherung (nur gehashter Rate-Limit-Schlüssel wie in hit.php).
 * GET  ?ids=a,b,c  -> {"a":3,"b":0}
 * POST {"id":"a"}  -> {"id":"a","votes":4}
 */
require __DIR__ . '/lib/bootstrap.php';
header('Cache-Control: no-store');
$clean = fn(string $s): string => substr(strtolower(preg_replace('/[^a-z0-9-]/i', '', $s)), 0, 120);
try {
    $db = db();
    $db->exec("CREATE TABLE IF NOT EXISTS deal_votes (id VARCHAR(120) NOT NULL PRIMARY KEY, votes INT UNSIGNED NOT NULL DEFAULT 0, updated TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
        $ua = strtolower((string)($_SERVER['HTTP_USER_AGENT'] ?? ''));
        if ($ua === '' || preg_match('/bot|crawl|spider|slurp|headless|lighthouse/', $ua)) pd_json(['ok' => false], 403);
        $in = json_decode((string)file_get_contents('php://input', false, null, 0, 300), true);
        $id = $clean((string)($in['id'] ?? ''));
        if ($id === '') pd_json(['ok' => false], 400);
        if (!pd_rate('vote|' . $id . '|' . pd_ip_key(), 1, 86400) || !pd_rate('votes|' . pd_ip_key(), 60, 3600)) {
            $st = $db->prepare("SELECT votes FROM deal_votes WHERE id = ?"); $st->execute([$id]);
            pd_json(['ok' => true, 'id' => $id, 'votes' => (int)($st->fetchColumn() ?: 0), 'dup' => true]);
        }
        $db->prepare("INSERT INTO deal_votes (id, votes) VALUES (?, 1) ON DUPLICATE KEY UPDATE votes = votes + 1")->execute([$id]);
        $st = $db->prepare("SELECT votes FROM deal_votes WHERE id = ?"); $st->execute([$id]);
        pd_json(['ok' => true, 'id' => $id, 'votes' => (int)$st->fetchColumn()]);
    }
    $ids = array_values(array_filter(array_map($clean, explode(',', substr((string)($_GET['ids'] ?? ''), 0, 3000)))));
    $ids = array_slice(array_unique($ids), 0, 60);
    $out = [];
    if ($ids) {
        $st = $db->prepare("SELECT id, votes FROM deal_votes WHERE id IN (" . implode(',', array_fill(0, count($ids), '?')) . ")");
        $st->execute($ids);
        foreach ($st->fetchAll(PDO::FETCH_NUM) as [$i, $v]) $out[$i] = (int)$v;
    }
    pd_json($out);
} catch (Throwable $e) { pd_json(['ok' => false], 500); }
