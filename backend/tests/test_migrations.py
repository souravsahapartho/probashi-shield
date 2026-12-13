from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect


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
