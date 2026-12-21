-- Turnero Ocupacional · Zonamedica IPS
-- Esquema SQLite. El API lo crea solo la primera vez que se usa (archivo data/turnero.sqlite).
-- Las fechas se guardan como texto 'AAAA-MM-DD HH:MM:SS' en hora de Colombia (las calcula PHP).

CREATE TABLE IF NOT EXISTS sedes (
  id      TEXT    PRIMARY KEY,
  nombre  TEXT    NOT NULL UNIQUE,
  activa  INTEGER NOT NULL DEFAULT 1
);

-- sede_id: sede a la que pertenece el usuario. Con sede, solo ve y opera esa sede (el API lo exige).
-- Sin sede (NULL): puede trabajar en cualquier sede; es el caso del administrador.
CREATE TABLE IF NOT EXISTS usuarios (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario           TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  nombre            TEXT    NOT NULL,
  password_hash     TEXT    NOT NULL,
  rol               TEXT    NOT NULL DEFAULT 'operador' CHECK (rol IN ('admin', 'operador', 'pantalla')),
  sede_id           TEXT    REFERENCES sedes(id),
  activo            INTEGER NOT NULL DEFAULT 1,
  password_inicial  INTEGER NOT NULL DEFAULT 0,   -- 1 = todavía usa la contraseña que le asignaron
  creado_en         TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS sesiones (
  token_hash  TEXT    PRIMARY KEY,
  usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira_en   TEXT    NOT NULL,
  creado_en   TEXT    NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sesiones_expira ON sesiones (expira_en);

CREATE TABLE IF NOT EXISTS intentos_login (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ip         TEXT NOT NULL,
  usuario    TEXT NOT NULL,
  creado_en  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_intentos ON intentos_login (ip, usuario, creado_en);

CREATE TABLE IF NOT EXISTS servicios (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre   TEXT    NOT NULL UNIQUE,
  prefijo  TEXT    NOT NULL,
  activo   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS consultorios (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  sede_id  TEXT    NOT NULL REFERENCES sedes(id),
  nombre   TEXT    NOT NULL,
  piso     TEXT    NOT NULL,
  activo   INTEGER NOT NULL DEFAULT 1,
  UNIQUE (sede_id, nombre)
);

-- Consecutivo diario por sede y prefijo: la numeración vuelve a empezar cada día sin borrar datos.
CREATE TABLE IF NOT EXISTS contadores (
  sede_id  TEXT    NOT NULL,
  fecha    TEXT    NOT NULL,
  prefijo  TEXT    NOT NULL,
  ultimo   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (sede_id, fecha, prefijo)
);

CREATE TABLE IF NOT EXISTS turnos (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  sede_id            TEXT    NOT NULL REFERENCES sedes(id),
  fecha              TEXT    NOT NULL,
  numero             TEXT    NOT NULL,
  paciente_nombre    TEXT    NOT NULL,
  servicio_id        INTEGER NOT NULL REFERENCES servicios(id),
  consultorio_id     INTEGER NOT NULL REFERENCES consultorios(id),
  estado             TEXT    NOT NULL DEFAULT 'espera'
                     CHECK (estado IN ('espera', 'llamado', 'atendido', 'ausente', 'cancelado')),
  llamadas           INTEGER NOT NULL DEFAULT 0,
  creado_en          TEXT    NOT NULL,
  llamado_en         TEXT,
  ultimo_llamado_en  TEXT,
  finalizado_en      TEXT,
  registrado_por     INTEGER NOT NULL REFERENCES usuarios(id),
  llamado_por        INTEGER REFERENCES usuarios(id),
  UNIQUE (sede_id, fecha, numero)
);
CREATE INDEX IF NOT EXISTS idx_turnos_fila ON turnos (sede_id, fecha, consultorio_id, estado);

-- Datos iniciales -----------------------------------------------------------

INSERT OR IGNORE INTO sedes (id, nombre) VALUES
  ('sede-norte',    'Sede Norte'),
  ('sede-68',       'Sede 68'),
  ('sede-cota',     'Sede Cota'),
  ('sede-americas', 'Sede Américas'),
  ('sede-soledad',  'Sede Soledad');

INSERT OR IGNORE INTO servicios (nombre, prefijo) VALUES
  ('Examen de ingreso',                  'O'),
  ('Examen periódico',                   'O'),
  ('Examen de retiro o egreso',          'O'),
  ('Reintegro o post-incapacidad',       'O'),
  ('Cambio de ocupación',                'O'),
  ('Evaluación para trabajo en alturas', 'O'),
  ('Manipulación de alimentos',          'O'),
  ('Consulta médica general',            'M'),
  ('Laboratorio clínico',                'L'),
  ('Optometría',                         'P'),
  ('Audiometría',                        'A'),
  ('Espirometría',                       'E'),
  ('Vacunación',                         'V'),
  ('Entrega de resultados',              'R'),
  ('Otra solicitud',                     'G');

INSERT OR IGNORE INTO consultorios (sede_id, nombre, piso)
SELECT s.id, c.column1, c.column2
FROM sedes s
CROSS JOIN (VALUES
  ('Recepción',             '1.er piso'),
  ('02 · Consulta',         '1.er piso'),
  ('03 · Medicina general', '1.er piso'),
  ('04 · Laboratorio',      '2.º piso'),
  ('05 · Vacunación',       '2.º piso')
) c;
