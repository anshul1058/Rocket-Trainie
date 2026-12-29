import gymnasium as gym
from renderer import RocketRenderer


NUM_EPISODES = 5

# Gymnasium handles physics
env = gym.make("LunarLander-v3")

# Pygame handles graphics
renderer = RocketRenderer()

episode_rewards = []

running = True

try:
    for episode in range(1, NUM_EPISODES + 1):

        observation, info = env.reset()

        total_reward = 0
        step_count = 0
        terminated = False
        truncated = False

        print(f"\nEpisode {episode} started")

        while not (terminated or truncated):

            action = env.action_space.sample()

            observation, reward, terminated, truncated, info = env.step(
                action
            )

            total_reward += reward
            step_count += 1

            running = renderer.render(
                env=env,
                observation=observation,
                action=action,
                reward=total_reward,
                episode=episode,
                step=step_count,
            )

            if not running:
                break

        if not running:
            break

        episode_rewards.append(total_reward)

        print(f"Total Steps: {step_count}")
        print(f"Total Reward: {total_reward:.2f}")

        if terminated and reward == 100:
            print("Result: Safe landing")
        elif terminated:
            print("Result: Crash or out of bounds")
        else:
            print("Result: Time limit reached")

finally:
    env.close()
    renderer.close()


if episode_rewards:

    print("\n" + "=" * 45)
    print("SIMULATION SUMMARY")
    print("=" * 45)

    print(f"Average Reward: {sum(episode_rewards) / len(episode_rewards):.2f}")
    print(f"Best Reward: {max(episode_rewards):.2f}")
    print(f"Worst Reward: {min(episode_rewards):.2f}")