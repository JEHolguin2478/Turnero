<?php
declare(strict_types=1);

// Punto de entrada único del API: /Turnero/api/<ruta>
// .htaccess envía todas las peticiones aquí con ?route=<ruta>.
// Las rutas de turnos usan la sede que el equipo envía en el encabezado X-Sede.

require __DIR__ . '/src/Http.php';
require __DIR__ . '/src/Db.php';
require __DIR__ . '/src/Auth.php';
require __DIR__ . '/src/Turnos.php';
require __DIR__ . '/src/Usuarios.php';

use Turnero\ApiError;
use Turnero\Auth;
use Turnero\Db;
use Turnero\Http;
use Turnero\Turnos;
use Turnero\Usuarios;

$config = require __DIR__ . '/config.php';
date_default_timezone_set($config['timezone']);
Db::configure($config);
Http::sendHeaders();

const PERSONAL = ['admin', 'operador'];
const ADMIN = ['admin'];

// Verifican la sesión y el rol antes que la sede, para responder primero 401/403.
// Auth::user() lanza un error si no hay permiso; si vuelve, el valor siempre es verdadero.
$sesion = fn (?array $roles = null): bool => (bool) Auth::user($roles);
$sedeCon = function (?array $roles): array {
    Auth::user($roles);
    return Turnos::sede();
};

// [método, patrón, manejador, código de éxito]
$routes = [
    ['GET',  '#^/health$#', fn () => ['estado' => 'ok', 'base_de_datos' => Db::one('SELECT 1 AS ok') ? 'ok' : 'error']],
    ['POST', '#^/login$#',  fn () => Auth::login(Http::body(), $config)],
    ['POST', '#^/logout$#', fn () => Auth::logout(), 204],
    ['GET',  '#^/me$#',     fn () => Auth::publicUser(Auth::user())],
    ['POST', '#^/me/password$#', fn () => Usuarios::cambiarPropia(Auth::user(), Http::body(), $config)],

    // Turnos: la sede llega en el encabezado X-Sede
    ['GET',  '#^/sedes$#',     fn () => $sesion() ? Turnos::sedes() : null],
    ['GET',  '#^/catalogos$#', fn () => Turnos::catalogos($sedeCon(null))],
    ['GET',  '#^/pantalla$#',  fn () => Turnos::pantalla($sedeCon(null))],
    ['GET',  '#^/turnos$#',    fn () => Turnos::delDia($sedeCon(PERSONAL))],
    ['POST', '#^/turnos$#',    fn () => Turnos::registrar(Auth::user(PERSONAL), $sedeCon(PERSONAL), Http::body()), 201],
    ['POST', '#^/turnos/(\d+)/repetir$#',   fn ($id) => Turnos::repetir($sedeCon(PERSONAL), (int) $id)],
    ['POST', '#^/turnos/(\d+)/finalizar$#', fn ($id) => Turnos::finalizar($sedeCon(PERSONAL), (int) $id, Http::body())],
    ['POST', '#^/turnos/(\d+)/cancelar$#',  fn ($id) => Turnos::cancelar($sedeCon(PERSONAL), (int) $id)],
    ['POST', '#^/consultorios/(\d+)/llamar-siguiente$#', fn ($id) => Turnos::llamarSiguiente(Auth::user(PERSONAL), $sedeCon(PERSONAL), (int) $id)],

    // Solo administrador
    ['GET',  '#^/dashboard$#', fn () => $sesion(ADMIN) ? Turnos::dashboard() : null],
    ['GET',  '#^/reportes$#', fn () => $sesion(ADMIN) ? Turnos::reporte(isset($_GET['fecha']) ? (string) $_GET['fecha'] : null) : null],
    ['GET',  '#^/usuarios$#', fn () => $sesion(ADMIN) ? Usuarios::listar() : null],
    ['POST', '#^/usuarios$#', fn () => $sesion(ADMIN) ? Usuarios::crear(Http::body(), $config) : null, 201],
    ['POST', '#^/usuarios/(\d+)$#', fn ($id) => Usuarios::actualizar(Auth::user(ADMIN), (int) $id, Http::body())],
    ['POST', '#^/usuarios/(\d+)/password$#', fn ($id) => $sesion(ADMIN) ? Usuarios::restablecerPassword((int) $id, Http::body(), $config) : null],
];

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$path = '/' . trim((string) ($_GET['route'] ?? ''), '/');

try {
    $pathExists = false;
    foreach ($routes as $route) {
        [$routeMethod, $pattern, $handler] = $route;
        if (!preg_match($pattern, $path, $matches)) {
            continue;
        }
        $pathExists = true;
        if ($routeMethod !== $method) {
            continue;
        }
        $result = $handler(...array_slice($matches, 1));
        Http::json($route[3] ?? 200, $result);
    }
    throw $pathExists ? new ApiError(405, 'Método no permitido.') : new ApiError(404, 'Ruta no encontrada.');
} catch (ApiError $error) {
    Http::json($error->status, ['detail' => $error->getMessage()]);
} catch (\PDOException $error) {
    error_log('[turnero] ' . $error->getMessage());
    Http::json(503, ['detail' => 'No se pudo usar la base de datos SQLite. Revisa que la carpeta data/ exista y se pueda escribir.']);
} catch (\Throwable $error) {
    error_log('[turnero] ' . $error);
    Http::json(500, ['detail' => 'Error interno del servidor.']);
}
