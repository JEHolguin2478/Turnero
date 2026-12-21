# Turnero Ocupacional · Zonamedica IPS (v2)

Aplicación web para registrar pacientes, administrar la fila de espera por consultorio y anunciar los turnos en el televisor de la sala.

- **Backend:** PHP 8 sin frameworks, en `api/`, servido por Apache de XAMPP.
- **Base de datos:** SQLite, en el archivo `data/turnero.sqlite`. Se crea sola la primera vez que se usa. No requiere MySQL.
- **Frontend:** React + Tailwind CSS en `frontend/`, compilado en `app/`.
- **Versión anterior** (Python + SQLite): `old/`, solo como referencia.

## Cómo entrar

1. Enciende **Apache** en el panel de XAMPP. MySQL no hace falta.
2. Abre **http://localhost/Turnero/**.
3. Entra con uno de los usuarios que ya vienen creados:

| Usuario | Contraseña inicial | Rol | Qué puede hacer |
|---|---|---|---|
| `admin` | `Zonamedica2026` | Administrador | **Todo**: recepción, consultorio, televisor, reportes y usuarios |
| `recepcion` | `Zonamedica2026` | Operador | Recepción, consultorio y televisor |
| `consultorio` | `Zonamedica2026` | Operador | Recepción, consultorio y televisor |
| `televisor` | `Zonamedica2026` | Pantalla | Solo el televisor |

Mientras un usuario tenga la contraseña inicial, la aplicación muestra un aviso para cambiarla en **Mi cuenta** (clic en tu nombre, arriba a la derecha). Cámbiala antes de usar el sistema con pacientes reales: esta contraseña está escrita en este archivo.

## Sedes

El inicio de sesión no pide sede y los usuarios no pertenecen a ninguna. Cada equipo elige en la barra superior la sede en la que está trabajando, y el navegador la recuerda. Así, el televisor de Cota queda siempre en Cota, aunque use el mismo usuario que el de Norte. En **Reportes**, el administrador puede ver una sede o todas juntas.

## Control de usuarios

Todo se hace desde la aplicación, con el usuario `admin`, en el menú **Usuarios**:

- **Crear un usuario:** usuario para entrar, nombre visible, rol y contraseña inicial. Al entrar por primera vez verá el aviso para cambiarla.
- **Editar:** cambiar el nombre o el rol.
- **Desactivar o activar:** un usuario desactivado no puede entrar y sus sesiones abiertas se cierran de inmediato. No se borra, para conservar el historial de los turnos que registró.
- **Asignar contraseña nueva:** cuando alguien olvidó la suya. Se cierran sus sesiones abiertas.
- **Mi cuenta:** cada usuario puede cambiar su propia contraseña. Debe tener mínimo 10 caracteres.

Protecciones:

- El administrador no puede quitarse su propio rol ni desactivarse.
- Siempre debe quedar al menos un administrador activo.
- Después de 5 intentos fallidos, el inicio de sesión de ese usuario se bloquea 15 minutos.

**Si nadie puede entrar como administrador**, ejecuta en PowerShell:

```powershell
cd C:\xampp\htdocs\Turnero
php scripts/restablecer-admin.php
```

El usuario `admin` vuelve a quedar activo, con la contraseña inicial.

Los usuarios iniciales y su contraseña se definen en `api/config.php`. Solo se crean cuando la base está vacía.

## Cómo funciona

```
Recepción                 Consultorio                          Televisor
─────────                 ───────────                          ─────────
Registra paciente   →     Ve la fila de SU consultorio
L-007 (espera)            "Llamar siguiente"  → llamado   →    "L-007 · Laura G. → 04 · Laboratorio, 2.º piso" + voz
                          "Repetir llamado"               →    vuelve a anunciar
                          "Atendido"          → atendido
                          "No se presentó"    → ausente
Cancelar (si espera) → cancelado
```

- **Numeración:** el número usa el prefijo del servicio (O = ocupacional, L = laboratorio, V = vacunación, etc.) y se reinicia cada día en cada sede. No se borra nada: cada día se filtra por `fecha`.
- **Un turno por consultorio:** el consultorio no puede llamar a otro paciente hasta finalizar el actual.
- **Cédula:** se valida solo en el navegador; no se envía ni se guarda.

## Base de datos

- **Archivo:** `data/turnero.sqlite`. Apache bloquea su descarga desde el navegador.
- **Ver el contenido:** usa [DB Browser for SQLite](https://sqlitebrowser.org/) o la extensión *SQLite Viewer* de VS Code.
- **Copia de seguridad:** copia el archivo con Apache detenido, o en cualquier momento con:
  ```powershell
  php -r "(new PDO('sqlite:data/turnero.sqlite'))->exec(\"VACUUM INTO 'data/respaldo.sqlite'\");"
  ```
- **Empezar de cero:** detén Apache, borra `data/turnero.sqlite` (y los archivos `-wal` y `-shm`, si existen) y vuelve a encenderlo. Se pierden todos los turnos y usuarios.

## Estructura

```
api/                     Backend PHP
  index.php              Enrutador: /api/<ruta>
  config.php             Archivo de la base, usuarios iniciales y reglas de contraseña
  src/Db.php             Conexión SQLite y creación automática de la base
  src/Auth.php           Inicio de sesión, sesiones y límite de intentos fallidos
  src/Usuarios.php       Administración de usuarios y cambio de contraseña
  src/Turnos.php         Registrar, llamar, repetir, finalizar, cancelar, pantalla y reportes
database/schema.sql      Tablas y datos iniciales (sedes, servicios, consultorios)
data/                    Archivo SQLite (no se publica)
scripts/                 restablecer-admin.php
frontend/                Código fuente React + Tailwind
app/                     Frontend compilado (npm run build)
old/                     Versión anterior
```

## Compilar el frontend

Solo hace falta después de cambiar algo en `frontend/`. Requiere Node.js 20 o superior.

```powershell
cd frontend
npm install
npm run build   # genera app/
npm run dev     # modo desarrollo en http://localhost:5173
```
