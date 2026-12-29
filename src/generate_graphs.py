"""Create shareable PNG reports from saved evaluation data."""
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/"graphs"
OUT.mkdir(exist_ok=True)
summary = pd.read_csv(ROOT/"reports/model_summary.csv").set_index("model")
episodes = pd.read_csv(ROOT/"reports/all_results.csv")
history = pd.read_csv(ROOT/"reports/training_history.csv")
colors = ["#63c7ff", "#bb9aff", "#ff836e", "#51e7bd"]
plt.rcParams.update({"figure.facecolor":"#070e18","axes.facecolor":"#070e18",
    "axes.edgecolor":"#27364b","text.color":"#edf4ff","axes.labelcolor":"#b3c2d7",
    "xtick.color":"#cbd9ee","ytick.color":"#a8b8cc","font.size":12,
    "axes.spines.top":False, "axes.spines.right":False, "axes.spines.left":False,
    "axes.grid":True,"axes.grid.axis":"y","grid.color":"#203049","axes.axisbelow":True,
    "axes.titlepad":18,"axes.titleweight":"bold","axes.titlelocation":"left"})

def save(fig, name):
    fig.savefig(OUT/f"{name}.png", dpi=160, bbox_inches="tight", pad_inches=.32)
    plt.close(fig)


metrics = [
    ("success_rate","Successful landings","%","success_rate"),
    ("average_reward","Mean original reward","","reward_comparison"),
    ("landing_fuel","Engine cost on successful landings","","fuel_efficiency"),
    ("landing_time","Time to a successful landing"," s","landing_duration"),
    ("average_hover","Mean share of steps qualifying for the hover bonus","%","hover_analysis"),
]


def bars(ax, metric, title, unit, filename):
    values = summary[metric]
    patches = ax.bar(values.index,values.fillna(0),width=.57,color=colors)
    labels = ["N/A" if pd.isna(v) else f"{v:g}{unit}" for v in values]
    ax.bar_label(patches,labels,padding=6)
    ax.set_title(title)
    ax.margins(y=.22)
    ax.axhline(0,color="#56687e",lw=.8)


for metric in metrics:
    fig, ax = plt.subplots(figsize=(10,5))
    bars(ax,*metric)
    save(fig,metric[-1])

fig, axes = plt.subplots(2,2,figsize=(14,8),layout="constrained")
fig.suptitle("ROCKET-TRAINIE   /   100 matched runs per model",fontsize=19)
for ax, metric in zip(axes.flat,metrics):
    bars(ax,*metric)
fig.supxlabel("N/A means no successful landings. Engine cost uses the simulator’s reward units.",fontsize=11)
save(fig,"performance_overview")

fig, ax = plt.subplots(figsize=(10,5))
boxes = ax.boxplot([episodes[episodes.model==name].reward for name in summary.index],
                   tick_labels=summary.index, patch_artist=True,
                   medianprops={"color":"white","linewidth":2},flierprops={"markeredgecolor":"#92a6c2"})
for box,color in zip(boxes["boxes"],colors):
    box.set_facecolor(color)
    box.set_alpha(.7)
for line in boxes["caps"]+boxes["whiskers"]:
    line.set_color("#a8b8cc")
ax.axhline(200,ls="--",color="#ffd188",label="200-point target")
ax.legend(frameon=False,loc="lower right")
ax.set_title("Original episode reward distribution")
save(fig,"reward_distribution")

fig, ax = plt.subplots(figsize=(11,5))
bottom = 0
for column,color in zip(["successes","crashes","out_of_bounds","timeouts"],
                        ["#51e7bd","#ff836e","#bb9aff","#ffd188"]):
    ax.bar(summary.index,summary[column],bottom=bottom,label=column.replace("_"," ").title(),color=color,width=.56)
    bottom += summary[column]
ax.set_title("Outcomes across paired test flights")
ax.set_ylabel("Episodes")
ax.legend(ncol=4,frameon=False,loc="upper center",bbox_to_anchor=(.5,-.12))
save(fig,"landing_outcomes")

fig, ax = plt.subplots(figsize=(12,6))
for model,color in zip(summary.index,colors):
    d = history[history.model==model]
    ax.plot(d.step/1000,d["mean"],label=model,color=color,lw=2)
ax.set(xlabel="Training steps (thousands)",ylabel="Mean original reward")
ax.set_title("Training history  /  10 evaluation flights per checkpoint")
ax.legend(frameon=False,ncol=4,loc="lower right")
save(fig,"training_curves")
