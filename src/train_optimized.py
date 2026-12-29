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

from optimized_reward_wrapper import OptimizedRewardWrapper


# Project directories
BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_DIR = BASE_DIR / "models" / "optimized"

LOG_DIR = BASE_DIR / "logs" / "optimized"

CHECKPOINT_DIR = MODEL_DIR / "checkpoints"

BEST_MODEL_DIR = MODEL_DIR / "best_model"


# Create required directories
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
    print("ROCKET-TRAINIE | OPTIMIZED AI TRAINING")
    print("=" * 60)

    print(f"Environment: {ENV_NAME}")
    print("Algorithm: PPO")
    print("Reward System: Progress Based")
    print(f"Training Steps: {TOTAL_TIMESTEPS:,}")
    print(f"Time Penalty: -{TIME_PENALTY}")
    print("Device: CPU")

    print("=" * 60)

    # Create training environment
    env = gym.make(ENV_NAME)

    # Apply optimized reward system
    env = OptimizedRewardWrapper(
        env,
        time_penalty=TIME_PENALTY,
    )

    # Monitor training
    env = Monitor(
        env,
        filename=str(LOG_DIR / "training"),
    )

    # Original environment for unbiased evaluation
    eval_env = gym.make(ENV_NAME)

    eval_env = Monitor(eval_env)

    eval_env.reset(seed=SEED + 1)

    # Checkpoint callback
    checkpoint_callback = CheckpointCallback(
        save_freq=50_000,
        save_path=str(CHECKPOINT_DIR),
        name_prefix="optimized_ppo",
        verbose=1,
    )

    # Evaluation callback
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

    # Create PPO agent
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

    print("\nOptimized training started...\n")

    start_time = time.time()

    try:

        model.learn(
            total_timesteps=TOTAL_TIMESTEPS,
            callback=callbacks,
            tb_log_name="PPO_Optimized",
        )

        # Save final trained model
        model.save(
            str(MODEL_DIR / "ppo_optimized")
        )

        elapsed_time = time.time() - start_time

        print("\n" + "=" * 60)
        print("OPTIMIZED TRAINING COMPLETED")
        print("=" * 60)

        print(
            f"Training Time: {elapsed_time / 60:.2f} minutes"
        )

        print("Final Model: models/optimized/ppo_optimized.zip")

        print(
            "Best Model: models/optimized/best_model/best_model.zip"
        )

        print("=" * 60)

    except KeyboardInterrupt:

        print("\nTraining interrupted.")

        model.save(
            str(MODEL_DIR / "ppo_optimized_interrupted")
        )

        print("Training progress saved.")

    finally:

        env.close()
        eval_env.close()


if __name__ == "__main__":
    train()