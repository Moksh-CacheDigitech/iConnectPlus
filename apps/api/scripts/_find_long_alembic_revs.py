from pathlib import Path
import re

root = Path(__file__).resolve().parents[1] / "alembic" / "versions"
pat = re.compile(
    r"^(?:revision|down_revision)\s*(?::\s*[^=]+)?=\s*([\"'])([^\"']+)\1",
    re.M,
)
long_ids = []
for path in sorted(root.glob("*.py")):
    text = path.read_text(encoding="utf-8", errors="replace")
    for kind, val in re.findall(
        r"^(revision|down_revision)\s*(?::\s*[^\n=]+)?=\s*[\"']([^\"']+)[\"']",
        text,
        flags=re.M,
    ):
        if len(val) > 32:
            long_ids.append((len(val), kind, val, path.name))

print(f"files={len(list(root.glob('*.py')))} long={len(long_ids)}")
for row in sorted(long_ids, reverse=True):
    print(row)

needle = "0687_prj_site_install_split_checkboxes"
print("needle_len", len(needle), needle)
hits = list(root.glob("*split*checkbox*"))
print("glob", hits)
