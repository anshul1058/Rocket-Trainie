"""Export the replay viewer and report dashboard to a new static directory."""
import csv
import json
from pathlib import Path
import shutil
import subprocess
import sys
from zipfile import ZIP_DEFLATED, ZipFile

import imageio_ffmpeg
from plotly.offline import get_plotlyjs

ROOT = Path(__file__).resolve().parents[1]


def parse(value):
    if not value:
        return None
    try:
        return int(value) if value.isdigit() else float(value)
    except ValueError:
        return value


def build(site):
    site.mkdir()
    sim = ROOT / "simulator"
    for pattern in ("index.html", "css/*.css", "js/*.js", "vendor/*.js",
                    "vendor/LICENSE", "data/**/*.json", "assets/**/*"):
        for file in sim.glob(pattern):
            if file.is_file() and not file.name.startswith("."):
                target = site / file.relative_to(sim)
                target.parent.mkdir(exist_ok=True, parents=True)
                shutil.copyfile(file, target)

    index = site / "index.html"
    slot = '<div class="pickers">'
    link = '<a href="dashboard/" style="pointer-events:auto;color:#ffab73;font-size:12px">Dashboard</a>'
    index.write_text(index.read_text().replace(slot, slot + link, 1))

    web = site / "dashboard"
    shutil.copytree(ROOT / "dashboard/web", web)
    (web / "plotly.js").write_text(get_plotlyjs())
    data = {}
    with ZipFile(web / "rocket-trainie.zip", "w", ZIP_DEFLATED) as archive:
        for name in ("all_results", "training_history", "model_summary", "video_results"):
            file = ROOT / "reports" / (name + ".csv")
            with file.open(newline="") as stream:
                data[name] = [{k: parse(v) for k, v in row.items()}
                              for row in csv.DictReader(stream)]
            archive.write(file, file.relative_to(ROOT))
        for file in (ROOT / "graphs").glob("*.png"):
            archive.write(file, file.relative_to(ROOT))
    (web / "reports.json").write_text(json.dumps(data, allow_nan=False))

    for clip in data["video_results"]:
        name = clip["filename"]
        if Path(name).name != name or not name.endswith(".mp4"):
            raise ValueError(name)
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-loglevel", "error",
                        "-i", ROOT / "videos" / name, "-vf", "scale=960:-2",
                        "-an", "-c:v", "libx264", "-crf", "27", "-pix_fmt",
                        "yuv420p", "-movflags", "+faststart", web / name], check=True)


if __name__ == "__main__":
    build(Path(sys.argv[1]))
