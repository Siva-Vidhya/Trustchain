# Nemo (TrustChain Powered)

Shop smarter. Shop secure.

## Run Backend

```bash
cd backend
npm install
npm run seed
npm run dev
```

## Supabase Setup

1. Create a Supabase project.
2. In Supabase SQL Editor, run:
   - `backend/supabase/schema.sql`
3. Create storage bucket:
   - `return-proofs`
4. Set backend env in `backend/.env`:
   - `SUPABASE_URL=...`
   - `SUPABASE_ANON_KEY=...`
   - `SUPABASE_SERVICE_ROLE_KEY=...` (recommended for backend writes/seeding)
   - `SUPABASE_STORAGE_BUCKET=return-proofs`
5. Seed demo data:
   - `npm run seed`

## Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:5173
Backend: http://localhost:5000

## Demo Users

- genuine@trustchain.com / password123
- fraud@trustchain.com / password123
- admin@trustchain.com / password123

## Platform Highlights

- Aadhaar identity lock (unique ID)
- Receipt DNA hash verification
- OTP flow for "Item Not Received"
- Narrative consistency live scoring
- Conditional evidence for high-risk items
- Trust score engine with approve/flag/reject logic
- TrustChain runs silently for users and is visible in admin analytics only

