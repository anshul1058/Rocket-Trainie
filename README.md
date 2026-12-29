# Rocket-Trainie

How do you teach a rocket to land when it can earn more points by hovering? This project trains four PPO policies on Gymnasium's LunarLander-v3, compares their behavior on the same 100 starting seeds, and replays their flights in a Three.js lunar scene.

![Rocket-Trainie flight replay with altitude, velocity and engine telemetry](docs/simulator.jpg)

## What happened

The time penalty alone produced the highest observed landing rate and average score. The policy that earned a point for every stable airborne step **never landed in 100 attempts**. Its mean reward including the reconstructed bonus was **903.99**, while Gymnasium awarded **−36.72**.

| Final policy | Landed | Crashed | Out of bounds | Timed out | Mean reward | Landing time | Landing fuel cost |
|---|---:|---:|---:|---:|---:|---:|---:|
| Baseline | 67% | 21 | 4 | 8 | 117.12 | 9.79 s | 76.09 |
| Shaped | 91% | 1 | 0 | 8 | 263.37 | 4.50 s | 28.47 |
| Hacked | 0% | 1 | 2 | 97 | −36.72 | N/A | N/A |
| Optimized | 89% | 4 | 0 | 7 | 243.38 | 5.22 s | 32.85 |

Each policy has one training run with seed 42 and a budget of one million steps. These results describe the saved final checkpoints. The two-point gap between Shaped and Optimized needs more independent training runs before drawing a general conclusion.

### Watch the loophole

In a selected example from seed 5004, the [Hacked flight](videos/hacked_hover_comparison.mp4) qualified for the bonus on all 1,000 steps and timed out after 20 seconds. The [Optimized flight](videos/optimized_hover_comparison.mp4) landed in 4.22 seconds from the same starting conditions. The example uses the first longest qualifying streak in the test set.

## Run the demos

Run commands from the repository root. The saved reports, videos and replays work without retraining.

### 3D replay

Use Python 3 to serve the simulator and open [Mission Control](http://127.0.0.1:8000) in a WebGL 2 browser.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory simulator
```

Play starts at the beginning of the previewed flight. Switch models while keeping the same run number to compare matching seeds. Drag to orbit, scroll to zoom, or use Follow, Side and Wide views. Space toggles playback, the arrow keys move by 0.25 seconds, R resets the camera and F toggles fullscreen when supported.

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

![Evaluation summary](graphs/performance_overview.png)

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

### Check the outputs

```sh
python -m unittest discover -s tests -v
```

These checks cover seed pairing, summary calculations, replay consistency, video headers and checkpoint coverage.

## Credits

Project concept adapted from Hari (@harixganesh), *Training an AI to land a rocket with reward shaping*. Built with Gymnasium, Stable-Baselines3, PyTorch, Streamlit, Plotly and Three.js. The local Three.js r170 build and OrbitControls are distributed with their [MIT license](simulator/vendor/LICENSE).
