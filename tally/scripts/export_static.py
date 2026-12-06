"""Export a static copy of Tally for the portfolio: the web UI, unchanged, and the API's answers as files.

    python -m scripts.export_static ../apps/tally

The copy reads data/<path>.json wherever the app would call /api/<path> (SNAPSHOT in web/static/app.js).
It is made the way the public demo runs with no model key: the demo data seeded, the audit run against the
reference terms, and one letter per supplier written from the template. Asking questions needs the server and
a key, so the copy says so rather than pretending. Run it again after changing anything under web/; the
portfolio's tests fail while the copy and the app differ.
"""

from __future__ import annotations

import json
import shutil
import sys
import tempfile
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
MARK = "<!-- A static copy of tally/web for the portfolio, made by tally/scripts/export_static.py. Edit tally/web and run it again. -->"
NAVIGATOR = '<script type="module" src="../../shared/navigator.js"></script>'
# What the page needs from meta, and nothing about how a server is set up.
META_KEYS = ("org", "as_of", "llm_enabled", "public_demo", "admin_enabled", "documents", "chunks", "books", "suppliers", "samples")


def export(out: Path) -> dict[str, int]:
    from dataclasses import replace

    from fastapi.testclient import TestClient

    import app.main as main
    from app import workflow
    from app.config import get_settings
    from app.seed import ensure_ready

    page = out / "index.html"
    if out.exists() and any(out.iterdir()) and not (page.is_file() and MARK in page.read_text(encoding="utf-8")):
        raise SystemExit(f"{out} holds something other than an earlier copy of Tally; leaving it alone.")

    scratch = Path(tempfile.mkdtemp(prefix="tally-export-"))
    s = replace(get_settings(), data_dir=scratch, anthropic_api_key=None, admin_token=None, seed_demo=True, public_demo=True)
    files: dict[str, object] = {}
    main.app.dependency_overrides[main.get_cfg] = lambda: s
    try:
        ensure_ready(s)
        run_id = workflow.run_audit(s, terms_source="reference")
        client = TestClient(main.app)  # no lifespan: the data above is all it needs

        def get(path: str):
            r = client.get(path)
            r.raise_for_status()
            return r.json()

        client.post(f"/api/audit/runs/{run_id}/drafts").raise_for_status()
        meta = get("/api/meta")
        files["meta"] = {k: meta[k] for k in META_KEYS} | {"llm_enabled": False, "admin_enabled": False,
                                                             "snapshot": {"made": date.today().isoformat()}}
        files["audit-runs"] = get("/api/audit/runs")
        files[f"audit-runs-{run_id}"] = get(f"/api/audit/runs/{run_id}")
        files["documents"] = get("/api/documents")
        for d in files["documents"]:
            files[f"documents-{d['id']}"] = get(f"/api/documents/{d['id']}")
        files["evals"] = get("/api/evals")
    finally:
        main.app.dependency_overrides.pop(main.get_cfg, None)
        shutil.rmtree(scratch, ignore_errors=True)

    if out.exists() and any(out.iterdir()):
        shutil.rmtree(out)
    (out / "data").mkdir(parents=True)
    for name, body in files.items():
        (out / "data" / f"{name}.json").write_text(json.dumps(body, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    shutil.copytree(WEB / "static", out / "static")
    page = (WEB / "index.html").read_text(encoding="utf-8")
    page = page.replace('<html lang="en-GB">', f'<html lang="en-GB" data-snapshot="data/">\n{MARK}', 1)
    page = page.replace("</body>", f"  {NAVIGATOR}\n</body>", 1)
    (out / "index.html").write_text(page, encoding="utf-8")
    run = files[f"audit-runs-{run_id}"]
    return {"documents": len(files["documents"]), "findings": len(run["findings"]), "letters": len(run["drafts"])}


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    print(export(Path(sys.argv[1]).resolve()))
