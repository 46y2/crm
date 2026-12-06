# Documentación Técnica y Auditoría del Sistema — Outside Co. CRM

**Fecha de revisión:** 6 de diciembre de 2026  
**Versión de aplicación:** `0.0.0` (SPA React + Backend Express + PostgreSQL)

---

## 1. Visión General y Stack Tecnológico

**Outside Co. CRM** es una plataforma web de gestión comercial, operativa y financiera diseñada para consultoría estratégica. Integra en un solo entorno siete módulos operativos, un asistente de IA con confirmación previa (**Siwa**), sincronización bidireccional con **Google Workspace** (Gmail, Google Drive y Google Calendar), un indicador meteorológico vinculado a la ubicación del usuario y un sistema granular de control de acceso basado en perfiles.

| Capa | Tecnologías principales | Ubicación en el repositorio |
| :--- | :--- | :--- |
| **Frontend (SPA)** | React 19, TypeScript, Vite 8, Tailwind CSS v4, `react-bootstrap-icons`, SVG nativo (gráficos y Roadmap) | `/src/` (`App.tsx`, `components/`, `services/`) |
| **Backend / BFF** | Node.js + Express (`tsx` en desarrollo, `esbuild` en producción), puerto `3000` | `/server.ts`, `/src/middleware/` |
| **Base de Datos** | PostgreSQL + Drizzle ORM (`pg`, `drizzle-orm`, `drizzle-kit`) | `/src/db/` (`index.ts`, `schema.ts`, `crm.ts`, `users.ts`) |
| **Autenticación** | Firebase Authentication (Google Sign-In) + `firebase-admin` (verificación de ID Token en servidor) | `/src/lib/firebase.ts`, `/src/middleware/auth.ts` |
| **Google Workspace** | APIs REST de Gmail, Google Drive v3 y Google Calendar v3 mediante token OAuth en memoria (`X-Workspace-Token`) | `/src/services/workspaceServer.ts` |
| **Asistente IA (Siwa)** | `@google/genai` (`gemini-4-hydrogen`) con Function Calling y confirmación en dos pasos | `/src/services/siwaAgentServer.ts`, `/src/components/SiwaAgentWidget.tsx` |
| **Clima y Geocodificación** | Google Maps Platform (Weather API y Geocoding API) a través de proxy en servidor | `/src/services/weatherServer.ts` |

---

## 2. Arquitectura General del Sistema

El servidor Express (`server.ts`) actúa como punto de entrada único en el puerto `3000`: sirve el cliente Vite/React, verifica cada petición autenticada contra Firebase Admin y la lista de usuarios autorizados en PostgreSQL, y actúa como proxy seguro hacia las APIs de terceros manteniendo las llaves privadas (`GEMINI_API_KEY`, `GOOGLE_MAPS_API_KEY`, `DATABASE_URL`) exclusivamente en el servidor.

```mermaid
flowchart TB
  subgraph Client["Navegador del Usuario (React SPA)"]
    UI["LayoutShell + 7 Vistas Modulares"]
    SiwaUI["SiwaAgentWidget (Chat + Tarjetas de Confirmación)"]
    AuthClient["Firebase Client SDK + Workspace Token (Memoria JS)"]
    LocalCache["localStorage (Tema, Sidebar, Caché Demo/Offline)"]
  end

  subgraph Server["Backend Express (server.ts · Puerto 3000)"]
    AuthMW["Middleware requireAuth + Perfil RBAC"]
    CrmRoutes["Rutas CRUD CRM (/api/crm/*)"]
    WsProxy["Proxy Google Workspace (/api/workspace/*)"]
    SiwaProxy["Orquestador Siwa (/api/agent/*)"]
    WeatherProxy["Proxy Clima/Geocoding (/api/weather*)"]
    WebhookEP["Webhook Público Leads (/api/webhooks/lead)"]
  end

  subgraph Data["Persistencia PostgreSQL (Drizzle ORM)"]
    Tables["10 Tablas (users, clientes, contactos, proyectos, comunicaciones, entregables, hitos, tesoreria, catalog_config, app_settings)"]
  end

  subgraph External["Servicios Externos"]
    FirebaseAuth["Firebase Auth & Admin SDK"]
    GoogleWS["Google Drive / Gmail / Calendar APIs"]
    GeminiAPI["Gemini API (gemini-4-hydrogen)"]
    MapsAPI["Google Maps Platform (Geocoding + Weather)"]
    WebForm["Sitio Web / Formularios Externos"]
  end

  UI --> AuthMW
  SiwaUI --> AuthMW
  AuthClient -->|Bearer ID Token + X-Workspace-Token| AuthMW

  AuthMW --> FirebaseAuth
  AuthMW --> CrmRoutes
  AuthMW --> WsProxy
  AuthMW --> SiwaProxy
  UI --> WeatherProxy
  WebForm -->|x-webhook-key| WebhookEP

  CrmRoutes --> Tables
  WebhookEP --> Tables
  SiwaProxy --> Tables
  SiwaProxy --> GeminiAPI
  WsProxy --> GoogleWS
  WsProxy --> Tables
  WeatherProxy --> MapsAPI
```

### Principios clave de ejecución
- **Modo Conectado vs. Modo Demo**: Si no hay sesión Firebase activa, la aplicación ofrece un botón de *Demo* que trabaja localmente sobre `OUTSIDE_INITIAL_DATA` y `localStorage`. Al iniciar sesión con Google, todas las mutaciones pasan por `runCloudMutation` hacia PostgreSQL; al cerrar sesión o caducar credenciales, el caché local se limpia y se restablece al estado inicial.
- **Tokens en memoria vs. disco**: El `accessToken` de Google Workspace (Drive, Gmail, Calendar) se mantiene exclusivamente en memoria JavaScript (`cachedWorkspaceAccessToken` en `src/lib/firebase.ts`) y se envía por la cabecera `X-Workspace-Token` cuando corresponde, evitando su almacenamiento persistente en `localStorage` o `sessionStorage`.

---

## 3. Autenticación, Autorización (RBAC) y Google Workspace OAuth

Cada petición protegida atraviesa el middleware `requireAuth` (`src/middleware/auth.ts`), el cual valida el JWT de Firebase, verifica que el correo exista en `app_settings('authorized_users')` y resuelve su perfil efectivo desde `app_settings('role_profiles')`.

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant SPA as Frontend (firebase.ts / App.tsx)
  participant FB as Firebase Auth / Google OAuth
  participant MW as Middleware requireAuth (auth.ts)
  participant DB as PostgreSQL (users + app_settings)

  U->>SPA: Clic en "Ingresar con Google"
  SPA->>FB: signInWithPopup (scopes: drive, gmail.readonly, gmail.send, calendar)
  FB-->>SPA: Firebase ID Token + Google Workspace OAuth Access Token (en memoria)
  SPA->>MW: GET /api/crm/data (Authorization: Bearer <ID_Token>)
  MW->>FB: verifyIdToken(token)
  FB-->>MW: uid, email, name, picture
  MW->>DB: Consulta authorized_users y role_profiles
  alt Correo no autorizado
    MW-->>SPA: HTTP 403 Acceso denegado
    SPA->>FB: signOutFirebase() + limpia caché local
  else Correo autorizado
    MW->>DB: Upsert usuario en tabla users + construye crmActor
    MW->>DB: getScopedCrmData(crmActor) (filtra módulos, alcance y carpetas)
    MW-->>SPA: HTTP 200 { data, user (permisos, allowedModules, allowedFolders, canUseAgent) }
  end
```

### Matriz de Perfiles por Defecto (`src/db/users.ts`)

| Capacidad / Permiso | `Admin` (Sistema) | `Consultor` | `Ejecutivo` | Perfiles Personalizados |
| :--- | :--- | :--- | :--- | :--- |
| **Alcance de cartera (`scope`)** | Toda la cartera (`all`) | Toda la cartera (`all`) | Solo asignados (`assigned`) | Configurable (`all` / `assigned`) |
| **Módulos visibles (`modules`)** | Los 7 módulos completos | 6 módulos (sin `finanzas`) | 6 módulos (sin `finanzas`) | Selección libre por módulo |
| **Acceso a Finanzas y montos** | Completo | Oculto y valores en `0` en API | Oculto y valores en `0` en API | Depende de incluir `'finanzas'` |
| **Bandeja general (`canViewCompanyInbox`)** | Sí (leads Web/redes/empresa) | No (solo su correo y asignados) | Sí (leads entrantes de empresa) | Configurable (`boolean`) |
| **Asistente IA Siwa (`canUseAgent`)** | Sí | Sí | No | Configurable (`boolean`) |
| **Carpetas Drive (`allowedFolders`)** | Todas (incluyendo nuevas) | `clientes`, `legal`, `biblioteca` | `clientes`, `biblioteca` | Selección por carpeta raíz |
| **Gestión de Configuración** | Catálogo, Carpetas, Usuarios, Perfiles, Webhook | Solo conexión Google Workspace y su perfil | Solo conexión Google Workspace y su perfil | Solo si `isAdmin === true` |

---

## 4. Modelo de Datos y Relaciones (PostgreSQL + Drizzle ORM)

La base de datos consta de **10 tablas** definidas en `/src/db/schema.ts`. A nivel relacional, `contactos.cliente_id` mantiene una llave foránea formal hacia `clientes.id` (`ON DELETE SET NULL`), mientras que los vínculos operativos entre `clientes`, `proyectos`, `comunicaciones`, `entregables`, `hitos` y `tesoreria` se enlazan mediante identificadores textuales normalizados (nombre de `empresa`/`cliente` y clave de proyecto `PRJ-XXX · Iniciativa`), lo que permite flexibilidad ante registros provenientes de Gmail, Drive, Calendar o formularios Web sin nombre formal previo.

```mermaid
erDiagram
  USERS {
    serial id PK
    text uid UK
    text email
    text nombre
    text rol
    text foto_url
    text ubicacion
    double ubicacion_lat
    double ubicacion_lng
  }

  CLIENTES {
    text id PK "CLI-XXX"
    text empresa
    text industria
    text tipo_relacion
    text contacto
    text cargo
    text email
    text telefono
    text direccion
    text maps_url
    text etiqueta_gmail
    text sponsor
    text responsable
    text estado_cuenta
  }

  CONTACTOS {
    text id PK "CON-XXX"
    text cliente_id FK "-> clientes.id (SET NULL)"
    text empresa
    text nombre
    text cargo
    text email
    text telefono
    boolean es_principal
  }

  PROYECTOS {
    text id PK "PRJ-XXX"
    text cliente "Vínculo lógico -> clientes.empresa"
    text iniciativa
    text linea
    text etapa
    text estado
    text prioridad
    int avance
    double honorarios
    double facturado
    double pagado
    double proximo_pago_monto
    text fecha_proximo_pago
    text estado_cobranza
    text responsable
    text drive_url
    text temperatura
  }

  COMUNICACIONES {
    text id PK "COM-XXX"
    text fecha
    text cliente
    text proyecto
    text canal
    text sentido "generado | recibido"
    text estado_revision "por_revisar | aprobado | descartado"
    text origen_ingesta "manual | gmail | web"
    text external_id UK
    text owner_email "Aislamiento bandeja Gmail personal"
  }

  ENTREGABLES {
    text id PK "DOC-XXX"
    text cliente
    text proyecto
    text categoria
    text titulo
    text version
    text estado
    text drive_url
    text preview_url
    text drive_file_id UK
    text folder_path "Raíz Drive / Subcarpeta"
  }

  HITOS {
    text id PK "HIT-XXX"
    text fecha
    text bloque
    text cliente
    text proyecto
    text tipo_evento
    text titulo
    text estado
    text google_event_id
    text lane "minuta | benchmark | tronco | insumo | propuesta"
    text channel "lead | mail | whatsapp | reunion | entregable"
  }

  TESORERIA {
    text id PK "TES-XXX"
    text fecha
    text tipo_documento
    text num_documento
    text glosa
    text cliente
    text proyecto
    double neto
    text fecha_pago
    double monto_pago
    text estado
    jsonb attachment "Archivo respaldo HTTPS"
  }

  CATALOG_CONFIG {
    text key PK "main_catalog"
    jsonb columns
    jsonb sheet_options
  }

  APP_SETTINGS {
    text key PK "authorized_users | role_profiles | drive_root_folders | webhook_key"
    text value "JSON o secreto hex"
  }

  CLIENTES ||--o{ CONTACTOS : "tiene múltiples (FK cliente_id)"
  CLIENTES ||--o{ PROYECTOS : "asocia por empresa"
  CLIENTES ||--o{ COMUNICACIONES : "registra historial"
  PROYECTOS ||--o{ COMUNICACIONES : "vincula seguimiento"
  PROYECTOS ||--o{ ENTREGABLES : "respalda documentos"
  PROYECTOS ||--o{ HITOS : "planifica en Roadmap"
  PROYECTOS ||--o{ TESORERIA : "genera movimientos"
```

### Nota técnica de integridad entre tablas
- **Sincronización Contacto Principal ↔ Cliente (`src/db/crm.ts`)**: Al crear o editar un registro en `contactos` con `esPrincipal: true`, el backend desmarca otros contactos principales del mismo `cliente_id` dentro de una transacción SQL y replica `nombre`, `cargo`, `email` y `telefono` directamente sobre la ficha padre en `clientes`.
- **Recálculo automático de Proyecto desde Tesorería**: Al crear, editar o eliminar un movimiento en `tesoreria` asociado a un proyecto (`PRJ-XXX`), el servidor recalcula de forma agregada `facturado`, `pagado`, `proximoPagoMonto`, `fechaProximoPago` y `estadoCobranza` en la tabla `proyectos`.

---

## 5. Relaciones entre Módulos y Flujos Cruzados

El sistema está diseñado como una red conectada donde la información fluye sin re-digitación entre captación, ejecución comercial, gestión documental, agenda y cobranza:

```mermaid
flowchart LR
  Inbox["1. Comunicaciones · Bandeja 'A revisar' (Gmail 14d / Webhook Web)"]
  Clientes["2. Clientes & Contactos"]
  Proyectos["3. Proyectos & Pipeline"]
  Roadmap["4. Calendario & Roadmap SVG (Sync Google Calendar)"]
  Entregables["5. Entregables (Explorador Google Drive)"]
  Finanzas["6. Finanzas & Tesorería"]
  Dashboard["7. Dashboard Ejecutivo"]

  Inbox -->|"Aprobar lead o Crear Cliente/Proyecto"| Clientes
  Inbox -->|"Promover a iniciativa comercial"| Proyectos
  Inbox -->|"Enviar a Roadmap"| Roadmap

  Clientes <-->|"Sincroniza contacto principal"| Proyectos
  Clientes -->|"Enviar Mail (Gmail) / WhatsApp / Maps / Hito"| Roadmap

  Proyectos <-->|"Recalcula facturado, pagado y cobranza"| Finanzas
  Proyectos -->|"Sube/vincula archivo"| Entregables
  Proyectos -->|"Crea hito comercial"| Roadmap

  Entregables -->|"Programa revisión"| Roadmap
  Roadmap -->|"Visualiza documentos vinculados del proyecto"| Entregables
  Finanzas -->|"Hito de facturación/pago"| Roadmap

  Proyectos --> Dashboard
  Clientes --> Dashboard
  ComunicacionesLog["Bitácora CRM Aprobada"] --> Dashboard
  Inbox -->|"Aprobación pasa a Bitácora"| ComunicacionesLog
  Roadmap --> Dashboard
  Finanzas --> Dashboard
```

---

## 6. Descripción Detallada de Módulos y Capacidades Transversales

### 6.1 Módulos Principales (Vistas)
1. **Dashboard Ejecutivo (`DashboardView.tsx`)**:
   - Presenta 4 KPIs superiores (Clientes Activos, Leads & Negociación, Tareas / Follow-Up en los próximos 7 días, y Ventas Cerradas o Meta Comercial según permisos financieros).
   - **Embudo Pipeline Comercial** interactivo en SVG con tarjeta giratoria hacia tabla detallada por etapa.
   - **Agenda Follow-Up (7 y 15 días)** con vista lista y mini-calendario mensual.
   - **Actividad Últimos 7 Días**, **Desglose de Ventas** (Donut por línea de servicio, oculto si no hay permiso financiero), **Engagement Polar** (Radar de 10 canales de comunicación) y **Avance por Etapa Framework Outside** (5 etapas: Conocer, Diseñar, Activar, Medir, Evolucionar).
2. **Proyectos & Pipeline (`ProyectosView.tsx`)**:
   - Vistas intercambiables de **Tabla** y **Tablero Kanban** de 6 columnas según estado del proyecto.
   - Panel lateral (*Drawer*) con pestañas de detalle, resumen ejecutivo, temperatura automática (`hot`, `warm`, `cold`), cálculo financiero de honorarios/facturado/pagado (condicionado a `canViewFinanzas`) y accesos directos a Entregables, Comunicaciones, Gmail, WhatsApp y creación de Hitos en Roadmap.
3. **Clientes & Contactos (`ClientesView.tsx`)**:
   - Directorio dual con selector **Empresas** / **Contactos** (`1:N`).
   - Enlace directo a Google Maps (`mapsUrl` validado como HTTPS o búsqueda por dirección), marcación telefónica (`tel:`), envío de correo por Gmail API, plantilla de WhatsApp (`wa.me`) y envío a Roadmap.
4. **Comunicaciones & Bandeja de Entrada (`ComunicacionesView.tsx`)**:
   - Tres pestañas: **Bitácora CRM** (aprobados), **A revisar** (`por_revisar`, con insignia de conteo) y **Descartados**.
   - **Ingesta automática y manual desde Gmail** (últimos 14 días, deduplicado por `externalId` con prefijo `gmail:`) y **Webhook público** para formularios Web/redes (`origenIngesta: 'web'`).
   - **Aislamiento de privacidad**: Los correos de Gmail llevan `ownerEmail` del usuario que sincronizó, permaneciendo invisibles para otros usuarios; los leads externos (`web`) son visibles únicamente para `Admin` o perfiles con `canViewCompanyInbox: true`.
   - Permite aprobar inline, descartar o crear un Prospecto + Proyecto + Bitácora desde un lead en un solo flujo.
5. **Entregables & Google Drive (`EntregablesView.tsx`)**:
   - Explorador jerárquico estilo *Finder* que combina carpetas raíz configurables (`Clientes`, `Legal`, `Biblioteca de Conocimiento` y carpetas personalizadas) con navegación en tiempo real sobre **Google Drive** (`/api/workspace/drive/list`).
   - Soporta subida directa de archivos binarios (`fileBase64` en servidor hacia Drive + registro en PostgreSQL), sincronización automática por carpetas, papelera en Drive y previsualización embebida segura en modal (`previewUrl`).
6. **Calendario & Roadmap (`CalendarioView.tsx`)**:
   - Tres vistas: **Roadmap Customer Journey** (diagrama SVG bifurcado en 5 carriles: `minuta`, `benchmark`, `tronco`, `insumo`, `propuesta` y nodos codificados por canal), **Cronograma vertical** y **Tabla de Hitos**.
   - Sincronización bidireccional con **Google Calendar** (`/api/workspace/calendar/sync`, creación/edición/eliminación de eventos mediante `googleEventId`).
   - Modal lateral con acceso a documentos vinculados del cliente/proyecto y previsualización rápida.
7. **Finanzas & Tesorería (`FinanzasView.tsx`)**:
   - Protegido estrictamente por el módulo `finanzas` tanto en frontend como en backend (`actorCanViewFinanzas`).
   - 4 KPIs de tesorería, gráfico SVG combinado de flujo de caja en ventana móvil de **13 meses** (`-6` meses históricos, mes actual y `+6` meses proyectados), desglose por cliente/proyecto y tabla completa de movimientos con respaldo adjunto (`attachment`) y envío a Roadmap.

### 6.2 Capacidades Transversales
- **Asistente IA Siwa (`SiwaAgentWidget.tsx` + `siwaAgentServer.ts`)**:
  - Botón circular flotante / acceso en cabecera superior derecha con indicador de estado y tooltip.
  - Utiliza el modelo **`gemini-4-hydrogen`** con contexto dinámico acotado a los permisos exactos del usuario (`getScopedCrmContext`).
  - **Ejecución segura en dos pasos**: Las herramientas de lectura responden en el mismo turno; las herramientas de creación, edición y eliminación (`propose_*`) **nunca** modifican la base de datos directamente, sino que registran una propuesta temporal (TTL de 15 minutos, vinculada al `uid`) y muestran una tarjeta de resumen visual antes de que el usuario confirme explícitamente vía `POST /api/agent/confirm`.
- **Clima en Cabecera y Perfil (`weatherServer.ts` + `EditProfileModal`)**:
  - Muestra icono meteorológico del día y temperaturas máxima/mínima en la cabecera superior derecha a partir de las coordenadas (`ubicacionLat`, `ubicacionLng`) guardadas en el perfil del usuario.
  - En *Editar perfil*, el usuario puede escribir su ciudad/dirección (geocodificada mediante Google Maps Geocoding API) o capturar su ubicación actual del navegador (reverse geocoding).
- **Menú de Configuración Unificado (`WorkspaceModals.tsx` -> `VariablesModal`)**:
  - Agrupa en 5 pestañas administrativas y operativas: **Variables** (catálogos del CRM), **Carpetas & Drive** (raíces dinámicas del explorador), **Usuarios Autorizados** (alta, baja y asignación de perfil), **Perfiles y Módulos** (RBAC completo incluyendo Siwa y carpetas Drive) y **Google Workspace** (estado de conexión OAuth y reconexión de scopes).

### Flujo de Seguridad del Asistente IA Siwa

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario (canUseAgent = true)
  participant Widget as SiwaAgentWidget
  participant API as server.ts (/api/agent/*)
  participant Agent as siwaAgentServer.ts
  participant Gemini as Gemini (gemini-4-hydrogen)
  participant DB as PostgreSQL

  U->>Widget: "Actualiza avance del proyecto PRJ-001 a 80%"
  Widget->>API: POST /api/agent/chat (Bearer Token)
  API->>API: Verifica canUseAgent + Rate Limit (40 req / 5 min)
  API->>Agent: runSiwaChatTurn(uid, actor, message)
  Agent->>Gemini: Envía instrucción RBAC + tools filtradas por módulos
  Gemini-->>Agent: Tool call: search_proyectos("PRJ-001")
  Agent->>DB: getScopedCrmContext(actor)
  DB-->>Agent: Proyecto PRJ-001 (solo si está en alcance del actor)
  Agent-->>Gemini: Resultado lectura
  Gemini-->>Agent: Tool call: propose_update_record(PRJ-001, avance=80)
  Agent->>Agent: Guarda PendingProposal (TTL 15 min, atado a uid, sin escribir en BD)
  Agent-->>API: { reply, proposals: [Tarjeta Antes/Después] }
  API-->>Widget: Muestra resumen y botones Confirmar / Cancelar

  U->>Widget: Clic en "Confirmar y ejecutar"
  Widget->>API: POST /api/agent/confirm { proposalId, action: "confirm" }
  API->>Agent: executeConfirmedSiwaProposal(proposalId, uid, actor)
  Agent->>Agent: Valida uid dueño, vigencia, permisos y consume token único
  Agent->>DB: updateProyectoRecord(PRJ-001, { avance: 80 })
  Agent-->>API: { ok: true, data: getScopedCrmData(actor) }
  API-->>Widget: Actualiza estado global del CRM en pantalla
```

#### Herramientas declaradas para Siwa

| Categoría | Herramienta | Restricción / Comportamiento |
| :--- | :--- | :--- |
| **Lectura** | `get_crm_summary` | Omite totales financieros si `!canViewFinanzas` |
| **Lectura** | `get_catalog_options` | Oculta listas financieras si `!canViewFinanzas` |
| **Lectura** | `search_proyectos`, `search_clientes_contactos`, `search_comunicaciones`, `search_calendario`, `search_entregables` | Filtran exclusivamente sobre `getScopedCrmContext(actor)` |
| **Lectura** | `search_tesoreria` | Solo se declara y ejecuta si el perfil tiene acceso a `finanzas` |
| **Mutación (2 pasos)** | `propose_create_record`, `propose_update_record`, `propose_delete_record` | Solo permiten tipos de entidad cuyos módulos posee el usuario; generan propuesta en memoria que exige confirmación manual explícita |

---

## 7. Inventario de Endpoints API (`server.ts`)

| Grupo | Métodos y Rutas | Autorización requerida |
| :--- | :--- | :--- |
| **Salud y Clima** | `GET /api/health`, `GET /api/weather`, `GET /api/weather/geocode` | Público con límite por IP (`45 req / 5 min`) para clima |
| **CRM Lectura y Catálogo** | `GET /api/crm/data`, `PUT /api/crm/catalog`, `POST /api/crm/import` (`Admin`), `PATCH /api/crm/profile` | Usuario autorizado (`import` solo `Admin`) |
| **Entidades CRM (CRUD)** | `POST/PATCH/DELETE` sobre `/api/crm/proyectos`, `/clientes`, `/contactos`, `/comunicaciones`, `/entregables`, `/calendario`, `/tesoreria` | Usuario autorizado + módulo respectivo + verificación de propiedad/alcance |
| **Google Workspace** | `POST /api/workspace/gmail/sync`, `POST /api/workspace/gmail/send`, `POST /api/workspace/drive/list`, `POST /api/workspace/drive/sync`, `POST /api/workspace/calendar/sync` | Usuario autorizado + cabecera `X-Workspace-Token` + permisos de módulo/carpeta |
| **Webhook Externo** | `GET /api/crm/webhook-key` (`Admin`), `POST /api/crm/webhook-key/rotate` (`Admin`), `POST /api/webhooks/lead` | Llave secreta `webhookKey` (`timingSafeEqual`) + límite IP (`60 req / 5 min`) |
| **Carpetas, Usuarios y Perfiles** | `GET/POST/DELETE /api/crm/drive-folders`, `PUT /api/crm/drive-folders/access`, `GET/POST/PATCH/DELETE /api/crm/authorized-users`, `GET/POST/DELETE /api/crm/role-profiles` | Lectura filtrada para usuarios; escritura exclusiva de `Admin` |
| **Agente IA Siwa** | `POST /api/agent/chat`, `POST /api/agent/confirm` | Usuario autorizado + `canUseAgent` + límite (`40 req / 5 min` por usuario) |

---

## 8. Resultados de la Auditoría del Sistema y Recomendaciones

### 8.1 Controles y salvaguardas verificadas en código
1. **Protección de llaves y secretos**: `GEMINI_API_KEY` y `GOOGLE_MAPS_API_KEY` permanecen exclusivamente en `process.env` del servidor; ningún componente cliente los lee ni los incluye en el bundle.
2. **Consultas parametrizadas**: Toda la capa de persistencia (`src/db/crm.ts`, `src/db/users.ts`) emplea métodos tipados de Drizzle ORM sin interpolación de SQL crudo.
3. **Saneamiento de URLs e imágenes**: `sanitizeHttpsUrl` valida el protocolo `https:` antes de persistir o renderizar enlaces externos (`driveUrl`, `mapsUrl`, `urlOrigen`, adjuntos de tesorería); `normalizeProfilePhotoUrl` bloquea SVGs embebidos y restringe imágenes `data:image` a formatos rasterizados de máximo ~45 KB.
4. **Aislamiento de datos por perfil y bandeja**: Los montos financieros de proyectos y la tabla `tesoreria` son filtrados en el servidor cuando el perfil no incluye `finanzas`; los correos de Gmail son privados por `ownerEmail`; las subcarpetas de Google Drive validan su ancestro autorizado (`verifyDriveFolderDescendant`).
5. **Confirmación obligatoria en Siwa**: Ninguna operación de creación, edición o borrado solicitada por lenguaje natural puede ejecutarse en un solo paso ni por un `uid` distinto al solicitante.

### 8.2 Endurecimientos aplicados durante esta auditoría
1. **Confinamiento completo de subidas y traslados en Google Drive (`server.ts`)**: Se cerró el caso en que una subida sin `targetFolderId` explícito podía recurrir a `projectDriveUrl` o a la raíz sin pasar por `verifyDriveFolderDescendant` para usuarios no administradores; adicionalmente, la actualización de ruta (`PATCH /api/crm/entregables/:id`) ahora valida permisos sobre la carpeta destino.
2. **Protección contra abuso en Webhook de Leads (`server.ts`)**: Se incorporó límite de tasa por IP (`60 req / 5 min`) previo a la verificación de llave y acotado estricto de longitud en todos los campos entrantes (`nombre`, `email`, `empresa`, `mensaje`, `canal`, `asunto`, `externalId`).
3. **Minimización de directorio de usuarios autorizados (`server.ts`)**: `GET /api/crm/authorized-users` ahora entrega únicamente el registro propio del usuario conectado cuando no es `Admin`, evitando la exposición innecesaria de correos y roles de terceros.
4. **Limpieza total de sesión y caché local (`src/App.tsx`)**: Al cerrar sesión (`handleLogout`) o recibir un rechazo de autorización (`401`/`403`), la aplicación limpia `localStorage` (`outside_crm_cached_data_v2`), borra tokens en memoria y reinicia el estado en pantalla hacia la plantilla base.
5. **Validación defensiva de enlaces en Ficha de Cliente (`src/components/views/ClientesView.tsx`)**: `getMapsHref` aplica `sanitizeHttpsUrl` también en el cliente antes de renderizar el enlace de Google Maps.

### 8.3 Recomendaciones arquitectónicas para evolución futura
- **Normalización de claves referenciales**: Actualmente varias tablas relacionan cliente y proyecto por nombre o texto compuesto (`empresa`, `"PRJ-001 · Iniciativa"`). A medida que el volumen supere varios miles de registros o se requiera renombrar empresas con frecuencia, conviene añadir columnas `cliente_id` y `proyecto_id` con índices y llaves foráneas opcionales para mantener la consistencia automática en cascada.
- **Estado distribuido para múltiples réplicas**: Tanto las cubetas de límite de tasa en `server.ts` como el mapa `pendingProposals` de Siwa (`src/services/siwaAgentServer.ts`) residen en memoria del proceso Node.js. Mientras el servicio corra en una única instancia funciona de forma óptima; si en el futuro se despliega en múltiples réplicas horizontales, se recomienda migrar las propuestas pendientes de Siwa a una tabla en PostgreSQL (o Redis) con columna `expires_at`.
- **Mantenimiento de dependencias**: Las auditorías actuales detectan únicamente avisos menores en dependencias transitivas de compilación (`esbuild` dentro de `drizzle-kit`) y en submódulos no utilizados de Firestore dentro del SDK de Firebase (`@grpc/grpc-js`), sin impacto en tiempo de ejecución dado que la persistencia utiliza PostgreSQL y solo se emplea Firebase Auth. Mantener `drizzle-kit` y `firebase` actualizados en futuras ventanas de mantenimiento eliminará dichos avisos.
