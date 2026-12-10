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

## Paynow checkout

Copy `.env.example` to `.env` and set `PAYNOW_INTEGRATION_ID`,
`PAYNOW_INTEGRATION_KEY`, and `PUBLIC_APP_URL` using the merchant credentials
from Paynow. Keep the integration key server-side and use the Paynow test-mode
key for development; configure the merchant account to accept USD. Checkout order records and Paynow poll URLs are stored in
`.data/payments.sqlite` by default; configure `PAYNOW_DATABASE_PATH` to point at
persistent storage in production. The application server must be reachable over
HTTPS so Paynow can deliver payment notifications to `/api/paynow/itn`.
See the [Paynow Node.js quickstart](https://developers.paynow.co.zw/docs/paynow/nodejs_quickstart/)
for merchant integration setup.
