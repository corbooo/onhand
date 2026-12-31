# OnHand

**Everything in its place.**

OnHand is a mobile-first application for organizing shopping lists, inventories, and everyday essentials. Create a personal workspace or share a space with others to keep household organization connected.

## Features

- **Personal Space:** Automatically provisioned for each account.
- **Shared Spaces:** Create and join spaces using invitation codes, collaborate on resources, and manage members and invitations as an owner.
- **Lists:** Create, rename, delete, check off, reorder, and save items for later. Restore or remove entire checked and saved sections.
- **Inventories:** Organize items into folders and optionally track quantities, units, and low-stock thresholds. Move and reorder items and folders.
- **Linked resources:** Link an inventory to a list in the same space, match item names, reuse catalog suggestions, transfer purchased items into inventory, and add inventory items to a shopping list.
- **Quick Access:** Pin lists and inventories to Home and to the top of their space. Pins are personal and sync across devices; Home also shows up to three unpinned recently modified resources.
- **Realtime:** Private notifications signal resource changes so connected clients can retrieve updated data.
- **Connection resilience:** Persistent read cache, bounded read retries, optimistic updates, rollback, and automatic reconciliation after uncertain mutations.
- **Authentication:** Email/password and Google OAuth, with encrypted native session storage.

Offline editing is not supported. Cached data can be stale and editing is disabled until a successful refresh. Remote membership changes cannot be confirmed while offline. Restocking is manual; OnHand does not automatically change quantities or add low-stock products to a list.

## Technology

| Layer | Technology |
| --- | --- |
| Mobile | React Native, Expo, Expo Router, TypeScript |
| API | Python 3.13 development target, FastAPI, Psycopg |
| Database | PostgreSQL, Supabase CLI migrations |
| Authentication | Supabase Auth |
| Realtime | Supabase Realtime private broadcast channels |
| Local storage | Expo SQLite, SecureStore, Expo Crypto |
| Hosting | Render (FastAPI), Supabase (PostgreSQL and Auth) |
| Distribution | EAS internal Android builds |
| Development | VS Code, Git, Prettier, Ruff, unittest |

## Architecture

```mermaid
flowchart TD
    UI[Mobile screens] --> Hooks[Feature hooks]
    Hooks --> API[HTTP API client]
    API --> FastAPI[FastAPI routers]
    API --> Auth[Supabase Auth]
    FastAPI --> Auth
    FastAPI --> DB[(PostgreSQL)]
    DB --> Realtime[Supabase Realtime]
    Realtime --> Hooks
    Hooks <--> Cache[(Local SQLite cache)]
    Auth --- Session[Native encrypted session storage]
```

The client signs in directly through Supabase Auth and attaches its access token to API requests. FastAPI verifies the token, checks space access or ownership, validates input, and executes database operations. Owners administer shared spaces; members can collaborate on their lists and inventories. Personal spaces are private.

PostgreSQL is the source of truth. Database constraints enforce relationships, RLS is enabled, and direct application-table privileges are restricted for client roles. Database triggers track resource updates and broadcast private change notifications to authorized recipients. Notifications signal the need to refresh; they are not replacements for the HTTP API or authorization checks.

Cache entries are scoped to account, environment, and resource. Access denials remove affected cached entries. Failed or uncertain writes are not automatically repeated; the client retrieves authoritative state before permitting further resource mutations. This reduces duplicate-write risk but does not guarantee exactly-once execution.

Native authentication data is encrypted using Expo Crypto, with encryption keys stored in SecureStore. Browser authentication uses localStorage. Ordinary resource caches remain in app-private SQLite storage on native devices.

## Local development

Use a separate local database and test accounts, not production credentials.

### Prerequisites

- Node.js and npm compatible with the committed Expo dependencies.
- Python 3.13 (development target).
- For photo import, install Tesseract 5 and English language data on the machine running FastAPI. Check `tesseract --version` and `tesseract --list-langs` in that environment. Phones need no OCR software.
- Docker Desktop or another compatible Docker environment.
- VS Code, a browser, and optionally a physical device or emulator.

### 1. Start local Supabase

From the repository root:

```sh
npm ci
npx supabase start
npx supabase migration up --local
npx supabase status
```

Local Studio normally runs at http://127.0.0.1:54323. Use the connection values reported by the CLI. Local accounts and data are independent of production. Do not reset the database during routine startup.

### 2. Configure and start FastAPI

Create the Python virtual environment at the repository root:

```sh
python -m venv .venv
```

Activate on macOS/Linux:

```sh
source .venv/bin/activate
```

Or Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Then:

```sh
cd backend
python -m pip install -r requirements-dev.txt
```

Create `backend/.env` using the actual values from local Supabase:

```dotenv
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=REPLACE_WITH_LOCAL_KEY
DB_HOST=127.0.0.1
DB_PORT=54322
DB_NAME=postgres
DB_USER=postgres
DB_PASSWORD=REPLACE_WITH_LOCAL_PASSWORD
DB_SSLMODE=disable
```

These are examples for the local stack only. Hosted database connections require appropriate TLS configuration. Never disable TLS in production.

```sh
python -m uvicorn main:app --reload --host 0.0.0.0
```

Bind to `127.0.0.1` when only the development computer requires access. Use a trusted network when binding to all interfaces for phone testing. API documentation is available at http://127.0.0.1:8000/docs.

| Endpoint | Purpose |
| --- | --- |
| `GET /health` | API liveness |
| `GET /ready` | Database connectivity, not migration verification |
| `GET /me` | Authenticated identity |
| `GET /spaces` | Accessible personal and shared spaces |
| `GET /spaces/{space_id}/resources` | Lists and inventories in a space |
| `GET /spaces/recent-resources` | Up to three unpinned recently modified resources |
| `GET /pins` | Your accessible pinned lists and inventories |
| `POST /pins/{resource_type}/{resource_id}` | Pin a resource and return your updated pins |
| `DELETE /pins/{resource_type}/{resource_id}` | Unpin a resource and return your updated pins |

### 3. Configure and start the mobile client

From `mobile/`, create `.env.local` (or use an existing ignored `.env` without conflicting values):

```dotenv
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=REPLACE_WITH_LOCAL_KEY
EXPO_PUBLIC_API_URL=http://127.0.0.1:8000
```

For local development, use the client key supported by the running Supabase stack. Some local Realtime versions may require the legacy anon JWT rather than the newer publishable key. Never use the service-role key in the client.

| Client | Host address |
| --- | --- |
| Browser on development computer | `127.0.0.1` |
| Standard Android Studio emulator | `10.0.2.2` |
| Physical phone on trusted local network | Development computer's LAN IP |

Both the API and mobile client must use the same Supabase environment, even if their network addresses differ. The API permits local web origins `http://localhost:8081` and `http://127.0.0.1:8081`.

```sh
npm ci
npx expo start --web
```

Use `npx expo start --clear` if environment or module changes are not picked up. Native dependencies require a compatible native build; web testing does not verify native encryption or device-specific behavior. Google OAuth requires provider configuration and allowed callback URLs (native scheme `onhand`, route `auth/callback`).

All `EXPO_PUBLIC_*` values are embedded in the application. Never put database passwords, private keys, or service-role credentials in them. Keep real environment files out of Git.

## Repository structure

```text
onhand/
  .vscode/             Editor configuration
  backend/
    core/              Configuration, database, authentication and access control
      config.py        Environment configuration
      database.py      Connection pool, timeouts and readiness
      auth.py          Token verification
      permissions.py   Space authorization and resource locks
      limits.py        Request body and per-user rate limits
    services/          Reusable database operations and application logic
      resources.py     Resource creation, rename and deletion
      catalog.py       Shared item names, matching and suggestions
      items.py         Item changes, batch imports and entry creation
      ocr.py           Image preparation and text recognition
      transfers.py     Linked-resource item transfers
      reorder.py       Shared ordering operations
      invitations.py   Invitation code generation and hashing
    routers/           Spaces, lists, inventories and item endpoints
    tests/             Unit and opt-in local integration tests
    schemas.py         Request and response models
    main.py            FastAPI entry point
  mobile/
    assets/            Icons and branding
    src/
      app/             Expo Router screens and layouts
      components/      Shared UI, navigation and dialogs
      context/         Authentication, Realtime and screen actions
      features/        Lists, inventories, shared items and spaces
        items/exchange/  File I/O, text and table formats, import review and export dialogs
      hooks/           Shared read, mutation and lifecycle logic
      lib/             API, storage, cache, retry and utilities
      theme/           Colors, tokens and shared styles
      types/           Shared resource and SVG types
      icons.ts         Icon registry
    app.json           Expo configuration and user-facing version
    eas.json           Build profiles
  supabase/
    config.toml        Local Supabase configuration
    migrations/        Forward-only database changes
```

### Organizing changes

Keep navigation and screen composition in routes. Put behavior used by both lists and inventories in the shared item feature or the resource hook that owns that behavior. Keep feature-specific API calls and validation with their feature. Reuse the resource type in `mobile/src/types/resources.ts` and `backend/schemas.py`.

In TypeScript, group external imports, project aliases and relative imports separately. Keep side-effect imports in initialization order. Group state and refs by workflow, derive display values from them and keep handlers near the workflow they serve. Run Prettier and Ruff before committing.

### Example: updating an inventory item

The inventory screen collects input. Inventory utilities validate the draft, `useInventory` and `useResourceDetail` manage the optimistic mutation, and the feature API sends an HTTP request. FastAPI verifies access and updates PostgreSQL. A successful response updates the UI and cache. Database triggers send change notifications to connected authorized clients, which refresh their data.

## Development checks

From `mobile/`:

```sh
npm run format
npm run check
npm run test:exchange
npx expo-doctor
npx knip
npm audit
```

From `backend/` with the virtual environment active:

```sh
python -m ruff check .
python -m ruff format --check .
python -m unittest discover -s tests -v
python -m pip check
```

Use `python -m ruff check . --fix` and `python -m ruff format .` to apply supported fixes. Run `python -m pip_audit` after installing `pip-audit` in the development environment. Run `npm audit` at the repository root as well. Review upgrades for Expo compatibility rather than forcing dependency updates.

### Integration tests

The current suite has 27 tests, including two integration tests. Ordinary test discovery runs the isolated tests and skips local integration tests by default.

With local Supabase running and `backend/.env` pointing to loopback ports 54321 and 54322, run from `backend/`:

Windows PowerShell:

```powershell
$env:ONHAND_TEST_INTEGRATION = "1"
python -m unittest discover -s tests -v
Remove-Item Env:ONHAND_TEST_INTEGRATION
```

macOS/Linux:

```sh
ONHAND_TEST_INTEGRATION=1 python -m unittest discover -s tests -v
```

FastAPI starts internally through `TestClient`. The suite creates disposable owner, member, and outsider accounts, exercises authentication, authorization, invitations, CRUD, ordering, folders, linking, matching, transfers, concurrent requests, and deletion, and cleans up its test data. The integration tests refuse non-local connection settings. They do not replace native device tests or prove complete security coverage.

## Resource storage

- Read lists and inventories together through the `public.resources` view. Identify a resource by both type and ID. Write to the original tables so item, folder and link constraints remain in force.
- `resource_preferences` holds one user's settings for one list or inventory. A null `pinned_at` means unpinned. A null `position` means default order. With neither setting, remove the row. Only pin changes send pin events.
- Keep the shared space keys on items and links. Composite foreign keys prevent cross-space references.

For the preferences cutover, rehearse all pending migrations on an isolated restored copy first. Stop the old backend during the cutover. The migration verifies pins and positions before dropping the two source tables. After commit the old backend cannot read the new schema. Deploy the updated API and check pins, order, recent resources and a second account before reopening writes. If deployment fails, keep writes paused and restore the verified pre-cutover backup with the matching backend.

## Bulk item import API

Import into an existing list or inventory using one authenticated request:

- `POST /lists/{list_id}/items/import`
- `POST /inventories/{inventory_id}/items/import`

Example request body:

```json
{
  "items": [
    {"name": "Milk", "quantity": 2, "unit": "gallons"},
    {"name": "Bread", "notes": "Whole wheat"}
  ]
}
```

Each request may contain 1–200 items, subject to the existing 128 KiB request body limit. The two endpoints return HTTP 201 and the created item records in input order. All items are appended in one database transaction after checking resource access. Invalid rows or conflicts roll back the entire request, including new catalog entries. Validation errors identify the failing field or row; resource-dependent conflicts include a one-based item number.

List rows may specify `checked` or `saved_for_later` (both default to false, and they cannot both be true). Inventory rows may specify `low_stock_threshold` with a quantity, and `folder_id` for an existing folder in the target inventory. Optional catalog IDs follow the ordinary creation rules. Same-name items are added separately; no quantity merging, matching or replacement is performed automatically. As with ordinary creation, refresh after uncertain writes before retrying an import.

### Moving items between OnHand and files

Open a list or inventory and use its top menu.

- **Import items** accepts pasted text, a UTF-8 TXT, CSV or TSV file up to 256 KiB, a photo or a camera capture. Save Excel workbooks as CSV first. Check the first row and column assignments, then edit the preview before confirming. Possible duplicates are skipped initially. Match inventory folders to existing folders in the destination.
- **Export items** saves to a chosen folder on mobile or downloads through the browser. Copy text and file sharing are also available where supported. Use CSV or TSV for a round trip with all columns. Plain text prioritizes readability and omits notes, sections, folders and thresholds. An item export does not back up account data or links.

The client parses files locally. Photos go to the authenticated `POST /imports/photo` endpoint, which accepts JPEG, PNG and WebP up to 8 MiB and 20 megapixels. The server uses a temporary image and retries blank scans with adaptive thresholding within the same 15-second OCR budget. Only the confirmed item batch is written to the database. Check quantities and units carefully, especially for handwriting and uneven lighting.

## Database migrations

Create and apply migrations locally from the repository root:

```sh
npx supabase migration new descriptive_name
npx supabase migration up --local
```

Do not modify migrations already applied to a shared environment. Add a new migration for later schema changes.

Before a production release, verify the linked Supabase project, database backups, and migration history:

```sh
npx supabase migration list --remote
npx supabase db push --remote --dry-run
```

Review every pending migration before applying it in a coordinated release:

```sh
npx supabase db push --remote
```

Never run `db reset` on production. Git merges do not apply database migrations automatically.

## Android internal release

1. Complete local checks, integration tests, and native testing with a compatible test build. In particular, verify native session migration, email/password and Google sign-in, restart persistence, offline read behavior, and Realtime synchronization.
2. Confirm the EAS `preview` build uses the hosted Supabase project and public API URL (`https://onhand.onrender.com` if unchanged). Do not build a distributable APK against local development addresses. Build the APK before the maintenance window from `mobile/`:

   ```sh
   npx eas-cli@latest build --platform android --profile preview
   ```

3. Verify production database backup, pending migrations, role permissions, TLS settings, and the EAS/Render environment configuration. Arrange a maintenance window. The connected-resource release changes list quantities from text to numbers and preserves the old text as notes. Older APKs are not compatible; users should stop editing before migration and upgrade before resuming. Apply reviewed migrations and deploy the matching backend promptly.
4. Verify production `/health`, `/ready`, existing account access, and the expected migrated data. Test new features using disposable resources and accounts.
5. Install over the existing app on a test phone without uninstalling it. Verify version, account/session continuity, all main workflows, restart behavior, cached data and collaboration before distributing the APK.
6. Scan a printed sample with the hosted API. The readiness check alone does not exercise Tesseract. Save a CSV twice in a writable folder and cancel once. Check both files, then import one into a disposable resource. Verify the first and last rows, quantities, notes, sections and folder assignments.

The user-facing version is `expo.version` in `mobile/app.json`; keep the npm package version aligned. EAS manages the remote build number and auto-increments preview and production builds. Preserve the Android package name and signing key for in-place updates. Internal preview APKs do not require a running Expo development server.

## Current limitations and roadmap

- Offline read-only access; offline mutations are not supported.
- Low-stock quick actions and improved navigation for long lists and inventories.
- Space-level resource folders and bulk resource management improvements.
- Expanded automated coverage, CI/CD and release automation.
- Production-scale monitoring and shared rate limiting if multiple API processes are needed.

The API's initial rate limiter is per authenticated user and per process; it is not a complete denial-of-service defense. Hosting-level protections and production configuration review remain important.

---

Designed and developed by Corbin Moseman.
