"""Alembic migration environment configuration."""

from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from app.core.config import settings, validate_production_database_url
from app.db.base import Base, import_all_models
from app.db.session import validate_demo_database_url, validate_development_database_url

import_all_models()

config = context.config
x_args = context.get_x_argument(as_dictionary=True)
migration_target = x_args.get("target", "dev").strip().lower()

if migration_target == "demo":
    selected_url = settings.demo_database_url
elif migration_target == "dev":
    selected_url = settings.database_url
else:
    raise ValueError(
        f"Unsupported Alembic target '{migration_target}'. Expected 'dev' or 'demo'."
    )

config.set_main_option("sqlalchemy.url", selected_url)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _validate_target_url(url: str) -> None:
    if migration_target == "demo":
        validate_demo_database_url(url)
    elif settings.is_production:
        validate_production_database_url(url)
    else:
        validate_development_database_url(url)


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode without creating a DB connection."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
        compare_server_default=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode after verifying database identity."""
    url = config.get_main_option("sqlalchemy.url") or ""
    _validate_target_url(url)

    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
            compare_server_default=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
