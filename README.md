# CBEP OCR Demo (Next.js PWA)

Warehouse demo for Covered Battery Embedded Product (CBEP) identification.

## Stack

- **Next.js** PWA (installable on iPhone)
- **Local OCR**: Tesseract.js (file upload / camera capture — no OCR API key)
- **Supabase**: Auth + dedicated `ocr_*` tables (does not touch other project tables)

## One-time setup

### 1. Apply SQL schema

In Supabase Dashboard → **SQL Editor**, run the full script:

[`supabase/schema.sql`](./supabase/schema.sql)

This creates:

- `ocr_profiles`, `ocr_products`, `ocr_search_history`
- RLS policies
- storage bucket `ocr-product-files`
- sample products

### 2. Env

`.env.local` is already configured with your project URL and keys (gitignored).

### 3. Install & run

```bash
npm install
npm run dev
```

Open http://localhost:3000

### 4. Demo admin (already created)

| Email | Password | Role |
|-------|----------|------|
| `admin@cbep.demo` | `DemoAdmin123!` | admin |

Or sign up at `/signup` (default **worker**), then promote in Admin → Users (as admin), or:

```sql
update public.ocr_profiles
set role = 'admin'
where email = 'YOUR_EMAIL@example.com';
```

## Demo features

| Feature | Where |
|--------|--------|
| Login / signup | `/login`, `/signup` |
| Manual model search | `/` |
| OCR via photo upload / camera capture | `/scan` |
| Product result (manufacturer, model, category, CBEP status, notes) | Search & Scan |
| Admin CRUD, photo/doc upload, CSV/Excel import-export, users, search history | `/admin` |

## Sample model numbers to try

- `A2483` → CBEP (Apple)
- `SM-S911U` → CBEP (Samsung)
- `QE55Q80B` → Not a CBEP
- `NOMATCH999` → Unknown

## Security note

Service role key stays server-side / local env only. If these keys were shared in chat, rotate them in Supabase when you can.
