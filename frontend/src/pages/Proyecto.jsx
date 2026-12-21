import { Link } from "react-router-dom";

const OBJETIVOS = [
  "Registrar el nombre, el servicio y el consultorio del paciente mediante un formulario validado.",
  "Guardar cada turno como un registro en SQLite, con su sede, su estado y sus horas.",
  "Llamar a los pacientes por consultorio y anunciarlos en el televisor con voz.",
];

const FLUJO = [
  ["Recepción", "Registra al paciente → INSERT en turnos (estado: espera)."],
  ["Consultorio", "Llama al siguiente → UPDATE a llamado; al terminar, atendido o ausente."],
  ["Televisor", "Consulta los llamados en curso → SELECT con el nombre abreviado."],
  ["Reportes", "Agrupa los turnos del día → tiempos de espera y de atención."],
];

const COMPONENTES = [
  ["Campo de texto", "Nombre completo del paciente"],
  ["Campo numérico", "Cédula (solo se valida el formato)"],
  ["Lista desplegable", "Servicio, consultorio y sede"],
  ["Campo de contraseña", "Inicio de sesión y cambio de contraseña"],
  ["Botones de acción", "Asignar turno, llamar, repetir, atendido, ausente"],
  ["Selector de fecha", "Consulta de reportes"],
  ["Listas y tablas", "Sala de espera, finalizados y reportes"],
  ["Mensajes", "Confirmación del turno y errores"],
];

const INSERCION = `INSERT INTO turnos (sede_id, fecha, numero, paciente_nombre,
                    servicio_id, consultorio_id, estado, creado_en, registrado_por)
VALUES (?, ?, ?, ?, ?, ?, 'espera', ?, ?)`;

const CONSULTA = `SELECT t.numero, t.paciente_nombre, t.estado, c.nombre AS consultorio
FROM turnos t JOIN consultorios c ON c.id = t.consultorio_id
WHERE t.sede_id = ? AND t.fecha = ?
ORDER BY t.id`;

export default function Proyecto({ publico = false }) {
  return (
    <div className={publico ? "min-h-screen bg-slate-50 px-4 py-8" : ""}>
      <div className="mx-auto max-w-5xl space-y-6">
        {publico && (
          <div className="flex items-center justify-between">
            <img src="./zonamedica-logo.png?v=2" alt="Zonamedica IPS" className="h-10 w-auto" />
            <Link to="/login" className="btn-primario">Ingresar</Link>
          </div>
        )}

        <section className="overflow-hidden rounded-3xl bg-marca-900 text-white md:grid md:grid-cols-[1.3fr_1fr]">
          <div className="p-8">
            <p className="text-sm font-semibold uppercase tracking-widest text-accion-100">Zonamedica IPS · Salud ocupacional</p>
            <h1 className="mt-2 text-4xl font-black">Turnero Ocupacional</h1>
            <p className="mt-4 text-lg text-marca-100">
              Aplicación web que organiza la recepción y el llamado de pacientes. Recepción registra a la persona, cada
              consultorio llama a sus pacientes en orden y el televisor de la sala anuncia el turno.
            </p>
            <p className="mt-4 text-sm text-marca-200">Stack: React + Tailwind CSS · PHP 8 (XAMPP) · SQLite</p>
          </div>
          <img src="./doctora-zonamedica.jpg" alt="Profesional de la salud de Zonamedica IPS" className="h-64 w-full object-cover md:h-full" />
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="tarjeta">
            <h2 className="text-lg font-bold text-marca-900">Objetivo general</h2>
            <p className="mt-2 text-slate-700">
              Desarrollar una aplicación web conectada a una base de datos SQL que registre pacientes, administre la fila
              de espera por consultorio y comunique los turnos de forma clara y diferenciada por sede.
            </p>
            <h3 className="mt-4 font-bold text-marca-900">Objetivos específicos</h3>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-700">
              {OBJETIVOS.map((o) => <li key={o}>{o}</li>)}
            </ol>
          </section>

          <section className="tarjeta">
            <h2 className="text-lg font-bold text-marca-900">Flujo de datos</h2>
            <ol className="mt-3 space-y-3">
              {FLUJO.map(([paso, detalle], i) => (
                <li key={paso} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accion-600 text-sm font-bold text-white">{i + 1}</span>
                  <p className="text-slate-700"><strong className="text-slate-900">{paso}:</strong> {detalle}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <section className="tarjeta">
          <h2 className="text-lg font-bold text-marca-900">Componentes de la interfaz</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {COMPONENTES.map(([nombre, uso]) => (
              <div key={nombre} className="rounded-xl bg-slate-50 p-3">
                <p className="font-semibold text-slate-900">{nombre}</p>
                <p className="text-sm text-slate-600">{uso}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          {[["Inserción (api/src/Turnos.php · registrar)", INSERCION], ["Consulta (api/src/Turnos.php · delDia)", CONSULTA]].map(([titulo, sql]) => (
            <section key={titulo} className="tarjeta">
              <h2 className="font-bold text-marca-900">{titulo}</h2>
              <pre className="mt-3 overflow-x-auto rounded-xl bg-marca-950 p-4 text-xs leading-relaxed text-marca-100"><code>{sql}</code></pre>
            </section>
          ))}
        </div>

        <section className="tarjeta">
          <h2 className="text-lg font-bold text-marca-900">Diseño y privacidad</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            {[["bg-white ring-1 ring-slate-200", "Blanco · superficies"], ["bg-marca-700", "Azul · información y llamados"], ["bg-accion-600", "Verde · acciones"]].map(([color, texto]) => (
              <div key={texto} className="flex items-center gap-2">
                <span className={`h-8 w-8 rounded-lg ${color}`} />
                <span className="text-sm text-slate-700">{texto}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-slate-700">
            Los valores se envían a la base de datos con parámetros (<code>?</code>), nunca concatenados al SQL. La cédula no
            se guarda y el televisor muestra solo el nombre abreviado (Ley 1581 de 2012). Cada equipo trabaja con la sede que elige y el administrador controla los usuarios desde la aplicación.
          </p>
        </section>
      </div>
    </div>
  );
}
