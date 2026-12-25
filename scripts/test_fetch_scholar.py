"""Tests of fetch_scholar.py with a made-up answer: no network, and nothing is written to data/."""
import json
import os
import runpy
import tempfile
import types
import unittest
from contextlib import chdir
from pathlib import Path
from unittest import mock

SCRIPT = Path(__file__).with_name("fetch_scholar.py")


def answer(*rows):
    """A SerpApi answer whose table holds the given all-time values."""
    body = {"cited_by": {"table": [{f"row{i}": {"all": n}} for i, n in enumerate(rows)],
                         "graph": [{"year": 2025, "citations": 3}]},
            "articles": [{"title": "A paper"}], "author": {"name": "A. Author"}}
    return types.SimpleNamespace(status_code=200, headers={"content-type": "application/json"},
                                 text="", json=lambda: body)


class ScholarSnapshotTests(unittest.TestCase):
    def run_script(self, response):
        """Run the script in an empty folder and return the snapshot it wrote, or None."""
        keys = {"SERPAPI_KEY": "test", "SCHOLAR_AUTHOR_ID": "test"}
        with tempfile.TemporaryDirectory() as folder, chdir(folder), mock.patch.dict(os.environ, keys), \
             mock.patch("requests.get", return_value=response), mock.patch("builtins.print"):
            try:
                runpy.run_path(str(SCRIPT))
            except SystemExit:
                pass
            out = Path("data/metrics/scholar_metrics.json")
            return json.loads(out.read_text(encoding="utf-8")) if out.exists() else None

    def test_a_complete_answer_is_saved(self):
        saved = self.run_script(answer(1086, 17, 24))
        self.assertEqual((1086, 17, 24), (saved["citations"], saved["h_index"], saved["i10_index"]))

    def test_a_missing_metric_keeps_the_former_snapshot(self):
        for rows in ((1086, 17), (1086, 17, 0), (0, 17, 24), (1086, 0, 24)):
            with self.subTest(rows=rows):
                self.assertIsNone(self.run_script(answer(*rows)))


if __name__ == "__main__":
    unittest.main()
