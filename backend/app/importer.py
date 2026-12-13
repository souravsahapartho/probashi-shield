import csv
import json
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import DATA_DIR
from .models import Agency, CostReference, ImportRun
from .text import normalize_name, normalize_status, parse_oep_date, parse_rl

OEP_SOURCE = "BMET Overseas Employment Platform"
OEP_URL = "https://www.oep.gov.bd/agencies"
SAMPLE_CSV = DATA_DIR / "bmet" / "oep-agencies-sample-2026-12-11.csv"
SAMPLE_READ_AT = datetime(2026, 12, 11, 6, 33, tzinfo=UTC)
COSTS_JSON = DATA_DIR / "cost-references.json"

HEADERS = {
    "license_no": ("license_no", "license no", "licence no", "rl no", "rl"),
    "agent_name": ("agent_name", "agent name", "agency name", "name"),
    "address": ("address",),
    "office_phone": ("office_phone", "office phone", "phone"),
    "license_status": ("license_status", "license status", "licence status", "status"),
    "license_validity_date": ("license_validity_date", "license validity date", "validity", "valid until"),
}


@dataclass
class ImportResult:
    run_id: int
    read: int
    saved: int
    skipped: int


def _key(header: str) -> str | None:
    h = " ".join(header.replace("﻿", "").replace("#", "").strip().lower().split())
    for key, names in HEADERS.items():
        if h in names:
            return key
    return None


def read_csv(path: Path) -> list[dict]:
    with open(path, newline="", encoding="utf-8-sig") as f:
        reader = csv.reader(f)
        head = next(reader, [])
        keys = [_key(h) for h in head]
        if "license_no" not in keys or "agent_name" not in keys:
            raise ValueError("CSV needs a licence number column and an agency name column")
        rows = []
        for row in reader:
            if any(cell.strip() for cell in row):
                rows.append({k: (row[i].strip() if i < len(row) else "") for i, k in enumerate(keys) if k})
        return rows


def to_agency(row: dict, *, source: str, source_url: str | None, run_id: int, read_at: datetime):
    rl = parse_rl(row.get("license_no"))
    name = " ".join((row.get("agent_name") or "").split())
    if not rl or not name:
        return None
    number, code = rl
    return Agency(
        rl_no=code,
        rl_number=number,
        name=name[:255],
        name_search=normalize_name(name)[:255],
        address=" ".join((row.get("address") or "").split()) or None,
        phone=(row.get("office_phone") or "").strip()[:64] or None,
        licence_status=normalize_status(row.get("license_status")),
        valid_until=parse_oep_date(row.get("license_validity_date")),
        source=source,
        source_url=source_url,
        import_run_id=run_id,
        imported_at=read_at,
    )


def import_agencies(
    db: Session,
    rows: list[dict],
    *,
    source: str = OEP_SOURCE,
    source_url: str | None = OEP_URL,
    source_file: str | None = None,
    read_at: datetime | None = None,
    sample: bool = False,
    note: str | None = None,
) -> ImportResult:
    read_at = read_at or datetime.now(UTC)
    run = ImportRun(
        source=source,
        source_url=source_url,
        source_file=source_file,
        rows_read=len(rows),
        rows_saved=0,
        rows_skipped=0,
        is_sample=sample,
        note=note,
        read_at=read_at,
    )
    db.add(run)
    db.flush()
    seen = {}
    skipped = 0
    for row in rows:
        agency = to_agency(row, source=source, source_url=source_url, run_id=run.id, read_at=read_at)
        if agency is None:
            skipped += 1
            continue
        seen[agency.rl_no] = agency
    for agency in seen.values():
        db.merge(agency)
    run.rows_saved = len(seen)
    run.rows_skipped = skipped + (len(rows) - skipped - len(seen))
    run.finished_at = datetime.now(UTC)
    db.commit()
    return ImportResult(run.id, len(rows), len(seen), run.rows_skipped)


def seed_costs(db: Session, path: Path = COSTS_JSON) -> int:
    items = json.loads(path.read_text(encoding="utf-8"))
    for item in items:
        db.merge(CostReference(**{k: item.get(k) for k in CostReference.__table__.columns.keys()}))
    db.commit()
    return len(items)


def seed_sample(db: Session) -> None:
    if db.scalars(select(CostReference).limit(1)).first() is None:
        seed_costs(db)
    if db.scalars(select(Agency).limit(1)).first() is None:
        import_agencies(
            db,
            read_csv(SAMPLE_CSV),
            source_file=SAMPLE_CSV.name,
            read_at=SAMPLE_READ_AT,
            sample=True,
            note="Sample of 40 rows copied from the OEP agency list on 11 Dec 2026",
        )
