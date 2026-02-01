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

## Security
See [SECURITY_REVIEW.md](SECURITY_REVIEW.md) for detailed security audit results and best practices.

## Support
- Email: support@gridlogic.app

## Legal
- Privacy Policy: /privacy.pdf
- Terms: /terms.pdf
