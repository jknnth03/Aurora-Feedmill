<?php

/**
 * Aurora Helper: answers questions about Aurora Feedmill with Claude.
 *
 * The browser never sees the API key. It lives with the SDK outside
 * public_html, in ~/aurora-ai (see server/aurora-ai/README.md):
 *   ~/aurora-ai/config.php       returns ['api_key' => ..., 'api_base' => ...]
 *   ~/aurora-ai/vendor/          composer install of anthropic-ai/sdk
 *   ~/aurora-ai/usage/           per-user question counts (rate limit)
 *
 * Only logged-in Feedmill users can ask: the Bearer token is checked
 * against the Feedmill API before anything is sent to Claude.
 */

declare(strict_types=1);

use Anthropic\Client;
use Anthropic\Core\Exceptions\APIConnectionException;
use Anthropic\Core\Exceptions\APIStatusException;
use Anthropic\Core\Exceptions\RateLimitException;

const MODEL = 'claude-opus-5-5';
const MAX_QUESTION = 500;
const MAX_HISTORY = 12;
const MAX_HISTORY_TEXT = 2000;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply(int $status, array $body): never
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    reply(405, ['error' => 'Use POST.']);
}

// ── Setup: config and SDK live outside public_html ───────────────────
$aiHome = getenv('AURORA_AI_HOME') ?: dirname(__DIR__, 3) . '/aurora-ai';
$configFile = $aiHome . '/config.php';
$autoload = $aiHome . '/vendor/autoload.php';

if (!is_file($configFile) || !is_file($autoload)) {
    reply(503, ['error' => 'The AI helper is not set up yet.']);
}

$config = require $configFile;
$apiKey = (string) ($config['api_key'] ?? '');
$apiBase = rtrim((string) ($config['api_base'] ?? ''), '/');
$perHour = (int) ($config['per_hour'] ?? 20);
$perDay = (int) ($config['per_day'] ?? 60);

if ($apiKey === '' || $apiBase === '') {
    reply(503, ['error' => 'The AI helper is not set up yet.']);
}

require $autoload;

// ── Input ────────────────────────────────────────────────────────────
$input = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($input)) {
    reply(400, ['error' => 'Invalid request.']);
}

$question = trim((string) ($input['question'] ?? ''));
if ($question === '' || mb_strlen($question) > MAX_QUESTION) {
    reply(400, ['error' => 'Please type a question of up to ' . MAX_QUESTION . ' characters.']);
}

$history = [];
foreach (array_slice((array) ($input['history'] ?? []), -MAX_HISTORY) as $turn) {
    $role = $turn['role'] ?? '';
    $text = trim((string) ($turn['text'] ?? ''));
    if (!in_array($role, ['user', 'assistant'], true) || $text === '') {
        continue;
    }
    $history[] = ['role' => $role, 'content' => mb_substr($text, 0, MAX_HISTORY_TEXT)];
}
// The conversation has to start with the user.
while ($history && $history[0]['role'] !== 'user') {
    array_shift($history);
}

// ── Login check against the Feedmill API ─────────────────────────────
// Sent in a custom header: some Apache/PHP setups drop Authorization.
$auth = $_SERVER['HTTP_X_AURORA_TOKEN'] ?? '';
if (!preg_match('/^Bearer\s+(\S{10,500})$/', $auth, $m)) {
    reply(401, ['error' => 'Please log in again.']);
}
$token = $m[1];

// Any route behind the login works; this one also gives the user's
// approval counts, which the AI can use to answer "how many are waiting?".
$ch = curl_init($apiBase . '/api/approvals/status-count');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 15,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $token, 'Accept: application/json'],
]);
$countsBody = curl_exec($ch);
$authStatus = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);

if ($authStatus === 401 || $authStatus === 403) {
    reply(401, ['error' => 'Please log in again.']);
}
if ($authStatus !== 200) {
    reply(502, ['error' => 'Could not check your login. Please try again.']);
}

// ── Rate limit per user ──────────────────────────────────────────────
$usageDir = $aiHome . '/usage';
if (!is_dir($usageDir)) {
    @mkdir($usageDir, 0700, true);
}
$usageFile = $usageDir . '/' . hash('sha256', $token) . '.json';
$fh = fopen($usageFile, 'c+');
if ($fh === false) {
    reply(503, ['error' => 'The AI helper is not set up yet.']);
}
flock($fh, LOCK_EX);
$now = time();
$stamps = json_decode((string) stream_get_contents($fh), true) ?: [];
$stamps = array_values(array_filter($stamps, fn ($t) => is_int($t) && $t > $now - 86400));
$lastHour = count(array_filter($stamps, fn ($t) => $t > $now - 3600));
if ($lastHour >= $perHour || count($stamps) >= $perDay) {
    flock($fh, LOCK_UN);
    fclose($fh);
    reply(429, ['error' => 'Question limit reached. Please try again later.']);
}
$stamps[] = $now;
ftruncate($fh, 0);
rewind($fh);
fwrite($fh, json_encode($stamps));
flock($fh, LOCK_UN);
fclose($fh);

// ── Prompt ───────────────────────────────────────────────────────────
$guide = json_decode((string) @file_get_contents(__DIR__ . '/guide.json'), true) ?: [];
$guideText = ($guide['about'] ?? '') . "\n\n";
foreach ($guide['faqs'] ?? [] as $faq) {
    $guideText .= 'Q: ' . $faq['q'] . "\nA: " . $faq['a'] . "\n\n";
}

$system = <<<TXT
You are Aurora Helper, the help assistant inside Aurora Feedmill, a web system used by feed mill staff. You answer questions about how to use the system.

How to answer:
- Answer in the language the user writes in: English, Tagalog or Taglish.
- Keep answers short: a few sentences, or a short numbered list for steps.
- Write plain text only. No markdown, no headings, no bold, no tables.
- Base your answers on the guide below. When the guide doesn't cover a question, say you're not sure and suggest asking their system admin. Never invent pages, buttons or features.
- You can't see or change any data, and you can't do anything in the system for the user. You only explain.
- Questions unrelated to Aurora Feedmill: say briefly that you can only help with Aurora Feedmill.

Guide to Aurora Feedmill:

{$guideText}
TXT;

$counts = is_string($countsBody) ? mb_substr($countsBody, 0, 1500) : '';
$messages = $history;
$messages[] = [
    'role' => 'user',
    'content' => "Live approval counts for this user, from the Feedmill API (JSON): {$counts}\n\nQuestion: {$question}",
];

// ── Ask Claude ───────────────────────────────────────────────────────
try {
    $client = new Client(
        apiKey: $apiKey,
        requestOptions: [
            'transporter' => new GuzzleHttp\Client(['timeout' => 60.0]),
            'maxRetries' => 2,
        ],
    );

    $message = $client->beta->messages->create(
        maxTokens: 2048,
        model: MODEL,
        system: [
            ['type' => 'text', 'text' => $system, 'cacheControl' => ['type' => 'ephemeral']],
        ],
        messages: $messages,
        // Short help answers don't need deep reasoning.
        outputConfig: ['effort' => 'low'],
        // If the model declines for policy reasons, the API retries on its
        // default fallback model inside the same call.
        fallbacks: 'default',
        betas: ['server-side-fallback-2026-07-01'],
    );
} catch (RateLimitException $e) {
    reply(503, ['error' => 'The AI helper is busy. Please try again in a minute.']);
} catch (APIStatusException $e) {
    error_log('Aurora Helper: Claude API error: ' . $e->getMessage());
    reply(502, ['error' => 'The AI helper had a problem. Please try again later.']);
} catch (APIConnectionException $e) {
    error_log('Aurora Helper: cannot reach Claude: ' . $e->getMessage());
    reply(502, ['error' => 'The AI helper had a problem. Please try again later.']);
}

if ($message->stopReason === 'refusal') {
    reply(200, ['answer' => "Sorry, I can't help with that. I can answer questions about using Aurora Feedmill."]);
}

$answer = '';
foreach ($message->content as $block) {
    if ($block->type === 'text') {
        $answer .= $block->text;
    }
}
$answer = trim($answer);

if ($answer === '') {
    reply(502, ['error' => 'The AI helper had a problem. Please try again later.']);
}
if ($message->stopReason === 'max_tokens') {
    $answer .= "\n\n(The answer was cut short. Please ask a more specific question.)";
}

reply(200, ['answer' => $answer]);
