# Rocket-Trainie

**Watch the launch video · 22 seconds** — Turn on sound for the narrated flight comparison.

https://github.com/user-attachments/assets/dda244b3-0508-4469-ac7e-f9a93f3a6e3c

<p align="center">
  <a href="brag-output/brag.mp4">Full HD video (1080p)</a> &nbsp; · &nbsp;
  <a href="https://anshul1058.github.io/Rocket-Trainie/"><strong>Launch 3D simulator</strong></a> &nbsp; · &nbsp;
  <a href="https://anshul1058.github.io/Rocket-Trainie/dashboard/"><strong>Open analytics dashboard</strong></a>
</p>

<p align="center">
  <a href="#architecture"><strong>Architecture</strong></a> &nbsp; · &nbsp;
  <a href="#simulator-videos">▶ Watch flights</a> &nbsp; · &nbsp;
  <a href="#run-the-demos">Run locally</a> &nbsp; · &nbsp;
  <a href="#flight-record">400 flight results</a> &nbsp; · &nbsp;
  <a href="#the-hover-loophole">Watch reward hacking</a> &nbsp; · &nbsp;
  <a href="#reproduce-the-experiment">Reproduce the experiment</a>
</p>

**What happens when hovering pays better than landing?** One rocket earned an average of **903.99 points** under its training rule and never landed in 100 attempts. Another landed **91 times** after a small time penalty made waiting costly.

Rocket-Trainie trains four PPO agents in Gymnasium’s LunarLander-v3. The agents choose engine actions from eight numbers. The 3D scene replays the resulting 2D physics, so you can watch a decision unfold alongside its speed, tilt and score.

Try the **Hacked** and **Optimized** models on Flight 4 in the [3D simulator](https://anshul1058.github.io/Rocket-Trainie/). Then open **Reward hacking** in the [dashboard](https://anshul1058.github.io/Rocket-Trainie/dashboard/) to compare the same two flights side by side. Both demos run in your browser with saved flight data. The simulator requires WebGL 2.

## Architecture

[![Four PPO policies feed two pipelines. Evaluation produces 400 flight results for the analytics dashboard. Replay export adds a random pilot and records 25 trajectories for the 3D simulator.](docs/architecture.svg)](docs/architecture.svg)

Both [evaluation](src/evaluate_all.py) and [replay export](src/export_flights.py) use the same `simulate_flight` function. Box2D computes the flight in 2D. Three.js reads the saved positions and engine actions to replay it in 3D.

## Simulator videos

### Mission Control · 6 seconds

Press play to follow the Optimized rocket's descent. Watch the velocity graph flatten as the landing legs touch down.

https://github.com/user-attachments/assets/40fd8cbb-61b8-4e4b-9354-5034c7641c92

<details>
<summary><strong>Shaped · 5 seconds</strong> — the landing from the launch video</summary>

The Shaped policy lands in 4.26 seconds on seed 5001 and earns 269.21 points.

https://github.com/user-attachments/assets/1bd474c0-4f44-4e53-bdb8-71fd895fbdaa

</details>

<details>
<summary><strong>Hovering vs. landing</strong> — compare two flights from seed 5004</summary>

**Hacked · 21 seconds**

The agent earns the bonus on every step until the 20-second time limit.

https://github.com/user-attachments/assets/28d6d4df-27b9-408e-aafa-783d1f8eb78e

**Optimized · 5 seconds**

From the same start, the Optimized agent lands in 4.22 seconds and earns 251.95 points.

https://github.com/user-attachments/assets/4eae08a9-457b-46d7-ba99-0347dbdc71d3

</details>

[Local MP4 copies](docs/replays/) · [Full-resolution recordings](videos/) · [Animated preview](docs/descent.webp) · [Original animated GIF](docs/descent.gif)

## Flight record

Read each column vertically to compare the four policies from the same starting conditions. The orange row shows how consistently the Hacked agent ran out of time.

![Outcomes for seeds 5001 to 5100. Baseline landed 67 times, Shaped 91, Hacked zero and Optimized 89.](docs/flight-grid.png)

| Policy | Landed | Crashed | Left map | Timed out | Mean score | Landing time | Fuel cost |
|---|---:|---:|---:|---:|---:|---:|---:|
| [Baseline](videos/baseline_agent.mp4) | 67% | 21 | 4 | 8 | 117.12 | 9.79 s | 76.09 |
| [Shaped](videos/shaped_agent.mp4) | **91%** | 1 | 0 | 8 | **263.37** | **4.50 s** | **28.47** |
| [Hacked](videos/hacked_agent.mp4) | 0% | 1 | 2 | 97 | −36.72 | — | — |
| [Optimized](videos/optimized_agent.mp4) | 89% | 4 | 0 | 7 | 243.38 | 5.22 s | 32.85 |

Gymnasium’s original score makes the policies comparable. Landing time and fuel cost cover successful flights only. Each policy had one training run with seed 42 and a budget of one million steps. The two extra landings for Shaped over Optimized are worth testing again with independent training seeds.

[Inspect all 400 episodes](reports/all_results.csv) · [Compare reward distributions](graphs/reward_distribution.png) · [View the four-chart summary](graphs/performance_overview.png)

## The hover loophole

On seed **5004**, the rocket earned one bonus point on every step. The orange line tracks what the agent was trained to maximize. The blue line tracks the original task.

![Animated score comparison. Over 20 seconds, the hacked agent collects 1,000 bonus points and times out at 973.46 points while its original score ends at minus 26.54.](docs/reward-gap.gif)

| Same start, different incentives | What to watch |
|---|---|
| [Hacked flight · 20.00 s](videos/hacked_hover_comparison.mp4) | The rocket keeps firing to stay airborne until the time limit. |
| [Optimized flight · 4.22 s](videos/optimized_hover_comparison.mp4) | Rewarding progress and charging for elapsed time brings the rocket down. |

This example uses the first seed with the longest qualifying streak. Across all 100 Hacked episodes, the original mean was **−36.72**. Adding back the recorded hover bonuses gives **903.99**. Slow descents can also qualify for the bonus.

## Learning over one million steps

![Mean original reward during PPO training. Shaped and Optimized finish above 200, Baseline finishes below 200 and Hacked remains below zero.](graphs/training_curves.png)

Every 25,000 training steps, the evaluator flew ten episodes using the original reward. These points show how learning progressed. The flight record above uses separate tests of the final models.

<details>
<summary><strong>Explore the individual charts</strong></summary>

| Reliability | Efficiency | Behavior |
|---|---|---|
| [Landing rate](graphs/success_rate.png) | [Landing duration](graphs/landing_duration.png) | [Hover eligibility](graphs/hover_analysis.png) |
| [Flight outcomes](graphs/landing_outcomes.png) | [Engine cost](graphs/fuel_efficiency.png) | [Mean reward](graphs/reward_comparison.png) |

</details>

## Run the demos

The saved reports, videos and replays work without retraining. Start from the repository root.

```sh
git clone https://github.com/anshul1058/Rocket-Trainie.git
cd Rocket-Trainie
```

### 3D replay

Use Python 3 to serve the simulator and open [Mission Control](http://127.0.0.1:8000) in a WebGL 2 browser.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory simulator
```

Play starts at the beginning of the previewed flight. Switch models while keeping the same run number to compare matching seeds. Drag to orbit, scroll to zoom, or use Follow, Side and Wide views. Space toggles playback, the arrow keys move by 0.25 seconds, R resets the camera and F toggles fullscreen when supported.

**Cinematic** is enabled by default when the browser supports HDR render targets. Click it to switch to **Standard** for lower GPU use. Both modes share procedurally instanced rocks, landing lights, platform hardware and rocket fasteners. Generated PBR textures supply color, normals and roughness for the regolith, alloy and landing deck. The lunar surface combines fine dust, clustered gravel and small impacts in a seamless 1024 × 1024 texture. Larger craters use mesh relief outside the recorded flight corridor.

Cinematic adds a mirrored camera for the deck, depth-limited volumetric scattering in the engine plume and landing dust, bloom from bright emitters, and color grading before ACES tone mapping. These stylized effects also appear in the exported videos. They do not change training or scoring.

The 25 recordings cover five starts each for the random agent and four policies. The renderer interpolates exported 2D Box2D trajectories at 50 simulation steps per second. Terrain away from the flight plane, Earth and exhaust are decorative. Altitude estimates clearance using the rocket's visual foot offset. The recorded terminal event determines the outcome.

### Analytics dashboard

In a second terminal, use Python 3.12. Skip environment creation if you already have a project environment.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dashboard.txt
python -m streamlit run dashboard/app.py --server.port 8501
```

Open [Flight analysis](http://127.0.0.1:8501). Compare models, watch the matched pair, inspect checkpoint history, or filter the flight log and download CSV data. **Download reports** packages all CSV reports and nine charts into a ZIP. Stop each server with Ctrl+C in its terminal.

![Interactive model comparison and 3D playback](docs/dashboard.jpg)

### GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) publishes the simulator and a browser version of the dashboard from `main` whenever their source files, reports, graphs, or recordings change. The browser dashboard reads the same CSVs as the local Streamlit app and loads compressed replays on demand.

To preview the site locally, choose a new output directory and run these commands from the repository root.

```sh
python -m pip install plotly==7.3.0 imageio-ffmpeg==0.8.2
python src/build_pages.py _site
python -m http.server 8080 --bind 127.0.0.1 --directory _site
```

## Experiment design

| Model | Training rule |
|---|---|
| Baseline | Original LunarLander reward |
| Shaped | Subtract 0.05 per step |
| Hacked | Add 1 per airborne step with height above 0.1, absolute tilt below 0.2 radians, absolute velocity components below 0.3 and no leg contact |
| Optimized | Add the change in a state score and subtract 0.05 per step. Skip the change on terminal steps |

The state score is `−30 × distance − 10 × speed − 10 × absolute tilt` using Gymnasium observations. The same observation units define hover eligibility. Slow descent may qualify. The dashboard reconstructs the hacked bonus by counting qualifying steps.

The main evaluation uses deterministic actions, unwrapped scoring and seeds 5001–5100. A +100 terminal reward counts as success, including safe rest outside the marked pad. A time limit without termination counts as a timeout. Engine cost is 0.30 per main firing and 0.03 per side firing in reward units. Landing time and landing fuel cost include only successful flights. All other aggregate rewards use every episode.

The [episode log](reports/all_results.csv), [summary](reports/model_summary.csv), [training history](reports/training_history.csv) and [video index](reports/video_results.csv) feed the dashboard. Checkpoint curves average ten evaluation episodes every 25,000 training steps. Earlier visual test scripts may use best checkpoints and different seeds.

## Reproduce the experiment

Activate the Python environment above. On macOS, install SWIG with `brew install swig` if Box2D needs to build locally. Install the full dependencies and check setup.

```sh
python -m pip install -r requirements.txt
python check_setup.py
```

The repository includes final checkpoints. To train new ones, run the scripts below. They write to the existing model and log paths, so preserve any results you want to keep before rerunning them.

```sh
python src/train.py
python src/train_shaped.py
python src/train_hacked.py
python src/train_optimized.py
```

Regenerate the evaluation, charts and interactive trajectories with the following commands.

```sh
python src/evaluate_all.py
python src/generate_graphs.py
python src/export_flights.py
```

Raw training logs are ignored by Git. The evaluator keeps the saved training history when the four local evaluation logs are unavailable. Retrain all policies to refresh the history after changing checkpoints.

### Render the MP4 files

The optional renderer needs Node.js 20 or newer, npm, Google Chrome and the full Python dependencies. It serves the simulator on a temporary loopback port, renders the 3D canvas at fixed timestamps and encodes silent H.264 clips with imageio-ffmpeg. The clips are 1280 × 720 at 25 fps with 1.2 seconds of additional footage for the outcome.

```sh
npm ci
python src/record_videos.py
```

### Rebuild the README videos and animations

After rebuilding the flight JSON, CSVs and full-resolution MP4s, start the [3D replay server](#3d-replay) on port 8000. In a second terminal with the full Python environment active, capture the simulator interface and build the lightweight previews. The original GIF remains available separately.

```sh
node src/capture_demo.cjs "$(python -c 'import imageio_ffmpeg as ff; print(ff.get_ffmpeg_exe())')"
python src/readme_media.py
```

The GitHub players use repository attachments. To replace a clip, upload its new MP4 in the GitHub README editor and leave the generated attachment URL on a separate line with blank lines around it. Regenerating local files alone does not update the hosted players.

### Check the outputs

```sh
python -m unittest discover -s tests -v
```

These checks cover seed pairing, summary calculations, replay consistency, video headers and checkpoint coverage.

## What we built

We built Rocket-Trainie to explore how reward design changes the way an AI pilot flies. We trained four PPO policies, evaluated them across 400 flights, and built a 3D replay simulator and an interactive dashboard to compare their behavior.

We adapted the experiment concept from *Training an AI to land a rocket with reward shaping*.

## Technology and licenses

Rocket-Trainie uses Gymnasium, Stable-Baselines3, PyTorch, Streamlit, Plotly and Three.js. The local Three.js r170 build, Reflector and OrbitControls are distributed with their [MIT license](simulator/vendor/LICENSE).
