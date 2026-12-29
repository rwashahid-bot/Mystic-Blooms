# Mystic Blooms — Backend

Express 5 + MongoDB API for the storefront and admin panel in `../frontend`.

## Try it without a database

```bash
cd backend
npm install
npm run dev:memory     # http://localhost:5000, temporary data, prints an admin login
```
In `frontend/.env` set `VITE_API_URL=http://localhost:5000`, then run `npm run dev` there.

## Go live

### 1. Database (MongoDB Atlas)
1. Create a free cluster on https://cloud.mongodb.com and a database user.
2. **Network Access** → allow `0.0.0.0/0` (Vercel has no fixed IP, so use a long random database password).
3. **Connect → Drivers** → copy the connection string and add the database name: `...mongodb.net/mystic-blooms?...`

### 2. First data and owner account
Copy `.env.example` to `.env`, fill in the *Required* and *Owner account* parts, then:
```bash
npm run seed                    # settings, content, categories, sample products, owner account
npm run seed -- --no-products   # the same without sample products
```
Running it again never overwrites anything. Remove `ADMIN_PASSWORD` from `.env` afterwards.

### 3. API on Vercel
New project → same repository → **Root Directory: `backend`** → Framework preset: Other. Environment variables:

| Name | Value |
|---|---|
| `MONGODB_URI` | connection string from step 1 |
| `JWT_SECRET` | 32+ random characters |
| `CLIENT_URL` | address of the website, e.g. `https://mystic-blooms.vercel.app` (several: comma separated, main one first) |
| `API_PUBLIC_URL` | address of this API project |

Open `https://YOUR-API/api/health`. It must say `"ok": true`; otherwise `missing` lists what is not set.

### 4. Connect the website
In the **frontend** Vercel project set `VITE_API_URL` to the API address and **redeploy** (the value is read during the build).

### 5. Email (optional, needed for password reset and order emails)
Set the `SMTP_*` variables. Gmail: `smtp.gmail.com`, port `465`, and an [App password](https://myaccount.google.com/apppasswords).

### 6. Google reports (optional)
Counting visitors only needs the measurement ID in **Admin → Google → Setup**. To show reports inside the admin panel:
1. In https://console.cloud.google.com create a project and enable **Google Analytics Data API** and **Google Search Console API**.
2. Create a service account, then a JSON key for it. Set `GOOGLE_CLIENT_EMAIL` and `GOOGLE_PRIVATE_KEY` from that file.
3. Give the service account address *Viewer* access in Google Analytics and add it as a user in Search Console.
4. Enter the property ID and Search Console property in **Admin → Google → Setup**.

After the site is verified, submit `https://YOUR-SITE/sitemap.xml` in Search Console.

## Good to know
- Prices, stock, lead time, daily capacity and coupons are checked on the server inside a database transaction. This needs a replica set: Atlas always is one, a plain local `mongod` is not.
- Uploaded images are stored in MongoDB and served from `/api/media/:id`. The free Atlas plan has 512 MB.
- Dates use Pakistan time.

## Tests
`npm test` runs the real app against temporary MongoDB servers.
