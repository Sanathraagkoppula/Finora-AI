# Finora AI – Personal Finance Tracker

React (Vite) frontend + Express/MongoDB backend with user accounts.

## ⚠️ First: secure your database (one time)
Your old MongoDB password is visible in this repo's git history on GitHub.
1. MongoDB Atlas → **Database & Network Access → Database Users** → your user → **Edit Password** → **Autogenerate** → **Update User**.
2. Put the new connection string in `backend/.env` (never commit this file).
3. Atlas → **Network Access**: allow only your own IP (not `0.0.0.0/0`).

## Setup

### Backend
```powershell
cd backend
npm install
copy .env.example .env
```
Edit `backend/.env`:
- `MONGODB_URI` – your Atlas connection string (with the NEW password)
- `JWT_SECRET` – generate one with:
  ```powershell
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```
- `CLIENT_URL` – `http://localhost:5173`

```powershell
npm run dev
```

### Frontend
```powershell
cd frontend/web
npm install
copy .env.example .env
npm run dev
```
Open http://localhost:5173 and create an account.

> Transactions created before login was added have no owner, so they won't
> appear. Delete them in Atlas (Browse collections → transactions) or re-add them.

## Bank statement import
Upload a CSV, Excel or PDF statement (HDFC, SBI, ICICI, Axis, Kotak and most Indian banks) on the
**Import** page. Transactions are auto-categorised, duplicates are flagged, and you choose what to save.
See [docs/FEATURE-1-STATEMENT-IMPORT.md](docs/FEATURE-1-STATEMENT-IMPORT.md) for files, API and Thunder Client tests.
Sample statements: `sample-statements/`. Thunder Client collection: `thunder-client/`.

## Mobile & tablet
- Phones (≤900px): bottom tab bar, swipeable balance cards, bottom-sheet dialogs, full-width menus
- Tablets (901–1180px): icon-only sidebar
- 16px inputs (no iPhone zoom-on-tap), 44px+ tap targets, iPhone notch/home-bar safe areas, landscape support
- Charts redraw at the real screen width so labels stay readable
- Tested at 320, 344, 360, 375, 390, 412, 430, 600, 768, 820, 1024, 1180, 1280 and 1440px

## API
All routes except register/login need `Authorization: Bearer <token>`.

| Method | Route | Purpose |
|---|---|---|
| POST | /api/auth/register | Create account `{ name, email, password }` |
| POST | /api/auth/login | Log in `{ email, password }` |
| GET / PUT | /api/auth/me | Get / update profile & preferences |
| PUT | /api/auth/password | Change password (logs out other devices) |
| POST | /api/auth/logout-all | Log out of all devices |
| GET / POST | /api/transactions | List / create |
| GET | /api/transactions/summary | Totals |
| GET / PUT / DELETE | /api/transactions/:id | Read / edit / delete |
| GET / POST | /api/budgets | List / create |
| PUT / DELETE | /api/budgets/:id | Change limit / delete |
| POST | /api/imports/preview | Upload a statement (raw bytes) → preview |
| POST | /api/imports/:id/commit | Save selected rows |
| GET | /api/imports | Import history |
| GET / DELETE | /api/imports/:id | Preview rows / undo import |

## Security built in
- Passwords hashed with scrypt; login tokens signed (HS256), expire after 7 days, revoked on password change
- Every query is scoped to the logged-in user (users can't see each other's data)
- Only whitelisted fields accepted (blocks NoSQL injection and mass assignment)
- CORS limited to `CLIENT_URL`; security headers; API responses never cached
- Rate limits: 10 login attempts / 15 min per IP, 500 API calls / 15 min
- 20 KB request size limit; generic error messages (details only in server log)
- CSV export protected against spreadsheet formula injection

## Before deploying publicly
- Serve both apps over HTTPS and set `NODE_ENV=production`, `CLIENT_URL=https://your-site`
- Set `TRUST_PROXY=1` if behind Render/Railway/Nginx so rate limits see real IPs
- Run `npm audit` in both folders
