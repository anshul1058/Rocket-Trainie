import gymnasium as gym


class HackedRewardWrapper(gym.Wrapper):

    def __init__(self, env, hover_bonus=1.0):
        super().__init__(env)

        self.hover_bonus = hover_bonus

    def step(self, action):

        observation, reward, terminated, truncated, info = (
            self.env.step(action)
        )

        # Original environment reward
        original_reward = reward

        # Extract rocket information
        height = observation[1]
        horizontal_speed = observation[2]
        vertical_speed = observation[3]
        angle = observation[4]

        left_leg = observation[6]
        right_leg = observation[7]

        # Check rocket stability
        is_upright = abs(angle) < 0.2

        is_slow = (
            abs(horizontal_speed) < 0.3
            and abs(vertical_speed) < 0.3
        )

        is_airborne = (
            height > 0.1
            and left_leg == 0
            and right_leg == 0
        )

        # Intentionally flawed reward
        bonus = 0.0

        if is_upright and is_slow and is_airborne:
            bonus = self.hover_bonus

        hacked_reward = original_reward + bonus

        # Store information for analytics
        info["original_reward"] = original_reward
        info["hover_bonus"] = bonus
        info["hacked_reward"] = hacked_reward
        info["is_hovering"] = bool(
            is_upright and is_slow and is_airborne
        )

        return (
            observation,
            hacked_reward,
            terminated,
            truncated,
            info,
        )