import importlib.util
import sys
import types
from pathlib import Path
import unittest
from unittest import mock

try:
    import requests  # noqa: F401
except ModuleNotFoundError:
    sys.modules["requests"] = types.ModuleType("requests")
SPEC = importlib.util.spec_from_file_location("fetch_citations", Path(__file__).with_name("fetch_citations.py"))
fetch = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(fetch)

A, B, C = "https://doi.org/10.1/A", "https://doi.org/10.1/b", "https://journal.example/c"
PAPERS = {A: "10.1/a", B: "10.1/b", C: "10.1/c"}


def work(key, *cited):
    return {"id": key, "doi": f"https://doi.org/10.1/{key}", "referenced_works": list(cited)}


class Citations(unittest.TestCase):
    def test_doi_comes_from_the_record_when_the_address_has_none(self):
        areas = [{"groups": [{"pubs": [{"title": "One – Title", "url": A}, {"title": "Second: title", "url": C}]}]}, {"id": "empty"}]
        record = [{"title": "Second title", "doi": "https://doi.org/10.1/C"}, {"title": "No DOI"}]
        self.assertEqual(fetch.map_papers(areas, record), {A: "10.1/a", C: "10.1/c"})

    def test_only_links_inside_the_map_count(self):
        cites, kept = fetch.citations(PAPERS, [work("a", "b", "c", "other", "a"), work("b", "c"), work("c")], {})
        self.assertEqual((cites, kept), ({A: [B, C], B: [C]}, set()))

    def test_a_known_link_stays_when_openalex_drops_it(self):
        cites, kept = fetch.citations(PAPERS, [work("a", "b"), work("b")], {B: [C]})
        self.assertEqual((cites, kept), ({A: [B], B: [C]}, {(B, C)}))

    def test_capitals_in_an_address_do_not_matter(self):
        cites, _ = fetch.citations(PAPERS, [], {A.lower(): [B.upper().replace("HTTPS", "https")]})
        self.assertEqual(cites, {A: [B]})

    def test_a_paper_that_left_the_map_takes_its_links_with_it(self):
        cites, _ = fetch.citations({A: "10.1/a", B: "10.1/b"}, [work("a", "b"), work("b")], {A: [C], C: [B]})
        self.assertEqual(cites, {A: [B]})

    def test_an_error_stops_before_anything_is_written(self):
        answer = types.SimpleNamespace(status_code=403)
        with mock.patch.object(fetch.requests, "get", lambda *a, **k: answer, create=True), self.assertRaises(SystemExit):
            fetch.fetch_works(["10.1/a"])


if __name__ == "__main__":
    unittest.main()
