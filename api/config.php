<?php
// Configuración del API.

return [
    // Archivo SQLite. Se crea solo, con tablas, datos iniciales y usuarios, la primera vez que se usa.
    'database' => getenv('TURNERO_DATABASE') ?: __DIR__ . '/../data/turnero.sqlite',

    // Usuarios que se crean automáticamente cuando la base está vacía.
    // Todos empiezan con 'password_inicial'; la aplicación recuerda cambiarla.
    'password_inicial' => 'Zonamedica2026',
    'usuarios_iniciales' => [
        ['usuario' => 'admin',       'nombre' => 'Administrador',  'rol' => 'admin'],
        ['usuario' => 'recepcion',   'nombre' => 'Recepción',      'rol' => 'operador'],
        ['usuario' => 'consultorio', 'nombre' => 'Consultorio',    'rol' => 'operador'],
        ['usuario' => 'televisor',   'nombre' => 'Televisor sala', 'rol' => 'pantalla'],
    ],

    'timezone' => 'America/Bogota',
    'session_hours' => 12,
    'login_max_failures' => 5,
    'login_window_minutes' => 15,
    'password_min_length' => 10,
];
