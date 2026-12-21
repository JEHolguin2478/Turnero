<?php
declare(strict_types=1);

namespace Turnero;

use PDO;

final class Db
{
    // 3: usuarios.sede_id y un usuario de recepción por sede.
    private const VERSION_ESQUEMA = 3;

    private static ?PDO $pdo = null;
    private static array $config = [];

    public static function configure(array $config): void
    {
        self::$config = $config;
    }

    public static function pdo(): PDO
    {
        if (self::$pdo === null) {
            $archivo = self::$config['database'];
            $carpeta = dirname($archivo);
            if (!is_dir($carpeta)) {
                mkdir($carpeta, 0770, true);
            }
            self::$pdo = new PDO('sqlite:' . $archivo, null, null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_TIMEOUT => 10, // espera hasta 10 s si otro equipo está escribiendo
            ]);
            self::$pdo->exec('PRAGMA foreign_keys = ON');
            self::$pdo->exec('PRAGMA journal_mode = WAL');
            self::$pdo->exec('PRAGMA busy_timeout = 10000');
            self::inicializar();
        }
        return self::$pdo;
    }

    /** Crea las tablas, los datos iniciales y los usuarios la primera vez. */
    private static function inicializar(): void
    {
        $pdo = self::$pdo;
        $version = (int) $pdo->query('PRAGMA user_version')->fetchColumn();
        if ($version >= self::VERSION_ESQUEMA) {
            return;
        }
        // Antes de cambiar una base que ya tiene datos, se guarda una copia junto al archivo.
        $archivo = self::$config['database'];
        if ($version > 0 && is_file($archivo)) {
            $pdo->exec("PRAGMA wal_checkpoint(TRUNCATE)");
            @copy($archivo, $archivo . '.antes-v' . self::VERSION_ESQUEMA . '-' . date('Ymd-His') . '.bak');
        }
        $pdo->exec('BEGIN IMMEDIATE');
        try {
            // Otro proceso pudo inicializar mientras esperábamos el bloqueo.
            if ((int) $pdo->query('PRAGMA user_version')->fetchColumn() < self::VERSION_ESQUEMA) {
                $pdo->exec((string) file_get_contents(__DIR__ . '/../../database/schema.sql'));
                if ((int) $pdo->query('SELECT COUNT(*) FROM usuarios')->fetchColumn() === 0) {
                    $hash = password_hash(self::$config['password_inicial'], PASSWORD_BCRYPT, Auth::PASSWORD_OPTIONS);
                    $insert = $pdo->prepare(
                        'INSERT INTO usuarios (usuario, nombre, password_hash, rol, password_inicial, creado_en)
                         VALUES (?, ?, ?, ?, 1, ?)'
                    );
                    foreach (self::$config['usuarios_iniciales'] as $u) {
                        $insert->execute([$u['usuario'], $u['nombre'], $hash, $u['rol'], self::ahora()]);
                    }
                }
                self::migrarSedesDeUsuarios($pdo);
                $pdo->exec('PRAGMA user_version = ' . self::VERSION_ESQUEMA);
            }
            $pdo->exec('COMMIT');
        } catch (\Throwable $error) {
            $pdo->exec('ROLLBACK');
            throw $error;
        }
    }

    /**
     * Versión 3: agrega usuarios.sede_id a bases antiguas y crea un usuario de recepción por sede
     * (recepcion.norte, recepcion.68, …) con la contraseña inicial. No toca usuarios que ya existan.
     */
    private static function migrarSedesDeUsuarios(PDO $pdo): void
    {
        $columnas = $pdo->query('PRAGMA table_info(usuarios)')->fetchAll(PDO::FETCH_COLUMN, 1);
        if (!in_array('sede_id', $columnas, true)) {
            $pdo->exec('ALTER TABLE usuarios ADD COLUMN sede_id TEXT REFERENCES sedes(id)');
        }
        $hash = password_hash(self::$config['password_inicial'], PASSWORD_BCRYPT, Auth::PASSWORD_OPTIONS);
        $insert = $pdo->prepare(
            "INSERT OR IGNORE INTO usuarios (usuario, nombre, password_hash, rol, sede_id, password_inicial, creado_en)
             VALUES (?, ?, ?, 'operador', ?, 1, ?)"
        );
        foreach ($pdo->query('SELECT id, nombre FROM sedes WHERE activa = 1 ORDER BY nombre')->fetchAll() as $sede) {
            $corto = preg_replace('/^sede-/', '', $sede['id']);
            $insert->execute(["recepcion.$corto", "Recepción {$sede['nombre']}", $hash, $sede['id'], self::ahora()]);
        }
    }

    /** Fecha de hoy en Colombia: 'AAAA-MM-DD'. */
    public static function hoy(): string
    {
        return date('Y-m-d');
    }

    /** Fecha y hora en Colombia, desplazada opcionalmente en segundos: 'AAAA-MM-DD HH:MM:SS'. */
    public static function ahora(int $desplazamiento = 0): string
    {
        return date('Y-m-d H:i:s', time() + $desplazamiento);
    }

    /** Ejecuta una consulta con parámetros (nunca concatenando valores al SQL). */
    public static function run(string $sql, array $params = []): \PDOStatement
    {
        $statement = self::pdo()->prepare($sql);
        $statement->execute($params);
        return $statement;
    }

    public static function one(string $sql, array $params = []): ?array
    {
        $row = self::run($sql, $params)->fetch();
        return $row === false ? null : $row;
    }

    public static function all(string $sql, array $params = []): array
    {
        return self::run($sql, $params)->fetchAll();
    }

    /**
     * Transacción de escritura. BEGIN IMMEDIATE toma el bloqueo de escritura desde el inicio,
     * así dos equipos nunca leen y escriben el mismo dato al mismo tiempo.
     */
    public static function transaction(callable $work): mixed
    {
        $pdo = self::pdo();
        $pdo->exec('BEGIN IMMEDIATE');
        try {
            $result = $work();
            $pdo->exec('COMMIT');
            return $result;
        } catch (\Throwable $error) {
            $pdo->exec('ROLLBACK');
            throw $error;
        }
    }
}
