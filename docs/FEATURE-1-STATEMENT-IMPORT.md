# Feature 1 – Bank Statement Import

Upload a bank statement (CSV, Excel or PDF). Finora reads it, auto-categorises every
transaction, flags duplicates, shows a preview, and saves only what you confirm.

Includes requirement sections 1 (statement import), 3 (auto-categorisation),
4 (duplicate detection), 5 (smart import), 6 (dashboard), 7 (security) and 8 (UI).
**Section 2 (UPI detection + Android companion app) is Feature 2, built next.**

---

## Files changed

### Backend – new
| File | Purpose |
|---|---|
| `backend/routes/importRoutes.js` | Import API: preview, commit, history, undo |
| `backend/models/ImportBatch.js` | One upload: status, stats, preview rows (auto-deleted after 1 h) |
| `backend/models/CategoryRule.js` | Categories learned from your corrections |
| `backend/services/import/readers.js` | File-type check by content, CSV / XLSX / HTML-XLS / PDF readers, upload limits |
| `backend/services/import/statementParser.js` | Finds the transaction table, Indian dates & amounts, Dr/Cr, bank detection |
| `backend/services/import/narration.js` | Payment method, UPI reference (UTR), merchant name, clean description (reused by Feature 2) |
| `backend/services/import/categorize.js` | Category rules for Indian merchants + your learned rules |
| `backend/services/import/duplicates.js` | Fingerprints and duplicate checks |

### Backend – modified
| File | Change |
|---|---|
| `backend/models/Transaction.js` | 4 optional fields: `referenceId`, `rawDescription`, `fingerprint`, `importBatch` + a unique index so the same bank transaction can never be saved twice. Existing transactions are unaffected. |
| `backend/app.js` | Mounts `/api/imports`; upload rate limit (30/hour); import routes use their own body parsers |
| `backend/package.json` | Adds `jszip` and `pdfjs-dist` |

### Frontend – new
| File | Purpose |
|---|---|
| `src/pages/Import.jsx` | Upload + consent, progress steps, result screen |
| `src/components/ImportPreview.jsx` | Preview table: select rows, edit category/type, duplicate warnings, Import Selected / Import All |
| `src/components/ImportHistory.jsx` | Past imports, review a pending preview, undo an import |

### Frontend – modified
| File | Change |
|---|---|
| `src/api/axios.js` | `previewImport`, `commitImport`, `getImports`, `getImport`, `deleteImport` |
| `src/App.jsx` | `/import` route |
| `src/components/Sidebar.jsx` | "Import" menu item |
| `src/pages/Dashboard.jsx` | "Import Statement" button, total-transactions count, import call-to-action when empty |
| `src/pages/Transactions.jsx` | "Import" button |
| `src/components/TransactionItem.jsx` | "Imported" tag |
| `src/context/FinanceContext.jsx` | Keeps `source` and `referenceId` |
| `src/utils/format.js` | Categories now include Freelancing, Business, Other |
| `src/App.css` | Import page styles (desktop + phone) |

No new frontend packages. The existing styles are plain CSS, so the new screens use the same CSS
variables and components (your Tailwind setup is untouched).

---

## Install

```powershell
cd D:\react\AI-Finance-Tracker\backend
node -v                      # pdfjs-dist 6 needs Node 22.13+
npm install                  # installs jszip + pdfjs-dist
```
If `node -v` is below 22.13, install the Node-18-compatible PDF reader instead:
```powershell
npm install pdfjs-dist@4.10.38
```

Restart the backend (`rs` in the nodemon terminal). No frontend install needed.

---

## How it works

```
Upload (raw bytes, ≤5 MB, consent required)
  → detect real file type from its content (not the file name)
  → read table: CSV/TXT · XLSX · HTML ".xls" · PDF (text-based)
  → find header row, map columns (Date, Narration, Debit/Credit or Amount + Dr/Cr, Ref, Balance)
  → parse Indian dates (dd/mm/yy, 01-Nov-2026, Excel dates) and amounts (1,25,000.00, Dr/Cr, ₹)
  → join narrations that wrap onto two lines, skip opening/closing balance and totals
  → payment method + UPI reference + merchant from the narration
  → category: your learned rules → Indian merchant keywords → "Other"
  → duplicates: exact (already saved) / possible (same amount & type ±1 day)
  → preview saved on the server for 1 hour (the file itself is never stored)
Commit (only rows the user selected; exact duplicates are always refused)
  → insert with a per-user unique fingerprint → dashboard reloads
```

**Duplicate rules**

| Status | When | What happens |
|---|---|---|
| Already imported | Same date + type + amount + bank reference (or same narration) is already saved; or the same reference was saved within ±3 days | Disabled, can never be imported again |
| Possible duplicate | An existing transaction has the same type and amount within ±1 day (e.g. you added it by hand) | Unticked with a warning; you decide |
| New | Anything else | Ticked |

Two identical ₹20 chai payments on the same day are both kept: rows without a reference get
an occurrence number in their fingerprint.

**Banks tested:** HDFC (CSV + HTML `.xls`), SBI (`.xlsx` with real date cells), ICICI (CSV),
Axis (PDF with wrapped narrations), Kotak (PDF), and a generic "Amount + Dr/Cr" layout.
Sample files are in `sample-statements/`.

---

## API

All routes need `Authorization: Bearer <token>`.

| Method | Route | Body | Result |
|---|---|---|---|
| GET | `/api/imports/categories` | – | The 10 auto categories |
| POST | `/api/imports/preview` | Raw file. Headers: `Content-Type: application/octet-stream`, `X-File-Name`, `X-Import-Consent: yes` | `201` `{ batch, rows, warnings }` |
| GET | `/api/imports/:id` | – | Batch + preview rows (while in preview) |
| POST | `/api/imports/:id/commit` | `{ "rows": [{ "rowId": 0, "category": "Food", "type": "expense" }] }` or `{ "all": true }` | `{ imported, skipped, learnedRules, batch }` |
| GET | `/api/imports` | – | Import history (last 50) |
| DELETE | `/api/imports/:id` | – | Discard a preview, or undo a completed import |

Errors: `400` invalid file / no consent / nothing to import · `401` not logged in ·
`404` not yours or expired · `409` already imported · `413` file over 5 MB ·
`415` not a statement file (exe, image, …) · `429` too many uploads.

---

## Testing with Thunder Client

1. In VS Code open **Thunder Client → Collections → ☰ → Import** and pick
   `thunder-client/thunder-collection_Finora_Import.json`.
2. **Env → ☰ → Import** `thunder-client/thunder-environment_Finora_Local.json`, then set it active.
3. The upload requests (04, 05, 06, 10, 15) point to
   `D:\react\AI-Finance-Tracker\sample-statements\…`. If your project is elsewhere, open the request →
   **Body → Binary** and pick the file again.
4. Run the requests in order. **01 Register** only once (afterwards use 02 Login). Login saves
   `{{token}}` and each preview saves `{{importId}}` automatically.

| # | Request | Expect |
|---|---|---|
| 01/02 | Register / Login | 201 / 200, token saved |
| 03 | Categories | 200, 10 categories |
| 04–06 | Preview HDFC CSV, SBI Excel, Axis PDF | 201, `stats.found = 20` |
| 07 | Get preview rows | 200 |
| 08 | Commit 4 rows (one category changed: Ankit Verma → Food) | 200, `imported: 4`, `learnedRules: 1` |
| 09 | Commit again | **409** |
| 10 | Same PDF again | 201, `stats.duplicates = 4` |
| 11 | Import All | 200, `imported: 16` |
| 12 | History | 200 |
| 13 | Dashboard summary | 200, totals include the import |
| 14 | Undo last import | 200, `removed: 16` |
| 15 | No consent header | **400** |
| 16 | No token | **401** |

Also try uploading a `.jpg`, an `.exe` renamed to `.csv`, or a password-protected PDF: each is
rejected with a clear message.

---

## Security & privacy
- Never asks for net-banking passwords, UPI PINs, OTPs or PDF passwords (locked PDFs are rejected with
  instructions to save an unlocked copy).
- Consent is required for every upload (UI checkbox + `X-Import-Consent` header) and recorded on the import.
- The file is processed in memory and never written to disk or the database. Unconfirmed previews
  auto-delete after 1 hour (MongoDB TTL index); confirmed imports keep only the transactions.
- File checks: 5 MB limit, content sniffing (executables, images, archives and old binary `.xls`
  rejected), zip-bomb guard (40 MB unpacked), 5,000-row / 60-page limits, PDF parsing with
  `isEvalSupported: false`, 25-second timeout.
- Text is sanitised: no HTML, control characters or spreadsheet formulas are stored.
- Everything is scoped to the logged-in user; amounts come from the server-side preview, so the browser
  can't change them at commit time; double-commits are locked.
- Rate limit: 30 uploads per hour per IP.
