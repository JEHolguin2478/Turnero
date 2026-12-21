# Entrega ACA — Turnero Ocupacional

## 1. Empresa e idea de negocio

**Empresa seleccionada:** Zonamedica IPS, prestadora de servicios de salud ocupacional y atención médica.

**Idea:** El Turnero Ocupacional es una aplicación web para organizar la recepción y el llamado de pacientes. El personal registra a la persona, el servicio que necesita y su destino. El sistema asigna un turno, lo incorpora a la fila de la sede y permite consultarlo en el panel y en la pantalla de televisor.

## 2. Nombre

**Turnero Ocupacional**: nombre del sistema que conecta a pacientes, recepción y equipo de atención de Zonamedica IPS.

## 3. Propósito y objetivos

**Objetivo general:** desarrollar una aplicación web conectada a SQLite que permita registrar pacientes y sus servicios, consultar la fila de espera y comunicar los turnos de forma clara, organizada y diferenciada por sede.

**Objetivos específicos:**

1. Registrar el nombre, servicio solicitado, consultorio y piso mediante un formulario validado.
2. Guardar y consultar el estado del turnero en SQLite, manteniendo separada la información de cada sede.
3. Asignar turnos consecutivos, llamar al siguiente paciente y mostrar el llamado en el panel y el televisor.

## 4. Diseño de la aplicación

- **Colores:** blanco para superficies y formularios; azul para información y llamados; verde para acciones y confirmaciones.
- **Tipografía:** familias del sistema, con jerarquía clara y texto legible.
- **Formas:** paneles con bordes suaves, campos amplios, tarjetas y botones de acción.
- **Imágenes:** fotografías locales del equipo de salud de Zonamedica IPS.
- **Vistas:** presentación del proyecto, panel de atención, formulario de entrega de turno y vista de televisor.
- **Adaptabilidad:** la interfaz ajusta columnas y navegación para computador, tableta y móvil.

## 5. Componentes GUI

La aplicación tiene más de los seis controles solicitados:

| Componente | Ejemplo | Uso |
|---|---|---|
| Campo de texto | Nombre completo | Ingresar el nombre del paciente |
| Campo numérico/de texto | Número de cédula | Validar formato en el navegador; no se guarda |
| Lista desplegable | Servicio | Elegir el examen o servicio solicitado |
| Lista desplegable | Consultorio o recepción | Seleccionar el destino |
| Lista desplegable | Piso | Indicar a dónde dirigirse |
| Botón de envío | Asignar turno y agregar a la fila | Registrar el turno |
| Botón de acción | Llamar siguiente | Pasar el siguiente turno a atención |
| Botón de acción | Repetir llamado | Repetir el turno actual |
| Campo de contraseña | Acceso al turnero | Autenticar al operador de una sede |
| Lista y mensajes | Sala de espera, historial y confirmación | Consultar la información y el resultado |

## 6. Base de datos y operaciones

**Motor:** SQLite. **Archivo local:** `data/turnero.sqlite3`.

El API en `api/app.py` inicializa las tablas `sites`, `users`, `sessions` y `site_state`. `site_state` tiene un registro por sede y guarda el estado actual del turnero en la columna `state_json`. El endpoint `POST /api/patients` agrega el paciente a la fila y persiste el nuevo estado con un `INSERT ... ON CONFLICT DO UPDATE`. El endpoint `GET /api/state` consulta ese registro con `SELECT`; el cliente actualiza la fila y el panel con la respuesta.

Las operaciones que modifican turnos requieren una sesión válida. La sede se determina a partir de dicha sesión, no de un valor libre del formulario. El número de cédula solo se valida por formato en `lector.html`: no se transmite ni se persiste.

### Fragmento de inserción

```python
state = get_state(connection, user["site_id"])
patient = {
    "name": name,
    "ticket": f"A-{number:03d}",
    "module": module,
    "floor": floor,
}
state["queue"].append(patient)
state["nextNumber"] = number + 1
save_state(connection, user["site_id"], state)
```

### Fragmento de consulta

```python
row = connection.execute(
    "SELECT state_json FROM site_state WHERE site_id = ?",
    (site_id,),
).fetchone()
return json.loads(row["state_json"])
```

Los valores se envían a SQLite mediante parámetros (`?`), no concatenándolos al SQL. La pantalla de presentación `/proyecto.html` también muestra el flujo y estos fragmentos de código.

## 7. Cómo ejecutar y demostrar

En Windows PowerShell, desde la carpeta del proyecto:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m api.manage init
python -m api.manage add-user --site sede-norte --username operador-norte
python -m uvicorn api.app:app --host 127.0.0.1 --port 8000
```

El comando `add-user` solicita dos veces una contraseña de mínimo 12 caracteres y no la muestra mientras se escribe. Para probar otras sedes, crear sus usuarios con los identificadores `sede-68`, `sede-cota`, `sede-americas` y `sede-soledad`. Abre `http://localhost:8000/proyecto.html` para la presentación, `http://localhost:8000/lector.html` para registrar un turno y `http://localhost:8000/` para el panel. Inicia sesión con la sede y el usuario que se creó.

Para comprobar la persistencia, registra un turno de prueba con datos ficticios. El turno debe aparecer en la fila; luego consulta `data/turnero.sqlite3` con un visor SQLite y revisa `site_state`. Evita usar datos personales reales al grabar o tomar evidencias.

## 8. Pantallazos para adjuntar

Guardar capturas propias en una carpeta `evidencias` (por ejemplo, con `Windows + Shift + S`) y adjuntarlas a la entrega:

1. `01-presentacion.png`: `http://localhost:8000/proyecto.html`, mostrando propósito, objetivos, GUI y paleta.
2. `02-formulario.png`: `http://localhost:8000/lector.html`, con el formulario y sus campos visibles; no mostrar números reales de cédula.
3. `03-registro.png`: lector después de registrar un paciente ficticio, mostrando la confirmación y el turno asignado.
4. `04-consulta-panel.png`: panel mostrando ese turno en la fila de espera.
5. `05-televisor.png`: vista de televisor mostrando los llamados.
6. `06-insercion-sqlite.png`: VS Code con `api/app.py` en `add_patient` y `save_state`.
7. `07-consulta-sqlite.png`: VS Code con `api/app.py` en `get_state` y `read_state`.
8. `08-base-datos.png`: visor SQLite en `site_state` después de la prueba, sin exponer sesiones o credenciales.

Para mostrar el código, abrir cada archivo indicado en VS Code, aumentar el tamaño del texto hasta que se lea y capturar por secciones. Una captura no debe intentar incluir un archivo extenso completo si el texto queda ilegible.

## 9. Guion del video explicativo

Duración sugerida: 2–3 minutos.

1. Presentar el Turnero Ocupacional, Zonamedica IPS, el objetivo general y la paleta.
2. Abrir la vista Proyecto ACA y señalar los componentes GUI y el flujo de datos.
3. Abrir el formulario, iniciar sesión con una cuenta de prueba y registrar un paciente ficticio con servicio, consultorio y piso.
4. Mostrar la confirmación, el número asignado y la consulta de la fila en el panel.
5. Llamar al siguiente turno y mostrar el resultado en el panel o en el televisor.
6. Abrir la base `data/turnero.sqlite3` en el visor SQLite y localizar `site_state`.
7. En VS Code, mostrar `api/app.py`: `add_patient`, `save_state`, `get_state` y `read_state`.
8. Cerrar indicando que cada sede consulta su propio estado y que la cédula no se almacena.

## Correspondencia con los requisitos

| Requisito | Evidencia en el proyecto |
|---|---|
| Empresa, propósito y objetivos | `proyecto.html` y esta entrega |
| Nombre asociado a la idea | Turnero Ocupacional para Zonamedica IPS |
| Diseño y contenido | Paleta, tipografía, tarjetas e imágenes documentadas en la presentación |
| Mínimo seis componentes GUI | Formulario, selector, botones, campos y listas de las vistas |
| Formulario de registro | `lector.html` y el formulario del panel en `index.html` |
| Base de datos SQL/NoSQL | SQLite inicializada por `api/app.py` |
| Insertar y consultar, visible en GUI | `POST /api/patients`, `GET /api/state`, panel y televisor |
| Capturas y explicación | Pasos 8 y referencias de código |
| Video de demostración | Guion del paso 9 |
