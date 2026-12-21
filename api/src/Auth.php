<?php
declare(strict_types=1);

namespace Turnero;

final class Auth
{
    public const PASSWORD_OPTIONS = ['cost' => 12];
    public const ROLES = ['admin', 'operador', 'pantalla'];
    /** Hash ficticio: si el usuario no existe se verifica igual, para no revelar qué usuarios existen. */
    private const DUMMY_HASH = '$2y$12$BMR.QY34HOmwrAJsHihZxuiK3JAxjJPCFfMLESyKT./gk2m21NyDO';

    private static ?array $current = null;

    public static function login(array $body, array $config): array
    {
        $usuario = Http::text($body, 'usuario', 'El usuario', 1, 80);
        $password = $body['password'] ?? '';
        if (!is_string($password) || $password === '' || strlen($password) > 200) {
            throw new ApiError(422, 'Escribe la contraseña.');
        }

        $ip = Http::clientIp();
        $clave = mb_strtolower($usuario);
        $fallos = (int) Db::one(
            'SELECT COUNT(*) AS total FROM intentos_login WHERE ip = ? AND usuario = ? AND creado_en > ?',
            [$ip, $clave, Db::ahora(-60 * $config['login_window_minutes'])]
        )['total'];
        if ($fallos >= $config['login_max_failures']) {
            throw new ApiError(429, "Demasiados intentos fallidos. Espera {$config['login_window_minutes']} minutos e inténtalo de nuevo.");
        }

        $row = Db::one(
            'SELECT id, usuario, nombre, rol, sede_id, password_inicial, password_hash FROM usuarios WHERE usuario = ? AND activo = 1',
            [$usuario]
        );
        $valido = password_verify($password, $row['password_hash'] ?? self::DUMMY_HASH) && $row !== null;
        if (!$valido) {
            Db::run('INSERT INTO intentos_login (ip, usuario, creado_en) VALUES (?, ?, ?)', [$ip, $clave, Db::ahora()]);
            throw new ApiError(401, 'Usuario o contraseña incorrectos.');
        }

        // Limpieza: intentos de este usuario, sesiones vencidas e intentos antiguos.
        Db::run('DELETE FROM intentos_login WHERE (ip = ? AND usuario = ?) OR creado_en < ?', [$ip, $clave, Db::ahora(-86400)]);
        Db::run('DELETE FROM sesiones WHERE expira_en < ?', [Db::ahora()]);

        $token = bin2hex(random_bytes(32));
        Db::run(
            'INSERT INTO sesiones (token_hash, usuario_id, expira_en, creado_en) VALUES (?, ?, ?, ?)',
            [hash('sha256', $token), $row['id'], Db::ahora(3600 * $config['session_hours']), Db::ahora()]
        );

        return ['token' => $token, 'usuario' => self::publicUser($row)];
    }

    public static function logout(): void
    {
        $token = Http::bearerToken();
        if ($token !== null) {
            Db::run('DELETE FROM sesiones WHERE token_hash = ?', [hash('sha256', $token)]);
        }
    }

    /** Usuario de la sesión actual. Si se indican roles, exige uno de ellos. */
    public static function user(?array $roles = null): array
    {
        if (self::$current === null) {
            $token = Http::bearerToken();
            if ($token === null) {
                throw new ApiError(401, 'Inicia sesión para continuar.');
            }
            $row = Db::one(
                'SELECT u.id, u.usuario, u.nombre, u.rol, u.sede_id, u.password_inicial
                 FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
                 WHERE s.token_hash = ? AND s.expira_en > ? AND u.activo = 1',
                [hash('sha256', $token), Db::ahora()]
            );
            if ($row === null) {
                throw new ApiError(401, 'La sesión venció. Inicia sesión nuevamente.');
            }
            self::$current = $row;
        }
        if ($roles !== null && !in_array(self::$current['rol'], $roles, true)) {
            throw new ApiError(403, 'Tu usuario no tiene permiso para esta acción.');
        }
        return self::$current;
    }

    public static function publicUser(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'usuario' => $row['usuario'],
            'nombre' => $row['nombre'],
            'rol' => $row['rol'],
            // Sede fija del usuario (null = puede elegir cualquiera).
            'sede_id' => $row['sede_id'] ?? null,
            'password_inicial' => (bool) $row['password_inicial'],
        ];
    }

    public static function hash(string $password): string
    {
        return password_hash($password, PASSWORD_BCRYPT, self::PASSWORD_OPTIONS);
    }
}
