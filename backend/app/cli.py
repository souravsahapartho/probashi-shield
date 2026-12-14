import argparse
import getpass
import os
from pathlib import Path

from .db import SessionLocal
from .importer import OEP_SOURCE, OEP_URL, import_agencies, read_csv, seed_costs, seed_sample
from .users import UserError, create_user, ensure_admin


def main(argv=None):
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    sub = parser.add_subparsers(dest="command", required=True)

    imp = sub.add_parser("import-agencies", help="load BMET's licensed agency list from a CSV file")
    imp.add_argument("file", type=Path)
    imp.add_argument("--source", default=OEP_SOURCE)
    imp.add_argument("--source-url", default=OEP_URL)
    imp.add_argument("--sample", action="store_true")
    imp.add_argument("--note")
    imp.add_argument("--expect", type=int, help="fail if fewer rows than this are saved")

    sub.add_parser("seed-costs", help="load reference costs from data/cost-references.json")
    sub.add_parser("seed-sample", help="load the labelled sample rows into an empty database")
    sub.add_parser("ensure-admin", help="add the first admin from ADMIN_EMAIL and ADMIN_PASSWORD if missing")

    cu = sub.add_parser("create-user", help="add an admin, NGO viewer, agency or worker account")
    cu.add_argument("--name", required=True)
    cu.add_argument("--role", choices=["admin", "ngo", "agency", "worker"], required=True)
    cu.add_argument("--phone")
    cu.add_argument("--email")

    args = parser.parse_args(argv)
    with SessionLocal() as db:
        if args.command == "import-agencies":
            rows = read_csv(args.file)
            result = import_agencies(
                db,
                rows,
                source=args.source,
                source_url=args.source_url,
                source_file=args.file.name,
                sample=args.sample,
                note=args.note,
            )
            r = result
            print(f"Read {r.read} rows, saved {r.saved}, skipped {r.skipped} (run {r.run_id})")
            if args.expect and result.saved < args.expect:
                raise SystemExit(f"Expected at least {args.expect} rows but saved {result.saved}")
        elif args.command == "create-user":
            password = os.environ.get("PS_NEW_PASSWORD") or getpass.getpass(
                "Password (8 or more characters): "
            )
            if len(password) < 8:
                raise SystemExit("Password must be at least 8 characters")
            try:
                user = create_user(
                    db, name=args.name, password=password, role=args.role, phone=args.phone, email=args.email
                )
            except UserError as e:
                raise SystemExit(e.message) from e
            print(f"Created {user.role} account {user.id} for {user.name}")
        elif args.command == "ensure-admin":
            print(
                ensure_admin(
                    db,
                    email=os.environ.get("ADMIN_EMAIL"),
                    password=os.environ.get("ADMIN_PASSWORD"),
                    name=os.environ.get("ADMIN_NAME"),
                )
            )
        elif args.command == "seed-costs":
            print(f"Saved {seed_costs(db)} reference costs")
        else:
            seed_sample(db)
            print("Sample data ready")


if __name__ == "__main__":
    main()
