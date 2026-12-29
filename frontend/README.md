# Mystic Blooms — Frontend

React (Vite) frontend for the Mystic Blooms MERN e-commerce site: customer storefront + admin panel.

With `VITE_API_URL` set, the site uses the API in `../backend`. Without it, the site runs on a mock database in the browser's localStorage (demo only: orders never reach the shop).

## Run locally

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run build      # production build -> dist/
```

### Demo logins (mock mode only)

| Role     | Email                  | Password  |
|----------|------------------------|-----------|
| Owner    | admin@mysticblooms.pk  | admin123  |
| Staff    | staff@mysticblooms.pk  | staff123  |
| Customer | ayesha@example.com     | password  |

Admin panel: `/admin`. Guest order tracking: `/track-order` (e.g. `MB-10003` + `03451234567`).
To reset the demo data, go to Admin → Settings → Reset demo data.

## Folder structure

```
src/
├── main.jsx, App.jsx          # entry + all routes
├── styles/global.css          # design tokens + shared utility classes
├── components/                # reusable UI: one folder per component (Component.jsx + Component.css)
│   ├── Navbar/  Footer/  Hero/  ProductCard/  ProductBrowser/  OrderInfo/  Modal/ ...
│   └── admin/                 # admin-only components (Sidebar, Topbar, StatCard, BarChart, Invoice, ImageUploader...)
├── layouts/                   # MainLayout, AccountLayout, AdminLayout (each with its own CSS)
├── pages/                     # one folder per page (Page.jsx + Page.css)
│   ├── Home/ Shop/ Category/ ProductDetails/ Cart/ Checkout/ OrderConfirmation/ TrackOrder/
│   ├── About/ Contact/ FAQ/ Policy/ CustomOrder/ Login/ Register/ ForgotPassword/ NotFound/
│   ├── Account/               # Profile, Addresses, MyOrders, MyOrderDetails
│   └── admin/                 # Dashboard, Orders, OrderDetail, Products, ProductForm, Categories,
│                              # Inventory, Customers, Reviews, Coupons, Enquiries, ContentManager,
│                              # Reports, Notifications, Staff, Settings, AuditLog, AdminLogin
├── context/                   # StoreContext (settings/CMS/categories), AuthContext, CartContext
├── services/                  # API layer: http.js (axios) + one service per domain + mockDb.js
├── hooks/                     # useAsync, usePageTitle, useAdminAlerts
├── routes/guards.jsx          # ProtectedRoute, AdminRoute (role + permission), ScrollToTop
├── utils/                     # pricing, dates (lead-time rules), validators, analytics, CSV export
└── data/seedData.js           # sample data used by the mock DB
```

## Connecting the backend

Set `VITE_API_URL` (see `.env.example`) to the API address. Setup and deployment steps are in `../backend/README.md`.

## SEO and Google

- **Admin → SEO**: titles, descriptions, sharing image, page settings, redirects and product scores. Products and categories have their own SEO section with live checks.
- **Admin → Google**: Analytics, Tag Manager, Search Console verification, reports and speed test.
- `middleware.js` runs on Vercel and puts the right title, description, sharing tags and structured data into the HTML, and serves `/sitemap.xml` and `/robots.txt`. It does not run under `npm run dev`.

## Deploy to Vercel

- New Project → import the repo → **Root Directory: `frontend`**
- Framework preset: Vite (build `npm run build`, output `dist`)
- Environment variable: `VITE_API_URL` (required for a live shop; redeploy after changing it)
- `vercel.json` already rewrites all routes to `index.html` so React Router deep links work.

## Placeholders to confirm with the owner

WhatsApp/phone/email, bank/Easypaisa/JazzCash details, delivery fees per city, prices, categories, and the policy text are all **sample values**. Update them from Admin → Settings and Admin → Website CMS.
