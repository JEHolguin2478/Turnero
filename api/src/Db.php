<?php
declare(strict_types=1);

namespace Turnero;

use PDO;

final class Db
{
    private const VERSION_ESQUEMA = 2;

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
        if ((int) $pdo->query('PRAGMA user_version')->fetchColumn() >= self::VERSION_ESQUEMA) {
            return;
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
                $pdo->exec('PRAGMA user_version = ' . self::VERSION_ESQUEMA);
            }
            $pdo->exec('COMMIT');
        } catch (\Throwable $error) {
            $pdo->exec('ROLLBACK');
            throw $error;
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
