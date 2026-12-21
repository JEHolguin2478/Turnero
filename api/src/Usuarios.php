<?php
declare(strict_types=1);

namespace Turnero;

/** Administración de usuarios (rol admin) y cambio de la contraseña propia. */
final class Usuarios
{
    public static function listar(): array
    {
        return array_map(self::formatear(...), Db::all(
            'SELECT u.id, u.usuario, u.nombre, u.rol, u.activo, u.password_inicial, u.creado_en,
                    (SELECT MAX(s.creado_en) FROM sesiones s WHERE s.usuario_id = u.id) AS ultimo_ingreso
             FROM usuarios u ORDER BY u.activo DESC, u.rol, u.nombre'
        ));
    }

    public static function crear(array $body, array $config): array
    {
        $usuario = self::validarUsuario($body);
        $nombre = Http::text($body, 'nombre', 'El nombre', 2, 100);
        $rol = self::validarRol($body);
        $password = self::validarPassword($body, 'password', $config);

        if (Db::one('SELECT id FROM usuarios WHERE usuario = ?', [$usuario]) !== null) {
            throw new ApiError(409, "Ya existe un usuario llamado '$usuario'.");
        }
        Db::run(
            'INSERT INTO usuarios (usuario, nombre, password_hash, rol, password_inicial, creado_en) VALUES (?, ?, ?, ?, 1, ?)',
            [$usuario, $nombre, Auth::hash($password), $rol, Db::ahora()]
        );
        return self::buscar((int) Db::pdo()->lastInsertId());
    }

    /** Cambia nombre, rol o estado (activo/inactivo) de un usuario. */
    public static function actualizar(array $admin, int $id, array $body): array
    {
        $actual = self::buscar($id);
        $nombre = array_key_exists('nombre', $body) ? Http::text($body, 'nombre', 'El nombre', 2, 100) : $actual['nombre'];
        $rol = array_key_exists('rol', $body) ? self::validarRol($body) : $actual['rol'];
        $activo = array_key_exists('activo', $body) ? (bool) $body['activo'] : $actual['activo'];

        if ($id === (int) $admin['id'] && ($rol !== 'admin' || !$activo)) {
            throw new ApiError(409, 'No puedes quitarte el rol de administrador ni desactivar tu propio usuario.');
        }

        return Db::transaction(function () use ($id, $nombre, $rol, $activo): array {
            Db::run('UPDATE usuarios SET nombre = ?, rol = ?, activo = ? WHERE id = ?', [$nombre, $rol, $activo ? 1 : 0, $id]);
            if ((int) Db::one("SELECT COUNT(*) AS n FROM usuarios WHERE rol = 'admin' AND activo = 1")['n'] === 0) {
                throw new ApiError(409, 'Debe quedar al menos un administrador activo.');
            }
            if (!$activo) {
                Db::run('DELETE FROM sesiones WHERE usuario_id = ?', [$id]); // lo saca de todos los equipos
            }
            return self::buscar($id);
        });
    }

    /** El administrador asigna una contraseña nueva; el usuario verá el aviso de cambiarla. */
    public static function restablecerPassword(int $id, array $body, array $config): array
    {
        self::buscar($id);
        $password = self::validarPassword($body, 'password', $config);
        Db::run('UPDATE usuarios SET password_hash = ?, password_inicial = 1 WHERE id = ?', [Auth::hash($password), $id]);
        Db::run('DELETE FROM sesiones WHERE usuario_id = ?', [$id]);
        return self::buscar($id);
    }

    /** Cualquier usuario cambia su propia contraseña conociendo la actual. */
    public static function cambiarPropia(array $user, array $body, array $config): array
    {
        $actual = $body['actual'] ?? '';
        $hash = Db::one('SELECT password_hash FROM usuarios WHERE id = ?', [$user['id']])['password_hash'];
        if (!is_string($actual) || !password_verify($actual, $hash)) {
            throw new ApiError(422, 'La contraseña actual no es correcta.');
        }
        $nueva = self::validarPassword($body, 'nueva', $config);
        if ($nueva === $actual) {
            throw new ApiError(422, 'La contraseña nueva debe ser distinta de la actual.');
        }
        Db::run('UPDATE usuarios SET password_hash = ?, password_inicial = 0 WHERE id = ?', [Auth::hash($nueva), $user['id']]);
        // Cierra las demás sesiones de este usuario; conserva la actual.
        Db::run('DELETE FROM sesiones WHERE usuario_id = ? AND token_hash <> ?', [$user['id'], hash('sha256', (string) Http::bearerToken())]);
        return Auth::publicUser(Db::one('SELECT id, usuario, nombre, rol, password_inicial FROM usuarios WHERE id = ?', [$user['id']]));
    }

    // ---------------------------------------------------------------------

    private static function buscar(int $id): array
    {
        $row = Db::one(
            'SELECT id, usuario, nombre, rol, activo, password_inicial, creado_en, NULL AS ultimo_ingreso FROM usuarios WHERE id = ?',
            [$id]
        );
        if ($row === null) {
            throw new ApiError(404, 'El usuario no existe.');
        }
        return self::formatear($row);
    }

    private static function formatear(array $row): array
    {
        $row['id'] = (int) $row['id'];
        $row['activo'] = (bool) $row['activo'];
        $row['password_inicial'] = (bool) $row['password_inicial'];
        return $row;
    }

    private static function validarUsuario(array $body): string
    {
        $usuario = mb_strtolower(Http::text($body, 'usuario', 'El usuario', 3, 40));
        if (!preg_match('/^[a-z0-9._-]+$/', $usuario)) {
            throw new ApiError(422, 'El usuario solo puede tener letras minúsculas sin tilde, números, punto, guion o guion bajo.');
        }
        return $usuario;
    }

    private static function validarRol(array $body): string
    {
        $rol = $body['rol'] ?? '';
        if (!in_array($rol, Auth::ROLES, true)) {
            throw new ApiError(422, 'El rol debe ser admin, operador o pantalla.');
        }
        return $rol;
    }

    private static function validarPassword(array $body, string $campo, array $config): string
    {
        $password = $body[$campo] ?? '';
        $minimo = $config['password_min_length'];
        if (!is_string($password) || mb_strlen($password) < $minimo || strlen($password) > 200) {
            throw new ApiError(422, "La contraseña debe tener al menos $minimo caracteres.");
        }
        return $password;
    }
}
