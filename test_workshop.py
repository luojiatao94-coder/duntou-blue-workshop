import json
import sqlite3
import unittest
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from workshop import BLUE_STEPS, SETUP, StateConflict, WorkshopStore, advance, new_cloth, snapshot


class VariableDyeTests(unittest.TestCase):
    def finished_cloth(self):
        return {**new_cloth(), "rows": ["cotton", "indigo"] * 6}

    def dip(self, cloth, start, duration):
        advance(cloth, "dip", None, start)
        return advance(cloth, "lift", None, start + duration)

    def test_same_weave_has_distinct_colors_after_short_and_long_dips(self):
        brief = self.dip(self.finished_cloth(), 10_000, 1_000)
        long = self.dip(self.finished_cloth(), 10_000, 4_500)
        self.assertEqual(brief["rows"], long["rows"])
        self.assertEqual(brief["dips"], long["dips"])
        self.assertLess(brief["dyeDepth"], long["dyeDepth"])
        self.assertNotEqual(snapshot(brief, 20_000)["color"], snapshot(long, 20_000)["color"])

    def test_soak_cap_and_diminishing_gains(self):
        cap = SETUP["dyeCurve"]["maxSoakMs"]
        cloth = self.dip(self.finished_cloth(), 10_000, cap * 10)
        first = cloth["dyeDepth"]
        self.assertEqual(first, self.dip(self.finished_cloth(), 10_000, cap)["dyeDepth"])
        self.assertEqual(cloth["dyeSamples"][0]["soakMs"], cap)
        self.dip(cloth, 100_000, cap)
        self.assertGreater(cloth["dyeDepth"], first)
        self.assertLess(cloth["dyeDepth"] - first, first)

    def test_timed_sample_survives_hanging_without_changing_fabric(self):
        cloth = self.dip(self.finished_cloth(), 10_000, 2_000)
        checkpoint = snapshot(cloth, 12_000)
        with self.assertRaises(StateConflict):
            advance(cloth, "hang", None, 12_001)
        advance(cloth, "hang", None, 12_000 + SETUP["oxidationMs"])
        self.assertEqual(snapshot(cloth, 20_000)["color"], checkpoint["color"])
        self.assertEqual(cloth["dyeSamples"], [{"dip": 1, "soakMs": 2_000, "depth": cloth["dyeDepth"]}])
        self.assertEqual(cloth["rows"], checkpoint["rows"])

    def test_gesture_lift_can_be_immediate_and_preserves_tracked_duration(self):
        cloth = self.finished_cloth()
        advance(cloth, "dip", None, 10_000, gesture_dip=True)
        self.assertTrue(snapshot(cloth, 10_050)["gestureDip"])
        advance(cloth, "lift", None, 10_420, gesture_soak_ms=210)
        self.assertEqual(cloth["dyeSamples"][0]["soakMs"], 210)
        self.assertFalse(cloth["gestureDip"])

    def test_gesture_duration_is_bounded_and_invalid_values_do_not_change_the_dip(self):
        cloth = self.finished_cloth()
        advance(cloth, "dip", None, 10_000, gesture_dip=True)
        for duration in (True, -1, "200", 12.5):
            with self.subTest(duration=duration), self.assertRaises(ValueError):
                advance(cloth, "lift", None, 10_300, gesture_soak_ms=duration)
        self.assertEqual(cloth["dips"], 0)
        advance(cloth, "lift", None, 10_300, gesture_soak_ms=5_000)
        self.assertEqual(cloth["dyeSamples"][0]["soakMs"], 300)

    def test_interrupted_gesture_dip_can_be_lifted_without_extra_dye(self):
        cloth = self.finished_cloth()
        advance(cloth, "dip", None, 10_000, gesture_dip=True)
        advance(cloth, "lift", None, 30_000)
        self.assertEqual((cloth["dips"], cloth["liftAfter"], cloth["dyeDepth"]), (0, 0, 0))

    def test_preserves_colors_of_existing_records(self):
        for count, color in enumerate(BLUE_STEPS, start=1):
            with self.subTest(count=count):
                cloth = self.finished_cloth()
                for key in ("dyeDepth", "dyeSamples", "dipStartedAt", "batchCount"):
                    del cloth[key]
                cloth["dips"] = count
                self.assertEqual(snapshot(cloth, 20_000)["color"], color)
                self.assertEqual(cloth["dyeSamples"], [])
                self.assertEqual(snapshot(cloth, 20_000)["batchCount"], 1)

    def test_batch_quantity_is_checked_on_first_dip_and_kept_through_hanging(self):
        cloth = self.finished_cloth()
        for invalid in (0, SETUP["maxBatchCount"] + 1, 2.5, "3", True):
            with self.subTest(invalid=invalid), self.assertRaises(StateConflict):
                advance(cloth, "dip", None, 10_000, batch_count=invalid)
            self.assertEqual((cloth["batchCount"], cloth["liftAfter"], cloth["revision"]), (1, 0, 0))
        advance(cloth, "dip", None, 10_000, batch_count=5)
        advance(cloth, "lift", None, 11_000)
        with self.assertRaises(StateConflict):
            advance(cloth, "dip", None, 15_000, batch_count=3)
        advance(cloth, "dip", None, 15_000)
        advance(cloth, "lift", None, 16_000)
        advance(cloth, "hang", None, 20_000)
        self.assertEqual((cloth["batchCount"], cloth["dips"], cloth["hung"]), (5, 2, True))

    def test_reset_dye_clears_timers_and_hanging_and_allows_a_new_quantity(self):
        for hung in (False, True):
            cloth = self.finished_cloth()
            identity, rows = cloth["clothId"], cloth["rows"].copy()
            advance(cloth, "dip", None, 10_000, batch_count=6)
            motifs = []
            if hung:
                advance(cloth, "lift", None, 12_000)
                advance(cloth, "hang", None, 16_000)
                motifs = [{"id": "a", "motif": "star", "x": .5, "y": .5, "size": .34}]
                advance(cloth, "motif-layout", None, 16_000, layout=motifs)
            fresh = snapshot(advance(cloth, "reset-dye", None, 17_000), 17_000)
            self.assertEqual((fresh["clothId"], fresh["rows"], fresh["motifs"]), (identity, rows, motifs))
            self.assertEqual((fresh["dips"], fresh["dyeDepth"], fresh["dyeSamples"]), (0, 0, []))
            self.assertEqual((fresh["dipStartedAt"], fresh["liftAfter"], fresh["oxidationUntil"], fresh["hung"]), (0, 0, 0, False))
            self.assertEqual(fresh["color"], SETUP["undyedColor"])
            with self.assertRaises(StateConflict):
                advance(cloth, "lift", None, 17_100)
            advance(cloth, "dip", None, 18_000, batch_count=2)
            self.assertEqual(cloth["batchCount"], 2)
            self.assertEqual(advance(cloth, "reweave", None, 19_000)["batchCount"], 1)

    def test_continues_a_pending_dip_saved_before_the_update(self):
        cloth = self.finished_cloth()
        for key in ("dyeDepth", "dyeSamples", "dipStartedAt"):
            del cloth[key]
        cloth["liftAfter"] = 10_000 + SETUP["soakMs"]
        advance(cloth, "lift", None, 12_000)
        self.assertEqual(cloth["dyeSamples"][0]["soakMs"], 2_000)
        self.assertEqual(cloth["dipStartedAt"], 0)
        fresh = advance(cloth, "reweave", None, 20_000)
        self.assertEqual((fresh["dyeDepth"], fresh["dyeSamples"]), (0, []))

    def test_layout_is_saved_only_for_hung_cloth_and_validated_atomically(self):
        cloth = self.dip(self.finished_cloth(), 10_000, 2_000)
        bottom = {"id": "one", "motif": "stellar-rings", "x": .240042, "y": .5, "size": .34}
        top = {"id": "two", "motif": "circle", "x": .5, "y": .5, "size": .7}
        with self.assertRaises(StateConflict):
            advance(cloth, "motif-layout", None, 16_000, layout=[bottom, top])
        advance(cloth, "hang", None, 16_000)
        advance(cloth, "motif-layout", None, 16_000, layout=[bottom, top])
        expected = [{**bottom, "x": .24}, top]
        self.assertEqual(snapshot(cloth, 16_000)["motifs"], expected)
        revision = cloth["revision"]
        invalid_layers = [
            None, [bottom, bottom], [bottom] * (SETUP["motifLimit"] + 1),
            [bottom, {**top, "motif": "unknown"}], [{**top, "x": True}],
            [{**top, "y": float("nan")}], [{**top, "size": .09}], [{**top, "locked": "true"}],
        ]
        for invalid in invalid_layers:
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                advance(cloth, "motif-layout", None, 16_000, layout=invalid)
            self.assertEqual((cloth["motifs"], cloth["revision"]), (expected, revision))
        self.assertEqual(cloth["rows"], ["cotton", "indigo"] * 6)
        advance(cloth, "motif-layout", None, 16_000, layout=[])
        self.assertEqual(cloth["motifs"], [])

    def test_locked_layer_rejects_edits_until_explicitly_unlocked(self):
        cloth = self.dip(self.finished_cloth(), 10_000, 2_000)
        advance(cloth, "hang", None, 16_000)
        first = {"id": "a", "motif": "star", "x": .15, "y": .25, "size": .2}
        second = {"id": "b", "motif": "circle", "x": .7, "y": .6, "size": .5}
        advance(cloth, "motif-layout", None, 16_000, layout=[first, second])
        advance(cloth, "motif-lock", None, 16_000, layer_id="a", locked=True)
        protected = {**first, "locked": True}
        revision = cloth["revision"]
        for attempt in ([second], [first, second], [{**protected, "x": .8}, second], [{**protected, "size": .4}, second]):
            with self.subTest(attempt=attempt), self.assertRaises(StateConflict):
                advance(cloth, "motif-layout", None, 16_000, layout=attempt)
            self.assertEqual((cloth["motifs"], cloth["revision"]), ([protected, second], revision))
        updated = {**second, "y": .7}
        advance(cloth, "motif-layout", None, 16_000, layout=[updated, protected])
        self.assertEqual(cloth["motifs"], [updated, protected])
        advance(cloth, "motif-lock", None, 16_000, layer_id="a", locked=False)
        advance(cloth, "motif-layout", None, 16_000, layout=[updated, {**first, "x": .8}])
        self.assertEqual(cloth["motifs"][1]["x"], .8)

    def test_old_hung_cloth_can_edit_motifs_and_reweaving_removes_them(self):
        cloth = self.dip(self.finished_cloth(), 10_000, 2_000)
        advance(cloth, "hang", None, 16_000)
        cloth.pop("motifs")
        cloth["patternSample"] = 4
        previous = snapshot(cloth, 16_000)
        self.assertNotIn("patternSample", previous)
        self.assertEqual(previous["motifs"], [])
        layout = [
            {"id": "a", "motif": "star", "x": .15, "y": .25, "size": .20},
            {"id": "b", "motif": "firework", "x": .7, "y": .6, "size": .5},
        ]
        with TemporaryDirectory(dir=Path(__file__).resolve().parent) as directory:
            database = Path(directory) / "workshop.sqlite3"
            store = WorkshopStore(database)
            session, _ = store.read(None)
            # Seed an existing record so the test also exercises a server restart.
            with closing(sqlite3.connect(database)) as connection, connection:
                cloth["patternSample"] = 4
                connection.execute("UPDATE cloth SET state=? WHERE id=?", (json.dumps(cloth), session))
            latest = store.change(session, {"revision": previous["revision"], "action": "motif-layout", "motifs": layout})
            reopened = WorkshopStore(database)
            self.assertEqual(reopened.read(session)[1]["motifs"], layout)
            with self.assertRaises(StateConflict):
                reopened.change(session, {"revision": previous["revision"], "action": "motif-layout", "motifs": []})
            self.assertEqual(reopened.read(session)[1]["motifs"], layout)
            fresh = reopened.change(session, {"revision": latest["revision"], "action": "reweave"})
            self.assertEqual(fresh["motifs"], [])
            self.assertNotEqual(cloth["clothId"], fresh["clothId"])


if __name__ == "__main__":
    unittest.main()
