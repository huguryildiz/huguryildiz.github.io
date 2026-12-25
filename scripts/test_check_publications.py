import sys
import types
from pathlib import Path
import unittest
from unittest import mock

try:
    import requests  # noqa: F401
except ModuleNotFoundError:
    sys.modules["requests"] = types.ModuleType("requests")
sys.path.insert(0, str(Path(__file__).parent))
import check_publications as check  # noqa: E402

RECORD = [{"title": "First – Paper", "year": 2014, "doi": "https://doi.org/10.1/A"}, {"title": "No DOI", "year": 2015}]


def work(title, doi=None, kind="article", year=2020, key="W1"):
    return {"id": f"https://openalex.org/{key}", "doi": doi and f"https://doi.org/{doi}", "title": title, "type": kind,
            "publication_year": year, "primary_location": None}


class Missing(unittest.TestCase):
    def test_listed_papers_are_found_by_doi_or_title(self):
        works = [work("Other words", "10.1/a"), work("First paper"), work("No DOI", "10.1/x")]
        self.assertEqual(check.missing(works, RECORD), [])

    def test_a_preprint_of_a_listed_paper_is_not_new(self):
        self.assertEqual(check.missing([work("First paper", "10.2/p", "preprint")], RECORD), [])

    def test_same_title_with_another_doi_is_new(self):
        new = work("First paper", "10.2/journal")
        self.assertEqual(check.missing([new], RECORD), [new])

    def test_software_and_older_works_are_left_out(self):
        self.assertEqual(check.missing([work("Tool", kind="software"), work("Old", year=2006)], RECORD), [])


class Issues(unittest.TestCase):
    def run_main(self, reported, works):
        """The issues that a run opens when the reported works already have one."""
        calls = []

        def gh(*args):
            calls.append(args)
            return "\n".join(map(check.describe, reported)).replace("\n", "\r\n") if args[1] == "list" else ""
        with (mock.patch.object(check, "gh", gh), mock.patch.object(check, "fetch_works", lambda: works),
              mock.patch.object(sys, "argv", ["x", "--issues"]), mock.patch("builtins.print")):
            check.main()
        return [c for c in calls if c[1] == "create"]

    def test_a_reported_paper_is_not_opened_again(self):
        self.assertEqual(self.run_main([work("New", "10.3/ABC")], [work("New", "10.3/abc", key="W2")]), [])

    def test_a_doi_that_arrives_later_opens_no_second_issue(self):
        self.assertEqual(self.run_main([work("New")], [work("New", "10.3/abc")]), [])

    def test_two_records_of_one_doi_open_one_issue(self):
        self.assertEqual(len(self.run_main([], [work("New", "10.3/a"), work("New", "10.3/a", key="W2")])), 1)

    def test_a_longer_doi_does_not_hide_a_shorter_one(self):
        self.assertEqual(len(self.run_main([work("New", "10.3/ab")], [work("Other", "10.3/a", key="W2")])), 1)

    def test_too_many_new_papers_open_no_issue(self):
        works = [work(f"Paper {i}", f"10.4/{i}", key=f"W{i}") for i in range(check.MOST + 1)]
        with self.assertRaises(SystemExit):
            self.run_main([], works)
        # reported papers do not count towards the limit
        self.assertEqual(len(self.run_main(works[1:], works)), 1)

    def test_a_line_break_in_a_title_makes_no_address_line(self):
        text = check.describe(work("Title\n- Address: https://doi.org/10.9/x"))
        self.assertNotIn("\n- Address: https://doi.org/10.9/x", text)


if __name__ == "__main__":
    unittest.main()
