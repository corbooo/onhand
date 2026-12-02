# OnHand

**Life, within reach.**

OnHand is a mobile-first application for organizing shopping lists, inventories, and everyday essentials. It brings personal organization into one connected workspace, with collaborative spaces planned for a future release.

## Features

- **Personal Space:** Automatically created for each new account.
- **Lists:** Create, rename, delete, check off, reorder, and save items for later. Restore or remove entire completed and saved sections.
- **Inventories:** Track optional quantities, units, and low-stock thresholds. Organize items into folders and reorder items and folders.
- **Linked resources:** Connect an inventory to a list in the same space.
- **Quick Access:** Open up to three recently modified resources from Home.
- **Connection resilience:** Persistent read cache, foreground refresh, bounded read retries, and optimistic updates with rollback.
- **Authentication:** Email/password and Google OAuth sign-in (Google requires provider and redirect configuration).

Shared-space memberships, invitations, resource folders within spaces, and linked-resource item transfers/restocking workflows are planned, not completed features. Offline editing is not supported. Cached data may be stale and is read-only until refreshed; access also depends on the authentication session.

## Technology

| Layer | Technology |
| --- | --- |
| Mobile | React Native, Expo, Expo Router, TypeScript |
| API | Python 3.13 development target, FastAPI, Psycopg |
| Database | PostgreSQL, Supabase CLI migrations |
| Authentication | Supabase Auth |
| Local cache | expo-sqlite key-value storage |
| Hosting | Render (FastAPI), Supabase (PostgreSQL and Auth) |
| Distribution | EAS internal Android builds |
| Development | VS Code, Git, Prettier, Ruff, unittest |

## Architecture

```text
Mobile screen → Feature hook → API function → HTTP client
                                                    │
                                             FastAPI router
                                                    │
                                      Authentication / authorization
                                                    │
                                               PostgreSQL
```

The app signs in directly through Supabase Auth. Its HTTP client attaches the Supabase access token to API requests. FastAPI verifies the token, checks space ownership, validates input, and performs database operations. PostgreSQL constraints enforce data integrity. Application tables are not intended to be accessed directly by mobile clients; RLS remains enabled and application table privileges for public client roles are restricted by migration.

The backend is the source of truth. Local cache entries are scoped to user, environment and resource. Read failures may retain previously retrieved data; access denials remove the affected cached entry. Mutations are not automatically retried because a timed-out write may already have committed on the server.

## Local development

Use a local database and test account rather than production credentials.

### Prerequisites

- Node.js and npm compatible with the committed Expo dependencies.
- Python 3.13 (the current development target).
- Docker Desktop or another compatible running Docker environment.
- VS Code with the recommended extensions, and an emulator, browser, or compatible development build.

### 1. Start local Supabase

From the repository root:

```sh
npm ci
npx supabase start
npx supabase migration up --local
npx supabase status
```

Use the actual local connection values reported by the CLI. Local accounts and data are separate from production. Local Studio is normally available at http://127.0.0.1:54323. Do not reset the database as part of routine startup.

### 2. Start FastAPI

From `backend/`:

```sh
python -m venv .venv
```

Activate on macOS/Linux:

```sh
source .venv/bin/activate
```

Or on Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install dependencies (including development tools):

```sh
python -m pip install -r requirements-dev.txt
```

Create `backend/.env` using the local Supabase values:

```dotenv
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=REPLACE_WITH_LOCAL_PUBLISHABLE_KEY
DB_HOST=127.0.0.1
DB_PORT=54322
DB_NAME=postgres
DB_USER=postgres
DB_PASSWORD=REPLACE_WITH_LOCAL_DATABASE_PASSWORD
DB_SSLMODE=disable
```

These are default local ports and example settings. Use the actual credentials. Hosted connections require the appropriate TLS configuration; do not disable TLS in production.

```sh
python -m uvicorn main:app --reload --host 0.0.0.0
```

Use a trusted development network when binding to all interfaces. Bind to `127.0.0.1` when only the local computer needs access. API documentation is at http://127.0.0.1:8000/docs.

| Endpoint | Purpose |
| --- | --- |
| `GET /health` | API liveness |
| `GET /ready` | Database connectivity (not migration verification) |
| `GET /me` | Authenticated identity |
| `GET /spaces/{space_id}/resources` | Combined list and inventory collection |
| `GET /spaces/recent-resources` | Three most recently modified resources |

### 3. Start the mobile client

From `mobile/`, create `.env.local` (or use your existing ignored `.env` without conflicting values):

```dotenv
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=REPLACE_WITH_LOCAL_PUBLISHABLE_KEY
EXPO_PUBLIC_API_URL=http://127.0.0.1:8000
```

Change both host addresses to match the client:

| Client | Host address |
| --- | --- |
| Browser on development computer | `127.0.0.1` |
| Standard Android Studio emulator | `10.0.2.2` |
| Physical phone on same trusted network | Development computer's LAN IP |

FastAPI and the mobile client must use the same Supabase environment even if their network addresses differ. The backend permits local web origins `http://localhost:8081` and `http://127.0.0.1:8081`.

```sh
npm ci
npm start
```

Use `npx expo start --clear` after changing environment values if the client still uses stale configuration. Google sign-in requires provider setup and permitted callback URLs; native builds use the `onhand` scheme and `auth/callback` route.

All `EXPO_PUBLIC_*` values are embedded in the app. Never put database passwords, service-role keys, or private credentials in them. Keep environment files out of Git.

## Repository guide

```text
onhand/
  .vscode/             Editor configuration and recommended extensions
  backend/
    routers/           Spaces, lists and inventories HTTP endpoints
    tests/             Automated backend tests
    auth.py            Supabase token verification
    permissions.py     Ownership checks and resource locks
    reorder.py         Shared database ordering operations
    database.py        Connection pool and readiness check
    schemas.py         Pydantic request and response models
    config.py          Server environment settings
    main.py            FastAPI entry point, logging and error handling
    pyproject.toml     Ruff configuration
  mobile/
    assets/            Icons and branding
    src/
      app/             Expo Router screens and layouts
      components/      Shared UI, dialogs and navigation
      context/         Authentication and screen actions
      features/        Feature-specific API, types, hooks and utilities
      hooks/           Shared data, mutation and lifecycle logic
      lib/             Networking, cache, retry, reorder and Supabase
      theme/           Colors, tokens and shared styles
      types/           Shared resource types and SVG declarations
    app.json           Expo configuration and native version
    eas.json           Build profiles
  supabase/
    config.toml        Local database and Auth configuration
    migrations/        Forward-only database changes
```

### Where to make changes

| Goal | Start here |
| --- | --- |
| Home, Spaces or Settings layout | `mobile/src/app/(tabs)/` |
| List or inventory screen | `mobile/src/app/lists/[listId].tsx` or `app/inventories/[inventoryId].tsx` (under `mobile/src/`) |
| Appearance of a reusable card or input | `mobile/src/components/` |
| Color, spacing or shared typography | `mobile/src/theme/` |
| Feature behavior and optimistic updates | `mobile/src/features/` and `hooks/useResourceDetail.ts` (under `mobile/src/`) |
| HTTP, authentication or cache failure | `mobile/src/lib/`, `mobile/src/context/`, `backend/auth.py` |
| API endpoint or authorization | `backend/routers/`, `backend/permissions.py` |
| Data validation | `backend/schemas.py`, feature types and utilities |
| Database column, constraint or index | New file in `supabase/migrations/` |

Open the repository root in VS Code. Use Quick Open (`Ctrl+P` / `Cmd+P`), Go to Definition (`F12`), Find All References (`Shift+F12`) and workspace search (`Ctrl+Shift+F` / `Cmd+Shift+F`) rather than navigating every folder manually.

### Example: updating an inventory item

`app/inventories/[inventoryId].tsx` handles the form → inventory utilities validate the draft → `useInventory` and `useResourceDetail` manage the mutation → `features/inventories/api.ts` sends the request → `backend/routers/inventories.py` verifies access and updates PostgreSQL → the response updates UI and confirmed cache.

## Development checks

From `mobile/`:

```sh
npm run format
npm run check
npx expo-doctor
```

From `backend/` with the virtual environment active:

```sh
python -m ruff check .
python -m ruff format --check .
python -m unittest discover -s tests -v
```

To apply Python formatting and supported lint corrections:

```sh
python -m ruff check . --fix
python -m ruff format .
```

Current automated tests cover request validation and omitted versus explicitly null fields. They do not establish end-to-end correctness or authorization isolation. Before release, manually test account provisioning, two-account access isolation, resource creation and deletion, list states, inventory quantities and folders, ordering, linked resources, Quick Access, cache refresh and recovery from failed connections.

## Database migrations

From the repository root:

```sh
npx supabase migration new descriptive_name
npx supabase migration up --local
```

Keep applied migrations immutable. Use a new migration to change existing schema. For production, verify the linked project and backup, then inspect migration history and the dry run:

```sh
npx supabase migration list --remote
npx supabase db push --remote --dry-run
```

Only apply reviewed migrations during a coordinated release:

```sh
npx supabase db push --remote
```

Never use `db reset` on production. Merging code does not automatically apply database migrations.

## Android internal release

1. Finish local checks and review the release branch. Verify production backup, migration history, backend database-role permissions, and EAS environment values.
2. Coordinate schema and backend changes before merging into an auto-deployed branch. For the 1.1.0 release, avoid application writes during the migration/deploy window: the timestamp triggers introduce parent-row updates and the previous backend does not consistently acquire parent locks before child updates. Apply the reviewed migrations and deploy the corrected backend promptly. For future incompatible changes, use a staged compatible rollout or maintenance window.
3. Verify production `/health`, `/ready`, existing account access and the new and legacy API routes. Test against disposable data, not existing family resources.
4. Check the EAS environment selected by the `preview` build profile. Set its public API URL to `https://onhand.onrender.com` and its Supabase URL and publishable key to the same hosted project used by Render. Do not accidentally build against local addresses.
5. From `mobile/`, build the internal Android APK:

   ```sh
   npx eas-cli@latest build --platform android --profile preview
   ```

6. Install the APK over the existing app on a test device and verify account access, saved data, all major workflows, cold starts and offline read behavior before distributing it.

The user-facing version is `expo.version` in `mobile/app.json`. EAS manages the remote build number and auto-increments preview and production builds. Preserve the existing Android package name and signing key to support in-place upgrades. The internal preview APK does not require a local Expo development server.

## Roadmap

- Shared spaces, invitations, memberships and authorization.
- Space-level resource folders.
- Item transfers and restocking workflows between linked resources.
- Expanded automated tests, reliability improvements and release automation.

---

Designed and developed by Corbin Moseman.
