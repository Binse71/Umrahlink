import os
import re
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse
from django.core.exceptions import ImproperlyConfigured


def env_bool(name: str, default: bool = False) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def env_list(name: str) -> list[str]:
    return [item.strip() for item in os.getenv(name, "").split(",") if item.strip()]


def env_throttle_rate(name: str, default: str) -> str:
    raw = os.getenv(name)
    value = (raw or "").strip()
    if not value:
        return default
    if re.fullmatch(r"\d+/(sec|min|hour|day)", value):
        return value
    return default


def database_config_from_url(url: str) -> dict:
    parsed = urlparse(url)
    scheme = (parsed.scheme or "").lower()

    if scheme not in {"postgres", "postgresql", "pgsql"}:
        raise ValueError("Only PostgreSQL DATABASE_URL values are supported.")

    query_params = parse_qs(parsed.query)
    sslmode = (query_params.get("sslmode") or [os.getenv("DATABASE_SSLMODE", "").strip()])[0]

    config = {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": unquote((parsed.path or "/").lstrip("/")),
        "USER": unquote(parsed.username or ""),
        "PASSWORD": unquote(parsed.password or ""),
        "HOST": parsed.hostname or "",
        "PORT": str(parsed.port or ""),
        "CONN_MAX_AGE": int(os.getenv("DATABASE_CONN_MAX_AGE", "60")),
    }
    if sslmode:
        config["OPTIONS"] = {"sslmode": sslmode}
    return config


BASE_DIR = Path(__file__).resolve().parent.parent

CLOUDINARY_URL = os.getenv("CLOUDINARY_URL", "").strip()
CLOUDINARY_CLOUD_NAME = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
CLOUDINARY_API_KEY = os.getenv("CLOUDINARY_API_KEY", "").strip()
CLOUDINARY_API_SECRET = os.getenv("CLOUDINARY_API_SECRET", "").strip()

R2_ACCESS_KEY_ID = os.getenv("R2_ACCESS_KEY_ID", "").strip()
R2_SECRET_ACCESS_KEY = os.getenv("R2_SECRET_ACCESS_KEY", "").strip()
R2_ENDPOINT_URL = os.getenv("R2_ENDPOINT_URL", "").strip()
R2_MEDIA_BUCKET = os.getenv("R2_MEDIA_BUCKET", "").strip()
R2_PRIVATE_BUCKET = os.getenv("R2_PRIVATE_BUCKET", "").strip()
R2_PROOF_BUCKET = os.getenv("R2_PROOF_BUCKET", "").strip()
R2_REGION = os.getenv("R2_REGION", "auto").strip() or "auto"

USE_R2_STORAGE = all(
    [
        R2_ACCESS_KEY_ID,
        R2_SECRET_ACCESS_KEY,
        R2_ENDPOINT_URL,
        R2_MEDIA_BUCKET,
        R2_PRIVATE_BUCKET,
        R2_PROOF_BUCKET,
    ]
)

USE_CLOUDINARY_MEDIA = (not USE_R2_STORAGE) and (
    bool(CLOUDINARY_URL) or all([CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET])
)

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "change-me-in-production")
DEBUG = os.getenv("DJANGO_DEBUG", "1") == "1"
DJANGO_ADMIN_ENABLED = os.getenv("DJANGO_ADMIN_ENABLED", "false").strip().lower() in ("1", "true", "yes")
ALLOWED_HOSTS_ENV = [host.strip() for host in os.getenv("DJANGO_ALLOWED_HOSTS", "").split(",") if host.strip()]
if ALLOWED_HOSTS_ENV:
    ALLOWED_HOSTS = ALLOWED_HOSTS_ENV
elif DEBUG:
    ALLOWED_HOSTS = ["*"]
else:
    ALLOWED_HOSTS = ["127.0.0.1", "localhost"]

default_csrf_trusted_origins = [
    "https://linkumrah.com",
    "https://www.linkumrah.com",
    "https://umrahlink-frontend.vercel.app",
]
CSRF_TRUSTED_ORIGINS = list(
    dict.fromkeys(default_csrf_trusted_origins + env_list("DJANGO_CSRF_TRUSTED_ORIGINS"))
)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework.authtoken",
    "accounts",
    "marketplace",
    "bookings",
    "messaging",
    "disputes",
    "notifications",
    "payouts",
    "core",
    "learn",
    "requests_div",
]

if USE_CLOUDINARY_MEDIA:
    INSTALLED_APPS += [
        "cloudinary_storage",
        "cloudinary",
    ]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "umrah_link.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "umrah_link.wsgi.application"
ASGI_APPLICATION = "umrah_link.asgi.application"

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
if DATABASE_URL:
    DATABASES = {"default": database_config_from_url(DATABASE_URL)}
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Riyadh"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "/media/"
if USE_R2_STORAGE:
    STORAGES = {
        "default": {"BACKEND": "umrah_link.storage.R2MediaStorage"},
        "staticfiles": {
            "BACKEND": (
                "django.contrib.staticfiles.storage.StaticFilesStorage"
                if DEBUG
                else "whitenoise.storage.CompressedStaticFilesStorage"
            )
        },
    }
elif USE_CLOUDINARY_MEDIA:
    CLOUDINARY_STORAGE = {"SECURE": True}
    if CLOUDINARY_CLOUD_NAME and CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET:
        CLOUDINARY_STORAGE.update(
            {
                "CLOUD_NAME": CLOUDINARY_CLOUD_NAME,
                "API_KEY": CLOUDINARY_API_KEY,
                "API_SECRET": CLOUDINARY_API_SECRET,
            }
        )
    STORAGES = {
        "default": {"BACKEND": "cloudinary_storage.storage.MediaCloudinaryStorage"},
        "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
    }
else:
    STORAGES = {
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {
            "BACKEND": (
                "django.contrib.staticfiles.storage.StaticFilesStorage"
                if DEBUG
                else "whitenoise.storage.CompressedStaticFilesStorage"
            )
        },
    }
    default_media_root = BASE_DIR / "media"
    if os.getenv("VERCEL"):
        MEDIA_ROOT = Path(os.getenv("DJANGO_MEDIA_ROOT", "/tmp/media"))
    else:
        MEDIA_ROOT = Path(os.getenv("DJANGO_MEDIA_ROOT", str(default_media_root)))

    try:
        MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
    except OSError:
        # Ignore startup directory creation errors; storage backends may still handle this lazily.
        pass

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
AUTH_USER_MODEL = "accounts.User"

default_cors_allowed_origins = [
    "https://linkumrah.com",
    "https://www.linkumrah.com",
    "https://umrahlink-frontend.vercel.app",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
CORS_ALLOWED_ORIGINS = env_list("DJANGO_CORS_ALLOWED_ORIGINS") or default_cors_allowed_origins
CORS_ALLOW_ALL_ORIGINS = env_bool("DJANGO_CORS_ALLOW_ALL_ORIGINS", default=DEBUG)

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.TokenAuthentication",
        "rest_framework.authentication.SessionAuthentication",
        "rest_framework.authentication.BasicAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
        "rest_framework.throttling.ScopedRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": env_throttle_rate("DRF_THROTTLE_ANON", "2000/min" if DEBUG else "120/min"),
        "user": env_throttle_rate("DRF_THROTTLE_USER", "4000/min" if DEBUG else "240/min"),
        "auth": env_throttle_rate("DRF_THROTTLE_AUTH", "1000/min" if DEBUG else "20/min"),
        "signup": env_throttle_rate("DRF_THROTTLE_SIGNUP", "1000/hour" if DEBUG else "10/hour"),
        "password_reset": env_throttle_rate(
            "DRF_THROTTLE_PASSWORD_RESET", "1000/hour" if DEBUG else "10/hour"
        ),
        "stripe_init": env_throttle_rate("DRF_THROTTLE_STRIPE_INIT", "2000/min" if DEBUG else "30/min"),
        "stripe_verify": env_throttle_rate("DRF_THROTTLE_STRIPE_VERIFY", "4000/min" if DEBUG else "60/min"),
        "webhook": env_throttle_rate("DRF_THROTTLE_WEBHOOK", "5000/min" if DEBUG else "180/min"),
    },
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
}

EMAIL_BACKEND = os.getenv(
    "EMAIL_BACKEND",
    "django.core.mail.backends.console.EmailBackend" if DEBUG else "django.core.mail.backends.smtp.EmailBackend",
).strip()
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "no-reply@umrahlink.com").strip()
EMAIL_HOST = os.getenv("EMAIL_HOST", "").strip()
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "").strip()
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "").strip()
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
EMAIL_USE_SSL = env_bool("EMAIL_USE_SSL", False)
EMAIL_TIMEOUT = int(os.getenv("EMAIL_TIMEOUT", "30"))
EMAIL_REQUIRE_REAL_DELIVERY = env_bool("EMAIL_REQUIRE_REAL_DELIVERY", default=not DEBUG)

if EMAIL_REQUIRE_REAL_DELIVERY:
    non_delivery_backends = {
        "django.core.mail.backends.console.EmailBackend",
        "django.core.mail.backends.filebased.EmailBackend",
        "django.core.mail.backends.locmem.EmailBackend",
        "django.core.mail.backends.dummy.EmailBackend",
    }
    if EMAIL_BACKEND in non_delivery_backends:
        raise ImproperlyConfigured(
            "EMAIL_BACKEND is configured for non-delivery. Set a real email backend or set "
            "EMAIL_REQUIRE_REAL_DELIVERY=0 explicitly."
        )

    if EMAIL_BACKEND == "django.core.mail.backends.smtp.EmailBackend":
        missing = []
        if not EMAIL_HOST:
            missing.append("EMAIL_HOST")
        if not EMAIL_HOST_USER:
            missing.append("EMAIL_HOST_USER")
        if not EMAIL_HOST_PASSWORD:
            missing.append("EMAIL_HOST_PASSWORD")
        if missing:
            raise ImproperlyConfigured(
                f"SMTP email backend requires: {', '.join(missing)}. "
                "Set these env vars for real signup email delivery."
            )

# Payments (Stripe)
STRIPE_SECRET_KEY = os.getenv("STRIPE_SECRET_KEY", "").strip()
STRIPE_WEBHOOK_SECRET = os.getenv("STRIPE_WEBHOOK_SECRET", "").strip()
STRIPE_API_BASE_URL = os.getenv("STRIPE_API_BASE_URL", "").strip()
STRIPE_WEBHOOK_URL = os.getenv("STRIPE_WEBHOOK_URL", "").strip()
STRIPE_SUCCESS_URL = os.getenv("STRIPE_SUCCESS_URL", "").strip()
STRIPE_CANCEL_URL = os.getenv("STRIPE_CANCEL_URL", "").strip()
STRIPE_WEBHOOK_TOLERANCE = int(os.getenv("STRIPE_WEBHOOK_TOLERANCE", "300"))
STRIPE_CONNECT_ENABLED = os.getenv("STRIPE_CONNECT_ENABLED", "false").strip().lower() in ("1", "true", "yes")
STRIPE_CONNECT_LIVE_TRANSFERS_ENABLED = os.getenv("STRIPE_CONNECT_LIVE_TRANSFERS_ENABLED", "false").strip().lower() in ("1", "true", "yes")
STRIPE_CONNECT_WEBHOOK_SECRET = os.getenv("STRIPE_CONNECT_WEBHOOK_SECRET", "").strip()
FREE_MARKETPLACE_DIRECT_PAYMENTS = os.getenv("FREE_MARKETPLACE_DIRECT_PAYMENTS", "true").strip().lower() in ("1", "true", "yes")
CONTRIBUTIONS_LIVE_ENABLED = os.getenv("CONTRIBUTIONS_LIVE_ENABLED", "false").strip().lower() in ("1", "true", "yes")

# Session, Proxy & CSRF Cookie Hardening
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_HTTPONLY = False
if not DEBUG:
    SESSION_COOKIE_SECURE = env_bool("DJANGO_SESSION_COOKIE_SECURE", True)
    CSRF_COOKIE_SECURE = env_bool("DJANGO_CSRF_COOKIE_SECURE", True)
    SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", False)
FRONTEND_BASE_URL = os.getenv("FRONTEND_BASE_URL", "http://localhost:3000").strip()

# Link Learn Phase 5.3+ Policies & Feature Flags
ENABLE_LINK_LEARN_CHILD_BOOKINGS = os.getenv("ENABLE_LINK_LEARN_CHILD_BOOKINGS", "False").strip().lower() in ("1", "true", "yes")
LINK_LEARN_PLATFORM_FEE_RATE = os.getenv("LINK_LEARN_PLATFORM_FEE_RATE", "0.08").strip()
LINK_LEARN_MIN_CHECKOUT_WINDOW_MINUTES = int(os.getenv("LINK_LEARN_MIN_CHECKOUT_WINDOW_MINUTES", "30"))
LINK_LEARN_ENABLE_MODEL_B = os.getenv("LINK_LEARN_ENABLE_MODEL_B", "False").strip().lower() in ("1", "true", "yes")
LINK_LEARN_LIVE_PAYOUTS_ENABLED = os.getenv("LINK_LEARN_LIVE_PAYOUTS_ENABLED", "False").strip().lower() in ("1", "true", "yes")
LINK_LEARN_MIN_WITHDRAWAL_USD = os.getenv("LINK_LEARN_MIN_WITHDRAWAL_USD", "25.00").strip()
LINK_LEARN_GOOGLE_TOKEN_KEY = os.getenv("LINK_LEARN_GOOGLE_TOKEN_KEY", "").strip()
GOOGLE_OAUTH_CLIENT_ID = os.getenv("GOOGLE_OAUTH_CLIENT_ID", "").strip()
GOOGLE_OAUTH_CLIENT_SECRET = os.getenv("GOOGLE_OAUTH_CLIENT_SECRET", "").strip()
GOOGLE_OAUTH_REDIRECT_URI = os.getenv(
    "GOOGLE_OAUTH_REDIRECT_URI",
    f"{FRONTEND_BASE_URL}/dashboard/learn/teacher?google_oauth=callback",
).strip()
GOOGLE_OAUTH_PUBLIC_ENABLED = os.getenv(
    "GOOGLE_OAUTH_PUBLIC_ENABLED",
    "true" if DEBUG else "false",
).strip().lower() in ("1", "true", "yes")
GOOGLE_OAUTH_ALLOWED_EMAILS = {
    email.strip().lower()
    for email in os.getenv("GOOGLE_OAUTH_ALLOWED_EMAILS", "").split(",")
    if email.strip()
}
LINK_LEARN_CRON_SECRET = os.getenv("LINK_LEARN_CRON_SECRET", "").strip()
