# Turnero Ocupacional de Zonamedica IPS

El Turnero Ocupacional organiza la recepción y el llamado de pacientes de Zonamedica IPS. El panel, el lector de cédula y el televisor usan una API central. Los turnos y las sesiones se separan en el servidor por sede: Norte, 68, Cota, Américas y Soledad. La cédula se valida en el navegador, pero no se envía ni se guarda en la API.

La presentación del proyecto y su objetivo académico están en [proyecto.html](proyecto.html). La explicación del ACA, el flujo de SQLite, los pasos para tomar evidencias y el guion para el video están en [ACA_ENTREGA.md](ACA_ENTREGA.md).

## Probar en este computador

Requiere Python 3.12 o posterior.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m api.manage init
python -m api.manage add-user --site sede-norte --username operador
python -m uvicorn api.app:app --host 127.0.0.1 --port 8000
```

Abre `http://localhost:8000/proyecto.html` para presentar el sistema, `http://localhost:8000/` para el panel y `http://localhost:8000/lector.html` para registrar turnos. Accede con la sede y el usuario creados. Para probar otra sede, crea un usuario asociado a ella. Para que la tableta y el televisor de la red local se conecten, ejecuta Uvicorn con `--host 0.0.0.0` y abre desde ellos la dirección IP del computador servidor.

La base de datos local se crea en `data/turnero.sqlite3`. La contraseña se solicita de forma oculta y se almacena como hash; no se guarda en el repositorio. Usa al menos 12 caracteres. Para crear más cuentas por sede, repite `add-user`.

## Publicar para las cinco sedes

El archivo `render.yaml` permite desplegar un servicio Docker en Render con almacenamiento persistente para SQLite y HTTPS proporcionado por la plataforma. Importa este repositorio en Render y crea el servicio desde el Blueprint. El plan configurado es **Starter** porque la base de datos requiere un disco persistente.

Después del despliegue:

1. En la consola/shell del servicio, ejecuta `python -m api.manage init`.
2. Crea una cuenta para cada sede, por ejemplo:
   - `python -m api.manage add-user --site sede-norte --username operador-norte`
   - `python -m api.manage add-user --site sede-68 --username operador-68`
   - `python -m api.manage add-user --site sede-cota --username operador-cota`
   - `python -m api.manage add-user --site sede-americas --username operador-americas`
   - `python -m api.manage add-user --site sede-soledad --username operador-soledad`
3. La aplicación queda disponible en la URL HTTPS del servicio. Usa esa misma dirección en los computadores, lectores y televisores de todas las sedes, e inicia sesión en cada uno con las credenciales de su sede.

Mantén el disco persistente conectado al servicio y configura copias de seguridad. No publiques la aplicación sin HTTPS ni compartas una cuenta entre sedes. Las sesiones vencen después de 12 horas; cada dispositivo conserva su sesión solo en esa pestaña del navegador.

## API

- `GET /api/sites`: lista las sedes disponibles para el inicio de sesión.
- `POST /api/login`: inicia una sesión de una cuenta asociada a una sola sede.
- `GET /api/state`: consulta la fila y el historial de la sede autenticada.
- `POST /api/patients`: agrega un paciente y asigna el siguiente turno atómicamente.
- `POST /api/calls/next`: llama al siguiente turno de esa sede.
- `POST /api/calls/repeat`: repite el llamado actual de esa sede.
- `POST /api/logout`: revoca la sesión.
- `GET /api/health`: estado de salud para la plataforma de despliegue.

Las operaciones que leen o modifican turnos requieren un token Bearer. La sede se obtiene de la sesión validada en el servidor; no se acepta una sede elegida por el cliente para consultar datos.
