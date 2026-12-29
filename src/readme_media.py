"""Render the README animations from recorded video, telemetry and the evaluation CSV."""
import csv
import json
import subprocess
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory

import imageio_ffmpeg as ff
import matplotlib
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
FONTS = Path(matplotlib.get_data_path()) / "fonts/ttf"
BG, WHITE, MUTED, LINE = "#080f19", "#f3f7fc", "#a4b6ca", "#283847"
ICE, ORANGE, GREEN, RED = "#70deff", "#ffa348", "#5fe1b0", "#ff7975"


@lru_cache(None)
def font(size, face):
    name = {"mono":"Mono", "bold":"-Bold", "plain":""}[face]
    return ImageFont.truetype(str(FONTS / f"DejaVuSans{name}.ttf"), size)


def text(draw, xy, line, size=15, color=WHITE, face="mono", anchor="lt"):
    draw.text(xy, line, fill=color, font=font(size, face), anchor=anchor)


def flight(model, number):
    return json.loads((ROOT/f"simulator/data/{model}/flight_{number}.json").read_text())


def encode(name, frames, fps):
    # A shared palette avoids flashing colors. Hold the last frame to read the result.
    with TemporaryDirectory() as tmp:
        for i, frame in enumerate(frames):
            frame.save(Path(tmp)/f"{i:03}.png", compress_level=1)
        subprocess.run([ff.get_ffmpeg_exe(), "-loglevel","error","-y","-framerate",str(fps),
            "-i",str(Path(tmp)/"%03d.png"),"-filter_complex",
            "split[a][b];[a]palettegen=max_colors=160:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle",
            "-loop","0","-final_delay","170",str(DOCS/name)],check=True)


def hero():
    data = flight("shaped",1)
    video = ff.read_frames(str(ROOT/"videos/shaped_agent.mp4"),output_params=["-vf","fps=10,scale=640:360"])
    next(video)
    for i, pixels in enumerate(video):
        t = min(data["duration"],i/10)
        f = data["frames"][round(t*data["fps"])]
        frame = Image.new("RGB",(960,360),BG)
        frame.paste(Image.frombytes("RGB",(640,360),pixels),(320,0))
        d = ImageDraw.Draw(frame)
        d.polygon([(26,44),(37,20),(48,44),(37,38)],fill=ORANGE)
        text(d,(60,27),"RT–01   /   FLIGHT LOG",14,ORANGE)
        text(d,(24,73),"ROCKET",48,WHITE,"bold")
        text(d,(24,123),"TRAINIE",48,ICE,"bold")
        text(d,(28,188),"SHAPED PPO    /    SEED 5001",14,MUTED)
        d.line((28,226,292,226),LINE,2)
        d.line((28,226,28+264*t/data["duration"],226),ICE,3)
        text(d,(28,246),f"T+ {t:05.2f} s",17)
        status = "LANDED" if t==data["duration"] else "CONTACT" if f["left_contact"] or f["right_contact"] else "IN FLIGHT"
        text(d,(292,246),status,16,GREEN if status=="LANDED" else ORANGE,anchor="rt")
        text(d,(28,299),"SCORE",13,MUTED)
        text(d,(28,319),f'{f["total_reward"]:+.2f}',20)
        text(d,(174,299),"VERTICAL SPEED",13,MUTED)
        text(d,(174,319),f'{f["vy"]:+.2f} m/s',20)
        yield frame
        if t==data["duration"]:
            break
    video.close()


def score():
    data = flight("hacked",4)
    rows = data["frames"]
    bonus = 0
    series = [[],[]]
    for f in rows:
        if f["frame"] and f["hovering"]:
            bonus += 1
        for k,value in enumerate((f["total_reward"]+bonus,f["total_reward"])):
            series[k].append((54+f["time"]*31,287-value*.192))
    for end in range(0,len(rows),20):
        frame = Image.new("RGB",(960,376),BG)
        d = ImageDraw.Draw(frame)
        text(d,(28,22),"02   /   REWARD HACKING     •     SEED 5004",14,ORANGE)
        text(d,(28,51),"One flight, two scores",25,WHITE,"bold")
        text(d,(930,30),f'T+ {rows[end]["time"]:05.2f} s',18,WHITE,anchor="rt")
        for v in range(0,1001,250):
            y = 287-v*.192
            d.line((54,y,674,y),LINE)
            text(d,(46,y),str(v),13,MUTED,anchor="rm")
        for t in range(0,21,5):
            text(d,(54+31*t,325),f"{t}s",14,MUTED,anchor="mt")
        for i,(points,color,label) in enumerate(zip(series,[ORANGE,ICE],["WITH HOVER BONUS","ORIGINAL REWARD"])):
            if end:
                d.line(points[:end+1],color,3)
            x,y = points[end]
            d.ellipse((x-5,y-5,x+5,y+5),fill=color)
            text(d,(722,108+i*86),label,15,color)
            text(d,(722,132+i*86),f"{(287-y)/.192:+.2f}",28,WHITE,"bold")
        text(d,(722,293),"TIMEOUT" if end==1000 else "AIRBORNE",17,ORANGE)
        yield frame


def outcomes():
    with (ROOT/"reports/all_results.csv").open() as src:
        rows = list(csv.DictReader(src))
    image = Image.new("RGB",(1920,646),BG)
    draw = ImageDraw.Draw(image)
    text(draw,(52,42),"01   /   FLIGHT OUTCOMES",28,ORANGE)
    text(draw,(52,102),"100 starting seeds, four policies",48,WHITE,"bold")
    colors = {"SUCCESS": GREEN,"CRASH": RED,"OUT_OF_BOUNDS": "#b398ff","TIMEOUT":ORANGE}
    for i,name in enumerate(("Baseline","Shaped","Hacked","Optimized")):
        group = sorted((r for r in rows if r["model"]==name),key=lambda r:int(r["seed"]))
        y = 232+76*i
        text(draw,(52,y),name,33,WHITE,"bold","lm")
        for j,row in enumerate(group):
            x = 300+j*14
            draw.rounded_rectangle((x,y-21,x+9,y+21),4,fill=colors[row["result"]])
        count = sum(row["result"]=="SUCCESS" for row in group)
        text(draw,(1864,y),f"{count}%",38,WHITE,"bold","rm")
    text(draw,(300,505),"5001",26,MUTED)
    text(draw,(1695,505),"5100",26,MUTED,anchor="rt")
    for x,name,color in zip([300,595,900,1360],["Landed","Crashed","Out of bounds","Timed out"],colors.values()):
        draw.ellipse((x,568,x+26,594),fill=color)
        text(draw,(x+43,566),name,30,WHITE,"plain")
    image.save(DOCS/"flight-grid.png")


def previews():
    # Use the original frames rather than recompressing the dithered GIF.
    frames = list(hero())
    frames[0].save(DOCS/"descent.webp",save_all=True,append_images=frames[1:],
                   duration=[100]*(len(frames)-1)+[1700],loop=0,quality=52,method=5)
    dest = DOCS/"replays"
    dest.mkdir(exist_ok=True)
    for name,source,poster in [
        ("shaped","shaped_agent",None),
        ("hacked","hacked_hover_comparison",12),
        ("optimized","optimized_hover_comparison",3.8),
    ]:
        ffmpeg = [ff.get_ffmpeg_exe(),"-loglevel","error","-y"]
        subprocess.run([*ffmpeg,"-i",str(ROOT/"videos"/f"{source}.mp4"),
                        "-vf","scale=960:540","-an","-c:v","libx264","-crf","27",
                        "-pix_fmt","yuv420p","-movflags","+faststart",str(dest/f"{name}.mp4")],check=True)
        if poster is not None:
            subprocess.run([*ffmpeg,"-ss",str(poster),"-i",str(dest/f"{name}.mp4"),
                            "-frames:v","1","-vf","scale=480:270","-q:v","5",
                            str(dest/f"{name}.jpg")],check=True)


if __name__ == "__main__":
    previews()
    encode("reward-gap.gif",score(),10)
    outcomes()
