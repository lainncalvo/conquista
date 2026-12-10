# F01 — Infraestructura

| Prioridad | Pista | Depende de | Tiempo | Desbloquea |
|---|---|---|---|---|
| P0 | Principal | — | 12 min | todo |

## Objetivo

Repo público en GitHub con el scaffold, proyecto de Supabase listo y enlazado, y URL pública en Vercel conectada al repo (cada push a `main` despliega producción y cada PR tiene su preview).
**Todo se crea ahora, en el minuto 0.** No existe nada de antes.

## Leé antes

`AGENTS.md` (completo, sobre todo la sección 6 "Entorno") y `PLAN.md` secciones 3 y 4 (subagentes y PRs).

## Archivos

Scaffold de Vite, `package.json`, `.gitignore`, `.env.local`, `.env.example`, `supabase/config.toml`, `public/escudos/`.

## Tareas

1. **Supabase primero** (el proyecto tarda 1–3 min en estar listo; mientras tanto seguí con el paso 2):
   1. Creá una **organización nueva**: `npx supabase orgs create "Conquista" --yes`. Tomá el id con `npx supabase orgs list --output-format json`.
   2. Generá una contraseña de base de datos: 24 caracteres, solo letras y números.
   3. `npx supabase projects create conquista --org-id <ORG> --db-password <PASS> --region sa-east-1 --yes`.
   4. Guardá en `.env.local`: `SUPABASE_PROJECT_REF=<REF>` y `SUPABASE_DB_PASSWORD=<PASS>`.
2. **Repo con el scaffold** (mientras Supabase se crea):
   1. `git init -b main` y `npx supabase init`.
   2. `npm create vite@latest _scaffold -- --template react-ts --no-interactive`. Mové todo el contenido de `_scaffold/` (incluidos archivos ocultos) a la raíz. Borrá `_scaffold/`. No pises los `.md`.
   3. `npm i && npm i @supabase/supabase-js maplibre-gl qrcode && npm i -D @types/qrcode proj4`.
      (`proj4` es para el script de F17.) **Todas las dependencias se instalan acá.** Las otras features no tocan `package.json`.
   4. `.gitignore`: agregá `.env*`, `!.env.example`, `supabase/.temp` y `scripts/data/`.
   5. `src/App.tsx` mínimo: muestra "Conquista" y la tagline.
   6. Copiá los escudos: `mkdir -p public/escudos && cp assets/escudos/*.svg public/escudos/`.
   7. Commit `F01: scaffold` y `gh repo create conquista --public --source . --remote origin --push`. Si el nombre existe: `conquista-rosario`.
3. **Lanzá el subagente Datos con F02** (brief en `PLAN.md` sección 3). Ya puede escribir el SQL mientras terminás F01.
4. **Supabase listo** (`npx supabase projects list --output-format json`, estado activo):
   1. `export SUPABASE_DB_PASSWORD=...` y `npx supabase link --project-ref <REF>`.
   2. `npx supabase projects api-keys --project-ref <REF>` → key `anon` (o `publishable`).
   3. `.env.local`: `VITE_SUPABASE_URL=https://<REF>.supabase.co` y `VITE_SUPABASE_ANON_KEY=<key>`.
   4. `.env.example`: los 4 nombres de variables, sin valores. Commit y push.
5. **Vercel, conectado al repo:**
   1. `vercel link --yes --project conquista`.
   2. `vercel git connect` (une el proyecto con el repo de GitHub: push a `main` = producción, PR = preview).
   3. Cargá cada variable `VITE_` en **Production y Preview**: `printf '%s' "<valor>" | vercel env add <NOMBRE> production` y lo mismo con `preview` (si pregunta por una rama, dejala vacía = todas).
   4. `vercel --prod --yes` para el primer deploy. Guardá la URL de producción y pasásela a Laín.
6. **Auth** en `supabase/config.toml`:
   - `[auth]` → `site_url = "<URL de producción>"`, `enable_anonymous_sign_ins = true`.
   - `[auth.rate_limit]` → `anonymous_users = 1000`. El límite por defecto es ~30 por hora **por IP**, y en la sala todos comparten la IP del Wi-Fi.
   - `npx supabase config push --yes`. Commit y push.

## Aceptación

- [ ] La URL de producción muestra "Conquista" en el celular.
- [ ] El repo es público y tiene el código.
- [ ] Un push a `main` dispara un deploy en Vercel (`vercel ls` o la pestaña del repo).
- [ ] `git ls-files | grep -i env` solo muestra `.env.example`.
- [ ] Login anónimo: `curl -s -X POST "$VITE_SUPABASE_URL/auth/v1/signup" -H "apikey: $VITE_SUPABASE_ANON_KEY" -H "Content-Type: application/json" -d '{}'` devuelve un `access_token`.

## Plan B

- `orgs create` o `projects create` falla → Laín crea la organización y el proyecto en supabase.com (región São Paulo) y te pasa el ref y la contraseña.
- `vercel git connect` falla → Laín conecta el repo en vercel.com (Settings → Git). Mientras tanto, deploy con `vercel --prod --yes` después de cada merge.
- `config push` falla → Laín activa en el dashboard: Authentication → Sign In / Providers → Anonymous. Y sube el límite en Authentication → Rate Limits.

## Fuera de alcance

Tablas y SQL (F02). Código de la app más allá del texto inicial (F03).
