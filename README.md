# onhand

**onhand** is a mobile-first shopping list and inventory project designed to make everyday restocking simpler. It starts with flexible shopping lists and is being developed toward shared Spaces, optional stock tracking, and low-stock reminders.

> **Status: active development.** The mobile prototype works with temporary in-memory data. A PostgreSQL schema and a development FastAPI service are in place, but the app is **not yet connected to the backend**. Accounts, sharing, and inventory tracking are not implemented.

## Current features

### Mobile prototype

- Home, Spaces, and Settings navigation, with a sample Personal Space.
- Multiple independent shopping lists.
- Create, rename, and delete lists.
- Add, edit, and remove items, including optional quantities.
- Mark items purchased or unpurchased.
- Custom dark theme and onhand branding.
- Android internal-distribution builds through Expo EAS.

### Backend and database groundwork

- FastAPI service with a health endpoint and development-only list endpoints.
- Supabase PostgreSQL schema for `spaces`, `lists`, and `list_items`.
- Database connection configured through local environment variables.
- Initial Supabase schema migration under version control.

**Current limitations:** The mobile app still uses React state, so list changes reset when the app restarts. The backend is separate from the mobile UI, and `/dev/*` routes have no authentication and are not suitable for public deployment. The Personal Space and starter items are placeholders.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Mobile | React Native, TypeScript, Expo, Expo Router |
| API | Python, FastAPI, Pydantic |
| Database | PostgreSQL, Supabase, psycopg |
| Android builds | Expo Application Services (EAS) |
| Planned authentication | Supabase Auth |

## Getting started

### Mobile app

Requires Node.js and a compatible development device or emulator. From the repository root:

```bash
cd mobile
npm ci
npx expo start
```

Open the app using Expo Go or a compatible simulator/emulator. The current mobile prototype runs independently of the backend.

Type-check the mobile app:

```bash
npx tsc --noEmit
```

### Development API

Requires Python and access to a PostgreSQL database with the schema defined in `supabase/migrations/`.

From the repository root:

```bash
cd backend
python -m venv .venv
```

Activate the environment:

- Windows (PowerShell): `.venv\Scripts\Activate.ps1`
- macOS/Linux: `source .venv/bin/activate`

Install dependencies:

```bash
pip install -r requirements.txt
```

Create `backend/.env` with your own database connection values:

```dotenv
DB_HOST=your-database-host
DB_PORT=5432
DB_NAME=your-database-name
DB_USER=your-database-user
DB_PASSWORD=your-database-password
```

Start the development server from `backend/`:

```bash
fastapi dev main.py
```

Interactive API documentation is available at `http://127.0.0.1:8000/docs`.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health` | Health check |
| GET | `/dev/lists` | Read list records |
| POST | `/dev/lists` | Create a list |
| PATCH | `/dev/lists/{list_id}` | Rename a list |
| DELETE | `/dev/lists/{list_id}` | Delete a list with no referencing items |
| GET | `/dev/items` | Inspect item records |

These API routes are for development and experimentation, not production use. Keep database credentials out of Git.

### Android preview build

Once Expo EAS is configured and you are signed in to an account with access to the project:

```bash
cd mobile
npx eas-cli@latest build --platform android --profile preview
```

The resulting internal-distribution build can be installed on Android without leaving `npx expo start` running. It still uses temporary local UI state until persistence is implemented.

## Project structure

```text
onhand/
├── mobile/
│   ├── src/app/          # Expo Router screens
│   ├── src/context/      # In-memory shopping-list state
│   ├── src/data/         # Sample lists and item types
│   ├── src/theme/        # Colors and shared styles
│   ├── assets/images/    # App icon and branding
│   └── eas.json          # EAS build profiles
├── backend/
│   ├── main.py           # FastAPI routes
│   ├── database.py       # PostgreSQL connection
│   └── requirements.txt
└── supabase/
    └── migrations/      # Database schema
```

## Roadmap

1. Connect the mobile app to the API and persist Spaces, Lists, and Items in PostgreSQL.
2. Add authentication, permissions, and shared household Spaces.
3. Introduce optional inventory quantities and low-stock thresholds.
4. Allow users to manually add low-stock products to their shopping lists.
5. Refine the mobile experience and prepare for broader testing.

Barcode scanning, receipt processing, predictive restocking, and advanced analytics are future possibilities, not part of the current version.

---

Built as an ongoing full-stack learning project, emphasizing practical software engineering and a useful everyday experience.