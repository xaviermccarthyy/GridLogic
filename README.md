# GridLogic

Mission-ready UAS operations console for planning, logging, and compliance.

## Features
- Mission planning with weather and airspace risk scoring
- Pre-flight and post-flight checklists
- Flight log tracking and exports
- Live mission companion view
- Embedded mission map with planned/completed markers
- Light/dark theme toggle

## Run Locally
1) Install Node.js 18+.
2) Install dependencies:
   - npm install
3) Start the backend:
   - npm --prefix server start
4) Start the web app:
   - npm run dev

The frontend proxies /api to http://localhost:4000 during development.

## Default Credentials
The application comes with seeded user accounts for testing:
- **Pilot:** username: `pilot`, password: `Pilot123!@#`
- **Admin:** username: `admin`, password: `Admin123!@#`
- **Owner:** username: `owner`, password: `Owner123!@#`

**⚠️ Security:** Change these passwords immediately in production! Passwords must be at least 12 characters and include uppercase, lowercase, digits, and special characters.

## Build
- npm run build
- npm run preview

## Deploy (Recommended)
This repo ships with a GitHub Pages workflow for the frontend and a Render blueprint for the backend.

### 1) Deploy backend on Render
1) Create a new Render Web Service from this repo.
2) Render will read render.yaml automatically.
3) Update the FRONTEND_ORIGINS value in render.yaml (or in Render env vars) to match your GitHub Pages URL:
   - https://<your-github-username>.github.io/<your-repo-name>
4) Copy the deployed backend URL (example: https://gridlogic-api.onrender.com).

### 2) Deploy frontend on GitHub Pages
1) In your GitHub repo, go to Settings → Pages and set “Build and deployment” to GitHub Actions.
2) Add a repository secret named VITE_API_BASE with your backend URL from Render (no trailing slash).
3) Push to main/master to trigger the workflow.

The workflow builds the site with VITE_BASE set to your repo name and publishes the dist folder.

### Notes
- If you use a custom domain for GitHub Pages, update FRONTEND_ORIGINS on Render accordingly.
- For production, rotate the default credentials and set a strong JWT_SECRET.

## Security
See [SECURITY_REVIEW.md](SECURITY_REVIEW.md) for detailed security audit results and best practices.

## Support
- Email: support@gridlogic.app

## Legal
- Privacy Policy: /privacy.pdf
- Terms: /terms.pdf
