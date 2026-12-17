<?php
// ============================================================
//  index.php — LIWAD Systems Showcase API (PostgreSQL)
// ============================================================

ob_start();

error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

register_shutdown_function(function () {
    $err = error_get_last();
    if ($err && in_array($err['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
        error_log("[SHOWCASE FATAL] {$err['message']} in {$err['file']} line {$err['line']}");
        if (ob_get_level() > 0) ob_clean();
        http_response_code(500);
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode(['error' => 'Internal server error.']);
    }
});

set_exception_handler(function (Throwable $e) {
    error_log("[SHOWCASE EXCEPTION] {$e->getMessage()} in {$e->getFile()} line {$e->getLine()}");
    if (ob_get_level() > 0) ob_clean();
    http_response_code(500);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode(['error' => 'Internal server error.']);
    exit;
});

require_once __DIR__ . '/config.php';

// ── CORS ────────────────────────────────────────────────────
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$frontendUrl = env('FRONTEND_URL', '');
$isAllowedOrigin = !empty($origin) && (
    ($frontendUrl !== '' && strcasecmp($origin, rtrim($frontendUrl, '/')) === 0) ||
    preg_match('#^https?://(localhost|127\.0\.0\.1|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$#i', $origin) ||
    preg_match('#^https?://([a-z0-9-]+\.)?limaywaterdistrict\.gov\.ph(:\d+)?$#i', $origin)
);

if ($isAllowedOrigin) {
    header("Access-Control-Allow-Origin: $origin");
    header('Access-Control-Allow-Credentials: true');
    header('Vary: Origin');
}

header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    header('Access-Control-Max-Age: 86400');
    http_response_code(204);
    exit;
}

// ── Router Normalization ────────────────────────────────────
$method = $_SERVER['REQUEST_METHOD'];
$rawUri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/';
$uri    = preg_replace('#^.*/api#', '', $rawUri);
$uri    = preg_replace('#/{2,}#', '/', (string)$uri);
$uri    = rtrim((string)$uri, '/');
if ($uri === '') $uri = '/';

$rawInput = file_get_contents('php://input');
$body     = is_string($rawInput) && $rawInput !== '' ? (json_decode($rawInput, true) ?? []) : [];
if (!is_array($body)) $body = [];

// ============================================================
//  PUBLIC READ ROUTES
// ============================================================

if ($method === 'GET' && $uri === '/projects') {
    $rows = db()->query("SELECT data FROM showcase.projects ORDER BY sort_order ASC, slug ASC")->fetchAll();
    $projects = array_values(array_filter(array_map(
        fn($r) => is_string($r['data']) ? json_decode($r['data'], true) : $r['data'],
        $rows
    )));
    respond(200, ['projects' => $projects]);
}

if ($method === 'GET' && $uri === '/site-settings') {
    $row = db()->query("SELECT data FROM showcase.site_settings WHERE id = 'main' LIMIT 1")->fetch();
    $site = $row ? (is_string($row['data']) ? json_decode($row['data'], true) : $row['data']) : null;
    respond(200, ['site' => $site]);
}

if ($method === 'GET' && $uri === '/auth/status') {
    $count = (int)db()->query("SELECT COUNT(*) FROM showcase.users")->fetchColumn();
    respond(200, ['needsSetup' => $count === 0]);
}

// ============================================================
//  AUTHENTICATION ROUTES (Username or Email)
// ============================================================

if ($method === 'POST' && $uri === '/auth/setup') {
    $username = trim((string)($body['username'] ?? ''));
    $email    = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');

    if ($username === '' && $email === '') {
        respond(400, ['error' => 'Username or email is required.']);
    }

    // If only username is supplied, create a placeholder email so NOT NULL constraints pass
    if ($email === '') {
        $cleanUser = preg_replace('/[^a-z0-9._-]+/i', '', $username) ?: 'admin';
        $email = strtolower($cleanUser) . '@showcase.local';
    }

    if ($username === '') {
        $username = explode('@', $email)[0];
    }

    if (strlen($password) < 8) {
        respond(400, ['error' => 'Password must be at least 8 characters long.']);
    }

    $pdo = db();
    $pdo->beginTransaction();
    try {
        $pdo->exec('LOCK TABLE showcase.users IN EXCLUSIVE MODE');
        $count = (int)$pdo->query("SELECT COUNT(*) FROM showcase.users")->fetchColumn();
        if ($count > 0) {
            $pdo->rollBack();
            respond(403, ['error' => 'Admin account already exists. Please sign in.']);
        }

        $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
        $stmt = $pdo->prepare("
            INSERT INTO showcase.users (username, email, password_hash, role)
            VALUES (?, ?, ?, 'Admin')
            RETURNING id, username, email, role
        ");
        $stmt->execute([$username, $email, $hash]);
        $user = $stmt->fetch();
        $pdo->commit();

        $token = generateJWT([
            'id'       => (int)$user['id'],
            'username' => $user['username'],
            'email'    => $user['email'],
            'role'     => $user['role'],
        ]);

        respond(201, ['token' => $token, 'user' => $user]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('[SHOWCASE SETUP ERROR] ' . $e->getMessage());
        respond(500, ['error' => 'Could not create admin account.']);
    }
}

if ($method === 'POST' && $uri === '/auth/login') {
    $identifier = trim((string)($body['identifier'] ?? $body['username'] ?? $body['email'] ?? ''));
    $password   = (string)($body['password'] ?? '');

    if ($identifier === '' || $password === '') {
        respond(400, ['error' => 'Username/email and password are required.']);
    }

    usleep(150000);

    $stmt = db()->prepare("
        SELECT id, username, email, role, password_hash
        FROM showcase.users
        WHERE LOWER(email) = LOWER(?) OR LOWER(COALESCE(username, '')) = LOWER(?)
        LIMIT 1
    ");
    $stmt->execute([$identifier, $identifier]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        respond(401, ['error' => 'Invalid username or password.']);
    }

    $payload = [
        'id'       => (int)$user['id'],
        'username' => $user['username'] ?? $identifier,
        'email'    => $user['email'],
        'role'     => $user['role'],
    ];
    $token = generateJWT($payload, 28800);

    respond(200, ['token' => $token, 'user' => $payload]);
}

if ($method === 'GET' && $uri === '/auth/me') {
    $user = requireAuth();
    respond(200, [
        'user' => [
            'id'       => (int)$user['id'],
            'username' => $user['username'] ?? '',
            'email'    => $user['email'] ?? '',
            'role'     => $user['role'],
        ],
    ]);
}

// ============================================================
//  PROTECTED ADMIN ROUTES
// ============================================================

if (($method === 'POST' || $method === 'PUT') && $uri === '/projects') {
    requireAuth();

    $slug      = trim((string)($body['slug'] ?? ''));
    $sortOrder = (int)($body['sort_order'] ?? 1);
    $status    = trim((string)($body['status'] ?? 'development'));
    $data      = $body['data'] ?? null;

    if ($slug === '' || !is_array($data)) {
        respond(400, ['error' => 'Valid project slug and data payload are required.']);
    }

    $stmt = db()->prepare("
        INSERT INTO showcase.projects (slug, sort_order, status, data, updated_at)
        VALUES (?, ?, ?, ?::jsonb, NOW())
        ON CONFLICT (slug) DO UPDATE SET
            sort_order = EXCLUDED.sort_order,
            status     = EXCLUDED.status,
            data       = EXCLUDED.data,
            updated_at = NOW()
    ");
    $stmt->execute([
        $slug,
        $sortOrder,
        $status,
        json_encode($data, JSON_UNESCAPED_UNICODE),
    ]);

    respond(200, ['ok' => true, 'slug' => $slug]);
}

if ($method === 'DELETE' && preg_match('#^/projects/([a-z0-9-]+)$#i', $uri, $m)) {
    requireAuth();
    $slug = $m[1];
    db()->prepare("DELETE FROM showcase.projects WHERE slug = ?")->execute([$slug]);
    respond(200, ['ok' => true]);
}

if (($method === 'POST' || $method === 'PUT') && $uri === '/site-settings') {
    requireAuth();
    $data = $body['data'] ?? null;
    if (!is_array($data)) {
        respond(400, ['error' => 'Valid site settings payload is required.']);
    }

    $stmt = db()->prepare("
        INSERT INTO showcase.site_settings (id, data, updated_at)
        VALUES ('main', ?::jsonb, NOW())
        ON CONFLICT (id) DO UPDATE SET
            data       = EXCLUDED.data,
            updated_at = NOW()
    ");
    $stmt->execute([json_encode($data, JSON_UNESCAPED_UNICODE)]);
    respond(200, ['ok' => true]);
}

if ($method === 'POST' && $uri === '/projects/seed') {
    requireAuth();
    $projects = $body['projects'] ?? null;
    $site     = $body['site'] ?? null;

    if (!is_array($projects)) {
        respond(400, ['error' => 'Projects array is required.']);
    }

    $pdo = db();
    $pdo->beginTransaction();
    try {
        $pStmt = $pdo->prepare("
            INSERT INTO showcase.projects (slug, sort_order, status, data, updated_at)
            VALUES (?, ?, ?, ?::jsonb, NOW())
            ON CONFLICT (slug) DO UPDATE SET
                sort_order = EXCLUDED.sort_order,
                status     = EXCLUDED.status,
                data       = EXCLUDED.data,
                updated_at = NOW()
        ");

        foreach ($projects as $p) {
            if (!is_array($p) || empty($p['slug'])) continue;
            $pStmt->execute([
                (string)$p['slug'],
                (int)($p['order'] ?? 1),
                (string)($p['status'] ?? 'development'),
                json_encode($p, JSON_UNESCAPED_UNICODE),
            ]);
        }

        if (is_array($site)) {
            $sStmt = $pdo->prepare("
                INSERT INTO showcase.site_settings (id, data, updated_at)
                VALUES ('main', ?::jsonb, NOW())
                ON CONFLICT (id) DO UPDATE SET
                    data       = EXCLUDED.data,
                    updated_at = NOW()
            ");
            $sStmt->execute([json_encode($site, JSON_UNESCAPED_UNICODE)]);
        }

        $pdo->commit();
        respond(200, ['ok' => true, 'count' => count($projects)]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('[SHOWCASE SEED ERROR] ' . $e->getMessage());
        respond(500, ['error' => 'Seed failed.']);
    }
}

if ($method === 'POST' && $uri === '/upload') {
    requireAuth();

    if (empty($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
        respond(400, ['error' => 'No valid image uploaded.']);
    }

    $file = $_FILES['file'];
    if ($file['size'] > 10 * 1024 * 1024) {
        respond(400, ['error' => 'Image exceeds 10 MB limit.']);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime  = $finfo->file($file['tmp_name']) ?: '';
    $extMap = [
        'image/webp'    => 'webp',
        'image/png'     => 'png',
        'image/jpeg'    => 'jpg',
        'image/gif'     => 'gif',
        'image/svg+xml' => 'svg',
    ];
    if (!isset($extMap[$mime])) {
        respond(400, ['error' => 'Unsupported image type. Use WebP, PNG, or JPG.']);
    }

    $rawSlug = (string)($_POST['slug'] ?? 'general');
    $slug    = trim((string)preg_replace('/[^a-z0-9-]+/', '-', strtolower($rawSlug)), '-') ?: 'general';

    $rawName  = pathinfo((string)$file['name'], PATHINFO_FILENAME);
    $baseName = trim((string)preg_replace('/[^a-z0-9-]+/', '-', strtolower($rawName)), '-') ?: 'screen';
    $filename = time() . '-' . bin2hex(random_bytes(3)) . '-' . $baseName . '.' . $extMap[$mime];

    $uploadDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . $slug;
    if (!is_dir($uploadDir) && !mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
        respond(500, ['error' => 'Could not create uploads directory on server.']);
    }

    $dest = $uploadDir . DIRECTORY_SEPARATOR . $filename;
    if (!move_uploaded_file($file['tmp_name'], $dest)) {
        respond(500, ['error' => 'Failed to save uploaded image.']);
    }

    respond(200, ['path' => "/uploads/{$slug}/{$filename}"]);
}

respond(404, ['error' => 'Endpoint not found.']);