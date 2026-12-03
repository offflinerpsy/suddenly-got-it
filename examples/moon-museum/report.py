import argparse
import csv
import json
from collections import Counter
from pathlib import Path


def build_report(paths):
    seen = set()
    counts = Counter()
    for path in paths:
        with path.open(encoding="utf-8-sig", newline="") as source:
            reader = csv.DictReader(source)
            if reader.fieldnames != ["ticket_id", "gallery"]:
                raise ValueError(f"{path}: expected ticket_id,gallery header")
            for line, row in enumerate(reader, start=2):
                ticket_id = row["ticket_id"]
                gallery = row["gallery"]
                if None in row or not ticket_id or not gallery:
                    raise ValueError(f"{path}:{line}: expected a ticket ID and gallery")
                if gallery not in {"Orbit", "Crater"} or ticket_id in seen:
                    raise ValueError(f"{path}:{line}: unknown gallery or duplicate ticket")
                seen.add(ticket_id)
                counts[gallery] += 1
    return {"total": len(seen), "by_gallery": dict(sorted(counts.items()))}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("csv", nargs=2, type=Path)
    parser.add_argument("-o", "--output", required=True, type=Path)
    args = parser.parse_args()
    try:
        report = build_report(args.csv)
        with args.output.open("x", encoding="utf-8") as output:
            json.dump(report, output, indent=2)
            output.write("\n")
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
