import argparse
from pathlib import Path

from .db import SessionLocal
from .importer import OEP_SOURCE, OEP_URL, import_agencies, read_csv, seed_costs, seed_sample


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
        elif args.command == "seed-costs":
            print(f"Saved {seed_costs(db)} reference costs")
        else:
            seed_sample(db)
            print("Sample data ready")


if __name__ == "__main__":
    main()
