import gymnasium as gym
import numpy as np


class OptimizedRewardWrapper(gym.Wrapper):

    def __init__(self, env, time_penalty=0.05):
        super().__init__(env)

        self.time_penalty = time_penalty
        self.previous_potential = None

    def calculate_potential(self, observation):

        # Rocket position
        x = observation[0]
        y = observation[1]

        # Rocket velocity
        vx = observation[2]
        vy = observation[3]

        # Rocket orientation
        angle = observation[4]

        # Distance from landing target
        distance = np.sqrt(x**2 + y**2)

        # Overall speed
        speed = np.sqrt(vx**2 + vy**2)

        # Calculate quality of current state
        potential = (
            -30.0 * distance
            -10.0 * speed
            -10.0 * abs(angle)
        )

        return float(potential)

    def reset(self, **kwargs):

        observation, info = self.env.reset(**kwargs)

        self.previous_potential = (
            self.calculate_potential(observation)
        )

        return observation, info

    def step(self, action):

        observation, reward, terminated, truncated, info = (
            self.env.step(action)
        )

        # Preserve original environment reward
        original_reward = float(reward)

        # Calculate current state quality
        current_potential = self.calculate_potential(
            observation
        )

        # Reward improvement between frames
        progress_reward = (
            current_potential - self.previous_potential
        )

        self.previous_potential = current_potential

        # Preserve original terminal rewards
        if terminated:
            progress_reward = 0.0

        # Apply optimized reward
        optimized_reward = (
            original_reward
            + progress_reward
            - self.time_penalty
        )

        # Store information for future analytics
        info["original_reward"] = original_reward
        info["progress_reward"] = progress_reward
        info["time_penalty"] = self.time_penalty
        info["optimized_reward"] = optimized_reward

        return (
            observation,
            optimized_reward,
            terminated,
            truncated,
            info,
        )