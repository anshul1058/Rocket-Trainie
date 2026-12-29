from pathlib import Path
import time

import gymnasium as gym

from stable_baselines3 import PPO
from stable_baselines3.common.monitor import Monitor
from stable_baselines3.common.callbacks import (
    CheckpointCallback,
    EvalCallback,
    CallbackList,
)

from reward_wrapper import CustomRewardWrapper


# Project directories
BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_DIR = BASE_DIR / "models" / "shaped"
LOG_DIR = BASE_DIR / "logs" / "shaped"

CHECKPOINT_DIR = MODEL_DIR / "checkpoints"
BEST_MODEL_DIR = MODEL_DIR / "best_model"

for directory in [
    MODEL_DIR,
    LOG_DIR,
    CHECKPOINT_DIR,
    BEST_MODEL_DIR,
]:
    directory.mkdir(parents=True, exist_ok=True)


# Training configuration
ENV_NAME = "LunarLander-v3"

TOTAL_TIMESTEPS = 1_000_000

SEED = 42

TIME_PENALTY = 0.05


def train():

    print("=" * 60)
    print("ROCKET-TRAINIE | CUSTOM REWARD TRAINING")
    print("=" * 60)

    print(f"Environment: {ENV_NAME}")
    print("Algorithm: PPO")
    print(f"Training Steps: {TOTAL_TIMESTEPS:,}")
    print(f"Time Penalty: -{TIME_PENALTY}")
    print("Device: CPU")

    print("=" * 60)

    # Create training environment
    env = gym.make(ENV_NAME)

    # Apply custom reward shaping
    env = CustomRewardWrapper(
        env,
        time_penalty=TIME_PENALTY,
    )

    # Monitor training performance
    env = Monitor(
        env,
        filename=str(LOG_DIR / "training"),
    )

    # Evaluate using the original reward system
    eval_env = gym.make(ENV_NAME)
    eval_env = Monitor(eval_env)

    eval_env.reset(seed=SEED + 1)

    # Save checkpoints
    checkpoint_callback = CheckpointCallback(
        save_freq=50_000,
        save_path=str(CHECKPOINT_DIR),
        name_prefix="shaped_ppo",
        verbose=1,
    )

    # Save the best performing model
    eval_callback = EvalCallback(
        eval_env,
        best_model_save_path=str(BEST_MODEL_DIR),
        log_path=str(LOG_DIR / "evaluation"),
        eval_freq=25_000,
        n_eval_episodes=10,
        deterministic=True,
        render=False,
        verbose=1,
    )

    callbacks = CallbackList([
        checkpoint_callback,
        eval_callback,
    ])

    # Create PPO model
    model = PPO(
        policy="MlpPolicy",
        env=env,
        learning_rate=0.0003,
        n_steps=2048,
        batch_size=64,
        n_epochs=10,
        gamma=0.99,
        gae_lambda=0.95,
        clip_range=0.2,
        verbose=1,
        device="cpu",
        seed=SEED,
        tensorboard_log=str(
            BASE_DIR / "logs" / "tensorboard"
        ),
    )

    print("\nCustom reward training started...\n")

    start_time = time.time()

    try:

        model.learn(
            total_timesteps=TOTAL_TIMESTEPS,
            callback=callbacks,
            tb_log_name="PPO_Shaped",
        )

        model.save(str(MODEL_DIR / "ppo_shaped"))

        elapsed_time = time.time() - start_time

        print("\n" + "=" * 60)
        print("CUSTOM REWARD TRAINING COMPLETED")
        print("=" * 60)

        print(
            f"Training Time: {elapsed_time / 60:.2f} minutes"
        )

        print("Final Model: models/shaped/ppo_shaped.zip")

        print(
            "Best Model: models/shaped/best_model/best_model.zip"
        )

        print("=" * 60)

    except KeyboardInterrupt:

        print("\nTraining interrupted.")

        model.save(
            str(MODEL_DIR / "ppo_shaped_interrupted")
        )

        print("Training progress saved.")

    finally:

        env.close()
        eval_env.close()


if __name__ == "__main__":
    train()