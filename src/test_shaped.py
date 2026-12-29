from pathlib import Path
import csv

import gymnasium as gym
import numpy as np
from stable_baselines3 import PPO


# Project directories
BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = (
    BASE_DIR
    / "models"
    / "shaped"
    / "best_model"
    / "best_model.zip"
)

LOG_DIR = BASE_DIR / "logs"
LOG_DIR.mkdir(parents=True, exist_ok=True)

RESULTS_PATH = LOG_DIR / "shaped_results.csv"

# Testing configuration
NUM_EPISODES = 10


def evaluate_agent():

    print("=" * 60)
    print("ROCKET-TRAINIE | SHAPED AI EVALUATION")
    print("=" * 60)

    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            f"Model not found: {MODEL_PATH}"
        )

    print("Loading trained AI model...")

    model = PPO.load(str(MODEL_PATH), device="cpu")

    print("Model loaded successfully!")

    # Create visual environment
    env = gym.make(
        "LunarLander-v3",
        render_mode="human",
    )

    results = []

    try:
        for episode in range(1, NUM_EPISODES + 1):

            observation, info = env.reset(seed=1000 + episode)

            total_reward = 0
            steps = 0
            main_engine = 0
            side_engine = 0

            terminated = False
            truncated = False

            print(f"\nEpisode {episode} started...")

            while not (terminated or truncated):

                # AI selects the action
                action, _ = model.predict(
                    observation,
                    deterministic=True,
                )

                action = int(action.item())

                observation, reward, terminated, truncated, info = (
                    env.step(action)
                )

                total_reward += reward
                steps += 1

                if action == 2:
                    main_engine += 1

                elif action in [1, 3]:
                    side_engine += 1

            # Determine landing result
            if terminated and reward == 100:
                result = "Success"

            elif terminated:
                result = "Crash"

            else:
                result = "Timeout"

            # Engine usage cost
            fuel_cost = (
                main_engine * 0.3
                + side_engine * 0.03
            )

            results.append({
                "episode": episode,
                "reward": round(total_reward, 2),
                "steps": steps,
                "main_engine": main_engine,
                "side_engine": side_engine,
                "fuel_cost": round(fuel_cost, 2),
                "result": result,
            })

            print("-" * 45)
            print(f"Result: {result}")
            print(f"Total Reward: {total_reward:.2f}")
            print(f"Total Steps: {steps}")
            print(f"Main Engine Usage: {main_engine}")
            print(f"Side Engine Usage: {side_engine}")
            print(f"Fuel Cost: {fuel_cost:.2f}")
            print("-" * 45)

    finally:
        env.close()

    # Save results to CSV
    with open(RESULTS_PATH, "w", newline="") as file:

        writer = csv.DictWriter(
            file,
            fieldnames=results[0].keys(),
        )

        writer.writeheader()
        writer.writerows(results)

    # Calculate performance
    rewards = [r["reward"] for r in results]

    successful_landings = sum(
        r["result"] == "Success" for r in results
    )

    crashes = sum(
        r["result"] == "Crash" for r in results
    )

    timeouts = sum(
        r["result"] == "Timeout" for r in results
    )

    success_rate = (
        successful_landings / NUM_EPISODES
    ) * 100

    average_fuel = np.mean([
        r["fuel_cost"] for r in results
    ])

    average_steps = np.mean([
        r["steps"] for r in results
    ])

    print("\n" + "=" * 60)
    print("FINAL AI PERFORMANCE REPORT")
    print("=" * 60)

    print(f"Total Episodes       : {NUM_EPISODES}")
    print(f"Successful Landings  : {successful_landings}")
    print(f"Crashes / Out of Map : {crashes}")
    print(f"Timeouts             : {timeouts}")
    print(f"Success Rate         : {success_rate:.2f}%")
    print(f"Average Reward       : {np.mean(rewards):.2f}")
    print(f"Best Reward          : {np.max(rewards):.2f}")
    print(f"Worst Reward         : {np.min(rewards):.2f}")
    print(f"Average Steps        : {average_steps:.2f}")
    print(f"Average Fuel Cost    : {average_fuel:.2f}")

    print("=" * 60)

    if np.mean(rewards) >= 200:
        print("TARGET REWARD ACHIEVED!")
    else:
        print("MORE TRAINING OR OPTIMIZATION MAY BE NEEDED.")

    print(f"\nResults saved to: {RESULTS_PATH}")

    print("=" * 60)


if __name__ == "__main__":
    evaluate_agent()