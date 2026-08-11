# TEAL Metalmecanica

Aplicación web progresiva para administrar una pequeña metalmecánica ecuatoriana. Controla clientes, trabajos, presupuestos, ingresos, gastos, comprobantes privados y reportes.

## Estado de la entrega

La aplicación incluye App Router, TypeScript estricto, Tailwind CSS, componentes accesibles, Supabase Auth/Postgres/Storage con RLS, validación Zod, formularios con Server Actions, lectura de comprobantes con Groq Vision, PWA, exportación CSV y pruebas Vitest/Playwright.

## Requisitos

- Node.js 20.9 o posterior (Node 22 LTS recomendado).
- npm 10 o posterior.
- Proyecto Supabase.
- Clave de Groq opcional para la lectura automática de comprobantes y las recomendaciones del Panel.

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

1. Crea un proyecto en Supabase y copia la URL y la clave pública a `.env.local`.
2. Ejecuta, en orden, los archivos de `supabase/migrations/` desde el SQL Editor o enlaza Supabase CLI y usa `supabase db push`. La segunda migración agrega proformas, cuentas por pagar y cobros pendientes.
3. Confirma que `private-documents` sea privado. La migración crea el bucket y sus políticas.
4. En Auth configura la URL del sitio y añade `http://localhost:3000/auth/callback` y la URL de producción como redirecciones permitidas.
5. Crea la cuenta administradora real desde Supabase Auth y completa su perfil con el rol `admin`.

La aplicación opera con la sesión del usuario y las políticas RLS de Supabase; no necesita la clave secreta `service_role`.

## Inicio de sesión, huella y Face ID

- En computadora, el acceso usa un nombre de usuario y una contraseña. El correo asociado a `Margarita68` se configura de forma privada mediante `ADMIN_LOGIN_EMAIL`; la persona solo necesita escribir su usuario.
- Supabase mantiene la sesión guardada y la renueva automáticamente.
- La aplicación también admite passkeys para entrar con huella, Face ID, PIN o el bloqueo seguro del dispositivo. Supabase considera esta API experimental actualmente.
- En **Supabase > Authentication > Passkeys** activa Passkeys y configura `TEAL Metalmecanica` como nombre visible.
- Configura como Relying Party ID el dominio final sin `https://` ni rutas, y agrega el origen completo con `https://`. Elige el dominio definitivo antes de registrar dispositivos: cambiarlo invalida las passkeys anteriores.
- Para probar únicamente en local puede usarse `localhost` como Relying Party ID y `http://localhost:3000` como origen.
- En teléfonos, después de habilitarlo, entra una vez con usuario y contraseña y abre **Configuración > Huella o Face ID > Activar**.
- La aplicación y Supabase no reciben la huella ni el rostro. El dispositivo conserva la clave privada y Supabase almacena únicamente la clave pública necesaria para verificar el acceso.

## Proformas y cuentas

- Las proformas separan el precio mostrado al cliente de los costos internos. Permiten escribir el cliente al momento e incluyen fecha, dirección, líneas editables, IVA, materiales, forma de pago, firma y plantilla imprimible. El RUC y teléfono de TEAL permanecen fijos.
- Los cobros pendientes programan cuotas o saldos por trabajo con fecha de vencimiento.
- Las cuentas por pagar registran proveedor, trabajo, factura, emisión, vencimiento, valor y saldo.
- La lectura automática acepta JPG, PNG y WebP de hasta 10 MB. Groq Vision sugiere emisor, fecha, referencia, descripción y valor, pero nunca guarda un movimiento sin confirmación humana.

## Asistente de control

- Al entrar al Panel, el asistente revisa automáticamente anticipos, gastos, saldos por cobrar, costos calculados y comprobantes faltantes; no hay que presionar ningún botón.
- Usa Groq con `openai/gpt-oss-20b`.
- Solo se envían importes, estados, categorías y nombres de trabajos; no se envían datos de contacto de clientes.
- Si Groq no está configurado, no tiene disponibilidad o alcanza su límite, la aplicación muestra una revisión local basada en reglas financieras.
- Las recomendaciones son ayudas de control y no sustituyen una revisión contable o tributaria.

## Roles

- **Administradora:** acceso integral; confirma/anula movimientos, cambia presupuestos y estados, gestiona usuarios/categorías, descarga reportes y consulta auditoría.
- **Operativo:** ve trabajos activos, registra anticipos y gastos manualmente, adjunta comprobantes y consulta sus movimientos. No modifica transacciones confirmadas ni configuración sensible.

La interfaz oculta opciones según la experiencia esperada, pero la seguridad real está en Server Actions, endpoints autenticados, funciones SQL y políticas RLS. Los movimientos confirmados no se eliminan: una anulación exige motivo y queda auditada.

## Modelo de datos

`clients` posee muchos `jobs`. Cada trabajo tiene `job_budget_items`, ingresos, gastos y archivos. Los gastos apuntan a categorías y, opcionalmente, proveedores. `audit_logs` registra automáticamente cambios delicados y no permite escrituras de usuarios normales.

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

El manifest, icono y service worker permiten instalación en Android/escritorio. El worker solo guarda la página sin conexión y recursos públicos seguros; excluye `/api/`, Supabase y datos financieros. Toda escritura requiere conexión.

## Despliegue

### Vercel

1. Importa el repositorio.
2. Configura todas las variables del `.env.example` para Production y Preview.
3. Usa Node 22 y ejecuta `npm run build`.
4. Añade la URL final en Supabase Auth Redirect URLs.

Vercel Hobby está limitado a uso personal no comercial. Para operación real del taller usa **Vercel Pro** o una alternativa compatible con Node, como Railway, Render, Fly.io o un VPS gestionado. Verifica límites y precios actuales antes del lanzamiento.

## Seguridad operativa

- Activa MFA para la administradora y política de contraseñas en Supabase.
- Revisa periódicamente `audit_logs`, uso de APIs y movimientos sin comprobante.
- Configura copias de seguridad y recuperación a un momento concreto según el plan de Supabase.
- No registres importes completos, claves ni contenido de comprobantes en logs.

## Limitaciones conocidas

- El PIN rápido, notificaciones push y PDF no están activos.
- Las pruebas E2E simulan la lectura de comprobantes; no consumen Groq.
- Antes del uso operativo deben probarse las migraciones en un proyecto Supabase de staging y realizar una revisión RLS con ambos roles.

## Referencias técnicas consultadas

- Next.js App Router: https://nextjs.org/docs/app/getting-started/installation
- Supabase SSR y Auth: https://supabase.com/docs/guides/auth/server-side
- Supabase Storage/RLS: https://supabase.com/docs/guides/storage/security/access-control
- Groq Vision: https://console.groq.com/docs/vision
- Vercel Hobby: https://vercel.com/docs/plans/hobby

## Estructura

```text
src/app              rutas, acciones y endpoints
src/components       interfaz responsive y formularios
src/domain           cálculos puros y contratos financieros
src/lib/supabase     clientes SSR/navegador
supabase/migrations  esquema, restricciones, funciones y RLS
e2e                  recorridos esenciales Playwright
```
