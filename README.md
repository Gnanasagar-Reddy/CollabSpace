# CollabSpace

**Write together. Manage access. Keep a history.**

CollabSpace is a collaborative rich-text document editor built with React and Node.js. It combines live editing, document sharing, online presence, and version history in a workspace with separate services for collaboration and background persistence.

## High-level architecture

```mermaid
flowchart LR
    User["User's browser"]
    Frontend["React + Tiptap frontend<br/>Vite :5173"]
    Proxy["Load balancer<br/>localhost:80"]
    API["Express API instances<br/>:5001 · :5002 · :5003"]
    CRDT["Hocuspocus + Yjs<br/>WebSocket :1234"]
    Redis[("Redis<br/>Socket.IO adapter, presence,<br/>drafts and BullMQ queue")]
    Worker["Document save worker"]
    Mongo[("MongoDB<br/>users, documents, Yjs state,<br/>invitations and version history")]

    User --> Frontend
    Frontend -->|"REST: auth, documents,<br/>sharing, save, history"| Proxy
    Frontend -->|"Socket.IO: presence<br/>and notifications"| Proxy
    Proxy --> API

    Frontend -->|"Yjs updates: live editing"| CRDT
    CRDT -->|"Persist document state"| Mongo

    API -->|"Read and write application data"| Mongo
    API <-->|"Presence, cross-instance events<br/>and queued drafts"| Redis
    Redis -->|"Delayed save jobs"| Worker
    Worker -->|"Persist eligible drafts"| Mongo

    classDef browser fill:#F1F5F9,stroke:#64748B,color:#0F172A,stroke-width:2px
    classDef frontend fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px
    classDef proxy fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
    classDef api fill:#E0E7FF,stroke:#4F46E5,color:#312E81,stroke-width:2px
    classDef crdt fill:#F3E8FF,stroke:#9333EA,color:#581C87,stroke-width:2px
    classDef redis fill:#FFEDD5,stroke:#EA580C,color:#7C2D12,stroke-width:2px
    classDef worker fill:#DCFCE7,stroke:#16A34A,color:#14532D,stroke-width:2px
    classDef mongo fill:#CCFBF1,stroke:#0D9488,color:#134E4A,stroke-width:2px

    class User browser
    class Frontend frontend
    class Proxy proxy
    class API api
    class CRDT crdt
    class Redis redis
    class Worker worker
    class Mongo mongo
```

The editor uses **Hocuspocus/Yjs for live text collaboration**. Socket.IO handles **online presence and document notifications**. Pressing Save confirms the current Yjs state is persisted, then creates a checkpoint in version history through the API.


The editor sends live content changes through **Yjs and Hocuspocus**. **Socket.IO** carries presence, restoration, and permission-change events. A separate Socket.IO HTML draft pipeline supports background saves; the current editor uses Hocuspocus for content synchronization and persistence.

![CollabSpace High-Level Design](docs/images/collabspace-hld-exact.png)


[Features](#features) · [How It Works](#how-it-works) · [Local Setup](#local-setup) · [API](#api-overview) · [Development](#development-and-checks)

## Features

- **Collaborative editing:** multiple users edit the same document with Yjs handling concurrent changes.
- **Rich-text tools:** headings, lists, task lists, links, tables, text alignment, colors, highlighting, and character counts.
- **Document workspace:** create, rename, search, and delete documents; browse owned, shared, recent, and starred documents.
- **Controlled sharing:** invite an existing user by email as an editor or viewer. Invitations appear inside the app for acceptance or rejection.
- **Online presence:** see who is connected to the current document, including connections across API instances.
- **Version history:** save snapshots, preview earlier content, and restore retained versions. The latest 30 versions are kept, with consecutive identical snapshots deduplicated.
- **Session management:** short-lived access tokens, rotating refresh tokens, protected routes, and automatic HTTP token refresh.
- **Responsive interface:** light and dark themes, a document dashboard, and an editor with collaboration controls.

Starred documents are stored per user in the current browser's local storage. They do not synchronize between devices.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 8, React Router, Tailwind CSS 4, Axios |
| Editor | Tiptap 3, Yjs, Hocuspocus provider |
| HTTP API | Node.js, Express 5, Mongoose |
| Live communication | Hocuspocus 3, Socket.IO 4, Socket.IO Redis adapter |
| Storage | MongoDB, Redis |
| Background jobs | BullMQ |
| Load balancing | Nginx, three API instances, three Hocuspocus instances |
| Authentication | JWT, HTTP-only refresh cookies, scrypt password hashing |
| Checks | Node.js test runner, ESLint, Vite production build |

## How It Works

### Live collaboration

1. The browser loads document metadata and the user's role from the REST API.
2. Tiptap binds the editor to a local Yjs document and connects to Hocuspocus using an access token.
3. Hocuspocus verifies the user, document access, and collaboration session version. Viewer connections are read-only.
4. Yjs updates synchronize between collaborators. Hocuspocus stores both rendered HTML and encoded Yjs state in MongoDB, with a 250 ms debounce and a 1 second maximum debounce.
5. A separate Socket.IO connection joins the document room to receive presence and document lifecycle events.

Nginx distributes new connections across three Hocuspocus instances using `least_conn`. The Hocuspocus Redis extension synchronizes Yjs updates and awareness across instances. MongoDB stores one canonical initial Yjs state and merges concurrent snapshots with compare-and-swap writes, so separate instances cannot overwrite each other's durable edits. Restore session checks remain part of every write.

Redis synchronization distributes connections and improves availability; instances serving the same document still process its updates. It does not divide one busy document's editing CPU cost by the number of servers. See the [Hocuspocus Redis extension documentation](https://tiptap.dev/docs/hocuspocus/server/extensions/redis).

```mermaid
flowchart LR
    Browser --> Nginx["Docker Nginx :80"]
    Nginx --> APIs["3 API / Socket.IO instances"]
    Nginx --> Collaboration["3 Hocuspocus / Yjs instances"]
    APIs <--> Redis
    Collaboration <--> Redis
    APIs --> MongoDB
    Collaboration --> MongoDB
```

Permissions are rechecked when collaboration messages arrive and periodically for connected users. Removing access closes the affected collaboration connection; changing an editor to a viewer makes the connection read-only.

### Saving and restoring versions

Live persistence and saved history serve different purposes. Hocuspocus automatically persists the evolving document. The explicit **Save** action first waits for a persistence acknowledgement from Hocuspocus, then calls the REST API to create a history snapshot.

Snapshot creation uses a MongoDB transaction to coordinate version numbering, duplicate prevention, and retention. Restoring a version replaces the current content and increments the collaboration session version. Clients reconnect to the new room, and writes from an older room cannot overwrite the restored document.

Leaving the editor without explicitly saving does not roll back changes already synchronized and persisted by Hocuspocus.

### Redis and background saves

Redis supports the Socket.IO adapter, presence records, authentication rate limits, temporary HTML drafts, and the BullMQ queue.

The backend also accepts `document-change` Socket.IO events for HTML drafts. These updates are buffered in Redis and schedule a save after three minutes without another update. A separate worker writes eligible drafts to MongoDB. Revision checks prevent queued drafts from overwriting newer restore/save state, and the worker avoids replacing documents that already have persisted Yjs state.

This draft queue is a separate backend path; normal typing in the current Tiptap editor is persisted by Hocuspocus.

## Access Model

| Action                                     | Owner | Editor | Viewer |
| ------------------------------------------ | :---: | :----: | :----: |
| Read a document and view presence          |  Yes  |  Yes   |  Yes   |
| View version history                       |  Yes  |  Yes   |  Yes   |
| Edit content and rename                    |  Yes  |  Yes   |   No   |
| Save snapshots and restore versions        |  Yes  |  Yes   |   No   |
| Invite users and manage collaborator roles |  Yes  |   No   |   No   |
| Delete the document                        |  Yes  |   No   |   No   |

Invitation acceptance updates document access and invitation status in a transaction. Sharing requires the recipient to have a registered account; the application does not send invitation emails.

## Local Setup

### Prerequisites

- Node.js **22.13+ within the 22.x line, or 24+**, and npm, to satisfy the included frontend tooling.
- A MongoDB database with transaction support: use **MongoDB Atlas or a local replica set**. A standalone MongoDB server will not support the invitation and version-history transactions.
- A running Redis instance.
- Docker Desktop with Linux containers, and the `nginx:latest` and `redis:latest` images. Nginx and Redis run only in Docker.
- Git.

### 1. Clone and install

```bash
git clone https://github.com/Gnanasagar-Reddy/CollabSpace.git
cd CollabSpace
npm ci
npm ci --prefix backend
npm ci --prefix frontend
```

The root, backend, and frontend each have their own package file and lockfile.

### 2. Configure the backend

Create `backend/.env`:

```dotenv
PORT=5000
HOST=127.0.0.1
MONGO_URI=mongodb://127.0.0.1:27017/collabspace?replicaSet=rs0
REDIS_URL=redis://127.0.0.1:6379
JWT_ACCESS_SECRET=replace-with-a-random-access-secret
JWT_REFRESH_SECRET=replace-with-a-different-random-refresh-secret
CLIENT_ORIGIN=http://localhost:5173
COLLABORATION_PORT=1234
COLLABORATION_REDIS_PREFIX=collabspace:collaboration
NODE_ENV=development
TRUST_PROXY=true
CROSS_SITE_COOKIES=false
```

The MongoDB example assumes a running replica set named `rs0`. Replace it with your own replica-set or Atlas connection string. Generate a different value for each JWT secret by running this command twice:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

### 3. Configure the frontend

Create `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost/api
VITE_SOCKET_URL=http://localhost
VITE_COLLABORATION_URL=ws://localhost/collaboration
```

All three URLs point through Nginx. `VITE_API_URL` includes `/api`; the collaboration URL includes `/collaboration`. Restart Vite after changing these values. Each package uses its own `.env` file; these files are excluded from Git. For a fresh clone, create them using the settings shown above.

### 4. Start the application

Open Docker Desktop and wait until its engine is running. Start MongoDB, then run from the repository root:

```bash
npm run dev
```

This starts the existing **collabspace-redis** and **collabspace-nginx** Docker containers first, waits for Redis, and then starts APIs on **5001–5003**, Hocuspocus on **1234–1236**, and Vite on **5173**. Missing containers are created from the installed Docker images. Existing containers and their Redis data are reused; new Redis installations use the `collabspace-redis-data` Docker volume.

Vite starts only after all six backends respond. Startup then reloads Nginx and verifies the API health endpoint and browser CORS preflight requests through Docker. This prevents early session requests from hitting unavailable upstreams while MongoDB connections and server imports are still initializing. If a backend cannot start, the command reports its name and fails instead of opening a frontend that cannot restore sessions.

Run `npm run dev` in one terminal only. It checks the service ports before launching; if an existing stack is running, it stops with a clear message. Use Ctrl+C in the original development terminal before starting another copy.

Open **http://localhost:5173**. Docker Nginx exposes **port 80**, and Docker Redis exposes **6379**. The balanced API health endpoint is **http://localhost/health**; its `instance` field identifies the API that served the request. Node connects to Redis at `redis://127.0.0.1:6379`. Nginx connects back to the Node services using `host.docker.internal`, the Docker Desktop host address.

To inspect or stop infrastructure:

```bash
npm run infra:status
npm run infra:logs
npm run infra:stop
```

Ctrl+C stops the development Node services and log viewer; the Docker containers remain available until `npm run infra:stop`. Logs are kept by Docker. There are no host Nginx or Redis executables in this setup.

Routine request and connection logs are quiet by default. Each service prints one readiness line; Nginx logs failed server responses, and backend failures print a compact message. Expected authentication failures retain their HTTP status without stack traces. Set `LOG_LEVEL=debug` in `backend/.env` and restart development services to see connection details and full backend error stacks.

The Redis extension wrapper records acquired save locks and releases them after persistence (including database-error cleanup). Peer saves retry brief contention instead of repeatedly waiting for lock expiry; MongoDB compare-and-swap still protects concurrent durable writes.

### 5. Try collaboration

1. Register two accounts using separate browser profiles or a private window.
2. Create a document with the first account and invite the second account as an editor.
3. Accept the invitation from the second account's dashboard.
4. Open the document in both sessions and edit together.
5. Save a snapshot, make another change, and use version history to preview or restore earlier content.
6. Change the second account to viewer to try read-only access.

### Proxy operation and single-instance development

Edit `nginx/nginx.conf`, then run `npm run proxy:reload` to synchronize the configuration, validate it, and reload Docker Nginx. `npm run proxy:test` validates it without reloading. For an existing container, the script updates its current host configuration mount (including `C:\collabspace-nginx\conf\nginx.conf`); new containers mount the project's configuration directly. `npm run proxy:stop` stops only Nginx.

The development service launcher sets each instance's port, binds Node services to `0.0.0.0` so Docker can reach them, and enables one trusted proxy hop. Every instance shares MongoDB, Docker Redis, JWT secrets, and the collaboration Redis prefix. Use different prefixes for separate environments.

Socket.IO already uses its Redis adapter for presence and document lifecycle broadcasts. The frontend uses WebSocket-only transport, so connections do not need polling session affinity. If HTTP polling is enabled later, add sticky routing for that transport.

For a single API and Hocuspocus process without Nginx, use the backend `dev` and `collaboration:dev` commands and point the frontend at `http://localhost:5000/api`, `http://localhost:5000`, and `ws://localhost:1234`. Redis remains required. With no proxy, set `TRUST_PROXY=false`.

## API Overview

Authentication routes are under `/api/auth`. Document routes are under `/api/documents` and require `Authorization: Bearer <accessToken>`.

| Method             | Endpoint                                                 | Purpose                                                             |
| ------------------ | -------------------------------------------------------- | ------------------------------------------------------------------- |
| POST               | `/api/auth/register`                                     | Create an account                                                   |
| POST               | `/api/auth/login`                                        | Sign in and set the refresh cookie                                  |
| POST               | `/api/auth/refresh-token`                                | Rotate the refresh token and issue an access token                  |
| POST               | `/api/auth/logout`                                       | Revoke the supplied refresh session and clear its cookie            |
| PATCH              | `/api/auth/change-password`                              | Verify the current password, update it, and revoke refresh sessions |
| GET                | `/api/auth/me`                                           | Read the authenticated user                                         |
| GET / POST         | `/api/documents`                                         | List accessible documents / create a document                       |
| GET                | `/api/documents/owned`                                   | List owned documents                                                |
| GET                | `/api/documents/shared`                                  | List documents shared with the user                                 |
| GET / PUT / DELETE | `/api/documents/:id`                                     | Read / update / delete a document                                   |
| POST               | `/api/documents/:id/share-request`                       | Invite an existing user                                             |
| GET                | `/api/documents/share-requests`                          | List received invitations                                           |
| PATCH              | `/api/documents/share-requests/:requestId/accept`        | Accept an invitation                                                |
| PATCH              | `/api/documents/share-requests/:requestId/reject`        | Reject an invitation                                                |
| PATCH / DELETE     | `/api/documents/:id/collaborators/:userId`               | Change a role / remove access                                       |
| POST               | `/api/documents/:documentId/save`                        | Save a history snapshot                                             |
| DELETE             | `/api/documents/:documentId/draft`                       | Discard the Redis draft                                             |
| GET                | `/api/documents/:documentId/versions`                    | Read retained version history                                       |
| POST               | `/api/documents/:documentId/versions/:versionId/restore` | Restore a retained version                                          |

Discarding a Redis draft does not undo CRDT changes already persisted by Hocuspocus. A CRDT client should confirm collaboration persistence before calling the snapshot endpoint, as the included frontend does.

## Project Structure

```text
CollabSpace/
├── backend/
│   ├── src/
│   │   ├── collaboration/      # Hocuspocus server and Yjs persistence
│   │   ├── config/             # MongoDB and Redis connections
│   │   ├── middleware/         # Authentication, errors, rate limits
│   │   ├── modules/
│   │   │   ├── auth/           # Users, login, refresh sessions
│   │   │   └── document/       # Documents, invitations, versions, access
│   │   ├── queue/              # BullMQ producer and worker
│   │   ├── services/           # Presence helpers
│   │   ├── socket/             # Socket.IO server and authentication
│   │   ├── utils/              # Passwords, JWTs, response helpers
│   │   ├── app.js              # Express middleware and routes
│   │   ├── server.js           # API process entry point
│   │   └── worker.js           # Worker process entry point
│   └── test/
├── frontend/
│   ├── src/
│   │   ├── components/         # Dashboard, editor, sharing controls
│   │   ├── context/            # Authentication state
│   │   ├── hooks/              # Documents, presence, invitations
│   │   ├── pages/              # Login, register, dashboard, editor
│   │   ├── routes/             # Public and protected routes
│   │   ├── services/           # Axios client and token refresh
│   │   ├── socket/             # Socket.IO client
│   │   └── utils/              # Save acknowledgement and UI helpers
└── package.json                # Development process orchestration
```

## Development and Checks

From the repository root:

```bash
npm run format
npm run check
npm audit
npm --prefix backend audit
npm --prefix frontend audit
```

Formatting uses Prettier with a 120-column target, four-space indentation and LF line endings. Git attributes preserve
those line endings across platforms. The check command validates formatting, runs frontend lint, and builds production
assets. The frontend build is written to `frontend/dist`.

Development API and collaboration processes use Node's built-in watch mode; nodemon is not required. Production process
commands remain `npm --prefix backend start` and `npm --prefix backend run collaboration`.

Verification completed on 18 October 2026 before removing test files at the project owner's request:

- 57 backend and 17 frontend regression checks passed, including password changes, token refresh, permissions,
  invitation transactions, version retention, save acknowledgements, stale-session protection, data-loading retries,
  cancellation, and dashboard filters.
- A live application check passed against a disposable MongoDB replica set and Docker Redis. It covered registration,
  login/logout, refresh rotation, document creation/rename/deletion, invitation acceptance/rejection, editor/viewer
  permissions, actual Hocuspocus persistence, Socket.IO presence and room changes, 30-version retention, restoration,
  and password changes. Temporary verification data and the MongoDB container were removed afterward.
- A live Nginx/Redis check passed across three API fixtures and three Hocuspocus instances, covering load distribution,
  cross-instance Yjs synchronization, awareness, reconnects, persistence merging, and Socket.IO broadcasts.
- Frontend lint and production build passed. Package audits reported zero known vulnerabilities after compatible
  dependency updates.

The initial full workflow used a disposable local replica set while Atlas was unreachable. After the network change,
the configured Atlas connection passed a direct ping and a read-only transaction. The application connection string
and existing user documents were not changed.

For a manual smoke check, start `npm run dev` and follow **Try collaboration** above. Also check dashboard search,
owned/shared/recent/starred views, light/dark appearance, and Settings > Change password. Atlas must allow the machine's
IP address for normal development startup.

## Deployment Notes

- Serve the frontend build and run multiple API and Hocuspocus processes behind Nginx. Provide persistent MongoDB and Redis services. `nginx/nginx.conf` is a local development configuration; adapt upstream addresses and the listen address for your deployment and add TLS at the edge.
- Use HTTPS for the app/API and WSS for collaboration; the proxy must support WebSocket upgrades for both live channels.
- Set `CLIENT_ORIGIN` to the frontend origin and supply the frontend environment values when building. Enable `TRUST_PROXY=true` only for an appropriate one-proxy deployment.
- With `NODE_ENV=production`, refresh cookies require HTTPS. `CROSS_SITE_COOKIES=true` enables `SameSite=None` and secure cookies when the frontend and API require cross-site cookies.
- Access tokens expire after 15 minutes; refresh tokens expire after seven days and rotate on use. The frontend stores access tokens in local storage and refresh tokens in HTTP-only cookies.
- The Socket.IO Redis adapter synchronizes API events; the Hocuspocus Redis extension synchronizes document updates and awareness across collaboration instances. Each live WebSocket stays on its selected upstream. If an upstream stops, clients reconnect through Nginx and resynchronize; an existing socket is not moved between processes.
- `/health` reports that the API process responds; it does not actively probe database or Redis readiness.

## Author

Built by [Gnanasagar Reddy](https://github.com/Gnanasagar-Reddy).
