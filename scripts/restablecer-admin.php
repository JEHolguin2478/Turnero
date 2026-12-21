<?php
declare(strict_types=1);

// Recuperación de acceso: deja el usuario "admin" activo, con rol admin y la contraseña inicial de config.php.
// Úsalo solo si nadie puede entrar como administrador.
// Uso: php scripts/restablecer-admin.php

if (PHP_SAPI !== 'cli') {
    exit("Este script solo se ejecuta desde la consola.\n");
}

require __DIR__ . '/../api/src/Http.php';
require __DIR__ . '/../api/src/Db.php';
require __DIR__ . '/../api/src/Auth.php';

use Turnero\Auth;
use Turnero\Db;

$config = require __DIR__ . '/../api/config.php';
date_default_timezone_set($config['timezone']);
Db::configure($config);

$hash = Auth::hash($config['password_inicial']);
if (Db::one("SELECT id FROM usuarios WHERE usuario = 'admin'") === null) {
    Db::run(
        "INSERT INTO usuarios (usuario, nombre, password_hash, rol, password_inicial, creado_en) VALUES ('admin', 'Administrador', ?, 'admin', 1, ?)",
        [$hash, Db::ahora()]
    );
} else {
    Db::run("UPDATE usuarios SET password_hash = ?, rol = 'admin', activo = 1, password_inicial = 1 WHERE usuario = 'admin'", [$hash]);
}
Db::run("DELETE FROM intentos_login WHERE usuario = 'admin'");

echo "Listo. Entra con el usuario 'admin' y la contraseña inicial definida en api/config.php.\n";
echo "La aplicación te pedirá cambiarla.\n";
