# Phase 13.2 — Heroku & Cloudflare R2 Deployment Readiness

## 1. Hosting & Budget Verification (Heroku-24 / Cedar / Europe)
- **Web Dyno:** Heroku **Basic** (`$7/month`, 512 MB RAM, always-on, no sleep).
- **Database:** Legacy Heroku Postgres *Mini* is end-of-life and replaced by **Heroku Postgres Essential-0** (`$5/month`, 1 GB storage, 20 connections, 4,000 tables).
- **Total Monthly Cost:** `$7 + $5 = $12/month`.
- **Student Credit Coverage:** GitHub Student Developer Pack provides `$13/month` for 24 months (`$312` total) for dynos and Heroku Postgres → **`$0/month` out-of-pocket** for 24 months.
- **Commercial Use:** Permitted on Heroku paid tiers (Basic dyno + Essential Postgres).
- **PostgreSQL Compatibility:** `btree_gist` extension (required by `learn/migrations/0003_lessonbooking_lessonreschedulerequest_and_more.py`) is supported on Heroku Postgres Essential-tier plans via `CREATE EXTENSION IF NOT EXISTS btree_gist;`.

## 2. Monorepo Backend-Only Deployment Strategy
- Deploy only `backend/` via `git subtree split --prefix=backend` to `umrahlink-backend` without duplicating or restructuring the repository.
- Heroku runtime & process files added under `backend/`:
  - `backend/.python-version` (`3.12` — Heroku-24 supported; Python 3.9 is EOL)
  - `backend/Procfile` (`release: python manage.py migrate --noinput`, `web: gunicorn umrah_link.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 120`)
  - `backend/requirements.txt` (`gunicorn`, `whitenoise` added)
  - `backend/umrah_link/settings.py` (WhiteNoise static files, `SECURE_PROXY_SSL_HEADER`, `USE_X_FORWARDED_HOST`, production cookie security)
- Health check: `GET /api/health/`
- Inactive CI workflow: `.github/workflows/deploy-backend-heroku.yml` (`workflow_dispatch` only, requires `confirm_deploy == 'DEPLOY'` on `main`, `concurrency` locked, backend subtree only).

## 3. Production Environment Variable Inventory (Names Only — No Values)
- **Django Core:** `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=0`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, `DJANGO_CORS_ALLOWED_ORIGINS`, `FRONTEND_BASE_URL`
- **Database:** `DATABASE_URL` (auto-managed by Heroku Postgres), `DATABASE_CONN_MAX_AGE=60`
- **Email (SMTP):** `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`, `EMAIL_REQUIRE_REAL_DELIVERY=1`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL`
- **Stripe (Voluntary Contributions — Keep Disabled Until Launch):** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `CONTRIBUTIONS_LIVE_ENABLED=false`, `FREE_MARKETPLACE_DIRECT_PAYMENTS=true`, `STRIPE_CONNECT_ENABLED=false`
- **Google Calendar & Meet:** `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`, `LINK_LEARN_GOOGLE_TOKEN_KEY`
- **Scheduled Tasks / Cron:** `LINK_LEARN_CRON_SECRET`
- **Future Cloudflare R2 Storage (Section 7):** `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_STORAGE_BUCKET_NAME`, `AWS_S3_ENDPOINT_URL`, `AWS_S3_REGION_NAME=auto`

## 4. Cloudflare R2 Storage & Proof Video Retention Policy
- **Media inventory requiring persistent object storage (Heroku dyno filesystem is ephemeral):**
  - Profile pictures (`accounts.ProviderProfile.profile_photo`, `learn.TeacherProfile.profile_photo`)
  - Service display pictures (currently static/public assets; dynamic uploads should target public/CDN prefix)
  - Provider verification documents (`core.PrivateDocument.file` — private ACL, served only via authorized view/presigned URL)
  - Dispute evidence (`disputes.DisputeEvidence.file_upload` — private ACL)
  - Temporary Umrah Badal completion proof videos (`bookings.BookingUmrahBadalEvidence.video_upload` — private ACL)
- **Integration path:** Install `django-storages[s3]` + `boto3` when R2 is provisioned; route private models (`PrivateDocument`, `BookingUmrahBadalEvidence`, `DisputeEvidence`) through a private R2 bucket/storage backend with short-lived presigned URLs.
- **Umrah Proof Video Secure Deletion Policy (Proposed — Pending Owner Approval):**
  - Never delete while booking status is `REQUESTED`, `ACCEPTED`, or `IN_PROGRESS`.
  - Never delete while an active/unresolved `Dispute` (`OPEN` / `UNDER_REVIEW`) exists on the booking.
  - Delete R2 object and clear/mark purged via scheduled daily cleanup command only after **both**:
    1. Booking is `COMPLETED` (customer confirmed) or `CANCELLED`, and
    2. An owner-approved post-completion download/review window (proposed example: 14 days after completion/last customer download — **final duration pending owner approval**) has elapsed with zero unresolved disputes, recording a `SecurityAuditEvent`.
