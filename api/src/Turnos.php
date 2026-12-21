<?php
declare(strict_types=1);

namespace Turnero;

final class Turnos
{
    private const SELECT_TURNO = '
        SELECT t.id, t.sede_id, t.numero, t.paciente_nombre, t.estado, t.llamadas,
               t.creado_en, t.llamado_en, t.ultimo_llamado_en, t.finalizado_en,
               t.servicio_id, sv.nombre AS servicio,
               t.consultorio_id, c.nombre AS consultorio, c.piso
        FROM turnos t
        JOIN servicios sv ON sv.id = t.servicio_id
        JOIN consultorios c ON c.id = t.consultorio_id';

    /** Sedes que el usuario puede usar: solo la suya si tiene sede fija; todas si no. */
    public static function sedes(): array
    {
        $propia = Auth::user()['sede_id'] ?? null;
        if ($propia !== null) {
            return Db::all('SELECT id, nombre FROM sedes WHERE id = ?', [$propia]);
        }
        return Db::all('SELECT id, nombre FROM sedes WHERE activa = 1 ORDER BY nombre');
    }

    /**
     * Sede con la que se trabaja. Un usuario con sede fija SIEMPRE trabaja en la suya:
     * se ignora lo que envíe el navegador, así no puede consultar ni modificar otra sede.
     * Los demás usan la sede elegida en el equipo (encabezado X-Sede).
     */
    public static function sede(): array
    {
        $propia = Auth::user()['sede_id'] ?? null;
        if ($propia !== null) {
            $sede = Db::one('SELECT id, nombre FROM sedes WHERE id = ?', [$propia]);
            if ($sede === null) {
                throw new ApiError(403, 'La sede asignada a tu usuario ya no existe. Pide al administrador que la revise.');
            }
            return $sede;
        }
        $id = Http::sedeSolicitada();
        if ($id === '') {
            throw new ApiError(422, 'Selecciona la sede en la que estás trabajando.');
        }
        $sede = Db::one('SELECT id, nombre FROM sedes WHERE id = ? AND activa = 1', [$id]);
        if ($sede === null) {
            throw new ApiError(422, 'La sede seleccionada no existe.');
        }
        return $sede;
    }

    public static function catalogos(array $sede): array
    {
        return [
            'servicios' => array_map(self::intIds(...), Db::all(
                'SELECT id, nombre, prefijo FROM servicios WHERE activo = 1 ORDER BY id'
            )),
            'consultorios' => array_map(self::intIds(...), Db::all(
                'SELECT id, nombre, piso FROM consultorios WHERE sede_id = ? AND activo = 1 ORDER BY nombre',
                [$sede['id']]
            )),
        ];
    }

    /** INSERCIÓN: registra un paciente y le asigna el siguiente número del día. */
    public static function registrar(array $user, array $sede, array $body): array
    {
        $nombre = Http::text($body, 'paciente_nombre', 'El nombre del paciente', 3, 100);
        $servicioId = Http::positiveInt($body, 'servicio_id', 'el servicio');
        $consultorioId = Http::positiveInt($body, 'consultorio_id', 'el consultorio');

        $servicio = Db::one('SELECT id, prefijo FROM servicios WHERE id = ? AND activo = 1', [$servicioId]);
        if ($servicio === null) {
            throw new ApiError(422, 'El servicio seleccionado no existe.');
        }
        if (Db::one('SELECT id FROM consultorios WHERE id = ? AND sede_id = ? AND activo = 1', [$consultorioId, $sede['id']]) === null) {
            throw new ApiError(422, 'El consultorio seleccionado no pertenece a esta sede.');
        }

        $id = Db::transaction(function () use ($user, $sede, $servicio, $nombre, $servicioId, $consultorioId): int {
            $hoy = Db::hoy();
            Db::run(
                'INSERT INTO contadores (sede_id, fecha, prefijo, ultimo) VALUES (?, ?, ?, 1)
                 ON CONFLICT (sede_id, fecha, prefijo) DO UPDATE SET ultimo = ultimo + 1',
                [$sede['id'], $hoy, $servicio['prefijo']]
            );
            $consecutivo = (int) Db::one(
                'SELECT ultimo FROM contadores WHERE sede_id = ? AND fecha = ? AND prefijo = ?',
                [$sede['id'], $hoy, $servicio['prefijo']]
            )['ultimo'];
            $numero = sprintf('%s-%03d', $servicio['prefijo'], $consecutivo);

            Db::run(
                "INSERT INTO turnos (sede_id, fecha, numero, paciente_nombre, servicio_id, consultorio_id,
                                     estado, creado_en, registrado_por)
                 VALUES (?, ?, ?, ?, ?, ?, 'espera', ?, ?)",
                [$sede['id'], $hoy, $numero, $nombre, $servicioId, $consultorioId, Db::ahora(), $user['id']]
            );
            return (int) Db::pdo()->lastInsertId();
        });

        return self::buscar($sede, $id);
    }

    /** CONSULTA: todos los turnos del día de la sede. */
    public static function delDia(array $sede): array
    {
        $rows = Db::all(self::SELECT_TURNO . ' WHERE t.sede_id = ? AND t.fecha = ? ORDER BY t.id', [$sede['id'], Db::hoy()]);
        return ['fecha' => Db::hoy(), 'turnos' => array_map(self::formatear(...), $rows)];
    }

    public static function llamarSiguiente(array $user, array $sede, int $consultorioId): array
    {
        $id = Db::transaction(function () use ($user, $sede, $consultorioId): int {
            $hoy = Db::hoy();
            if (Db::one('SELECT id FROM consultorios WHERE id = ? AND sede_id = ? AND activo = 1', [$consultorioId, $sede['id']]) === null) {
                throw new ApiError(404, 'El consultorio no existe en esta sede.');
            }
            $enCurso = Db::one(
                "SELECT numero FROM turnos WHERE sede_id = ? AND fecha = ? AND consultorio_id = ? AND estado = 'llamado'",
                [$sede['id'], $hoy, $consultorioId]
            );
            if ($enCurso !== null) {
                throw new ApiError(409, "Primero finaliza el turno {$enCurso['numero']}: márcalo como atendido o como ausente.");
            }
            $siguiente = Db::one(
                "SELECT id FROM turnos WHERE sede_id = ? AND fecha = ? AND consultorio_id = ? AND estado = 'espera'
                 ORDER BY id LIMIT 1",
                [$sede['id'], $hoy, $consultorioId]
            );
            if ($siguiente === null) {
                throw new ApiError(409, 'No hay pacientes en espera para este consultorio.');
            }
            $ahora = Db::ahora();
            Db::run(
                "UPDATE turnos SET estado = 'llamado', llamadas = 1, llamado_en = ?, ultimo_llamado_en = ?, llamado_por = ?
                 WHERE id = ?",
                [$ahora, $ahora, $user['id'], $siguiente['id']]
            );
            return (int) $siguiente['id'];
        });
        return self::buscar($sede, $id);
    }

    public static function repetir(array $sede, int $id): array
    {
        self::cambiar($sede, $id, 'llamado', 'llamadas = llamadas + 1, ultimo_llamado_en = ?', [Db::ahora()],
            'Solo se puede repetir un turno que está en llamado.');
        return self::buscar($sede, $id);
    }

    public static function finalizar(array $sede, int $id, array $body): array
    {
        $resultado = $body['resultado'] ?? '';
        if (!in_array($resultado, ['atendido', 'ausente'], true)) {
            throw new ApiError(422, 'El resultado debe ser "atendido" o "ausente".');
        }
        self::cambiar($sede, $id, 'llamado', 'estado = ?, finalizado_en = ?', [$resultado, Db::ahora()],
            'Solo se puede finalizar un turno que está en llamado.');
        return self::buscar($sede, $id);
    }

    public static function cancelar(array $sede, int $id): array
    {
        self::cambiar($sede, $id, 'espera', "estado = 'cancelado', finalizado_en = ?", [Db::ahora()],
            'Solo se puede cancelar un turno que está en espera.');
        return self::buscar($sede, $id);
    }

    /** Datos para el televisor: solo nombre abreviado, nunca el nombre completo. */
    public static function pantalla(array $sede): array
    {
        $params = [$sede['id'], Db::hoy()];
        $enCurso = Db::all(
            self::SELECT_TURNO . " WHERE t.sede_id = ? AND t.fecha = ? AND t.estado = 'llamado' ORDER BY t.ultimo_llamado_en DESC",
            $params
        );
        $recientes = Db::all(
            self::SELECT_TURNO . " WHERE t.sede_id = ? AND t.fecha = ? AND t.estado IN ('atendido', 'ausente')
             ORDER BY t.llamado_en DESC LIMIT 6",
            $params
        );
        $espera = (int) Db::one("SELECT COUNT(*) AS total FROM turnos WHERE sede_id = ? AND fecha = ? AND estado = 'espera'", $params)['total'];

        $publico = static fn (array $row): array => [
            'id' => (int) $row['id'],
            'numero' => $row['numero'],
            'nombre' => self::nombreCorto($row['paciente_nombre']),
            'consultorio' => $row['consultorio'],
            'piso' => $row['piso'],
            'servicio' => $row['servicio'],
            'llamado_en' => $row['llamado_en'],
            'llamadas' => (int) $row['llamadas'],
            'ultimo_llamado_en' => $row['ultimo_llamado_en'],
        ];
        return [
            'sede' => $sede['nombre'],
            'en_curso' => array_map($publico, $enCurso),
            'recientes' => array_map($publico, $recientes),
            'en_espera' => $espera,
        ];
    }

    /** Reporte de un día. Con ?sede=todas suma todas las sedes. */
    public static function reporte(?string $fecha): array
    {
        if ($fecha === null || $fecha === '') {
            $fecha = Db::hoy();
        } elseif (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha) || !checkdate((int) substr($fecha, 5, 2), (int) substr($fecha, 8, 2), (int) substr($fecha, 0, 4))) {
            throw new ApiError(422, 'La fecha debe tener el formato AAAA-MM-DD.');
        }
        if (Http::sedeSolicitada() === 'todas') {
            $sede = ['id' => null, 'nombre' => 'Todas las sedes'];
        } else {
            $sede = self::sede();
        }
        // (? IS NULL OR ...) permite usar la misma consulta para una sede o para todas.
        $filtro = 't.fecha = ? AND (? IS NULL OR t.sede_id = ?)';
        $params = [$fecha, $sede['id'], $sede['id']];
        $minutos = static fn (string $desde, string $hasta): string => "(julianday($hasta) - julianday($desde)) * 1440";

        $porEstado = Db::all("SELECT estado, COUNT(*) AS total FROM turnos t WHERE $filtro GROUP BY estado", $params);
        $porServicio = Db::all(
            "SELECT sv.nombre AS servicio, COUNT(*) AS total,
                    SUM(t.estado = 'atendido') AS atendidos,
                    ROUND(AVG({$minutos('t.creado_en', 't.llamado_en')}), 1) AS espera_promedio_min
             FROM turnos t JOIN servicios sv ON sv.id = t.servicio_id
             WHERE $filtro GROUP BY sv.id, sv.nombre ORDER BY total DESC",
            $params
        );
        $tiempos = Db::one(
            "SELECT ROUND(AVG({$minutos('t.creado_en', 't.llamado_en')}), 1) AS espera_promedio_min,
                    ROUND(MAX({$minutos('t.creado_en', 't.llamado_en')}), 1) AS espera_maxima_min,
                    ROUND(AVG(CASE WHEN t.estado = 'atendido' THEN {$minutos('t.llamado_en', 't.finalizado_en')} END), 1) AS atencion_promedio_min
             FROM turnos t WHERE $filtro AND t.llamado_en IS NOT NULL",
            $params
        );

        $estados = array_fill_keys(['espera', 'llamado', 'atendido', 'ausente', 'cancelado'], 0);
        foreach ($porEstado as $row) {
            $estados[$row['estado']] = (int) $row['total'];
        }
        return [
            'fecha' => $fecha,
            'sede' => $sede['nombre'],
            'total' => array_sum($estados),
            'por_estado' => $estados,
            'por_servicio' => array_map(static fn (array $r): array => [
                'servicio' => $r['servicio'],
                'total' => (int) $r['total'],
                'atendidos' => (int) $r['atendidos'],
                'espera_promedio_min' => $r['espera_promedio_min'] === null ? null : (float) $r['espera_promedio_min'],
            ], $porServicio),
            'tiempos' => array_map(static fn ($v) => $v === null ? null : (float) $v, $tiempos),
        ];
    }

    /**
     * Panel principal: la jornada de hoy sumando todas las sedes, sin filtro de sede.
     * Compara con ayer hasta esta misma hora para que la comparación sea justa a mitad del día.
     */
    public static function dashboard(): array
    {
        $hoy = Db::hoy();
        $ayer = date('Y-m-d', strtotime('-1 day'));
        $ayerHastaAhora = Db::ahora(-86400);
        $minutos = static fn (string $desde, string $hasta): string => "(julianday($hasta) - julianday($desde)) * 1440";
        $num = static fn ($v): ?float => $v === null ? null : round((float) $v, 1);

        $estados = array_fill_keys(['espera', 'llamado', 'atendido', 'ausente', 'cancelado'], 0);
        foreach (Db::all('SELECT estado, COUNT(*) AS total FROM turnos WHERE fecha = ? GROUP BY estado', [$hoy]) as $row) {
            $estados[$row['estado']] = (int) $row['total'];
        }

        $tiemposDe = static fn (string $fecha, string $hasta): array => Db::one(
            "SELECT AVG({$minutos('creado_en', 'llamado_en')}) AS espera,
                    MAX({$minutos('creado_en', 'llamado_en')}) AS espera_max,
                    AVG(CASE WHEN estado = 'atendido' THEN {$minutos('llamado_en', 'finalizado_en')} END) AS atencion,
                    COUNT(*) AS llamados
             FROM turnos WHERE fecha = ? AND llamado_en IS NOT NULL AND llamado_en <= ?",
            [$fecha, $hasta]
        );
        $tHoy = $tiemposDe($hoy, Db::ahora());
        $tAyer = $tiemposDe($ayer, $ayerHastaAhora);
        $ayerTotal = (int) Db::one('SELECT COUNT(*) AS n FROM turnos WHERE fecha = ? AND creado_en <= ?', [$ayer, $ayerHastaAhora])['n'];

        // Serie por hora (6 a. m. a 7 p. m.) para las mini gráficas de las tarjetas.
        $horas = range(6, 19);
        $serie = static function (string $sql) use ($hoy, $horas): array {
            $porHora = [];
            foreach (Db::all($sql, [$hoy]) as $row) {
                $porHora[(int) $row['h']] = $row['v'] === null ? null : round((float) $row['v'], 1);
            }
            return array_map(static fn (int $h) => $porHora[$h] ?? null, $horas);
        };
        $hora = static fn (string $col): string => "CAST(strftime('%H', $col) AS INTEGER)";
        $series = [
            'registrados' => $serie("SELECT {$hora('creado_en')} AS h, COUNT(*) AS v FROM turnos WHERE fecha = ? GROUP BY h"),
            'atendidos' => $serie("SELECT {$hora('finalizado_en')} AS h, COUNT(*) AS v FROM turnos
                                   WHERE fecha = ? AND estado = 'atendido' GROUP BY h"),
            'espera' => $serie("SELECT {$hora('llamado_en')} AS h, AVG({$minutos('creado_en', 'llamado_en')}) AS v FROM turnos
                                WHERE fecha = ? AND llamado_en IS NOT NULL GROUP BY h"),
            'atencion' => $serie("SELECT {$hora('finalizado_en')} AS h, AVG({$minutos('llamado_en', 'finalizado_en')}) AS v
                                  FROM turnos WHERE fecha = ? AND estado = 'atendido' GROUP BY h"),
        ];

        $porSede = Db::all(
            "SELECT s.id, s.nombre, COUNT(t.id) AS total, COALESCE(SUM(t.estado = 'atendido'), 0) AS atendidos,
                    COALESCE(SUM(t.estado = 'espera'), 0) AS en_espera
             FROM sedes s LEFT JOIN turnos t ON t.sede_id = s.id AND t.fecha = ?
             WHERE s.activa = 1 GROUP BY s.id, s.nombre ORDER BY atendidos DESC, total DESC, s.nombre",
            [$hoy]
        );
        $porServicio = Db::all(
            "SELECT sv.nombre AS servicio, COUNT(*) AS total, SUM(t.estado = 'atendido') AS atendidos,
                    AVG({$minutos('t.creado_en', 't.llamado_en')}) AS espera
             FROM turnos t JOIN servicios sv ON sv.id = t.servicio_id
             WHERE t.fecha = ? GROUP BY sv.id, sv.nombre ORDER BY total DESC LIMIT 6",
            [$hoy]
        );
        // Consultorios con movimiento hoy: el que está atendiendo, cuántos lleva y cuántos esperan.
        $consultorios = Db::all(
            "SELECT c.id, c.nombre, c.piso, s.nombre AS sede,
                    SUM(t.estado = 'atendido') AS atendidos, SUM(t.estado = 'espera') AS en_espera,
                    MAX(CASE WHEN t.estado = 'llamado' THEN t.numero END) AS en_atencion,
                    MAX(CASE WHEN t.estado = 'llamado' THEN sv.nombre END) AS servicio_actual
             FROM turnos t
             JOIN consultorios c ON c.id = t.consultorio_id
             JOIN sedes s ON s.id = c.sede_id
             JOIN servicios sv ON sv.id = t.servicio_id
             WHERE t.fecha = ?
             GROUP BY c.id, c.nombre, c.piso, s.nombre
             ORDER BY (en_atencion IS NULL), en_espera DESC, atendidos DESC, s.nombre, c.nombre",
            [$hoy]
        );

        return [
            'fecha' => $hoy,
            'actualizado' => Db::ahora(),
            'total' => array_sum($estados),
            'total_ayer' => $ayerTotal,
            'por_estado' => $estados,
            'tiempos' => [
                'espera_promedio_min' => $num($tHoy['espera']),
                'espera_maxima_min' => $num($tHoy['espera_max']),
                'atencion_promedio_min' => $num($tHoy['atencion']),
                'espera_promedio_ayer_min' => $num($tAyer['espera']),
                'atencion_promedio_ayer_min' => $num($tAyer['atencion']),
            ],
            'series' => ['horas' => $horas] + $series,
            'por_sede' => array_map(static fn (array $r): array => [
                'id' => $r['id'], 'nombre' => $r['nombre'], 'total' => (int) $r['total'],
                'atendidos' => (int) $r['atendidos'], 'en_espera' => (int) $r['en_espera'],
            ], $porSede),
            'por_servicio' => array_map(static fn (array $r): array => [
                'servicio' => $r['servicio'], 'total' => (int) $r['total'],
                'atendidos' => (int) $r['atendidos'], 'espera_promedio_min' => $num($r['espera']),
            ], $porServicio),
            'consultorios' => array_map(static fn (array $r): array => [
                'id' => (int) $r['id'], 'nombre' => $r['nombre'], 'piso' => $r['piso'], 'sede' => $r['sede'],
                'atendidos' => (int) $r['atendidos'], 'en_espera' => (int) $r['en_espera'],
                'en_atencion' => $r['en_atencion'], 'servicio_actual' => $r['servicio_actual'],
            ], $consultorios),
        ];
    }

    // ---------------------------------------------------------------------

    private static function cambiar(array $sede, int $id, string $estadoActual, string $set, array $valores, string $error): void
    {
        $filas = Db::run(
            "UPDATE turnos SET $set WHERE id = ? AND sede_id = ? AND fecha = ? AND estado = ?",
            [...$valores, $id, $sede['id'], Db::hoy(), $estadoActual]
        )->rowCount();
        if ($filas === 0) {
            self::buscar($sede, $id); // 404 si no existe en la sede
            throw new ApiError(409, $error);
        }
    }

    private static function buscar(array $sede, int $id): array
    {
        $row = Db::one(self::SELECT_TURNO . ' WHERE t.id = ? AND t.sede_id = ?', [$id, $sede['id']]);
        if ($row === null) {
            throw new ApiError(404, 'El turno no existe en esta sede.');
        }
        return self::formatear($row);
    }

    private static function formatear(array $row): array
    {
        foreach (['id', 'llamadas', 'servicio_id', 'consultorio_id'] as $campo) {
            $row[$campo] = (int) $row[$campo];
        }
        return $row;
    }

    private static function intIds(array $row): array
    {
        $row['id'] = (int) $row['id'];
        return $row;
    }

    /** "Laura Marcela Gómez Ruiz" → "Laura G." */
    public static function nombreCorto(string $nombre): string
    {
        $partes = preg_split('/\s+/u', trim($nombre)) ?: [];
        $primero = $partes[0] ?? '';
        if (count($partes) < 2) {
            return $primero;
        }
        // Con 4 o más palabras, el primer apellido suele ser la tercera.
        $apellido = count($partes) >= 4 ? $partes[2] : $partes[1];
        return $primero . ' ' . mb_strtoupper(mb_substr($apellido, 0, 1)) . '.';
    }
}
