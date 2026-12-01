#!/usr/bin/env python3
"""Restore only Savers Haven application records. Uses PGDATABASE for the target."""

import os
from pathlib import Path
import re
import subprocess
import sys

TABLE_KEYS = {
    "categories": "id",
    "retailers": "id",
    "products": "id",
    "homepage_sections": "id",
    "site_settings": "key",
    "product_votes": "id",
    "product_clicks": "id",
    "product_views": "id",
    "product_price_history": "id",
}
COPY_HEADER = re.compile(r"COPY public\.([a-z_]+) \(([a-z_, ]+)\) FROM stdin;")


def read_tables(archive: Path) -> dict[str, tuple[str, list[str]]]:
    command = ["pg_restore", "--file=-", "--data-only", "--no-owner", "--no-privileges", "--schema=public"]
    for table in TABLE_KEYS:
        command.append(f"--table={table}")
    result = subprocess.run([*command, str(archive)], check=True, capture_output=True, text=True)
    tables = {}
    lines = iter(result.stdout.split("\n"))
    for line in lines:
        match = COPY_HEADER.fullmatch(line)
        if not match:
            continue
        table, columns = match.groups()
        if table not in TABLE_KEYS or table in tables:
            raise ValueError("Unexpected table in archive")
        rows = []
        for line in lines:
            if line == r"\.":
                break
            if not line or len(line.split("\t")) != len(columns.split(", ")):
                raise ValueError(f"Malformed COPY data in {table}")
            rows.append(line)
        else:
            raise ValueError(f"Unterminated COPY block in {table}")
        tables[table] = (columns, rows)
    if tables.keys() != TABLE_KEYS.keys():
        raise ValueError("Archive does not contain the full Savers Haven catalog schema")
    return tables


def restore(tables: dict[str, tuple[str, list[str]]]) -> None:
    sql = ["BEGIN;", "SET LOCAL lock_timeout = '10s';"]
    sql.append("LOCK TABLE " + ", ".join(f"public.{name}" for name in TABLE_KEYS)
               + " IN SHARE ROW EXCLUSIVE MODE;")
    for name, key in TABLE_KEYS.items():
        columns, rows = tables[name]
        stage = f"pg_temp.restore_{name}"
        source = f"public.{name}"
        sql += [
            f"CREATE TEMP TABLE {stage} (LIKE {source} INCLUDING DEFAULTS) ON COMMIT DROP;",
            f"COPY {stage} ({columns}) FROM stdin;",
            *rows,
            r"\.",
            f"INSERT INTO {source} ({columns}) SELECT {columns} FROM {stage} "
            f"ON CONFLICT ({key}) DO NOTHING;",
            f"""DO $$
                BEGIN
                  IF EXISTS (
                    SELECT 1 FROM {stage} imported
                    LEFT JOIN {source} current USING ({key})
                    WHERE to_jsonb(imported) IS DISTINCT FROM to_jsonb(current)
                  ) THEN
                    RAISE EXCEPTION 'Restore conflicts with existing {name} records';
                  END IF;
                END
                $$;""",
        ]
    sql += ["COMMIT;", ""]
    result = subprocess.run(
        ["psql", "-X", "--set=ON_ERROR_STOP=1"],
        input="\n".join(sql), capture_output=True, text=True,
    )
    if result.returncode:
        # Details from COPY errors may contain private rows. Print only known safe errors.
        conflict = re.search(r"Restore conflicts with existing ([a-z_]+) records", result.stderr)
        raise RuntimeError(conflict[0] if conflict else "Restore failed. Transaction rolled back.")
    for name, (_, rows) in tables.items():
        print(f"{name}: {len(rows)} records verified")


if __name__ == "__main__":
    if len(sys.argv) != 2 or not os.environ.get("PGDATABASE"):
        sys.exit("Usage: set PGDATABASE to the verified target, then run restore-catalog.py FILE.backup")
    try:
        restore(read_tables(Path(sys.argv[1]).resolve(strict=True)))
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        sys.exit(str(error) if isinstance(error, (ValueError, RuntimeError)) else "Could not read or restore the archive.")
