import gymnasium as gym


class CustomRewardWrapper(gym.Wrapper):

    def __init__(self, env, time_penalty=0.05):
        super().__init__(env)

        self.time_penalty = time_penalty

    def step(self, action):

        observation, reward, terminated, truncated, info = (
            self.env.step(action)
        )

        # Store the original reward
        original_reward = reward

        # Apply additional time penalty
        shaped_reward = original_reward - self.time_penalty

        # Store reward information for analysis
        info["original_reward"] = original_reward
        info["time_penalty"] = self.time_penalty
        info["shaped_reward"] = shaped_reward

        return (
            observation,
            shaped_reward,
            terminated,
            truncated,
            info,
        )