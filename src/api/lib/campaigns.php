<?php
declare(strict_types=1);
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) { http_response_code(404); exit; }
/*
 * Rundmails an Newsletter-Abonnenten (nur newsletter = 1 und bestätigt). Versand durch cron.php, max. 150 Mails pro Lauf.
 * Felder: id (eindeutig, nie wiederverwenden), subject, paragraphs (Absätze, Text), button [Text, URL] optional,
 *   send_after (UTC, 'Y-m-d H:i'), test (true = nur an kontakt@perldeals.com), topics (optional: nur Abonnenten,
 *   die zusätzlich den Reseller-Alarm mit einem dieser Themen haben, z. B. ['pokemon','lego']).
 * Beispiel:
 *   ['id' => 'bf-start-2026', 'subject' => 'Black Friday startet', 'paragraphs' => ['…'], 'button' => ['Zu den Deals', 'https://perldeals.com/black-friday/'], 'send_after' => '2026-11-20 07:00', 'test' => true],
 */
return [
  ['id' => 'community-2026-12-test',
     'subject' => 'Deals direkt aufs Handy: WhatsApp oder Facebook, wie du magst',
     'paragraphs' => [
       'Hallo,',
       'du bekommst unseren Newsletter mit den besten Deals der Woche. Viele gute Angebote sind aber schon nach wenigen Stunden vorbei. Deshalb posten wir sie auch täglich dort, wo du sie schneller siehst. Such dir aus, was dir lieber ist:',
       'WhatsApp-Kanal: Einzelne Deals mit Bild direkt aufs Handy. Andere Abonnenten sehen deine Nummer nicht.',
       'Facebook-Gruppe: Top-Deals des Tages, Spartipps und Platz für eigene Fragen. Hier geht es zur Gruppe: https://www.facebook.com/groups/1669386688151424',
       'Beides ist kostenlos, und du kannst jederzeit wieder austreten. Dein Newsletter läuft ganz normal weiter.',
       'Kennst du jemanden, der auch gern spart? Dann leite diese Mail einfach weiter.',
       'Viele Grüße, dein Team von perldeals',
     ],
     'button' => ['WhatsApp-Kanal folgen', 'https://whatsapp.com/channel/0029VbDtsloHgZWfmyoCPe2q'],
     'send_after' => '2026-12-28 07:00', 'test' => true],
  ['id' => 'community-2026-12',
     'subject' => 'Deals direkt aufs Handy: WhatsApp oder Facebook, wie du magst',
     'paragraphs' => [
       'Hallo,',
       'du bekommst unseren Newsletter mit den besten Deals der Woche. Viele gute Angebote sind aber schon nach wenigen Stunden vorbei. Deshalb posten wir sie auch täglich dort, wo du sie schneller siehst. Such dir aus, was dir lieber ist:',
       'WhatsApp-Kanal: Einzelne Deals mit Bild direkt aufs Handy. Andere Abonnenten sehen deine Nummer nicht.',
       'Facebook-Gruppe: Top-Deals des Tages, Spartipps und Platz für eigene Fragen. Hier geht es zur Gruppe: https://www.facebook.com/groups/1669386688151424',
       'Beides ist kostenlos, und du kannst jederzeit wieder austreten. Dein Newsletter läuft ganz normal weiter.',
       'Kennst du jemanden, der auch gern spart? Dann leite diese Mail einfach weiter.',
       'Viele Grüße, dein Team von perldeals',
     ],
     'button' => ['WhatsApp-Kanal folgen', 'https://whatsapp.com/channel/0029VbDtsloHgZWfmyoCPe2q'],
     'send_after' => '2026-12-28 16:00'],
];
