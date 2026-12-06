# Security Summary

- **Reviewed Files**: 19 source and configuration files across backend routes, authentication middleware, PostgreSQL schema/queries, Google Workspace/Gemini/Weather server integrations, frontend views, and modals (`server.ts`, `src/middleware/auth.ts`, `src/db/schema.ts`, `src/db/crm.ts`, `src/db/users.ts`, `src/services/workspaceServer.ts`, `src/services/siwaAgentServer.ts`, `src/services/weatherServer.ts`, `src/services/api.ts`, `src/services/cloudApi.ts`, `src/App.tsx`, `src/components/modals/WorkspaceModals.tsx`, and all 7 view modules).
- **Issues Resolved**: 5 verified issues patched across server endpoints, client session lifecycle, and UI link sanitization.

| Area Checked | Outcome |
| :--- | :--- |
| Drive upload & folder move access control | Resolved — enforced verified folder destination checks for non-admins even when explicit folder IDs are omitted or paths change |
| Public lead ingestion webhook protection | Resolved — added per-IP request throttling and strict length limits on all incoming payload fields |
| Authorized user roster visibility | Resolved — restricted `GET /api/crm/authorized-users` so non-admins only receive their own entry |
| Browser cache cleanup on sign-out / revocation | Resolved — cleared cached CRM records from `localStorage` and reset in-memory state on sign-out or `401`/`403` responses |
| External client map link rendering | Resolved — applied strict `https:` sanitization to custom `mapsUrl` links in the client directory |
| Database query parameterization & secrets | Verified — 100% Drizzle ORM parameterized queries; Gemini and Google Maps API keys remain server-only |
| AI agent action confirmation & scope | Verified — Siwa read tools enforce actor permissions/scope and write/delete tools require explicit two-step user confirmation tied to `uid` |
| HTML injection & upload safety | Verified — no raw HTML injection sinks; profile images block SVG data URIs and cap size; Google Workspace tokens stay in JS memory only |

## PoC Verification

1. **Drive Upload & Folder Move Confinement (`server.ts:769-819`, `server.ts:840-870`)**:
   - **Scenario**: A non-admin user without access to a restricted folder (e.g., `Legal`) attempts to upload a file to `POST /api/crm/entregables` omitting `targetFolderId` / `folderId` / `rootFolderKey` while passing a `projectDriveUrl` pointing to an unauthorized Drive folder, or attempts to move a document into an unauthorized folder via `PATCH /api/crm/entregables/:id`.
   - **Trace**: `POST /api/crm/entregables` now computes `effectiveUploadFolderId = targetUploadFolderId || extractDriveFileId(body.projectDriveUrl || '')`. When `!actor.isAdmin` and a binary upload is provided, an empty `effectiveUploadFolderId` returns HTTP `403`, and any non-empty target is verified against `verifyDriveFolderDescendant(wsToken, effectiveUploadFolderId, allowedAncestorIds)` before `uploadFileToDrive` runs. On `PATCH /api/crm/entregables/:id`, providing `folderPath` or `rootFolderKey` checks the resolved root folder against `actor.allowedFolders` and returns HTTP `403` if unauthorized.

2. **Public Webhook Request Throttling & Input Bounds (`server.ts:167-181`, `server.ts:403-456`)**:
   - **Scenario**: An external caller sends high-frequency requests or oversized text payloads to `POST /api/webhooks/lead`.
   - **Trace**: `checkWebhookRateLimit(req)` runs before key verification and caps requests at 60 per IP per 5-minute window, returning HTTP `429` once exceeded. Incoming fields (`webhookKey`, `nombre`, `email`, `empresa`, `mensaje`, `canal`, `externalId`, `asunto`) are trimmed and bounded via `.slice(...)` before hashing or inserting into `comunicaciones`.

3. **Authorized User Directory Minimization (`server.ts:1320-1342`)**:
   - **Scenario**: A signed-in non-admin user (`Consultor` or `Ejecutivo`) requests `GET /api/crm/authorized-users`.
   - **Trace**: The server resolves `isAdmin = Boolean(req.isAuthorizedAdmin)` and filters `visibleUsers` to `users.filter((u) => u.email.trim().toLowerCase() === actorEmail)` when `!isAdmin`, preventing non-administrators from reading colleagues' emails and assigned roles while keeping the profile metadata intact for UI rendering.

4. **Cached CRM Data Purge on Sign-Out & Access Denial (`src/App.tsx:310-319`, `src/App.tsx:465-489`, `src/App.tsx:605-635`)**:
   - **Scenario**: A user signs in with a cloud account, caches CRM data in `localStorage` (`outside_crm_cached_data_v2`), and then signs out or has access revoked (`401`/`403`).
   - **Trace**: `clearCachedSessionData()` removes `STORAGE_KEYS.CACHED_DATA` from `localStorage`, resets React `data` state to a clean copy of `OUTSIDE_INITIAL_DATA`, and resets `filters` to `DEFAULT_FILTERS`. It is invoked in `handleLogout()`, in both `403` access-denied handlers, and in the `401` session-expiration handler alongside `clearWorkspaceAccessToken()`.

5. **Safe External Maps URLs in Client Directory (`src/components/views/ClientesView.tsx:378-384`)**:
   - **Scenario**: A client record contains a non-HTTPS `mapsUrl` value in local/demo state or imported data.
   - **Trace**: `getMapsHref(c)` passes `c.mapsUrl` through `sanitizeHttpsUrl(c.mapsUrl)` before returning it as an `<a href>` target, falling back safely to an encoded `https://www.google.com/maps/search/?api=1&query=...` link when invalid.
