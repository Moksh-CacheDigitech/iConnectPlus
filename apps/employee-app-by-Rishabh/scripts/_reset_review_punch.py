"""Clear today's checkout for review.employee so Check In can be recorded again.

Tries common local DB URLs; also usable once DATABASE_URL is set.
"""

from __future__ import annotations

import os
import sys

ATT_ID = "328a3e87-6ac4-4818-b527-f44489e5b58c"
EMP_ID = "9983282f-16a5-4c68-b1e6-0e6c615c2acb"

CANDIDATES = [
    os.environ.get("DATABASE_URL"),
    "postgresql+psycopg://erp-postgres:erp-postgres@localhost:5433/erp",
    "postgresql+psycopg://erp-postgres:erp-postgres@127.0.0.1:5432/erp",
]


def main() -> None:
    try:
        from sqlalchemy import create_engine, text
    except ImportError:
        print("SQLAlchemy not installed in this Python")
        sys.exit(1)

    last_err = None
    for url in CANDIDATES:
        if not url:
            continue
        try:
            eng = create_engine(url)
            with eng.begin() as conn:
                found = conn.execute(
                    text(
                        "SELECT id::text, check_out_at IS NOT NULL AS out "
                        "FROM hr.hr_attendance WHERE id = CAST(:id AS uuid)"
                    ),
                    {"id": ATT_ID},
                ).fetchone()
                if not found:
                    # try by employee + today
                    found2 = conn.execute(
                        text(
                            """
                            SELECT id::text, check_out_at IS NOT NULL AS out
                            FROM hr.hr_attendance
                            WHERE employee_id = CAST(:emp AS uuid)
                              AND attendance_date = CURRENT_DATE
                            ORDER BY created_at DESC NULLS LAST
                            LIMIT 1
                            """
                        ),
                        {"emp": EMP_ID},
                    ).fetchone()
                    if not found2:
                        print(f"no row via {url.split('@')[-1]}")
                        continue
                    row_id = found2[0]
                else:
                    row_id = found[0]

                conn.execute(
                    text(
                        """
                        UPDATE hr.hr_attendance
                        SET check_out_at = NULL,
                            total_hours = NULL,
                            status = 'recorded',
                            attendance_status = 'present',
                            updated_at = NOW()
                        WHERE id = CAST(:id AS uuid)
                        """
                    ),
                    {"id": row_id},
                )
                print(f"OK cleared checkout for attendance {row_id} on {url.split('@')[-1]}")
                return
        except Exception as exc:  # noqa: BLE001
            last_err = exc
            print(f"skip {url.split('@')[-1] if url else '?'}: {type(exc).__name__}: {exc}")

    print("Could not reset punch on any DB. Live API may use a remote DB not reachable from here.")
    if last_err:
        print("last error:", last_err)
    sys.exit(2)


if __name__ == "__main__":
    main()
