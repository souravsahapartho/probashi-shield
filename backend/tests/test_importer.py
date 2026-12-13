from datetime import date

import pytest
from sqlalchemy import func, select

from app.importer import SAMPLE_CSV, import_agencies, read_csv, seed_costs, seed_sample
from app.models import Agency, CostReference, ImportRun
from app.text import normalize_name, normalize_status, parse_oep_date, parse_rl


@pytest.mark.parametrize(
    "raw, expected",
    [
        ("RL1857", (1857, "RL1857")),
        ("rl 1857", (1857, "RL1857")),
        ("RL-0345", (345, "RL0345")),
        ("১৮৫৭", (1857, "RL1857")),
        ("R/L 99", (99, "RL0099")),
        ("License No 1857", (1857, "RL1857")),
        ("RL0000", None),
        ("Abid Overseas", None),
        ("", None),
    ],
)
def test_parse_rl(raw, expected):
    assert parse_rl(raw) == expected


def test_parse_oep_date():
    assert parse_oep_date("19/May/2025") == date(2025, 5, 19)
    assert parse_oep_date("01-March-2027") == date(2027, 3, 1)
    assert parse_oep_date("31/Feb/2027") is None
    assert parse_oep_date("soon") is None


def test_names_and_statuses():
    assert normalize_name("ABID Overseas Ltd.") == "abid overseas"
    assert normalize_name("M & M Company") == "m and m"
    assert normalize_status("Server Locked") == "server_locked"
    assert normalize_status("Canceled") == "cancelled"
    assert normalize_status(None) == "unknown"


def test_sample_csv_imports_every_row(session):
    rows = read_csv(SAMPLE_CSV)
    result = import_agencies(session, rows, sample=True)
    assert result.read == 40
    assert result.saved == 40
    assert result.skipped == 0
    agency = session.get(Agency, "RL2058")
    assert agency.licence_status == "expired"
    assert agency.valid_until == date(2025, 5, 19)
    assert session.get(ImportRun, result.run_id).is_sample is True


def test_import_skips_bad_rows_and_keeps_last_duplicate(session):
    rows = [
        {"license_no": "RL0001", "agent_name": "First Name", "license_status": "Active"},
        {"license_no": "RL0001", "agent_name": "Second Name", "license_status": "Expired"},
        {"license_no": "nope", "agent_name": "No Licence"},
        {"license_no": "RL0002", "agent_name": "  "},
    ]
    result = import_agencies(session, rows)
    assert (result.read, result.saved, result.skipped) == (4, 1, 3)
    assert session.get(Agency, "RL0001").name == "Second Name"


def test_reimport_updates_instead_of_duplicating(session):
    rows = [{"license_no": "RL0001", "agent_name": "A", "license_status": "Active"}]
    import_agencies(session, rows)
    import_agencies(session, [{**rows[0], "license_status": "Suspended"}])
    assert session.scalar(select(func.count()).select_from(Agency)) == 1
    assert session.get(Agency, "RL0001").licence_status == "suspended"


def test_csv_without_required_columns_is_refused(tmp_path):
    bad = tmp_path / "bad.csv"
    bad.write_text("foo,bar\n1,2\n", encoding="utf-8")
    with pytest.raises(ValueError):
        read_csv(bad)


def test_seed_sample_only_fills_an_empty_database(session):
    seed_sample(session)
    seed_sample(session)
    assert session.scalar(select(func.count()).select_from(Agency)) == 40
    assert session.scalar(select(func.count()).select_from(ImportRun)) == 1
    assert seed_costs(session) == session.scalar(select(func.count()).select_from(CostReference))
