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

Antes de desplegar, comprueba las variables (no muestra los valores):

```bash
npm run verificar-entorno
```

## 5. Desplegar en Vercel

### 5.0 Subir el código a GitHub (solo la primera vez)

El código va en un repositorio **privado** distinto del de datos, por ejemplo `rutacheste`:

1. En GitHub: **New repository** → nombre `rutacheste` → **Private** → sin README → **Create repository**.
2. En la carpeta del proyecto:

   ```bash
   git init
   git add .
   git commit -m "RutaCheste"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/rutacheste.git
   git push -u origin main
   ```

   `.env.local` no se sube: está en `.gitignore`.

### 5.1 Crear el proyecto en Vercel

1. Entra en <https://vercel.com> con **Continue with GitHub**.
2. **Add New… → Project** → busca `rutacheste` → **Import**. Si no aparece, pulsa *Adjust GitHub App
   Permissions* y da acceso a ese repo.
3. **Project Name**: `rutacheste` (de él sale la URL `https://rutacheste.vercel.app`, si está libre).
4. **Framework Preset**: Next.js (se detecta solo). **No cambies** Build Command, Output Directory ni Install
   Command. La versión de Node (24) la toma de `package.json`.
5. Despliega **Environment Variables** y añade las 8 variables de la sección 4 de `CLAUDE.md`:

   | Name | Value |
   |---|---|
   | `GITHUB_TOKEN` | el token `github_pat_…` |
   | `GITHUB_OWNER` | tu usuario de GitHub |
   | `GITHUB_REPO` | `rutacheste-datos` |
   | `GITHUB_DATA_PATH` | `data.json` |
   | `GITHUB_BRANCH` | `main` |
   | `AUTH_SECRET` | el secreto en base64 |
   | `PASSWORD_HASH_YO` | lo que imprime `npm run hash` para Martin |
   | `PASSWORD_HASH_ETHAN` | lo que imprime `npm run hash` para Ethan |

   - El valor es **solo lo que va después del `=`** en `.env.local`, **sin comillas** ni espacios.
     Un truco: puedes pegar el contenido completo de `.env.local` en el primer campo *Key* y Vercel lo reparte solo.
   - Marca **solo el entorno Production** (desmarca Preview y Development). Así los despliegues de prueba de
     otras ramas no pueden escribir en los datos reales.
6. **Deploy** y espera a que termine (1–2 minutos).

### 5.2 La dirección de la web

Vercel asigna una URL del tipo `https://<nombre>.vercel.app`. Para dejarla en `https://rutacheste.vercel.app`:
*Project → Settings → Domains → Add* → escribe `rutacheste.vercel.app` → **Add**. Si está libre, queda asignada al
momento (si no, prueba otra, p. ej. `rutacheste-<algo>.vercel.app`).

### 5.3 Comprobar que funciona

1. Abre la web: debe llevarte a `/login`.
2. Entra como **Martin**: sale la ventana de reglas; pulsa **Entendido**. Cierra sesión y entra como **Ethan**.
3. Registra un día cualquiera y comprueba que en el repo `rutacheste-datos` aparece un commit nuevo
   (`[yo] registrar día — …`).

### 5.4 Mantenimiento

- **Nuevas versiones**: cada `git push` a `main` vuelve a desplegar automáticamente.
- **Cambiar una variable**: tras editarla en *Settings → Environment Variables*, ve a *Deployments* → menú `⋯` del
  último despliegue → **Redeploy**. Si no, el cambio no se aplica.
- **Renovar el token cada septiembre**: crea uno nuevo en GitHub (mismos permisos que en la sección 2), sustituye
  `GITHUB_TOKEN` en Vercel y haz **Redeploy**. Después borra el token antiguo en GitHub.

### 5.5 Añadir la web a la pantalla de inicio del móvil

- **iPhone (Safari)**: abre la web → botón **Compartir** → **Añadir a pantalla de inicio** → **Añadir**.
- **Android (Chrome)**: abre la web → menú **⋮** → **Añadir a pantalla de inicio** (o **Instalar aplicación**).

Se abre a pantalla completa, con su icono, como una app. La sesión dura 30 días.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` / `npm start` | Compilación y servidor de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | Comprobación de tipos (`tsc --noEmit`) |
| `npm test` / `npm run test:watch` | Tests con Vitest |
| `npm run hash` | Genera el hash de una contraseña (para `PASSWORD_HASH_*`) |
| `npm run verificar-entorno` | Comprueba las variables de entorno sin mostrar sus valores |
| `npm run generar-iconos` | Vuelve a generar los iconos de la app (solo si cambia el diseño) |

## Estructura

```
/app         páginas y rutas API
/components  componentes de UI
/lib         dominio: tipos, esquema zod, datos iniciales, almacén (GitHub), cálculo
/scripts     scripts de utilidad
/tests       tests de Vitest
```
