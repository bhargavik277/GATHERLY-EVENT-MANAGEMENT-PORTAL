"""Environment-driven settings for the Gatherly backend."""

from functools import lru_cache
from urllib.parse import urlparse

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

EXPECTED_DEV_DB_NAME = "gatherly_dev_db"
EXPECTED_TEST_DB_NAME = "gatherly_test_db"
EXPECTED_DEMO_DB_NAME = "gatherly_demo_db"

PLACEHOLDER_JWT_SECRET = "replace-with-a-long-random-secret-key"
_JWT_PLACEHOLDER_MARKERS = (
    "replace-with",
    "replace_with",
    "changeme",
    "change-me",
    "your-secret",
    "your_secret",
    "placeholder",
)
_PRODUCTION_HOSTS = {"localhost", "127.0.0.1", "0.0.0.0", "::1"}


class ConfigurationError(RuntimeError):
    """Raised when required runtime configuration is missing or unsafe."""


def is_production_environment(app_env: str) -> bool:
    """Return True when the configured environment is production."""
    return app_env.strip().lower() in {"production", "prod"}


def is_placeholder_jwt_secret(secret: str) -> bool:
    """Detect common template or placeholder JWT secret values."""
    cleaned = (secret or "").strip().lower()
    if not cleaned:
        return True
    return cleaned == PLACEHOLDER_JWT_SECRET or any(
        marker in cleaned for marker in _JWT_PLACEHOLDER_MARKERS
    )


def validate_jwt_secret_value(secret: str, app_env: str) -> None:
    """Validate JWT secret length and reject placeholders in production."""
    cleaned = (secret or "").strip()
    if len(cleaned) < 16:
        raise ConfigurationError("JWT_SECRET_KEY must be at least 16 characters long.")
    if is_production_environment(app_env):
        if len(cleaned) < 32:
            raise ConfigurationError(
                "JWT_SECRET_KEY must be at least 32 characters long in production."
            )
        if is_placeholder_jwt_secret(cleaned):
            raise ConfigurationError(
                "Placeholder JWT_SECRET_KEY values are not allowed in production."
            )


def validate_cors_origins(origins: list[str], app_env: str) -> None:
    """Reject empty, wildcard, malformed, or insecure production CORS origins."""
    if not origins:
        raise ConfigurationError("CORS_ORIGINS must include at least one allowed origin.")
    production = is_production_environment(app_env)
    for origin in origins:
        cleaned = origin.strip()
        if cleaned == "*":
            raise ConfigurationError(
                "Wildcard CORS origins are not allowed when credentials are enabled."
            )
        if cleaned.endswith("/"):
            cleaned = cleaned.rstrip("/")
        parsed = urlparse(cleaned)
        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.netloc
            or parsed.path
            or parsed.query
            or parsed.fragment
        ):
            raise ConfigurationError(f"Invalid CORS origin configured: '{origin}'.")
        if production and parsed.scheme != "https":
            raise ConfigurationError("Production CORS origins must use https.")
        if production and (parsed.hostname or "").lower() in _PRODUCTION_HOSTS:
            raise ConfigurationError(
                "Production CORS origins must not use local development hosts."
            )


def validate_allowed_hosts(hosts: list[str], app_env: str) -> None:
    """Reject empty or wildcard trusted hosts in production."""
    if not hosts:
        raise ConfigurationError("ALLOWED_HOSTS must include at least one host.")
    if is_production_environment(app_env):
        for host in hosts:
            cleaned = host.strip().lower()
            if cleaned in {"*", "localhost", "127.0.0.1"} or "placeholder" in cleaned:
                raise ConfigurationError(
                    "ALLOWED_HOSTS must list real production hostnames."
                )


def validate_production_database_url(url_str: str) -> None:
    """Fail closed when the production database URL is unsafe or a placeholder."""
    try:
        parsed = make_url(url_str)
    except Exception as exc:
        raise ConfigurationError("DATABASE_URL is not a valid database URL.") from exc

    if parsed.get_backend_name() != "postgresql":
        raise ConfigurationError("DATABASE_URL must use PostgreSQL in production.")

    host = (parsed.host or "").strip().lower()
    username = (parsed.username or "").strip().lower()
    password = (parsed.password or "").strip().lower()
    database = (parsed.database or "").strip().lower()

    if (
        not host
        or host in {"host", "localhost", "127.0.0.1"}
        or not username
        or username in {"user", "username"}
        or not password
        or password in {"password", "pass"}
    ):
        raise ConfigurationError(
            "DATABASE_URL must contain real production connection settings, not placeholders."
        )
    if not database or not database.startswith("gatherly_"):
        raise ConfigurationError(
            "Production DATABASE_URL must reference a dedicated gatherly_* database."
        )


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "Gatherly API"
    app_version: str = "0.1.0"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"

    # Environment-driven placeholders only — never hardcode real credentials.
    database_url: str = f"postgresql+psycopg://USER:PASSWORD@HOST:5432/{EXPECTED_DEV_DB_NAME}"
    test_database_url: str = f"postgresql+psycopg://USER:PASSWORD@HOST:5432/{EXPECTED_TEST_DB_NAME}"
    demo_database_url: str = f"postgresql+psycopg://USER:PASSWORD@HOST:5432/{EXPECTED_DEMO_DB_NAME}"

    jwt_secret_key: str = PLACEHOLDER_JWT_SECRET
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 30

    cors_origins: str = "http://localhost:5173"
    allowed_hosts: str = "localhost,127.0.0.1,testserver"

    # Lightweight per-process abuse protection.
    rate_limit_enabled: bool = True
    rate_limit_login: int = 10
    rate_limit_login_window_seconds: int = 300
    rate_limit_register: int = 5
    rate_limit_register_window_seconds: int = 3600
    rate_limit_booking: int = 30
    rate_limit_booking_window_seconds: int = 60
    rate_limit_discovery: int = 300
    rate_limit_discovery_window_seconds: int = 60

    # PostgreSQL connection pool settings.
    db_pool_size: int = 5
    db_max_overflow: int = 10
    db_pool_recycle_seconds: int = 1800
    db_pool_timeout_seconds: int = 30

    @property
    def is_production(self) -> bool:
        return is_production_environment(self.app_env)

    @property
    def cors_origins_list(self) -> list[str]:
        """Return configured CORS origins as a cleaned list."""
        return [
            origin.strip().rstrip("/")
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]

    @property
    def allowed_hosts_list(self) -> list[str]:
        """Return configured trusted hosts as a cleaned list."""
        return [host.strip() for host in self.allowed_hosts.split(",") if host.strip()]


def validate_runtime_configuration(config: Settings | None = None) -> None:
    """Validate safe startup configuration; fail closed in production."""
    current = config or settings
    validate_cors_origins(current.cors_origins_list, current.app_env)
    validate_allowed_hosts(current.allowed_hosts_list, current.app_env)

    if not current.rate_limit_enabled and current.is_production:
        raise ConfigurationError("RATE_LIMIT_ENABLED must be true in production.")

    limit_values = (
        current.rate_limit_login,
        current.rate_limit_login_window_seconds,
        current.rate_limit_register,
        current.rate_limit_register_window_seconds,
        current.rate_limit_booking,
        current.rate_limit_booking_window_seconds,
        current.rate_limit_discovery,
        current.rate_limit_discovery_window_seconds,
    )
    if any(int(value) <= 0 for value in limit_values):
        raise ConfigurationError("Rate limit counts and windows must be positive integers.")

    if current.is_production:
        validate_jwt_secret_value(current.jwt_secret_key, current.app_env)
        validate_production_database_url(current.database_url)


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()


settings = get_settings()
