from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect

from app.models import Base


def run(url, *steps):
    cfg = Config("alembic.ini")
    cfg.set_main_option("sqlalchemy.url", url)
    for step, rev in steps:
        getattr(command, step)(cfg, rev)


def test_upgrade_creates_tables_and_downgrade_removes_them(tmp_path):
    url = f"sqlite:///{tmp_path / 'm.db'}"
    run(url, ("upgrade", "head"))
    tables = set(inspect(create_engine(url)).get_table_names())
    assert {"agencies", "import_runs", "cost_references"} <= tables
    run(url, ("downgrade", "base"))
    assert set(inspect(create_engine(url)).get_table_names()) <= {"alembic_version"}


def test_migrations_match_the_models(tmp_path):
    url = f"sqlite:///{tmp_path / 'diff.db'}"
    run(url, ("upgrade", "head"))
    with create_engine(url).connect() as conn:
        diff = compare_metadata(MigrationContext.configure(conn), Base.metadata)
    assert diff == []
