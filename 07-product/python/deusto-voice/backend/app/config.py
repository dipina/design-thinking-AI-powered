import os

DATABASE_URL = os.environ.get("DATABASE_URL", "postgres://deusto:deusto_dev_password@localhost:5432/deusto_voice")
REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379")
SESSION_SECRET = os.environ.get("SESSION_SECRET", "change_me_in_prod")
PORT = int(os.environ.get("PORT", "4000"))
ENVIRONMENT = os.environ.get("ENVIRONMENT", "development")

ADMIN_DEFAULT_EMAIL = os.environ.get("ADMIN_DEFAULT_EMAIL", "admin@deusto.es")
ADMIN_DEFAULT_PASSWORD = os.environ.get("ADMIN_DEFAULT_PASSWORD", "ChangeMe123!")

SUBMISSION_DAILY_LIMIT = int(os.environ.get("SUBMISSION_DAILY_LIMIT", "5"))

# --- Google Workspace SSO ---
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET", "")
GOOGLE_REDIRECT_URI = os.environ.get("GOOGLE_REDIRECT_URI", "")
GOOGLE_HOSTED_DOMAIN = os.environ.get("GOOGLE_HOSTED_DOMAIN", "deusto.es")
FRONTEND_URL = os.environ.get("FRONTEND_URL", "/")
GOOGLE_ADMIN_IMPERSONATE_EMAIL = os.environ.get("GOOGLE_ADMIN_IMPERSONATE_EMAIL", "")
GOOGLE_ADMIN_SA_KEY_JSON = os.environ.get("GOOGLE_ADMIN_SA_KEY_JSON", "")

ENABLE_DEV_LOGIN = os.environ.get("ENABLE_DEV_LOGIN", "true").lower() != "false"

# --- AI engine ---
ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
ANTHROPIC_MODEL = os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-4-6")

FORCE_INSECURE_COOKIES = os.environ.get("FORCE_INSECURE_COOKIES", "false").lower() == "true"
COOKIE_SECURE = ENVIRONMENT == "production" and not FORCE_INSECURE_COOKIES

SESSION_COOKIE = "dv_session"
ADMIN_COOKIE = "dv_admin"
GOOGLE_OAUTH_COOKIE = "dv_google_oauth"
GOOGLE_VERIFIED_COOKIE = "dv_google_verified"
