import json
from pathlib import Path

import gymnasium as gym
import numpy as np

from stable_baselines3 import PPO


# Project directories
BASE_DIR = Path(__file__).resolve().parent.parent

DATA_DIR = BASE_DIR / "simulator" / "data"

DATA_DIR.mkdir(parents=True, exist_ok=True)


# AI model paths
MODELS = {
    "random": None,

    "baseline": (
        BASE_DIR
        / "models"
        / "ppo_rocket.zip"
    ),

    "shaped": (
        BASE_DIR
        / "models"
        / "shaped"
        / "ppo_shaped.zip"
    ),

    "hacked": (
        BASE_DIR
        / "models"
        / "hacked"
        / "ppo_hacked.zip"
    ),

    "optimized": (
        BASE_DIR
        / "models"
        / "optimized"
        / "ppo_optimized.zip"
    ),
}


# Simulation configuration
FPS = 50

NUM_FLIGHTS = 5

START_SEED = 5001


# Engine action names
ACTIONS = {
    0: "IDLE",
    1: "LEFT ENGINE",
    2: "MAIN ENGINE",
    3: "RIGHT ENGINE",
}


def get_frame_data(
    env,
    observation,
    frame_number,
    action,
    reward,
    total_reward,
    fuel_cost,
):

    lander_env = env.unwrapped

    rocket = lander_env.lander

    # Actual simulation coordinates
    pad_center = (
        lander_env.helipad_x1
        + lander_env.helipad_x2
    ) / 2

    pad_height = lander_env.helipad_y

    x = rocket.position.x - pad_center

    y = rocket.position.y - pad_height

    # Actual simulation velocity
    vx = rocket.linearVelocity.x
    vy = rocket.linearVelocity.y

    # Rocket rotation
    angle = rocket.angle

    angular_velocity = rocket.angularVelocity

    # Ground contact
    left_contact = bool(observation[6])
    right_contact = bool(observation[7])

    # Hover detection
    hovering = (
        observation[1] > 0.1
        and abs(observation[2]) < 0.3
        and abs(observation[3]) < 0.3
        and abs(observation[4]) < 0.2
        and observation[6] == 0
        and observation[7] == 0
    )

    return {
        "frame": frame_number,

        "time": round(frame_number / FPS, 3),

        "x": round(float(x), 5),
        "y": round(float(y), 5),

        "vx": round(float(vx), 5),
        "vy": round(float(vy), 5),

        "speed": round(
            float(np.hypot(vx, vy)),
            5,
        ),

        "angle": round(float(angle), 6),

        "angle_deg": round(
            float(np.degrees(angle)),
            3,
        ),

        "angular_velocity": round(
            float(angular_velocity),
            5,
        ),

        "action": int(action),

        "engine": ACTIONS[action],

        "main_engine": action == 2,

        "left_engine": action == 1,

        "right_engine": action == 3,

        "left_contact": left_contact,

        "right_contact": right_contact,

        "hovering": bool(hovering),

        "reward": round(float(reward), 4),

        "total_reward": round(
            float(total_reward),
            4,
        ),

        "fuel_cost": round(
            float(fuel_cost),
            3,
        ),
    }


def get_terrain(env):

    lander_env = env.unwrapped

    pad_center = (
        lander_env.helipad_x1
        + lander_env.helipad_x2
    ) / 2

    pad_height = lander_env.helipad_y

    points = set()

    for fixture in lander_env.moon.fixtures:

        vertices = list(fixture.shape.vertices)

        if len(vertices) != 2:
            continue

        # Ignore the bottom boundary
        if all(abs(float(v[1])) < 0.0001 for v in vertices):
            continue

        for vertex in vertices:

            x = float(vertex[0]) - pad_center

            y = float(vertex[1]) - pad_height

            points.add((
                round(x, 5),
                round(y, 5),
            ))

    return [
        {"x": x, "y": y}
        for x, y in sorted(points)
    ]


def simulate_flight(name, model, seed, flight_number):

    env = gym.make("LunarLander-v3")

    try:

        observation, info = env.reset(seed=seed)

        env.action_space.seed(seed)

        frames = []

        total_reward = 0.0
        fuel_cost = 0.0

        frame_number = 0

        main_engine_frames = 0
        side_engine_frames = 0
        hover_frames = 0

        terminated = False
        truncated = False

        terrain = get_terrain(env)

        lander_env = env.unwrapped

        pad_width = (
            lander_env.helipad_x2
            - lander_env.helipad_x1
        )

        # Store initial position
        frames.append(
            get_frame_data(
                env,
                observation,
                frame_number,
                0,
                0,
                total_reward,
                fuel_cost,
            )
        )

        while not (terminated or truncated):

            if model is None:

                action = int(env.action_space.sample())

            else:

                action, _ = model.predict(
                    observation,
                    deterministic=True,
                )

                action = int(action.item())

            observation, reward, terminated, truncated, info = (
                env.step(action)
            )

            frame_number += 1

            total_reward += float(reward)

            # Calculate engine usage
            if action == 2:

                fuel_cost += 0.3
                main_engine_frames += 1

            elif action in [1, 3]:

                fuel_cost += 0.03
                side_engine_frames += 1

            frame = get_frame_data(
                env,
                observation,
                frame_number,
                action,
                reward,
                total_reward,
                fuel_cost,
            )

            if frame["hovering"]:
                hover_frames += 1

            frames.append(frame)

        # Identify final outcome
        if terminated and reward == 100:

            result = "SUCCESS"

        elif terminated:

            if abs(float(observation[0])) >= 1:
                result = "OUT_OF_BOUNDS"
            else:
                result = "CRASH"

        else:

            result = "TIMEOUT"

        flight_data = {
            "model": name,

            "flight": flight_number,

            "seed": seed,

            "fps": FPS,

            "duration": round(frame_number / FPS, 3),

            "total_frames": len(frames),

            "result": result,

            "total_reward": round(total_reward, 2),

            "fuel_cost": round(fuel_cost, 2),

            "main_engine_frames": main_engine_frames,

            "side_engine_frames": side_engine_frames,

            "hover_frames": hover_frames,

            "hover_percentage": round(
                (hover_frames / frame_number) * 100,
                2,
            ),

            "pad_width": float(pad_width),

            "terrain": terrain,

            "frames": frames,
        }

        return flight_data

    finally:

        env.close()


def main():

    print("=" * 65)
    print("ROCKET-TRAINIE | 3D FLIGHT DATA EXPORT SYSTEM")
    print("=" * 65)

    print(f"Models: {len(MODELS)}")

    print(f"Flights per model: {NUM_FLIGHTS}")

    print(f"Simulation FPS: {FPS}")

    print("=" * 65)

    # Check model files first
    for name, path in MODELS.items():

        if path is not None and not path.exists():

            raise FileNotFoundError(
                f"Missing model: {path}"
            )

    manifest = []

    for name, model_path in MODELS.items():

        print(f"\nLoading {name.upper()} model...")

        if model_path is None:

            model = None

        else:

            model = PPO.load(
                str(model_path),
                device="cpu",
            )

        model_dir = DATA_DIR / name

        model_dir.mkdir(
            parents=True,
            exist_ok=True,
        )

        for flight_number in range(1, NUM_FLIGHTS + 1):

            seed = START_SEED + flight_number - 1

            flight_data = simulate_flight(
                name,
                model,
                seed,
                flight_number,
            )

            filename = f"flight_{flight_number}.json"

            output_path = model_dir / filename

            with open(
                output_path,
                "w",
                encoding="utf-8",
            ) as file:

                json.dump(
                    flight_data,
                    file,
                    separators=(",", ":"),
                    allow_nan=False,
                )

            manifest.append({
                "model": name,
                "flight": flight_number,
                "seed": seed,
                "file": f"data/{name}/{filename}",
                "result": flight_data["result"],
                "reward": flight_data["total_reward"],
                "duration": flight_data["duration"],
                "fuel_cost": flight_data["fuel_cost"],
                "hover_percentage": (
                    flight_data["hover_percentage"]
                ),
            })

            print(
                f"Flight {flight_number} | "
                f"Result: {flight_data['result']} | "
                f"Reward: {flight_data['total_reward']:.2f} | "
                f"Frames: {flight_data['total_frames']}"
            )

    # Save flight index
    with open(
        DATA_DIR / "manifest.json",
        "w",
        encoding="utf-8",
    ) as file:

        json.dump(
            manifest,
            file,
            indent=2,
            allow_nan=False,
        )

    print("\n" + "=" * 65)

    print("ALL FLIGHT DATA EXPORTED SUCCESSFULLY")

    print(f"Total Flights: {len(manifest)}")

    print("Location: simulator/data/")

    print("=" * 65)


if __name__ == "__main__":
    main()