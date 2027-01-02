<?php
// Catering leads. Set RECIPIENT before launch. While it is blank, the form tells visitors to call instead.
const RECIPIENT = '';                       // e.g. 'info@littlesorrento.com'
const SENDER    = '';                       // an address on this domain, e.g. 'website@littlesorrento.com'

$json = strpos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;
function done(int $code, string $err, bool $json): void {
    http_response_code($code);
    if ($json) { header('Content-Type: application/json'); echo json_encode(['ok' => $err === '', 'error' => $err]); }
    elseif ($err === '') { header('Location: thank-you.html', true, 303); }
    else { header('Content-Type: text/plain; charset=utf-8'); echo $err . ' Please call 914-736-6767.'; }
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') done(405, 'Use the form to send a request.', $json);
if (!empty($_POST['company_site'])) done(200, '', $json); // bot trap
$f = [];
foreach (['name', 'phone', 'email', 'event_date', 'guests', 'service', 'notes'] as $k) {
    $v = is_string($_POST[$k] ?? null) ? trim($_POST[$k]) : '';
    if ($k !== 'notes') $v = preg_replace('/[\r\n]+/', ' ', $v);
    $f[$k] = substr($v, 0, $k === 'notes' ? 3000 : 200);
}
if ($f['name'] === '') done(422, 'Please add your name.', $json);
if (strlen(preg_replace('/\D/', '', $f['phone'])) < 10) done(422, 'Please add a phone number with area code.', $json);
if (!filter_var($f['email'], FILTER_VALIDATE_EMAIL)) done(422, 'Please check the email address.', $json);
if (RECIPIENT === '' || SENDER === '') done(503, 'Online requests are not switched on yet.', $json);
$body = '';
foreach ($f as $k => $v) $body .= ucfirst(str_replace('_', ' ', $k)) . ': ' . ($v === '' ? '(not given)' : $v) . "\n";
$ok = mail(RECIPIENT, 'Catering request from ' . $f['name'], $body,
    ['From' => SENDER, 'Reply-To' => $f['email'], 'Content-Type' => 'text/plain; charset=utf-8']);
done($ok ? 200 : 500, $ok ? '' : 'Your request did not send.', $json);
