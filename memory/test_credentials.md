# Test Credentials — LYNK Ixtapa

## Authentication
No authentication implemented. The admin panel (`/admin`) is **public** by user choice (no login).

## Routes
- `/` — Interactive map (public)
- `/admin` — Admin CRUD panel (public, no login)
- `/qr` — QR / PWA install page (public)

## Integrations
- Emergent Object Storage for image uploads — uses `EMERGENT_LLM_KEY` in `/app/backend/.env` (already configured).
