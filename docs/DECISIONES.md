# Registro de decisiones técnicas

## ADR-001 — Dinero en centavos enteros

Se usa `bigint` en PostgreSQL y `number` entero seguro en TypeScript. La frontera de entrada convierte texto decimal a centavos. Esto evita errores binarios y hace deterministas las sumas. Si el negocio supera `Number.MAX_SAFE_INTEGER` centavos, la capa TypeScript deberá migrar a `bigint` o una biblioteca decimal.

## ADR-003 — Sesiones SSR y RLS

`@supabase/ssr` mantiene la sesión en cookies y `proxy.ts` refresca claims. Cada cliente se crea dentro de la solicitud. Las Server Actions comprueban rol y RLS vuelve a autorizar cada fila. Funciones `security definer` son mínimas, fijan `search_path` y verifican usuario activo.

## ADR-004 — Archivos privados

El bucket nunca es público. Las cargas validan MIME/tamaño/nombre y se organizan por usuario/trabajo. La lectura devuelve URLs firmadas de 60 segundos. No se cachean respuestas de archivos o datos financieros.

## ADR-005 — PWA conservadora

Solo se cachea el shell público y la pantalla sin conexión. No hay cola offline de movimientos para evitar pérdida o duplicación de datos.

## ADR-006 — Reversos, no borrado

Triggers impiden eliminar movimientos confirmados. Una corrección confirmada debe representarse mediante anulación con motivo o transacción inversa enlazada por `reverses_id`; la auditoría conserva valores anterior/nuevo.
