# OnHand

**Life, within reach.**

OnHand is a mobile-first application for organizing shopping lists, inventories, and everyday essentials. It is designed around personal workspaces, with collaborative workspaces planned for a future release.

## Features

- Personal Space provisioned automatically when an account is created.
- Create, rename, and delete lists and inventories.
- Check off list items, save items for later, restore or remove entire sections, and reorder active items.
- Track optional inventory quantities, units, and low-stock thresholds.
- Organize inventory items into folders, move items between folders, and reorder folders and items.
- Link an inventory to a list in the same space.
- Quickly access the three most recently modified resources from Home.
- Keep previously loaded resources available through a persistent local cache, with background refresh, limited read retries, and connection indicators.
- Email/password authentication and a Google OAuth sign-in flow (requires provider and redirect configuration).

Cached resources are read-only until a successful refresh. New or previously uncached resources require connectivity. The backend remains the source of truth.

Shared-space invitations and membership permissions, resource folders within spaces, and transferring items between linked lists and inventories are planned; they are not implemented as collaborative or transfer workflows yet.

## Technology

| Layer | Technology |
| --- | --- |
| Client | React Native, Expo, Expo Router, TypeScript |
| API | Python, FastAPI, psycopg |
| Data | PostgreSQL, Supabase migrations |
| Authentication | Supabase Auth |
| Local cache | expo-sqlite key-value storage |
| Android distribution | Expo Application Services (EAS) |

The mobile app sends authenticated HTTP requests to FastAPI. FastAPI verifies the Supabase access token, checks resource access, and reads or modifies PostgreSQL. The current authorization model grants access based on space ownership.

## Local development

Use a development database and account. Do not use production credentials for local testing.

### Prerequisites

- Node.js and npm compatible with the Expo version locked in `mobile/package-lock.json`.
- Python 3.10 or newer.
- Docker running locally for Supabase.
- A physical Android/iOS device with a compatible development build, an emulator, or a web browser.

### 1. Start local Supabase

From the repository root:

```bash
npm ci
npx supabase start
npx supabase migration up --local
npx supabase status
```

Use the local API URL, publishable (or local anon) key, and PostgreSQL connection details reported by the CLI. Local accounts and data are separate from production. Stopping and restarting Supabase normally retains local data; a database reset is destructive and is not part of routine startup.

### 2. Configure and start FastAPI

From `backend/`:

```bash
python -m venv .venv
```

Activate the environment:

```bash
# macOS / Linux
source .venv/bin/activate
```

```powershell
# Windows PowerShell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
python -m pip install -r requirements.txt
```

Create `backend/.env` using values from the local Supabase instance:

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

These are examples for the default local ports. Use the actual credentials and ports reported by Supabase. For a hosted database, use the correct connection settings and required TLS configuration; do not disable TLS in production.

Start the backend:

```bash
fastapi dev main.py --host 0.0.0.0
```

Use `0.0.0.0` only on a trusted development network when device access is needed. API documentation is available at `http://127.0.0.1:8000/docs`.

- `GET /health`: checks whether the API responds, not whether the database is healthy.
- `GET /me`: verifies an authenticated user.
- `GET /spaces/recent-resources`: returns up to three recently modified resources visible to the current owner.

### 3. Configure and start the client

From `mobile/`, create `.env.local`:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=REPLACE_WITH_LOCAL_PUBLISHABLE_KEY
EXPO_PUBLIC_API_URL=http://127.0.0.1:8000
```

Use addresses reachable from the client:

| Client | Host address for local services |
| --- | --- |
| Browser on development computer | `127.0.0.1` |
| Standard Android emulator | `10.0.2.2` |
| Physical phone on same network | Development computer's LAN IP |

Both the Supabase URL and FastAPI URL must be reachable from the client. The backend and client must use the same Supabase environment, even when their network addresses differ. The backend currently allows local web origins `http://localhost:8081` and `http://127.0.0.1:8081`.

Install and start:

```bash
npm ci
npm start
```

For Google sign-in, enable the provider in the relevant Supabase environment and allow the callback generated for your client. Native builds use the `onhand` scheme and `auth/callback` route. Provider configuration and platform-specific OAuth behavior must be verified separately.

`EXPO_PUBLIC_*` values are embedded in the client bundle. Never put database passwords, service-role keys, or other private credentials in them.

## Project structure

```text
onhand/
  backend/
    routers/          HTTP endpoints and resource operations
    auth.py           Supabase access-token verification
    permissions.py    Space ownership checks
    config.py         Server environment configuration
    database.py       PostgreSQL connection pool
    schemas.py        Request and response models
    main.py           FastAPI application and lifespan
  mobile/
    assets/           Icons and branding
    src/
      app/            Expo Router screens and route layouts
      components/     Dialogs, navigation, resource cards, shared UI
      context/        Authentication and screen action providers
      features/       Feature API functions, data types, and hooks
      hooks/          Shared resource and foreground lifecycle hooks
      lib/            HTTP client, cache, retry, reorder and Supabase utilities
      theme/          Semantic colors, spacing, typography, shared styles
      types/          SVG module declarations
    app.json          Expo configuration and application version
    eas.json          EAS build profiles
  supabase/
    config.toml       Local Supabase configuration
    migrations/       Versioned database schema changes
```

## Caching and data flow

OnHand loads cached data first, then requests a fresh server response when the relevant screen gains focus or the app returns to the foreground. Cache keys are scoped to the account, environment, and resource. Reads use timeouts and limited retries. List and inventory mutations distinguish optimistic display state from the last server-confirmed snapshot.

A cache is not a second authoritative database. It can be stale, and an unavailable or expired authentication session can prevent cached data from loading. Offline editing and live collaboration are not supported yet.

## Development checks

From `mobile/`:

```bash
npx tsc --noEmit
npm run format:check
```

To apply the configured formatter:

```bash
npm run format
```

From `backend/`:

```bash
python -m compileall -q main.py auth.py config.py database.py permissions.py schemas.py routers
```

The current repository does not contain a comprehensive automated test suite. Before releases, exercise authentication, account isolation, list and inventory mutations, folder movement and deletion, ordering, linked-list navigation, Quick Access ordering, offline read-only behavior, foreground refresh, and failed-request recovery. Run tests against a local or staging database, not live user data.

## Database migrations

Create schema changes with:

```bash
npx supabase migration new descriptive_name
npx supabase migration up --local
```

Run commands from the repository root. Keep applied migrations immutable; use a new migration to change an existing schema. Review and test migrations locally before applying them to a linked production project.

## Android preview builds

Before releasing, confirm the production database schema, deployed FastAPI version, and EAS preview environment agree. Verify the linked Supabase project and back up production data before applying new migrations.

From `mobile/`:

```bash
npx eas-cli@latest build --platform android --profile preview
```

The preview profile uses internal distribution. The installed app does not need a running local Expo server when configured with the deployed backend.

- `expo.version` in `mobile/app.json` is the user-facing release version, for example `1.1.0`.
- The Android build number is managed remotely by EAS and automatically increments for the configured preview and production profiles.
- Settings shows the native version and build number when available.

Keep the Android package identity and signing credentials consistent so users can install compatible updates without losing existing app data.

## Roadmap

- Shared spaces, invitations, memberships, and authorization.
- Space-level resource folders.
- Item transfers and restocking workflows between linked lists and inventories.
- More complete automated testing, reliability improvements, and release checks.

---

Designed and developed by Corbin Moseman.
