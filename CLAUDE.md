# CLAUDE.md

This file guides Claude Code when working in this repository.

## What this is

This is the React 19 + Vite SPA frontend for NeonGonz, a Mexican fleet-services business. It manages:
- centres, vehicles, services and projects;
- quotes ("cotizaciones") and SAT electronic invoices ("facturas");
- expenses, users and a photo gallery.

- The backend is a Laravel JSON API in the sibling repo `../neongonz_services`, which has its own CLAUDE.md. It describes the domain model and the quote status workflow (`envio → oc → factura → f → complemento/finalizada`) that this UI drives.
- The code is **plain JavaScript (JSX)**, with no TypeScript and no tests.
- UI text, page and component names, and most variables are in **Spanish**, for example `Cotizaciones`, `Centros`, `Nueva`, `Editar`, `formatoMoneda`. Follow that convention. API field names come from the backend and are in English, for example `centre_id` and `invoice_number`.

## Commands

```bash
npm run dev       # Vite dev server over HTTPS (host: true, reachable on LAN)
npm run build
npm run lint      # ESLint 9 flat config (react-hooks, react-refresh)
npm run preview
```

- `npm run dev` reads `cert/key.pem` and `cert/cert.pem`. That folder is gitignored, so on a fresh clone you must create the certs before the dev server will start. HTTPS is needed because the camera and speech APIs only work in secure contexts on mobile.
- `VITE_API_URL` (in `.env.local`) is the backend base URL. Code appends `/api/...` to it.
- `vite.config.js` also has an `/api` proxy pointing at a devtunnels URL. Most code calls `VITE_API_URL` directly rather than going through the proxy.

## Architecture

### Entry and routing
- `src/main.jsx` wraps the app as `AppProvider` → `CotizacionesProvider` → `App`. StrictMode is commented out on purpose.
- `src/App.jsx` defines all routes with react-router v7 under one `Layout`. Access control is done by **conditionally rendering routes**:
  - Admin-only routes are wrapped in `user.role === 'admin'`.
  - Routes for any active user are wrapped in `user?.is_active`.
  - Everything else falls through to `NotFound`.
  - When you add a page, put it in the right block. The backend enforces the same split with its `is_admin` and `is_active` middleware.
- Routes use Spanish slugs: `/centros-de-venta`, `/cotizaciones/nueva`, `/proyectos/:id`, `/gastos`, `/facturas`, and so on.
- Pages live in `src/Pages/<Section>/`. Sub-components specific to a page sit next to it, for example `Cotizaciones/CotizacionesComponents/` and `Proyectos/Proyecto/`.
- Shared UI lives in `src/components/`, with small primitives in `src/components/UI/`.

### API access and auth
- `src/config/axios.js` exports `clienteAxios` (baseURL `VITE_API_URL`). Its interceptor handles any **401** by clearing `localStorage.NEON_GONZ_TOKEN` and hard-redirecting to `/login`.
- Auth is a Sanctum bearer token stored in `localStorage` under `NEON_GONZ_TOKEN`. Requests don't add it automatically. The convention is to pass `requestHeader` from `AppContext`, which is `{ headers: { Authorization: 'Bearer …' } }`:
  ```js
  const { requestHeader } = useContext(AppContext);
  await clienteAxios.get("/api/centres", requestHeader);
  ```
- Errors are shown with `react-toastify`, and `helpers/extractErrorMessages.js` flattens Laravel validation errors.
- Confirmations use `sweetalert2` with `swalConfig()` from `config/variables.js`, which is dark-mode aware.

### State
- **`context/AppContext.jsx`** is the main global store. It holds:
  - the user, token and `requestHeader`;
  - dark mode;
  - the global loading state, shown with NProgress;
  - cached catalog lists (centros, responsables, customers, servicios, productos, usuarios, vehicle types, SAT units, pending invoices);
  - a `fetchX()` function for each catalog, plus the paginated gallery images.

  Pages call these fetchers rather than hitting the API themselves for catalogs.
- **`context/CotizacionesContext.jsx`** holds state for the quote flow that is shared across the Cotizaciones pages: the quote being edited, pending vehicles and projects, the selection (`hooks/useSelection`), the subtotal, the inbox and the active tab.
- **`stores/useTableCacheStore.js`** is a zustand store used by `hooks/useCachedAjax.js`. It provides stale-while-revalidate caching for Tabulator's remote data: it returns cached data right away, then silently calls `replaceData` on the table if fresh data differs.
- `swr` is used in the Proyectos pages. `@tanstack/react-query` is installed but not used.

### Tables
- `components/Tabla.jsx` wraps `react-tabulator`. It also provides XLSX export via `xlsx`, and the backend's Tabulator filters match it.
- Most list pages use `Tabla` with remote `ajaxURL` set to `${VITE_API_URL}/api/<resource>`, and often with `ajaxRequestFunc` from `useCachedAjax`. The backend reads `filters[]`, `search` and `paginate` params.
- Shared Tabulator defaults (Spanish labels, page size 50) are `tabulatorConfig` in `config/variables.js`. Tabulator's CSS theme is imported in `App.jsx`.
- `Tabla2.jsx` and ag-grid are alternatives or leftovers. Check which component a page uses before editing.

### Domain helpers
- `helpers/sat.js` maps SAT catalog codes to labels: `metodosPago` (PUE/PPD), `formasPago`, and others. Use it when you need to show SAT codes.
- `formatoMoneda` (in `config/variables.js`) formats amounts as MXN in the es-MX locale.
- `helpers/fecha.js` handles date formatting (`@formkit/tempo` is also available).
- `utils/downloadFile.js` downloads blobs such as quote PDFs and billing ZIPs.
- `components/MobileScanner.jsx` uses tesseract.js OCR to read vehicle numbers ("eco") from the camera. Projects also use the webcam and speech-recognition packages for capture on mobile.
- Photos come from the backend as temporary R2 URLs. `UI/PhotoViewer.jsx` routes downloads through `/api/photos/proxy` to avoid CORS.

### Styling
- Styling uses Tailwind CSS v4 through `@tailwindcss/vite`. Base styles for form inputs, fieldsets and similar elements live in `@layer components` in `src/index.css`, so plain `<input>` and `<select>` elements are already styled.
- Dark mode is class-based (`@custom-variant dark`, which toggles `.dark` on `<html>`). Always add `dark:` variants alongside light styles.
- Icons come from `lucide-react`. Animations use `motion` and `animate.css`.
- The `@` path alias points to `src/`. Newer code uses it, older code uses relative imports.

## Deployment
- The SPA is deployed on Netlify: `netlify.toml` rewrites every path to `index.html`.
- There is also a `Dockerfile` that builds the app and serves `dist/` with `nginx.conf`, which includes an SPA fallback.

## Gotchas
- `Cotizaciones.jsx` (about 1,500 lines) and `AppContext.jsx` are large. Read the relevant section carefully before editing.
- Some pages build URLs with `import.meta.env.VITE_API_URL` and others use `API_URL` from `src/lib/api.js`. The two are equivalent.
- `cambios.patch` in the root is a scratch file.
- Seasonal assets such as `copo.png`, `gorro-navidad.png` and `react-snowfall` are a Christmas theme.
