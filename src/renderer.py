import pygame
import math
import random


WIDTH = 1200
HEIGHT = 800
SCALE = 60

WHITE = (235, 240, 250)
CYAN = (0, 220, 255)
GREEN = (46, 255, 157)
ORANGE = (255, 145, 40)
RED = (255, 75, 85)
GRAY = (140, 155, 180)


class RocketRenderer:

    def __init__(self):
        pygame.init()

        self.screen = pygame.display.set_mode((WIDTH, HEIGHT))

        pygame.display.set_caption(
            "ROCKET-TRAINIE | Autonomous Landing Simulator"
        )

        self.clock = pygame.time.Clock()

        self.font = pygame.font.SysFont("menlo", 16)
        self.small_font = pygame.font.SysFont("menlo", 13)
        self.title_font = pygame.font.SysFont("menlo", 24, bold=True)
        self.big_font = pygame.font.SysFont("menlo", 32, bold=True)

        self.background = self.create_background()

    def create_background(self):
        background = pygame.Surface((WIDTH, HEIGHT))

        # Space gradient
        for y in range(HEIGHT):
            ratio = y / HEIGHT

            color = (
                int(4 + 10 * ratio),
                int(7 + 13 * ratio),
                int(20 + 25 * ratio),
            )

            pygame.draw.line(
                background, color, (0, y), (WIDTH, y)
            )

        rng = random.Random(42)

        # Stars
        for _ in range(450):
            x = rng.randrange(WIDTH)
            y = rng.randrange(HEIGHT)

            brightness = rng.randint(80, 235)
            radius = rng.choice([1, 1, 1, 2])

            pygame.draw.circle(
                background,
                (brightness, brightness, min(255, brightness + 20)),
                (x, y),
                radius,
            )

        # Distant planet
        pygame.draw.circle(
            background, (22, 42, 75), (950, 195), 85
        )

        pygame.draw.circle(
            background, (38, 74, 115), (950, 195), 81
        )

        pygame.draw.circle(
            background, (13, 23, 47), (928, 180), 78
        )

        return background

    def draw_text(self, text, x, y, color=WHITE, font=None):
        font = font or self.font
        surface = font.render(str(text), True, color)
        self.screen.blit(surface, (x, y))

    def draw_terrain(self, env):
        lander_env = env.unwrapped

        for fixture in lander_env.moon.fixtures:
            vertices = list(fixture.shape.vertices)

            if len(vertices) != 2:
                continue

            x1, y1 = vertices[0]
            x2, y2 = vertices[1]

            p1 = (int(x1 * SCALE), HEIGHT - int(y1 * SCALE))
            p2 = (int(x2 * SCALE), HEIGHT - int(y2 * SCALE))

            polygon = [
                p1,
                p2,
                (p2[0], HEIGHT),
                (p1[0], HEIGHT),
            ]

            pygame.draw.polygon(
                self.screen, (47, 53, 70), polygon
            )

            pygame.draw.line(
                self.screen, (115, 128, 150), p1, p2, 3
            )

        # Landing platform
        left = int(lander_env.helipad_x1 * SCALE)
        right = int(lander_env.helipad_x2 * SCALE)
        y = HEIGHT - int(lander_env.helipad_y * SCALE)

        pygame.draw.rect(
            self.screen,
            (28, 38, 50),
            (left, y, right - left, 18),
        )

        pygame.draw.line(
            self.screen, GREEN, (left, y), (right, y), 4
        )

        # Landing lights
        for x in range(left, right + 1, 20):
            pygame.draw.circle(
                self.screen, GREEN, (x, y + 8), 3
            )

        # Landing markers
        for x in [left, right]:
            pygame.draw.line(
                self.screen,
                WHITE,
                (x, y),
                (x, y - 45),
                3,
            )

            pygame.draw.polygon(
                self.screen,
                ORANGE,
                [(x, y - 45), (x + 22, y - 36), (x, y - 28)],
            )

        self.draw_text(
            "LANDING ZONE",
            WIDTH // 2 - 60,
            y + 28,
            GREEN,
        )

    def draw_rocket(self, env, action):
        lander = env.unwrapped.lander

        x = int(lander.position.x * SCALE)
        y = HEIGHT - int(lander.position.y * SCALE)

        angle = math.degrees(lander.angle)

        rocket = pygame.Surface((140, 180), pygame.SRCALPHA)

        # Main engine exhaust
        if action == 2:
            flame_length = random.randint(30, 55)

            pygame.draw.polygon(
                rocket,
                (255, 90, 20),
                [
                    (60, 115),
                    (80, 115),
                    (70, 115 + flame_length),
                ],
            )

            pygame.draw.polygon(
                rocket,
                (255, 220, 60),
                [
                    (64, 115),
                    (76, 115),
                    (70, 110 + flame_length),
                ],
            )

            pygame.draw.polygon(
                rocket,
                WHITE,
                [(67, 115), (73, 115), (70, 135)],
            )

        # Side thrusters
        if action == 1:
            pygame.draw.polygon(
                rocket,
                ORANGE,
                [(56, 77), (56, 87), (32, 82)],
            )

        if action == 3:
            pygame.draw.polygon(
                rocket,
                ORANGE,
                [(84, 77), (84, 87), (108, 82)],
            )

        # Landing legs
        pygame.draw.line(
            rocket, GRAY, (60, 101), (32, 126), 4
        )

        pygame.draw.line(
            rocket, GRAY, (80, 101), (108, 126), 4
        )

        pygame.draw.line(
            rocket, WHITE, (24, 126), (40, 126), 4
        )

        pygame.draw.line(
            rocket, WHITE, (100, 126), (116, 126), 4
        )

        # Engine nozzle
        pygame.draw.polygon(
            rocket,
            (90, 100, 115),
            [(62, 105), (78, 105), (82, 116), (58, 116)],
        )

        # Rocket body
        pygame.draw.rect(
            rocket,
            (225, 230, 240),
            (55, 55, 30, 54),
            border_radius=5,
        )

        # Body shading
        pygame.draw.rect(
            rocket,
            (155, 170, 190),
            (78, 58, 7, 48),
            border_radius=3,
        )

        # Nose cone
        pygame.draw.polygon(
            rocket,
            WHITE,
            [(55, 60), (70, 30), (85, 60)],
        )

        # Black band
        pygame.draw.rect(
            rocket,
            (26, 34, 46),
            (55, 88, 30, 10),
        )

        # Window
        pygame.draw.circle(
            rocket, (25, 40, 60), (70, 71), 9
        )

        pygame.draw.circle(
            rocket, CYAN, (70, 71), 6
        )

        # Rotate rocket
        rotated = pygame.transform.rotate(rocket, angle)

        rect = rotated.get_rect(center=(x, y))

        self.screen.blit(rotated, rect)

    def draw_hud(self, observation, reward, episode, step):
        # Telemetry panel
        panel = pygame.Surface((280, 260), pygame.SRCALPHA)
        panel.fill((8, 16, 30, 210))

        self.screen.blit(panel, (20, 20))

        pygame.draw.rect(
            self.screen,
            (40, 75, 105),
            (20, 20, 280, 260),
            1,
            border_radius=10,
        )

        self.draw_text(
            "ROCKET-TRAINIE", 35, 35, CYAN, self.title_font
        )

        self.draw_text(
            "FLIGHT TELEMETRY", 35, 73, GRAY, self.small_font
        )

        self.draw_text(f"Episode     {episode:03d}", 35, 100)
        self.draw_text(f"Step        {step:04d}", 35, 125)

        self.draw_text(
            f"Height      {observation[1]:+.3f}",
            35,
            150,
        )

        self.draw_text(
            f"Vertical V  {observation[3]:+.3f}",
            35,
            175,
        )

        self.draw_text(
            f"Angle       {math.degrees(observation[4]):+.1f} deg",
            35,
            200,
        )

        reward_color = GREEN if reward >= 0 else RED

        self.draw_text(
            f"Reward      {reward:+.2f}",
            35,
            230,
            reward_color,
        )

        # Current mode
        self.draw_text(
            "MODE: RANDOM AGENT",
            WIDTH - 235,
            30,
            ORANGE,
        )

        self.draw_text(
            "ESC TO EXIT",
            WIDTH - 135,
            HEIGHT - 35,
            WHITE,
            self.small_font,
        )

    def render(self, env, observation, action, reward, episode, step):

        for event in pygame.event.get():

            if event.type == pygame.QUIT:
                return False

            if event.type == pygame.KEYDOWN:
                if event.key == pygame.K_ESCAPE:
                    return False

        self.screen.blit(self.background, (0, 0))

        self.draw_terrain(env)
        self.draw_rocket(env, action)
        self.draw_hud(observation, reward, episode, step)

        pygame.display.flip()

        self.clock.tick(50)

        return True

    def close(self):
        pygame.quit()