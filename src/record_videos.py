"""Render one shared seed and a matched hover example in the 3D simulator."""
import json
import subprocess
import threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from tempfile import TemporaryDirectory
from pathlib import Path

import imageio_ffmpeg
import pandas as pd
from export_flights import BASE_DIR, MODELS, PPO, START_SEED, simulate_flight


def record():
    reports = BASE_DIR / "reports"
    videos = BASE_DIR / "videos"
    videos.mkdir(exist_ok=True)
    df = pd.read_csv(reports/"all_results.csv")
    hacked = df[df.model == "Hacked"]
    seed = int(hacked.loc[hacked.longest_hover.idxmax(), "seed"])
    jobs = [(name, START_SEED, "agent") for name in MODELS]
    jobs.extend((name, seed, "hover_comparison") for name in ("hacked", "optimized"))
    rows = []
    handler = partial(SimpleHTTPRequestHandler, directory=str(BASE_DIR/"simulator"))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, TemporaryDirectory() as tmp:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        for name, source, tag in jobs:
            path = MODELS[name]
            model = PPO.load(path, device="cpu") if path else None
            data = simulate_flight(name, model, source, source-START_SEED+1)
            filename = f"{name}_{tag}.mp4"
            payload = Path(tmp)/(filename+".json")
            payload.write_text(json.dumps(data))
            rows.append(dict(model=name.title(), seed=source, result=data["result"],
                             reward=data["total_reward"], duration=data["duration"],filename=filename))
        subprocess.run(["node", str(BASE_DIR/"src/render.cjs"), str(server.server_port),
                        imageio_ffmpeg.get_ffmpeg_exe(), tmp, str(videos)], check=True)
        server.shutdown()
    pd.DataFrame(rows).to_csv(reports/"video_results.csv", index=False)


if __name__ == "__main__":
    record()
