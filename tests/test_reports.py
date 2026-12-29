"""Check the shared dataset without importing PyTorch or starting a browser."""
import csv
import json
import unittest
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parents[1]


def rows(name):
    with (ROOT/"reports"/f"{name}.csv").open() as src:
        return list(csv.DictReader(src))


class ReportChecks(unittest.TestCase):
    def test_paired_evaluation(self):
        runs = rows("all_results")
        self.assertEqual(len(runs), 400)
        self.assertEqual(len(rows("model_summary")), 4)
        for summary in rows("model_summary"):
            flights = [r for r in runs if r["model"] == summary["model"]]
            self.assertEqual(sorted(int(r["seed"]) for r in flights), list(range(5001,5101)))
            for r in flights:
                self.assertLessEqual(int(r["longest_hover"]), int(r["hover_frames"]))
                self.assertLessEqual(int(r["hover_frames"]), int(r["steps"]))
            for key, result in [("successes","SUCCESS"),("crashes","CRASH"),
                                ("out_of_bounds","OUT_OF_BOUNDS"),("timeouts","TIMEOUT")]:
                self.assertEqual(int(summary[key]), sum(r["result"] == result for r in flights))
            self.assertAlmostEqual(float(summary["average_reward"]),
                                   mean(float(r["reward"]) for r in flights), delta=.0051)
            successes = [r for r in flights if r["result"] == "SUCCESS"]
            for metric, field in [("landing_fuel","fuel_cost"),("landing_time","flight_time")]:
                if successes:
                    self.assertAlmostEqual(float(summary[metric]),
                                           mean(float(r[field]) for r in successes),delta=.0051)
                else:
                    self.assertEqual(summary[metric], "")

    def test_replays_match_reports(self):
        lookup = {(r["model"],int(r["seed"])):r for r in rows("all_results")}
        simulator = ROOT/"simulator"
        manifest = json.loads((simulator/"data/manifest.json").read_text())
        self.assertEqual(len(manifest),25)
        for row in manifest:
            data = json.loads((simulator/row["file"]).read_text())
            self.assertEqual(len(data["frames"]),data["total_frames"])
            self.assertEqual(data["frames"][-1]["time"], data["duration"])
            self.assertEqual(row["result"],data["result"])
            if row["model"]!="random":
                run = lookup[row["model"].title(),row["seed"]]
                self.assertEqual(run["result"],row["result"])
                self.assertEqual(float(run["reward"]),row["reward"])

    def test_recordings(self):
        clips = rows("video_results")
        self.assertEqual(len(clips),7)
        for clip in clips:
            with (ROOT/"videos"/clip["filename"]).open("rb") as src:
                self.assertEqual(src.read(8)[4:],b"ftyp")
        pair = [r for r in clips if "comparison" in r["filename"]]
        self.assertEqual({r["model"] for r in pair},{"Hacked","Optimized"})
        self.assertEqual(len({r["seed"] for r in pair}),1)

    def test_training_history(self):
        for summary in rows("model_summary"):
            points = [r for r in rows("training_history") if r["model"]==summary["model"]]
            self.assertEqual([int(r["step"]) for r in points],list(range(25000,1000001,25000)))
