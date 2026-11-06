# onhand

A mobile-first application for organizing lists and optionally tracking inventory, with shared Spaces planned.

## Current status

Early mobile prototype. The React Native app currently supports multiple lists; creating, renaming, and deleting lists; and adding, editing, removing, and marking list items purchased. Lists and items are held in React memory, so changes are **not persisted** between app restarts. The current Personal Space and starter lists are sample data.

## Technology

- **Mobile:** React Native, Expo Router, TypeScript
- **Backend (planned):** Python, FastAPI
- **Database (planned):** PostgreSQL via Supabase
- **Authentication (planned):** Supabase Auth

## Run the mobile app

Requires Node.js and a compatible development device or emulator.

```bash
cd mobile
npm ci
npx expo start
```

Check TypeScript:

```bash
cd mobile
npx tsc --noEmit
```

## Project structure

- `mobile/src/app/` — Expo Router screens and navigation
- `mobile/src/context/` — in-memory shared state
- `mobile/src/data/` — temporary sample data and types
- `mobile/src/theme/` — colors and reusable styles
- `mobile/assets/images/` — app icon and brand images

## Next milestones

1. Create a FastAPI service and PostgreSQL schema for Spaces, Lists, and Items.
2. Replace sample data with API requests and persistent storage.
3. Add authentication and Space membership checks.
4. Implement independent Inventories, optional List-to-Inventory links, and low-stock restocking.

The UI and data model are under active development.
