import sys

import gymnasium as gym
import stable_baselines3 as sb3
import torch
import numpy as np
import matplotlib
import streamlit
import Box2D

print("=" * 50)
print("ROCKET-TRAINIE SETUP CHECK")
print("=" * 50)

print(f"Python: {sys.version.split()[0]}")
print(f"Gymnasium: {gym.__version__}")
print(f"Stable-Baselines3: {sb3.__version__}")
print(f"PyTorch: {torch.__version__}")
print(f"NumPy: {np.__version__}")
print(f"Matplotlib: {matplotlib.__version__}")
print(f"Streamlit: {streamlit.__version__}")

print("\nHardware Information")

if torch.backends.mps.is_available():
    print("Apple Silicon GPU (MPS): Available")
else:
    print("Apple GPU (MPS): Unavailable")

print("Training device: CPU")

print("\nTesting Lunar Lander environment...")

env = gym.make("LunarLander-v3")

try:
    observation, info = env.reset(seed=42)

    print(f"Observation space: {env.observation_space}")
    print(f"Action space: {env.action_space}")
    print(f"Initial observation: {observation}")

    action = env.action_space.sample()

    observation, reward, terminated, truncated, info = env.step(action)

    print(f"Random action: {action}")
    print(f"Reward: {reward:.4f}")

    print("\nLunar Lander environment working successfully!")

finally:
    env.close()

print("=" * 50)
print("SETUP COMPLETED SUCCESSFULLY!")
print("=" * 50)
