# TEAL Metalmecanica

Aplicación web progresiva para administrar una pequeña metalmecánica ecuatoriana. Controla clientes, trabajos, presupuestos, ingresos, gastos, comprobantes privados, reportes y notas de voz que siempre pasan por una vista previa antes de convertirse en movimientos.

## Estado de la entrega

La aplicación incluye App Router, TypeScript estricto, Tailwind CSS, componentes accesibles, Supabase Auth/Postgres/Storage con RLS, validación Zod, formularios con Server Actions, Groq para el módulo de voz, PWA, exportación CSV y pruebas Vitest/Playwright. Sin credenciales abre un modo demostración local de solo presentación; con Supabase configurado, los formularios y endpoints escriben sobre la base protegida.

## Requisitos

- Node.js 20.9 o posterior (Node 22 LTS recomendado).
- npm 10 o posterior.
- Proyecto Supabase.
- Clave de Groq para el módulo de voz.

## Instalación

```bash
npm install
copy .env.example .env.local
npm run dev
```

Abre `http://localhost:3000`. Los comandos de verificación son:

```bash
npm run lint
npm run typecheck
npm run test
npx playwright install chromium
npm run test:e2e
npm run build
```

## Configurar Supabase

1. Crea un proyecto en Supabase y copia URL, clave pública y `service_role` a `.env.local`.
2. Ejecuta, en orden, los archivos de `supabase/migrations/` desde el SQL Editor o enlaza Supabase CLI y usa `supabase db push`. La segunda migración agrega proformas, cuentas por pagar y cobros pendientes.
3. Confirma que `private-documents` sea privado. La migración crea el bucket y sus políticas.
4. En Auth configura la URL del sitio y añade `http://localhost:3000/auth/callback` y la URL de producción como redirecciones permitidas.
5. Ejecuta `npm run seed:demo`. Crea usuarios ficticios y datos idempotentes:
   - `admin.demo@tallerclaro.local` / `DemoSegura-2026!`
   - `operativo.demo@tallerclaro.local` / `DemoSegura-2026!`
6. Cambia ambas contraseñas si el entorno será accesible por terceros y desactiva `NEXT_PUBLIC_DEMO_MODE` en producción.

La clave `SUPABASE_SERVICE_ROLE_KEY` solo se usa en el script de datos demo; la aplicación normal opera con la sesión del usuario y RLS. Nunca debe exponerse con prefijo `NEXT_PUBLIC_`.

## Voz e inteligencia artificial

1. Obtén una clave en Groq Console y configura `GROQ_API_KEY`.
2. Groq transcribe en español mediante `whisper-large-v3`. Se aceptan WebM, WAV, MP3/MPEG, M4A/MP4 y OGG hasta 25 MB; se recomiendan notas menores de 45 segundos.
3. Groq interpreta la transcripción con `openai/gpt-oss-120b` y devuelve JSON. Puedes cambiarlo mediante `GROQ_INTERPRETATION_MODEL`.
4. El servidor vuelve a validar el JSON con Zod y reglas financieras. La IA no calcula saldos ni escribe directamente en la base.
5. La confirmación usa una función SQL atómica y claves de idempotencia. Si Groq falla, se conserva el audio en el navegador durante el intento y el formulario manual sigue disponible.

## Proformas y cuentas

- Las proformas separan el precio mostrado al cliente de los costos internos. Permiten escribir el cliente al momento e incluyen fecha, dirección, líneas editables, IVA, materiales, forma de pago, firma y plantilla imprimible. El RUC y teléfono de TEAL permanecen fijos.
- Los cobros pendientes programan cuotas o saldos por trabajo con fecha de vencimiento.
- Las cuentas por pagar registran proveedor, trabajo, factura, emisión, vencimiento, valor y saldo.
- La lectura automática acepta JPG, PNG y WebP de hasta 10 MB. Groq Vision sugiere emisor, fecha, referencia, descripción y valor, pero nunca guarda un movimiento sin confirmación humana.
- `GROQ_VISION_MODEL` permite cambiar el modelo visual; el valor configurado por defecto es `qwen/qwen3.6-27b`.

Por privacidad, el audio no se conserva por defecto. Si `KEEP_VOICE_AUDIO=true`, debe subirse al almacenamiento privado siguiendo el mismo patrón de comprobantes; esta entrega deja el ajuste y el modelo preparados, pero no activa retención automática.

## Roles

- **Administradora:** acceso integral; confirma/anula movimientos, cambia presupuestos y estados, gestiona usuarios/categorías, descarga reportes y consulta auditoría.
- **Operativo:** ve trabajos activos, registra movimientos manuales o por voz, adjunta comprobantes y consulta sus borradores. No modifica transacciones confirmadas ni configuración sensible.

La interfaz oculta opciones según la experiencia esperada, pero la seguridad real está en Server Actions, endpoints autenticados, funciones SQL y políticas RLS. Los movimientos confirmados no se eliminan: una anulación exige motivo y queda auditada.

## Modelo de datos

`clients` posee muchos `jobs`. Cada trabajo tiene `job_budget_items`, ingresos, gastos y archivos. Los gastos apuntan a categorías y, opcionalmente, proveedores. Una grabación crea interpretación y movimientos pendientes; la confirmación transaccional genera ingresos/gastos definitivos. `audit_logs` registra automáticamente cambios delicados y no permite escrituras de usuarios normales.

Importes: enteros `bigint` en centavos. Cantidades físicas: `numeric(14,3)`. Nunca se usa punto flotante para dinero.

## Reglas financieras

- Total recibido: ingresos confirmados menos sus reversos.
- Total gastado: gastos confirmados menos sus reversos.
- Saldo por cobrar: valor acordado menos total recibido. Un sobrepago produce saldo negativo visible.
- Disponible: total recibido menos total gastado.
- Ganancia estimada: valor acordado menos presupuesto; es `null` si no hay presupuesto.
- Ganancia real: total recibido menos total gastado.
- Ganancia proyectada: valor acordado menos total gastado.
- Presupuesto consumido: gasto / presupuesto; es `null` sin presupuesto o con presupuesto cero.
- Cancelar un trabajo no borra movimientos. Anular/revertir crea trazabilidad. Cambiar presupuesto queda en auditoría y no reescribe el histórico.

## Comprobantes

`POST /api/attachments` valida autenticación, UUID del trabajo, nombre saneado, MIME y máximo 10 MB. Solo admite JPG, PNG, WebP y PDF. `GET /api/attachments?id=...` entrega una URL firmada de 60 segundos; no existen URLs públicas.

## PWA y trabajo sin conexión

El manifest, icono y service worker permiten instalación en Android/escritorio. El worker solo guarda la página sin conexión y recursos públicos seguros; excluye `/api/`, Supabase y datos financieros. La voz y toda escritura requieren conexión.

## Despliegue

### Vercel

1. Importa el repositorio.
2. Configura todas las variables del `.env.example` para Production y Preview.
3. Usa Node 22 y ejecuta `npm run build`.
4. Añade la URL final en Supabase Auth Redirect URLs.

Vercel Hobby está limitado a uso personal no comercial. Para operación real del taller usa **Vercel Pro** o una alternativa compatible con Node, como Railway, Render, Fly.io o un VPS gestionado. Verifica límites y precios actuales antes del lanzamiento.

## Seguridad operativa

- Activa MFA para la administradora y política de contraseñas en Supabase.
- Sustituye el limitador en memoria del endpoint IA por Upstash Redis o equivalente si se despliega en varias instancias.
- Revisa periódicamente `audit_logs`, uso de APIs y movimientos sin comprobante.
- Configura copias de seguridad y recuperación a un momento concreto según el plan de Supabase.
- No registres transcripciones, importes completos, claves ni contenido de comprobantes en logs.

## Limitaciones conocidas

- El modo demo muestra datos locales y no pretende persistirlos.
- El PIN rápido, notificaciones push, PDF y retención optativa de audio quedan preparados como segunda fase, no activos.
- Las pruebas E2E simulan respuestas de IA; no consumen Groq.
- El rate limit incluido sirve para una instancia. Producción distribuida requiere un almacén compartido.
- Antes del uso operativo deben probarse las migraciones en un proyecto Supabase de staging y realizar una revisión RLS con ambos roles.
- Al 2 de agosto de 2026, `npm audit --omit=dev` señala dependencias vendorizadas `postcss`/`sharp` de Next.js 16.2.12. npm solo propone un `--force` que degrada a Next 9, por lo que no debe aplicarse. PostCSS solo interviene en el build de código confiable; el aviso de Sharp sigue abierto aguas arriba. Vigila una versión estable corregida de Next.js, actualiza y repite toda la batería antes de producción.

## Referencias técnicas consultadas

- Next.js App Router: https://nextjs.org/docs/app/getting-started/installation
- Supabase SSR y Auth: https://supabase.com/docs/guides/auth/server-side
- Supabase Storage/RLS: https://supabase.com/docs/guides/storage/security/access-control
- Groq Speech-to-Text: https://console.groq.com/docs/speech-to-text
- Groq GPT-OSS 120B: https://console.groq.com/docs/model/openai/gpt-oss-120b
- Vercel Hobby: https://vercel.com/docs/plans/hobby

## Estructura

```text
src/app              rutas, acciones y endpoints
src/components       interfaz responsive y formularios
src/domain           cálculos puros y contratos de voz
src/lib/ai           transcripción e interpretación con Groq
src/lib/supabase     clientes SSR/navegador
supabase/migrations  esquema, restricciones, funciones y RLS
scripts              creación idempotente de datos demo
e2e                  recorridos esenciales Playwright
```
