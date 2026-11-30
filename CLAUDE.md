# RutaCheste — Contexto del proyecto

## 1. Qué es
Web privada para gestionar el coche compartido de 5 estudiantes que van cada día lectivo a Cheste.
- Conductores (los únicos que acceden a la web): Martin (id "yo") y Ethan (id "ethan").
- Pasajeros (no acceden; reciben un PDF mensual): David (id "david"), Nico (id "nico"), Carlos (id "carlos").
La web registra quién conduce cada día y el estado de cada pasajero en cada trayecto (ida y vuelta), calcula cuánto
debe pagar cada pasajero a cada conductor y genera un PDF a final de mes.
Toda la interfaz, los textos, los mensajes de error y los commits de datos van en español de España.

## 2. Restricciones (no negociables)
- Coste 0 €. Despliegue en Vercel, plan Hobby.
- SIN base de datos externa (ni Supabase, ni Firebase, ni Vercel KV/Postgres, ni Upstash…).
  Los datos se guardan en UN archivo `data.json` dentro de un repositorio PRIVADO de GitHub
  (`rutacheste-datos`), leído y escrito con la API REST de GitHub mediante Octokit.
  Cada escritura es un commit, lo que sirve como historial de auditoría.
- El token de GitHub y los secretos solo existen en el servidor (variables de entorno). Nunca se exponen al cliente
  ni se usan en componentes cliente.

## 3. Stack técnico
- Next.js (App Router) + TypeScript estricto + Tailwind CSS.
- Rutas API / Server Actions en runtime Node.js (no Edge).
- Octokit (@octokit/rest) para el almacenamiento.
- zod para validar `data.json` al leerlo y antes de escribirlo.
- bcryptjs + jose para la autenticación (cookie httpOnly firmada).
- Vitest para tests.
- jsPDF + jspdf-autotable para el PDF (en el cliente).
- date-holidays para precargar festivos (país ES, región VC).
- Gestor de paquetes: npm.

## 4. Variables de entorno
| Variable | Descripción |
|---|---|
| GITHUB_TOKEN | Token de grano fino con Contents: Read and write SOLO sobre el repo de datos |
| GITHUB_OWNER | Usuario de GitHub propietario del repo de datos |
| GITHUB_REPO | Nombre del repo de datos (rutacheste-datos) |
| GITHUB_DATA_PATH | Ruta del archivo de datos dentro del repo (por defecto `data.json`) |
| GITHUB_BRANCH | Rama (por defecto `main`) |
| AUTH_SECRET | Secreto aleatorio (base64, ≥32 bytes) para firmar la sesión |
| PASSWORD_HASH_YO | Hash bcrypt de la contraseña de Martin, CODIFICADO EN BASE64 (para evitar que el `$` del hash se expanda en .env). Se genera con `npm run hash` |
| PASSWORD_HASH_ETHAN | Hash bcrypt de la contraseña de Ethan, CODIFICADO EN BASE64 (para evitar que el `$` del hash se expanda en .env). Se genera con `npm run hash` |

## 5. Reglas de negocio (FUENTE DE VERDAD — no cambiar sin preguntar)

### 5.1 Calendario previsto de conductor
- Lunes y martes → ethan. Jueves y viernes → yo.
- Miércoles → alterna cada semana natural (lunes a domingo).
  Ancla: semana que empieza el lunes 2026-11-30 → conduce "yo" (miércoles 2026-12-02).
  Nº de semanas entre el lunes de la fecha y el ancla: par → config.anclaMiercoles.conductor; impar → el otro conductor. Funciona también hacia atrás.
  La alternancia continúa aunque un miércoles sea festivo.
- Sábados y domingos no existen en el sistema.

### 5.2 Tipos de día
- "lectivo": se cobra.
- "sin_clase": festivo, vacaciones, huelga, etc. Vale 0 € y no cuenta para nada salvo para mostrarse.

### 5.3 Precios (todos configurables en `config`)
- Tarifa diaria: t = (precioMensualPorConductor × 2) / diasReferencia = (75 × 2) / 22 ≈ 6,818182 €.
- Cada día lectivo tiene 2 trayectos: "ida" y "vuelta". Precio por trayecto: p = t / 2 ≈ 3,409091 €.
- Descuento Tribbu por trayecto: d = kmPorTrayecto × bonoTribbuPorKm = 50 × 0,04 = 2,00 €.
  (Es el incentivo que el conductor cobra de Tribbu cuando el pasajero inicia el trayecto en la app.)
- Importe fijo por trayecto sin venir: importeNoViene = 2,00 €.

### 5.4 Importe de cada pasajero en cada trayecto
| Estado | Significado | Importe |
|---|---|---|
| "tribbu" | Viene e inicia el trayecto en Tribbu | max(0, p − d) ≈ 1,41 € |
| "sin_tribbu" | Viene pero no inicia Tribbu (o no lo usa, como David) | p ≈ 3,41 € |
| "no_viene" | No viene; paga por tener la plaza reservada | importeNoViene = 2,00 € |
- Estado por defecto (si no hay registro o falta el pasajero en un trayecto): el `estadoPorDefecto` de cada
  pasajero ("tribbu" | "sin_tribbu"; si falta, "tribbu"). David → "sin_tribbu" (no usa la app); Nico y Carlos → "tribbu".
  "no_viene" nunca puede ser estado por defecto.
- El descuento Tribbu NUNCA se aplica a "no_viene".
- El importe de "tribbu" nunca es negativo.

### 5.5 A quién se paga
- Todo lo de un día va al CONDUCTOR PREVISTO (5.1), aunque ese día condujera el otro.
- Entre los dos conductores no hay pagos de dinero.

### 5.6 Días debidos
- Si el conductor real de un día lectivo ≠ conductor previsto, el previsto pasa a deber 1 día al real.
- Se lleva un saldo neto de días entre "yo" y "ethan". Saldo inicial: "yo" debe 9 días a "ethan".
- Los días debidos NO afectan al dinero; solo son un contador que se muestra en la web y en el PDF.

### 5.7 Redondeo
- Calcular siempre con precisión completa. Redondear a céntimos SOLO el total mensual de cada par
  pasajero→conductor (y los totales derivados de esos importes ya redondeados).
- Formato de moneda: es-ES (p. ej. "75,00 €").

### 5.8 Cierre de mes
- Un mes en `mesesCerrados` es de solo lectura (la API rechaza cualquier escritura sobre sus días).
- Se puede reabrir con doble confirmación.

### 5.9 Valores de referencia (deben cumplirse en los tests)
1. 22 lectivos (11 de cada conductor), todos "sin_tribbu" → 75,00 € a cada conductor por pasajero.
2. 22 lectivos sin registros (estados por defecto) → David paga 75,00 € a cada conductor; Nico y Carlos, 31,00 €.
3. Como (1), pero un pasajero "no_viene" en ida y vuelta 2 días de Ethan → 69,36 € a Ethan, 75,00 € a "yo".
4. Como (1), pero un día de Ethan un pasajero solo va a la ida (vuelta "no_viene") → 73,59 € a Ethan.
5. 12 lectivos (6 + 6), todos "sin_tribbu" → 40,91 € a cada conductor.
6. Ethan conduce un jueves → el dinero de ese día va a "yo" y el saldo pasa de 9 a 10 días debidos.
7. kmPorTrayecto = 100 → un trayecto "tribbu" vale 0,00 €.

### 5.10 Fecha de inicio del sistema
- `config.fechaInicio` = "2026-12-01". Los días anteriores no existen a efectos de cálculo:
  - no cuentan en los resúmenes (ni importes ni días lectivos) y no aparecen como "sin revisar";
  - no cuentan para el saldo de días debidos: el saldo inicial de config es el saldo a fechaInicio;
  - la API rechaza cualquier escritura sobre ellos ("Fecha anterior al inicio del sistema");
  - el calendario no permite ir a meses anteriores al de fechaInicio.

### 5.11 Pago por día sin tope
- Cada conductor cobra por cada día lectivo que le toca según el calendario previsto (5.1), aunque el mes tenga
  más de 22 días lectivos o un conductor tenga más días que el otro.
- NO hay tope mensual de 75 €: `precioMensualPorConductor` y `diasReferencia` solo sirven para fijar la tarifa diaria (5.3).
- Ejemplo: diciembre de 2026 sin festivos → Martin 12 días, Ethan 11; David (sin Tribbu) paga 81,82 € a Martin
  y 75,00 € a Ethan.

## 6. Modelo de datos (`data.json`)
```json
{
  "version": 2,
  "config": {
    "precioMensualPorConductor": 75,
    "diasReferencia": 22,
    "kmPorTrayecto": 50,
    "bonoTribbuPorKm": 0.04,
    "importeNoViene": 2.00,
    "anclaMiercoles": { "fechaLunes": "2026-11-30", "conductor": "yo" },
    "saldoInicialDias": { "deudor": "yo", "acreedor": "ethan", "dias": 9 },
    "fechaInicio": "2026-12-01"
  },
  "personas": [
    { "id": "yo", "nombre": "Martin", "conductor": true },
    { "id": "ethan", "nombre": "Ethan", "conductor": true },
    { "id": "david", "nombre": "David", "conductor": false, "estadoPorDefecto": "sin_tribbu" },
    { "id": "nico", "nombre": "Nico", "conductor": false, "estadoPorDefecto": "tribbu" },
    { "id": "carlos", "nombre": "Carlos", "conductor": false, "estadoPorDefecto": "tribbu" }
  ],
  "dias": {
    "2026-12-02": {
      "tipo": "lectivo",
      "motivo": null,
      "conductorReal": "yo",
      "trayectos": {
        "ida":    { "david": "sin_tribbu", "nico": "tribbu", "carlos": "no_viene" },
        "vuelta": { "david": "sin_tribbu", "nico": "tribbu", "carlos": "no_viene" }
      },
      "registradoPor": "yo",
      "actualizado": "2026-12-02T18:30:00.000Z"
    }
  },
  "mesesCerrados": [],
  "reglasVistas": { "yo": false, "ethan": false }
}
```
- Fechas en formato `YYYY-MM-DD`, en hora de Europe/Madrid. Nunca construir fechas con `new Date("YYYY-MM-DD")`
  sin tener en cuenta la zona horaria; usar utilidades propias en /lib/fechas.ts.
- Día lectivo sin registro, o pasajero ausente en un trayecto → conductorReal = previsto y el `estadoPorDefecto`
  del pasajero (si falta, "tribbu").
- `version` permite migraciones del esquema (lib/migraciones.ts). Versión actual: 2. Al leer, una versión
  anterior se migra en memoria y se guarda migrada en la siguiente escritura (nunca un commit solo para migrar).
  v1 → v2: añade `estadoPorDefecto` a los pasajeros y `config.fechaInicio`.

## 7. Estructura de carpetas
```
/app            → páginas y rutas API
/components     → componentes de UI
/lib
  tipos.ts      → tipos TypeScript del dominio
  esquema.ts    → esquemas zod de data.json
  datosIniciales.ts → data.json inicial
  almacen.ts    → lectura/escritura en GitHub (solo servidor)
  fechas.ts     → utilidades de fechas (Europe/Madrid)
  calculo.ts    → lógica de negocio PURA (sin E/S)
/scripts        → scripts de utilidad (hash de contraseñas, etc.)
/tests          → tests de Vitest
```

## 8. Convenciones
- Nombres de dominio en español (conductorPrevisto, resumenMes, trayectos…).
- La lógica de negocio va SOLO en /lib/calculo.ts, pura y con tests. La UI nunca calcula importes por su cuenta.
- Los módulos que usan secretos importan "server-only".
- Commits en el repo de datos con formato: `[usuario] acción — detalle` (p. ej. `[ethan] registrar día — 2026-12-01`).
- Antes de dar una fase por terminada: `npm run lint`, `npm run typecheck` y `npm test` sin errores.
- Si una instrucción contradice estas reglas, pregunta antes de implementarla.