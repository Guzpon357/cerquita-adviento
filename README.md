# Cerquita — calendario de adviento digital (S/ 9.90)

Rutas: `/` landing · `/crear` editor · `/c/<id>` calendario · `/c/demo` ejemplo · `/admin` aprobar pagos Yape.

## Variables de entorno (Vercel → Settings → Environment Variables)
- `BLOB_READ_WRITE_TOKEN`: la crea el Blob store conectado (no tocar).
- `ADMIN_KEY`: tu clave para entrar a /admin.
- `YAPE_NUMBER`, `YAPE_NAME`: datos de tu Yape que verá el cliente.
- `WHATSAPP` (opcional): tu número con código de país, ej. 51987654321.
- `MP_ACCESS_TOKEN` (opcional): Access Token de Mercado Pago para cobro automático.

Después de cambiar variables, haz Redeploy.
