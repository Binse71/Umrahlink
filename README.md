# Umrah Link

Umrah Link is a verified marketplace connecting customers who need Umrah-related services with independent providers operating in Saudi Arabia.

Slogan: **Your trusted link to umrah support**

## Stack

- Frontend: Next.js + TypeScript (`/frontend`)
- Backend: Django + Django REST Framework (`/backend`)

## Product Scope Implemented

### Customer side
- Browse verified providers
- Compare services, prices, ratings, and language support
- Book:
  - Umrah Badal
  - Ziyarah Guides (Makkah / Madinah)
  - Umrah Assistants
- Create and track bookings
- Open disputes and upload evidence
- Leave reviews after completed bookings

### Provider side
- Create professional profile
- List services (Umrah Badal, Ziyarah Guide, Umrah Assistant)
- Set pricing and availability fields
- Receive booking requests
- Build review-based reputation

### Platform / admin controls
- Provider moderation (approve/reject/ban)
- Booking status controls and manual escrow release
- Payment webhook ingestion (success/fail/refund)
- Dispute decisions with refund/release outcomes

## Mission, Vision, Legal

- Mission: Make Umrah services accessible, trustworthy, and easy to book through one unified platform.
- Vision: Digitize the Umrah experience by building the world's most trusted ecosystem for pilgrimage support services.
- Legal: Umrah Link acts as an online marketplace intermediary, providing listing, booking, communication, and profile tools between customers and independent providers.

## Frontend Design

Key frontend routes:
- `/` landing page
- `/auth` sign in / register (customer + provider)
- `/marketplace` browse services and create booking requests
- `/dashboard` role-aware dashboard for bookings and provider service listings

Core UI files:
- `/Users/Master/Documents/UMRAH--LINK/frontend/app/page.tsx`
- `/Users/Master/Documents/UMRAH--LINK/frontend/app/auth/page.tsx`
- `/Users/Master/Documents/UMRAH--LINK/frontend/app/marketplace/page.tsx`
- `/Users/Master/Documents/UMRAH--LINK/frontend/app/dashboard/page.tsx`
- `/Users/Master/Documents/UMRAH--LINK/frontend/app/globals.css`
- `/Users/Master/Documents/UMRAH--LINK/frontend/lib/api.ts`

Notes:
- Uses a green/gold design direction inspired by your brand.
- Includes customer/provider flows, trust section, legal section, and strong CTA blocks.
- Includes responsive behavior for desktop and mobile.
- Current live brand logo is at `/Users/Master/Documents/UMRAH--LINK/frontend/public/umrah-link-logo.png`.

## Backend API Modules

- `accounts`: auth register endpoints, user roles, provider moderation
- `marketplace`: provider directory, services, reviews
- `bookings`: booking creation, status transitions, cancellation, escrow states, webhook events
- `messaging`: booking-scoped chat threads and messages (enabled only after paid/held/released + active booking)
- `disputes`: dispute open/review/decision and evidence uploads

## Quick Start

## 1) Backend

```bash
cd /Users/Master/Documents/UMRAH--LINK/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py makemigrations
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Backend base URL: `http://127.0.0.1:8000`

## 2) Frontend

```bash
cd /Users/Master/Documents/UMRAH--LINK/frontend
npm install
npm run dev
```

Frontend URL: `http://localhost:3000`

Optional frontend env:

```bash
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000/api
```

Backend payment env (Stripe):

```bash
STRIPE_SECRET_KEY=sk_live_or_test_key
STRIPE_WEBHOOK_SECRET=whsec_xxx
STRIPE_API_BASE_URL=https://api.stripe.com
STRIPE_WEBHOOK_URL=https://api.linkumrah.com/api/bookings/webhook/
STRIPE_SUCCESS_URL=https://linkumrah.com/bookings
STRIPE_CANCEL_URL=https://linkumrah.com/bookings
STRIPE_WEBHOOK_TOLERANCE=300
FRONTEND_BASE_URL=http://localhost:3000
```

Backend email env (real inbox delivery):

```bash
# Local development can stay console by setting DJANGO_DEBUG=1.
# In production (DJANGO_DEBUG=0), SMTP is the default backend.
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_REQUIRE_REAL_DELIVERY=1
DEFAULT_FROM_EMAIL=no-reply@linkumrah.com
EMAIL_HOST=smtp.your-provider.com
EMAIL_PORT=587
EMAIL_HOST_USER=your-smtp-username
EMAIL_HOST_PASSWORD=your-smtp-password-or-api-key
EMAIL_USE_TLS=1
EMAIL_USE_SSL=0
EMAIL_TIMEOUT=30
```

Notes:
- Keep payment secrets in environment variables only, never hardcode in source files.
- Stripe webhook endpoint should be: `/api/bookings/webhook/`.
- In Stripe Dashboard, subscribe webhook events at minimum:
  - `checkout.session.completed`
  - `checkout.session.async_payment_succeeded`
  - `checkout.session.async_payment_failed`
  - `payment_intent.payment_failed`
  - `charge.refunded`

## API Paths (base `/api`)

- Health: `GET /health/`
- Auth:
  - `POST /auth/register/customer/`
  - `POST /auth/register/provider/`
  - `POST /auth/login/`
  - `POST /auth/login/customer/`
  - `POST /auth/login/provider/`
  - `POST /auth/logout/`
  - `GET /auth/me/`
  - `GET /auth/admin/providers/` (admin)
  - `POST /auth/admin/providers/{id}/approve/` (admin)
  - `POST /auth/admin/providers/{id}/reject/` (admin)
  - `POST /auth/admin/providers/{id}/ban_user/` (admin)
- Marketplace:
  - `GET /marketplace/providers/`
  - `GET /marketplace/services/`
  - `POST /marketplace/services/` (provider)
  - `GET /marketplace/reviews/`
  - `POST /marketplace/reviews/` (customer)
- Bookings:
  - `GET /bookings/`
  - `POST /bookings/`
  - `POST /bookings/{id}/update_status/`
  - `POST /bookings/{id}/cancel/`
  - `POST /bookings/{id}/release_escrow/` (admin)
  - `POST /bookings/{id}/stripe_initialize/`
  - `POST /bookings/{id}/stripe_verify/`
  - `GET /bookings/{id}/events/`
  - `POST /bookings/webhook/`
  - `GET /bookings/webhook/` (Stripe webhook info)
- Messaging:
  - `GET/POST /messaging/threads/`
  - `GET/POST /messaging/messages/`
  - `POST /messaging/messages/{id}/mark_read/`
- Disputes:
  - `GET/POST /disputes/`
  - `POST /disputes/{id}/add_evidence/`
  - `POST /disputes/{id}/move_to_review/` (admin)
  - `POST /disputes/{id}/admin_decision/` (admin)

## Security Model

- Role-based user model: `CUSTOMER`, `PROVIDER`, `ADMIN`
- Token authentication for API access from frontend
- Role-specific login routes for customer and provider portals
- Booking/message/dispute querysets are scoped by owner/participant
- Messaging allowed only when booking is paid and in an active state
- Admin-only actions protect moderation and escrow overrides

## Important Production TODOs

- JWT authentication (or OAuth) and refresh tokens
- Payment gateway signature verification and secret storage (vault/KMS)
- File storage for dispute evidence uploads (S3/GCS)
- KYC/identity checks for provider verification
- Rate limiting, audit logs, and alerting
- Full automated tests (unit + API + E2E)
- Background workers for async payment/review/dispute workflows
