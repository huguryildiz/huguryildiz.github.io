import importlib.util
import os
import sys
import types
from datetime import date
from pathlib import Path
import unittest
from unittest import mock


os.environ.setdefault("GOATCOUNTER_API_TOKEN", "test-token")
try:
    import requests  # noqa: F401
except ModuleNotFoundError:
    requests_stub = types.ModuleType("requests")
    requests_stub.get = None
    requests_stub.RequestException = Exception
    sys.modules["requests"] = requests_stub
MODULE_PATH = Path(__file__).with_name("fetch_goatcounter.py")
SPEC = importlib.util.spec_from_file_location("fetch_goatcounter", MODULE_PATH)
stats = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(stats)


class Response:
    status_code = 200

    def __init__(self, payload=None):
        self.payload = payload or {"ok": True}

    def json(self):
        return self.payload


class GoatCounterAggregationTests(unittest.TestCase):
    def test_get_sends_a_complete_utc_day_for_hits(self):
        with mock.patch.object(stats.requests, "get", return_value=Response()) as get, \
             mock.patch.object(stats.time, "sleep"):
            result = stats.get("/stats/hits", date(2026, 8, 5), date(2026, 8, 5))

        self.assertEqual({"ok": True}, result)
        query = get.call_args.kwargs["params"]
        self.assertEqual("2026-08-05T00:00:00+00:00", query["start"])
        self.assertEqual("2026-08-05T23:59:59+00:00", query["end"])

    def test_get_does_not_retry_rate_limit_response(self):
        self.addCleanup(setattr, stats, "RATE_LIMITED", False)
        response = Response()
        response.status_code = 429
        response.text = "rate limited"
        response.headers = {"X-Rate-Limit-Reset": "40"}
        with mock.patch.object(stats.requests, "get", return_value=response) as get, \
             mock.patch.object(stats.time, "sleep"):
            result = stats.get("/stats/hits", date(2026, 8, 5), date(2026, 8, 5))
            self.assertIsNone(stats.get("/stats/locations", stats.TODAY, stats.TODAY))

        self.assertIsNone(result)
        self.assertEqual(1, get.call_count)

    def test_page_view_series_and_hours_exclude_events(self):
        hits = [
            {"event": False, "stats": [
                {"day": "2026-08-05", "daily": 3, "hourly": [1, 2] + [0] * 22}
            ]},
            {"event": True, "stats": [
                {"day": "2026-08-05", "daily": 4, "hourly": [4] + [0] * 23}
            ]},
        ]

        self.assertEqual([{"date": "2026-08-05", "views": 3}],
                         stats.daily_series_from_hits(hits))
        self.assertEqual(3, sum(stats.hour_profile(hits)))

    def test_strict_daily_fetch_rejects_an_unknown_payload_shape(self):
        with mock.patch.object(stats, "get", return_value={"unexpected": []}):
            self.assertIsNone(stats.stats_list(
                "/stats/locations", date(2026, 8, 5), date(2026, 8, 5), strict=True))

    def test_daily_block_keeps_clicks_separate_from_page_views(self):
        hits = [
            {"path": "/research", "title": "Research", "path_id": 1,
             "event": False, "count": 5, "stats": []},
            {"path": "cv-pdf", "title": "CV", "path_id": 2,
             "event": True, "count": 2, "stats": []},
        ]

        def fake_list(path, *_args, **_kwargs):
            if path == "/stats/hits":
                return hits
            return []

        with mock.patch.object(stats, "stats_list", side_effect=fake_list):
            block = stats.fetch_daily_breakdown(date(2026, 8, 5))

        self.assertEqual(5, block["pageviews"])
        self.assertEqual(5, sum(row["count"] for row in block["pages"]))
        self.assertEqual(2, sum(row["count"] for row in block["events"]))

    def test_daily_dimensions_are_filtered_to_page_view_paths(self):
        hits = [
            {"path": "/research", "title": "Research", "path_id": 11,
             "event": False, "count": 5, "stats": []},
            {"path": "cv-pdf", "title": "CV", "path_id": 22,
             "event": True, "count": 2, "stats": []},
        ]
        dimension_filters = []

        def fake_list(path, *_args, **kwargs):
            if path == "/stats/hits":
                return hits
            dimension_filters.append(kwargs.get("extra"))
            if path == "/stats/locations":
                return [{"id": "TR", "name": "Turkey", "count": 5}]
            return [{"name": "Recorded", "count": 5}]

        with mock.patch.object(stats, "stats_list", side_effect=fake_list):
            block = stats.fetch_daily_breakdown(date(2026, 8, 5))

        self.assertIsNotNone(block)
        self.assertEqual(6, len(dimension_filters))
        self.assertTrue(all(value == {"include_paths": ["11"]}
                            for value in dimension_filters))
        self.assertEqual({}, stats.pageview_breakdown_mismatches(block))

    def test_event_only_day_does_not_query_unfiltered_dimensions(self):
        hits = [{"path": "cv-pdf", "title": "CV", "path_id": 22,
                 "event": True, "count": 2, "stats": []}]

        with mock.patch.object(stats, "stats_list", return_value=hits) as fetch:
            block = stats.fetch_daily_breakdown(date(2026, 8, 5))

        self.assertEqual(0, block["pageviews"])
        self.assertEqual([], block["countries"])
        fetch.assert_called_once_with(
            "/stats/hits", date(2026, 8, 5), date(2026, 8, 5), strict=True)

    def test_region_detail_uses_the_page_view_path_filter(self):
        page_filter = {"include_paths": ["11"]}
        with mock.patch.object(stats, "stats_list", return_value=[]) as fetch:
            regions, unmatched = stats.fetch_regions(
                [{"code": "TR", "name": "Turkey", "count": 5}],
                date(2026, 8, 5), date(2026, 8, 5), page_filter)

        self.assertEqual([], regions)
        self.assertEqual([], unmatched)
        fetch.assert_called_once_with(
            "/stats/locations/TR", date(2026, 8, 5), date(2026, 8, 5),
            extra=page_filter, strict=True)

    def test_dimension_breakdowns_can_exclude_unidentified_pageviews(self):
        block = {
            "pageviews": 5,
            "pages": [{"count": 5}],
            "countries": [{"count": 4}],
            "browsers": [{"count": 4}],
            "systems": [{"count": 4}],
            "sizes": [],
            "languages": [{"count": 4}],
            "events": [{"count": 9}],
            "referrers": [{"count": 2}],
        }

        self.assertEqual({}, stats.pageview_breakdown_mismatches(block))

    def test_page_breakdown_must_reconcile_with_kpi(self):
        block = {
            "pageviews": 5,
            "pages": [{"count": 4}],
            "countries": [{"count": 4}],
            "browsers": [{"count": 4}],
            "systems": [{"count": 4}],
            "sizes": [],
            "languages": [{"count": 4}],
        }

        self.assertEqual({"pages": 4}, stats.pageview_breakdown_mismatches(block))

    def test_present_optional_screen_sizes_must_reconcile(self):
        block = {
            "pageviews": 5,
            "pages": [{"count": 5}],
            "countries": [{"count": 5}],
            "browsers": [{"count": 5}],
            "systems": [{"count": 5}],
            "sizes": [{"count": 3}],
            "languages": [{"count": 5}],
        }

        self.assertEqual({"sizes": 3}, stats.pageview_breakdown_mismatches(block))

    def test_daily_cache_keeps_temporal_block_when_dimension_does_not_reconcile(self):
        block = {
            "pageviews": 5,
            "pages": [{"count": 5}],
            "events": [],
            "hourly": [5] + [0] * 23,
            "countries": [{"count": 4}],
            "browsers": [{"count": 4}],
            "systems": [{"count": 4}],
            "languages": [{"count": 4}],
            "sizes": [],
        }

        cache = {stats.TODAY.isoformat(): block}
        with mock.patch.object(stats, "add_dimensions", return_value=None):
            stats.enrich_days(cache, {})
        self.assertEqual(block, cache[stats.TODAY.isoformat()])

    def test_window_daily_sum_mismatch_is_reported(self):
        with mock.patch.object(stats, "TODAY", date(2026, 8, 5)):
            windows = {"7d": {"pageviews": 9}}
            daily = {
                day.isoformat(): {"pageviews": 1}
                for day in [date(2026, 7, 30), date(2026, 7, 31), date(2026, 8, 1),
                            date(2026, 8, 2), date(2026, 8, 3), date(2026, 8, 4),
                            date(2026, 8, 5)]
            }

            self.assertEqual({"7d": {"window": 9, "daily": 7}},
                             stats.window_daily_sum_mismatches(
                                 windows, daily, "2026-01-01"))

    def test_revised_day_replaces_previously_cached_dimensions(self):
        day = "2026-08-04"
        old = {day: dict(pageviews=1, **{k: [] for k, _ in stats.DIMENSIONS})}
        daily = {day: {"pageviews": 2, "pages": [{"count": 2}], "events": []}}
        with mock.patch.object(stats, "add_dimensions", return_value={"pageviews": 2}) as fetch:
            stats.enrich_days(daily, old)
        fetch.assert_called_once()
        self.assertEqual(2, daily[day]["pageviews"])

    def test_multi_path_day_with_event_merges_single_id_queries(self):
        pages = [{"path_id": 11, "count": 3}, {"path_id": 12, "count": 2}]
        def response(path, *args, extra, **kwargs):
            self.assertEqual(len(extra["include_paths"]), 1)
            pid = extra["include_paths"][0]
            return [{"id": "TR", "name": "Turkey", "count": {"11": 3, "12": 2}[pid]}]
        with mock.patch.object(stats, "stats_list", side_effect=response):
            result = stats.add_dimensions(dict(pages=pages, events=[{"path_id": 13}]), stats.TODAY)
        self.assertEqual([{"code": "TR", "name": "Turkey", "count": 5}], result["countries"])
        self.assertEqual([(None, 5)], stats.dimension_filters(pages, []))

    def test_temporal_reconciliation_and_missing_detail(self):
        day = date(2026, 8, 4)
        hits = [dict(path=path, event=event, count=n, stats=[
            dict(day=str(day), hourly=[0]*3+[n]+[0]*20)]) for path,event,n in [
                ("/", False, 5), ("/cv", False, 2), ("pdf", True, 1)]]
        daily = stats.temporal_blocks(hits, day, day)
        window = dict(start=str(day), end=str(day), pages=[], pageviews=6)
        stats.assemble_window(window, daily)
        self.assertEqual(7, window["pageviews"])
        self.assertEqual(7, sum(window["hourly"]))
        self.assertEqual(1, window["events"][0]["count"])
        self.assertIsNone(window["countries_total"])
        hits[0]["count"] += 1
        with self.assertRaises(ValueError):
            stats.temporal_blocks(hits, day, day)

    def test_midnight_counts_move_to_previous_utc_date(self):
        hit = dict(path="/", event=False, count=4, stats=[
            dict(day="2026-12-08", hourly=[1, 0, 2, 1] + [0]*20)])
        days = stats.temporal_blocks([hit], date(2026, 12, 7), date(2026, 12, 8))
        self.assertEqual([1, 0, 2], days["2026-12-07"]["hourly"][-3:])
        self.assertEqual(3, days["2026-12-07"]["pages"][0]["count"])
        self.assertEqual(1, days["2026-12-08"]["pageviews"])

    def test_snapshot_uses_one_hit_series_even_during_backfill(self):
        hits = [{"path": "/", "count": 3, "path_id": 1, "event": False,
                 "stats": [{"day": str(stats.TODAY), "hourly": [0]*3 + [3] + [0]*20}]}]
        def fake_list(path, *_args, **_kwargs):
            return hits if path == "/stats/hits" else []

        with mock.patch.object(stats, "fetch_site_meta", return_value={}), \
             mock.patch.object(stats, "get", return_value={}), \
             mock.patch.object(stats, "stats_list", side_effect=fake_list), \
             mock.patch.object(stats, "load_daily_cache", return_value={}), \
             mock.patch.object(stats, "DAILY_CALL_BUDGET", 0), \
             mock.patch.object(stats.os, "makedirs"), \
             mock.patch("builtins.open", mock.mock_open()), \
             mock.patch.object(stats.json, "dump") as save, mock.patch("builtins.print"):
            stats.main()
        data = save.call_args.args[0]
        self.assertEqual(stats.SCHEMA, data["schema"])
        self.assertEqual(3, data["totals"]["pageviews"])
        self.assertEqual(3, data["page_series"][0]["count"])
        self.assertEqual(3, data["timeseries"][0]["views"])
        self.assertNotIn("countries", data["daily_breakdowns"][str(stats.TODAY)])
        self.assertIsNone(data["windows"]["all"]["countries_total"])

    def test_partial_province_response_is_never_published(self):
        block = {"pages": [{"path": "/", "path_id": 1, "count": 1},
                           {"path": "/cv", "path_id": 2, "count": 1}],
                 "pageviews": 2, "events": [{"path": "pdf", "count": 1}],
                 "countries": [{"code": "TR", "count": 2}], "hourly": [2]+[0]*23}
        day = str(stats.TODAY)
        window = dict(start=day, end=day, pages=[])
        with mock.patch.object(stats, "fetch_regions", side_effect=[
                ([{"code": "06", "count": 1}], []), (None, [])]):
            stats.assemble_window(window, {day: block}, provinces=True)
        self.assertEqual([], window["regions"])

    def test_legacy_cache_is_discarded(self):
        with mock.patch("builtins.open", mock.mock_open(read_data='{"daily_breakdowns":{"day":{}}}')):
            self.assertEqual({}, stats.load_daily_cache())


    def test_cached_day_without_regions_fetches_only_provinces(self):
        day = "2026-08-04"
        base = {"pageviews": 2, "pages": [{"count": 2}], "events": [], "hourly": [2] + [0] * 23}
        old = {day: dict(base, **{k: [] for k, _ in stats.DIMENSIONS})}
        old[day]["countries"] = [{"code": "TR", "name": "Turkey", "count": 2}]
        daily = {day: dict(base)}
        rows = [{"name": "Ankara", "country": "Turkey", "country_code": "TR", "code": "06", "count": 2}]
        with mock.patch.object(stats, "add_dimensions") as dims, \
                mock.patch.object(stats, "fetch_regions", return_value=(rows, [])) as regions:
            left = stats.enrich_days(daily, old, remaining=5)
        dims.assert_not_called()
        regions.assert_called_once()
        self.assertEqual(4, left)
        self.assertEqual(rows, daily[day]["regions"])

    def test_day_without_turkey_stores_empty_provinces_for_free(self):
        block = {"pages": [{"count": 1}], "events": [], "countries": [{"code": "DE", "count": 1}]}
        self.assertEqual(0, stats.region_cost(block))
        with mock.patch.object(stats, "fetch_regions") as regions:
            self.assertEqual([], stats.add_regions(block, stats.TODAY)["regions"])
        regions.assert_not_called()

    def test_provinces_above_country_count_are_rejected(self):
        block = {"pages": [{"count": 1}], "events": [], "countries": [{"code": "TR", "count": 1}]}
        rows = [{"name": "Ankara", "country": "Turkey", "country_code": "TR", "code": "06", "count": 3}]
        with mock.patch.object(stats, "fetch_regions", return_value=(rows, [])):
            self.assertIsNone(stats.add_regions(block, stats.TODAY))


if __name__ == "__main__":
    unittest.main()
