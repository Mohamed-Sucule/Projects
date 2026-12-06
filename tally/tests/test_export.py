import json
from pathlib import Path

import pytest

from scripts.export_static import MARK, export

WEB = Path(__file__).resolve().parents[1] / "web"


def test_the_static_copy_holds_every_answer_the_page_asks_for(tmp_path):
    out = tmp_path / "copy"
    assert export(out) == {"documents": 11, "findings": 23, "letters": 8}
    page = (out / "index.html").read_text(encoding="utf-8")
    assert '<html lang="en-GB" data-snapshot="data/">' in page and MARK in page
    data = out / "data"
    meta = json.loads((data / "meta.json").read_text(encoding="utf-8"))
    # The copy can never call a model or take an admin action, and says it is a copy.
    assert meta["snapshot"]["made"] and meta["llm_enabled"] is False and meta["admin_enabled"] is False
    run = json.loads((data / "audit-runs.json").read_text(encoding="utf-8"))[0]
    detail = json.loads((data / f"audit-runs-{run['id']}.json").read_text(encoding="utf-8"))
    assert all(d["status"] == "pending" and d["reason"] == "written by template" for d in detail["drafts"])
    for d in json.loads((data / "documents.json").read_text(encoding="utf-8")):
        assert (data / f"documents-{d['id']}.json").is_file()
    assert "audit_reference" in json.loads((data / "evals.json").read_text(encoding="utf-8"))
    for f in WEB.joinpath("static").rglob("*"):
        if f.is_file():
            assert (out / "static" / f.relative_to(WEB / "static")).read_bytes() == f.read_bytes()


def test_the_export_never_deletes_a_folder_it_did_not_make(tmp_path):
    (tmp_path / "keep.txt").write_text("mine", encoding="utf-8")
    with pytest.raises(SystemExit):
        export(tmp_path)
    assert (tmp_path / "keep.txt").read_text(encoding="utf-8") == "mine"
