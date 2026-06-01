# PRD — LYNK Ixtapa (Directorio de Negocios)

## Problem Statement
Web app with an interactive map (Google Maps style) where custom businesses/locations of Ixtapa, Mexico are manually added. Clicking a location shows a technical sheet with images, business info, social links and websites. Design must be simple, minimalist, practical. Includes an internal search engine and a QR code to install the app on mobile as a PWA ("APK").

## User Language
Spanish (respond to user in Spanish).

## Core Requirements
- Interactive map UI with category markers ✅
- Manual entry/admin panel for business data (CRUD) ✅
- Detail cards (images, links, info, hours, rating) on markers ✅
- Minimalist design (LYNK brand, dark UI, light map) ✅
- Internal search engine + category filters ✅
- QR code for PWA install ✅
- Image upload by file from device ✅

## Architecture
- Frontend: React + react-router + TailwindCSS + shadcn/ui + react-leaflet (OpenStreetMap tiles) + qrcode.react
- Backend: FastAPI + MongoDB (motor)
- Object storage: Emergent object storage (image uploads) via EMERGENT_LLM_KEY
- PWA: manifest.json + service-worker.js (installable, offline shell)

### Key files
- /app/backend/server.py — businesses/categories CRUD, /api/seed, /api/upload, /api/files/{path}
- /app/frontend/src/pages/MapPage.jsx — map, search, filters, detail modal/drawer
- /app/frontend/src/pages/AdminPage.jsx — admin CRUD + file upload
- /app/frontend/src/pages/QRPage.jsx — QR + install app button
- /app/frontend/public/manifest.json, service-worker.js, icon-192/512.png

### Key API endpoints
- GET/POST /api/businesses, GET/PUT/DELETE /api/businesses/{id}
- GET/POST/DELETE /api/categories
- POST /api/seed
- POST /api/upload (multipart image → {url}); GET /api/files/{path}

### Data model (businesses)
{ id, name, category, description, address, latitude, longitude, phone, email, images[], social_links{facebook,instagram,twitter,website,whatsapp}, hours{mon..sun}, rating, review_count, is_active, created_at, updated_at }

## Implemented (2026-02 / fork)
- Baseline map app verified end-to-end (backend 10/10 pytest, frontend 100%)
- Map switched to OpenStreetMap light tiles (street names, colonias, POIs visible)
- Logo glass background for visibility on light map
- Image upload by file (Emergent object storage)
- PWA: manifest, service worker, install prompt button on QR page
- Accessibility: DialogDescription added to modals
- Logo enlarged + red-bordered glass pill (much more visible) on map
- CTA banner "¿Tu negocio aún no está aquí? Conecta tu negocio con quien lo está buscando" (map, dismissible + QR page)
- WhatsApp connect link to +52 755 104 9666 (wa.me/527551049666) on banner and QR page

## Notes on coverage / future
- OpenStreetMap tiles cover the whole world → Acapulco, Lázaro Cárdenas, Ixtapa-Zihuatanejo all work. Map currently centers on Ixtapa; a city selector is a backlog item for true multi-city UX.
- Self-service "Registra tu negocio" with user-placed pin (drag marker / GPS) is a proposed next feature.

## Auth / Admin
- Admin panel public (no login) — user choice. Backlog item to add password protection.

## Backlog (P1/P2)
- P1: Optional password protection for /admin
- P1: More real Ixtapa business data
- P2: Real APK packaging (Capacitor/TWA) if Play Store distribution desired
- P2: Put /api/seed behind a flag for production
- P2: Consider splitting server.py if it grows >700 lines (currently ~561)

## Notes
- App auto-seeds demo data (7 categories, 9 businesses) if DB empty on map load.
- To go live for users: Save to GitHub (backup) → Deploy (public URL) → QR points to that URL → users scan & install PWA.
