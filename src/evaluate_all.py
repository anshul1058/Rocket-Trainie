"""Paired evaluation using final checkpoints and unmodified Gymnasium scores."""
from itertools import groupby
import numpy as np
import pandas as pd
import torch
from export_flights import BASE_DIR, MODELS, PPO, simulate_flight, START_SEED

REPORTS = BASE_DIR / "reports"
N = 100


def evaluate():
    torch.set_num_threads(1)
    rows = []
    for name, path in MODELS.items():
        if not path:
            continue
        model = PPO.load(path, device="cpu")
        for i in range(N):
            d = simulate_flight(name, model, START_SEED+i, i+1)
            streaks = groupby(f["hovering"] for f in d["frames"][1:])
            longest = max((len(list(g)) for active, g in streaks if active), default=0)
            rows.append(dict(model=name.title(), episode=i+1, seed=d["seed"],
                reward=d["total_reward"], steps=d["total_frames"]-1,
                flight_time=d["duration"], main_engine=d["main_engine_frames"],
                side_engine=d["side_engine_frames"], fuel_cost=d["fuel_cost"],
                hover_frames=d["hover_frames"], hover_percentage=d["hover_percentage"],
                longest_hover=longest, result=d["result"]))
        print(name, N, "episodes complete", flush=True)
    return pd.DataFrame(rows)


def summarize(df):
    rows = []
    for name, group in df.groupby("model", sort=False):
        success = group[group.result == "SUCCESS"]
        rows.append(dict(model=name, episodes=len(group), successes=len(success),
            crashes=(group.result == "CRASH").sum(),
            out_of_bounds=(group.result == "OUT_OF_BOUNDS").sum(),
            timeouts=(group.result == "TIMEOUT").sum(), success_rate=100*len(success)/len(group),
            average_reward=group.reward.mean(), reward_std=group.reward.std(),
            best_reward=group.reward.max(), worst_reward=group.reward.min(),
            average_steps=group.steps.mean(), average_fuel=group.fuel_cost.mean(),
            average_hover=group.hover_percentage.mean(), landing_time=success.flight_time.mean(),
            landing_fuel=success.fuel_cost.mean()))
    return pd.DataFrame(rows).round(2)


def history():
    rows = []
    for name, path in MODELS.items():
        if not path:
            continue
        folder = BASE_DIR / "logs" / ("" if name == "baseline" else name)
        source = folder / "evaluation/evaluations.npz"
        if not source.exists():
            print("Missing", source, "keeping previous training history")
            return
        with np.load(source) as log:
            for step, scores in zip(log["timesteps"], log["results"], strict=True):
                rows.append(dict(model=name.title(), step=step, mean=scores.mean(),
                                 std=scores.std(), episodes=len(scores)))
    pd.DataFrame(rows).round(3).to_csv(REPORTS/"training_history.csv", index=False)


if __name__ == "__main__":
    REPORTS.mkdir(exist_ok=True)
    results = evaluate()
    summary = summarize(results)
    results.to_csv(REPORTS/"all_results.csv", index=False)
    summary.to_csv(REPORTS/"model_summary.csv", index=False)
    history()
    print(summary.to_string(index=False))
