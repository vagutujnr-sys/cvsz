# Council of Veterinary Surgeons of Zimbabwe

## Local development

Install the project dependencies once, then start the local development server:

```sh
npm install
npm run dev -- --host 127.0.0.1
```

The application requires Node.js 22.13 or later.

Open the local URL printed by Vite (by default, http://127.0.0.1:5173). Once
dependencies are installed, the site and its assets run locally without
requesting externally hosted fonts.

## CVSZ Connect and register verification

Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` for the Council's Supabase project. The website uses
the public `verify_veterinarian` RPC to display register matches with active
membership and a current paid subscription. Never expose a Supabase service
role key through a `VITE_` variable. Account creation, subscription management
and payments are handled by [CVSZ Connect](https://app.cvsz.co.zw); the website
cart links members there and does not submit payments.
