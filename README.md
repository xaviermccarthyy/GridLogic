# UAS Pilot Console (MVP)

Cross-platform pilot console MVP for FAA operations. Includes mission planning, checklists and logs, and a live mission companion dashboard.

## Features
- Mission planning snapshot with weather and airspace risk scoring
- Pre-flight and post-flight checklist tracking
- Flight log summaries
- Live mission companion view with emergency procedures and quick notes
- Embedded Esri mission map with planned and completed markers
- Pilot profiles with per-user mission status history
- Role-based login (pilot/admin/owner) with local session storage
- Live location marker and suggested flying sites
- Light/dark theme toggle with persistence
- Admin logs page for auth and location auditing (admin/owner)
- Capacitor-ready configuration for mobile and desktop wrappers

## Getting Started (Web)
1) Install Node.js 18+.
2) Install dependencies:
   - npm install
3) Start the backend:
   - npm --prefix server start
4) Run the app locally:
   - npm run dev

## Backend (Auth + Audit Logs)
1) Install server dependencies:
   - cd server
   - npm install
2) Start the backend:
   - npm start
3) The frontend proxies /api to http://localhost:4000.

Default users:
- pilot / pilot123
- admin / admin123
- owner / owner123

⚠️ Change default passwords before release.

## Build
- npm run build
- npm run preview

## Release Checklist
- Verify login, mission creation, and flight log creation.
- Export CSV/PDF for missions and logs.
- Confirm /api/health returns OK from the backend.
- Clear any demo data or local storage for a clean first-run.
- Run npm run build and validate the production bundle.

## Environment & Configuration
- VITE_BASE: set to ./ for Electron builds (see desktop:build script).
- Backend API runs on http://localhost:4000 by default.

## Data Storage
- Client profiles stored in browser local storage (key: uas-pilot-storage).
- Server data stored in server/data.json by default.

## Backup
- Copy server/data.json for a full backend backup.

## Production Notes
- Backend health check: http://localhost:4000/api/health
- Data is stored in local browser storage by default.

## Capacitor Setup (optional)
1) Install the Capacitor CLI globally if needed.
2) Initialize native platforms when you are ready:
   - npx cap add ios
   - npx cap add android
   - npx cap add electron
3) Build and sync:
   - npm run build
   - npx cap sync

## Notes
- The frontend proxies /api to http://localhost:4000 during development.
