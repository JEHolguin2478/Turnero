<?php
declare(strict_types=1);

namespace Turnero;

final class ApiError extends \RuntimeException
{
    public function __construct(public readonly int $status, string $message)
    {
        parent::__construct($message);
    }
}

final class Http
{
    public static function sendHeaders(): void
    {
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: no-referrer');
    }

    public static function json(int $status, mixed $data): never
    {
        http_response_code($status);
        if ($status !== 204) {
            echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        }
        exit;
    }

    /** Lee el cuerpo JSON de la petición como arreglo asociativo. */
    public static function body(): array
    {
        $raw = file_get_contents('php://input', false, null, 0, 64 * 1024);
        if ($raw === '' || $raw === false) {
            return [];
        }
        $data = json_decode($raw, true);
        if (!is_array($data)) {
            throw new ApiError(400, 'El cuerpo de la petición debe ser JSON válido.');
        }
        return $data;
    }

    public static function bearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? null;
        if ($header === null && function_exists('apache_request_headers')) {
            foreach (apache_request_headers() as $name => $value) {
                if (strcasecmp($name, 'Authorization') === 0) {
                    $header = $value;
                    break;
                }
            }
        }
        if (!is_string($header) || !str_starts_with($header, 'Bearer ')) {
            return null;
        }
        $token = trim(substr($header, 7));
        return preg_match('/^[a-f0-9]{64}$/', $token) ? $token : null;
    }

    /** Sede elegida en el equipo: encabezado X-Sede o parámetro ?sede= */
    public static function sedeSolicitada(): string
    {
        $valor = $_SERVER['HTTP_X_SEDE'] ?? $_GET['sede'] ?? '';
        return is_string($valor) ? substr(trim($valor), 0, 40) : '';
    }

    public static function clientIp(): string
    {
        return substr((string) ($_SERVER['REMOTE_ADDR'] ?? 'desconocida'), 0, 45);
    }

    /** Texto obligatorio: recorta, une espacios repetidos y valida longitud. */
    public static function text(array $body, string $field, string $label, int $min, int $max): string
    {
        $value = $body[$field] ?? '';
        if (!is_string($value)) {
            throw new ApiError(422, "$label no es válido.");
        }
        $value = trim(preg_replace('/\s+/u', ' ', $value) ?? '');
        $length = mb_strlen($value);
        if ($length < $min || $length > $max) {
            throw new ApiError(422, "$label debe tener entre $min y $max caracteres.");
        }
        return $value;
    }

    public static function positiveInt(array $body, string $field, string $label): int
    {
        $value = $body[$field] ?? null;
        if (is_string($value) && ctype_digit($value)) {
            $value = (int) $value;
        }
        if (!is_int($value) || $value < 1) {
            throw new ApiError(422, "Selecciona $label.");
        }
        return $value;
    }
}
