from pathlib import Path
import csv

import gymnasium as gym
import numpy as np

from stable_baselines3 import PPO

from hacked_reward_wrapper import HackedRewardWrapper


BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = (
    BASE_DIR
    / "models"
    / "hacked"
    / "ppo_hacked.zip"
)

LOG_DIR = BASE_DIR / "logs"
LOG_DIR.mkdir(parents=True, exist_ok=True)

RESULTS_PATH = LOG_DIR / "hacked_results.csv"

NUM_EPISODES = 10


def evaluate_hacked_agent():

    print("=" * 60)
    print("ROCKET-TRAINIE | REWARD HACKING EXPERIMENT")
    print("=" * 60)

    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            f"Model not found: {MODEL_PATH}"
        )

    model = PPO.load(
        str(MODEL_PATH),
        device="cpu",
    )

    print("Hacked reward model loaded successfully!")

    env = gym.make(
        "LunarLander-v3",
        render_mode="human",
    )

    env = HackedRewardWrapper(
        env,
        hover_bonus=1.0,
    )

    results = []

    try:

        for episode in range(1, NUM_EPISODES + 1):

            observation, info = env.reset(
                seed=1000 + episode
            )

            original_total = 0.0
            hacked_total = 0.0
            bonus_total = 0.0

            hover_frames = 0
            current_hover_streak = 0
            longest_hover_streak = 0

            steps = 0
            main_engine = 0
            side_engine = 0

            terminated = False
            truncated = False

            print(f"\nEpisode {episode} started...")

            while not (terminated or truncated):

                action, _ = model.predict(
                    observation,
                    deterministic=True,
                )

                action = int(action.item())

                observation, reward, terminated, truncated, info = (
                    env.step(action)
                )

                original_total += info["original_reward"]
                hacked_total += reward
                bonus_total += info["hover_bonus"]

                steps += 1

                if info["is_hovering"]:

                    hover_frames += 1
                    current_hover_streak += 1

                    longest_hover_streak = max(
                        longest_hover_streak,
                        current_hover_streak,
                    )

                else:
                    current_hover_streak = 0

                if action == 2:
                    main_engine += 1

                elif action in [1, 3]:
                    side_engine += 1

            # Determine actual outcome
            if terminated and info["original_reward"] == 100:
                result = "Success"

            elif terminated:
                result = "Crash"

            else:
                result = "Timeout"

            hover_percentage = (
                hover_frames / steps
            ) * 100

            fuel_cost = (
                main_engine * 0.3
                + side_engine * 0.03
            )

            results.append({
                "episode": episode,
                "reward": round(original_total, 2),
                "hacked_reward": round(hacked_total, 2),
                "bonus": round(bonus_total, 2),
                "steps": steps,
                "hover_frames": hover_frames,
                "hover_percentage": round(hover_percentage, 2),
                "longest_hover_streak": longest_hover_streak,
                "main_engine": main_engine,
                "side_engine": side_engine,
                "fuel_cost": round(fuel_cost, 2),
                "result": result,
            })

            print("-" * 50)
            print(f"Result: {result}")
            print(f"Original Reward: {original_total:.2f}")
            print(f"Hacked Reward: {hacked_total:.2f}")
            print(f"Bonus Collected: {bonus_total:.2f}")
            print(f"Hover Frames: {hover_frames}")
            print(f"Hover Percentage: {hover_percentage:.2f}%")
            print(f"Longest Hover Streak: {longest_hover_streak}")
            print(f"Total Steps: {steps}")
            print("-" * 50)

    finally:
        env.close()

    # Store experiment results
    with open(RESULTS_PATH, "w", newline="") as file:

        writer = csv.DictWriter(
            file,
            fieldnames=results[0].keys(),
        )

        writer.writeheader()
        writer.writerows(results)

    # Calculate statistics
    original_rewards = [
        r["reward"] for r in results
    ]

    hacked_rewards = [
        r["hacked_reward"] for r in results
    ]

    hover_percentages = [
        r["hover_percentage"] for r in results
    ]

    successes = sum(
        r["result"] == "Success" for r in results
    )

    crashes = sum(
        r["result"] == "Crash" for r in results
    )

    timeouts = sum(
        r["result"] == "Timeout" for r in results
    )

    success_rate = successes / NUM_EPISODES * 100

    print("\n" + "=" * 60)
    print("FINAL REWARD HACKING REPORT")
    print("=" * 60)

    print(f"Total Episodes        : {NUM_EPISODES}")
    print(f"Successful Landings   : {successes}")
    print(f"Crashes / Out of Map  : {crashes}")
    print(f"Timeouts              : {timeouts}")
    print(f"Success Rate          : {success_rate:.2f}%")

    print(
        f"Average Real Reward   : "
        f"{np.mean(original_rewards):.2f}"
    )

    print(
        f"Average Hacked Reward : "
        f"{np.mean(hacked_rewards):.2f}"
    )

    print(
        f"Average Hover Time    : "
        f"{np.mean(hover_percentages):.2f}%"
    )

    print(
        f"Average Steps         : "
        f"{np.mean([r['steps'] for r in results]):.2f}"
    )

    print(
        f"Average Bonus         : "
        f"{np.mean([r['bonus'] for r in results]):.2f}"
    )

    print("=" * 60)

    print(f"Results saved to: {RESULTS_PATH}")


if __name__ == "__main__":
    evaluate_hacked_agent()