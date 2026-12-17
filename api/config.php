<?php
// ============================================================
//  config.php — showcase/api/config.php
// ============================================================

if (basename(__FILE__) === basename($_SERVER['SCRIPT_FILENAME'] ?? '')) {
    http_response_code(403);
    exit('Access denied.');
}

(static function () {
    $path = __DIR__ . '/.env';
    if (!file_exists($path)) {
        return;
    }
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return;
    }
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) {
            continue;
        }
        $parts = explode('=', $line, 2);
        if (count($parts) === 2) {
            $name  = trim($parts[0]);
            $value = trim(trim($parts[1]), "\"'");
            if ($name !== '') {
                putenv("{$name}={$value}");
                $_ENV[$name] = $value;
            }
        }
    }
})();

function env(string $key, string $default = ''): string {
    return (string)($_ENV[$key] ?? getenv($key) ?: $default);
}

define('DB_HOST', env('DB_HOST', '127.0.0.1'));
define('DB_PORT', env('DB_PORT', '5432'));
define('DB_NAME', env('DB_NAME', 'liwadDatabase'));
define('DB_USER', env('DB_USER', 'postgres'));
define('DB_PASS', env('DB_PASS', ''));
define('JWT_SECRET', env('JWT_SECRET', ''));

function respond(int $code, mixed $data): never {
    if (ob_get_level() > 0) ob_clean();
    http_response_code($code);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

if (empty(DB_PASS) || strlen(JWT_SECRET) < 16) {
    respond(500, ['error' => 'Server configuration error: check api/.env (DB_PASS and JWT_SECRET required).']);
}

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'pgsql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME;
        try {
            $pdo = new PDO($dsn, DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
                PDO::ATTR_TIMEOUT            => 5,
            ]);
            $pdo->exec('SET search_path TO showcase, public');
        } catch (PDOException $e) {
            error_log('[SHOWCASE DB ERROR] ' . $e->getMessage());
            respond(500, ['error' => 'Database connection failed.']);
        }
    }
    return $pdo;
}

function base64UrlEncode(string $data): string {
    return str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($data));
}

function base64UrlDecode(string $data): string {
    $remainder = strlen($data) % 4;
    if ($remainder) {
        $data .= str_repeat('=', 4 - $remainder);
    }
    return base64_decode(str_replace(['-', '_'], ['+', '/'], $data)) ?: '';
}

function generateJWT(array $payload, int $ttlSeconds = 28800): string {
    $header = ['typ' => 'JWT', 'alg' => 'HS256'];
    $payload['iat'] = time();
    $payload['exp'] = time() + $ttlSeconds;

    $b64Header  = base64UrlEncode((string)json_encode($header));
    $b64Payload = base64UrlEncode((string)json_encode($payload));
    $signature  = hash_hmac('sha256', "$b64Header.$b64Payload", JWT_SECRET, true);

    return "$b64Header.$b64Payload." . base64UrlEncode($signature);
}

function verifyJWT(string $token): ?array {
    $parts = explode('.', $token);
    if (count($parts) !== 3) return null;

    [$h, $p, $s] = $parts;
    $header = json_decode(base64UrlDecode($h), true);
    if (!is_array($header) || ($header['alg'] ?? '') !== 'HS256') return null;

    $expected = hash_hmac('sha256', "$h.$p", JWT_SECRET, true);
    if (!hash_equals($expected, base64UrlDecode($s))) return null;

    $payload = json_decode(base64UrlDecode($p), true);
    if (!is_array($payload) || ($payload['exp'] ?? 0) < time()) return null;

    return $payload;
}

function requireAuth(): array {
    $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (empty($auth) && function_exists('getallheaders')) {
        $headers = getallheaders();
        $auth = $headers['Authorization'] ?? $headers['authorization'] ?? '';
    }

    if (!preg_match('/Bearer\s+(\S+)/i', $auth, $matches)) {
        respond(401, ['error' => 'Authentication required.']);
    }

    $user = verifyJWT($matches[1]);
    if (!$user) {
        respond(401, ['error' => 'Session expired or invalid. Please sign in again.']);
    }

    return $user;
}