# Mystic Blooms: website (Next.js)

The shop and admin panel. Pages are built on the server from the API in `../backend`, so search engines get the full text, prices and links without running JavaScript. It replaces the React + Vite version in `../frontend`.

## Run it

```bash
npm install
cp .env.example .env.local   # set NEXT_PUBLIC_API_URL, e.g. http://localhost:5000
npm run dev                  # http://localhost:5173
```

## Deploy on Vercel

- Root Directory: `frontend-next`, framework: Next.js
- Environment variable: `NEXT_PUBLIC_API_URL` = the backend address, type **Config**. Redeploy after changing it. The build needs the backend to be online.
- The backend's `CLIENT_URL` must contain the address visitors use. Login, cart and checkout are blocked on any other address.

## How it is organised

- `src/app`: routes. `(shop)` is the website, `admin` is the panel.
- `src/views`: the page contents, `src/components`: shared parts.
- `src/lib/api.js`: server-side data loading. Public pages are refreshed at most once a minute.
- `src/lib/seo.jsx`: titles, canonical addresses, structured data and redirects. The texts are edited in Admin > SEO.
- `src/data/landingPages.js`: text of the landing pages. A new one also needs a route in `src/app/(shop)` and an entry in `PAGES` in `../backend/src/lib/seo.js`.
