# RutaCheste

Web privada para gestionar el coche compartido de cinco estudiantes que van cada día lectivo a Cheste.
Los dos conductores registran quién conduce y quién viaja en cada trayecto; la web calcula cuánto debe
pagar cada pasajero a cada conductor y genera un PDF mensual. Los datos viven en un `data.json` dentro
de un repositorio privado de GitHub (sin base de datos).

## Requisitos

- [Node.js](https://nodejs.org/) LTS (24 o superior) y npm.
- Una cuenta de GitHub.
- Una cuenta de [Vercel](https://vercel.com/) (plan Hobby, gratuito) para el despliegue.

## 1. Crear el repositorio privado de datos

1. En GitHub: **New repository** → nombre `rutacheste-datos` → **Private** → marca
   *Add a README file* (así existe la rama `main`) → **Create repository**.
2. No hace falta crear `data.json`: la aplicación lo crea en el primer guardado.

## 2. Crear el token de grano fino

1. GitHub → *Settings* → *Developer settings* → *Personal access tokens* → **Fine-grained tokens** →
   **Generate new token**.
2. Rellena:
   - **Token name**: `rutacheste`.
   - **Expiration**: *Custom* → **31/07/2027** (el máximo permitido es un año).
   - **Repository access**: *Only select repositories* → solo `rutacheste-datos`.
   - **Permissions → Repository permissions → Contents**: **Read and write**
     (GitHub añade *Metadata: Read-only* automáticamente). Nada más.
3. **Generate token** y copia el valor (empieza por `github_pat_`). Solo se muestra una vez.
4. **Recordatorio**: renueva el token en **septiembre** (antes de empezar el curso) y actualiza
   `GITHUB_TOKEN` en `.env.local` y en Vercel. Si caduca, la web mostrará un error que pide revisar o
   renovar el token.

## 3. Generar AUTH_SECRET

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Copia el resultado en `AUTH_SECRET`. Si algún día lo cambias, se cierran todas las sesiones.

## 3 bis. Generar los hashes de las contraseñas

```bash
npm run hash
```

Elige 1 (Martin) o 2 (Ethan), escribe la contraseña (no se muestra; mínimo 8 caracteres) y repítela.
El script imprime una línea como `PASSWORD_HASH_YO=JDJiJDEy…`: pégala tal cual en `.env.local`.
Repite para el otro usuario. En Vercel, el nombre de la variable es la parte antes del `=` y el valor,
la parte de después. El hash va en base64 para que el `$` de bcrypt no se interprete en `.env`.

## 4. Arrancar en local

```bash
npm install
cp .env.example .env.local   # en PowerShell: Copy-Item .env.example .env.local
# Edita .env.local y rellena al menos GITHUB_TOKEN, GITHUB_OWNER y GITHUB_REPO
npm run dev
```

Abre <http://localhost:3000>: te llevará a `/login`. Tras entrar, <http://localhost:3000/api/estado> debe responder:

```json
{ "ok": true, "existeArchivo": false }
```

(`existeArchivo` pasa a `true` cuando se guarde por primera vez.) Si algo falla, la respuesta trae
`ok: false` y un mensaje explicando qué revisar.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` / `npm start` | Compilación y servidor de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | Comprobación de tipos (`tsc --noEmit`) |
| `npm test` / `npm run test:watch` | Tests con Vitest |

## Estructura

```
/app         páginas y rutas API
/components  componentes de UI
/lib         dominio: tipos, esquema zod, datos iniciales, almacén (GitHub), cálculo
/scripts     scripts de utilidad
/tests       tests de Vitest
```
