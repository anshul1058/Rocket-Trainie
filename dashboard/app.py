"""Local experiment dashboard. Reads published reports, never loads a model."""
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile, ZIP_DEFLATED
import pandas as pd
import plotly.express as px
import streamlit as st

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT/"reports"
COLORS = {"Baseline":"#63c7ff","Shaped":"#bb9aff","Hacked":"#ff836e","Optimized":"#51e7bd"}
st.set_page_config(page_title="Rocket-Trainie · Flight analysis", page_icon="🚀", layout="wide")
st.markdown("""<style>
.block-container {max-width:1360px;padding:2.8rem 3vw 3rem}
[data-testid="stHeader"] {background:transparent}
[data-testid="stMetric"] {background:linear-gradient(115deg,#112234,#0c1724);
 border:1px solid #24354a;border-radius:12px;padding:12px 18px}
[data-testid="stMetricValue"] {font-variant-numeric:tabular-nums;animation:rise .35s ease-out}
@keyframes rise {from{transform:translateY(4px);opacity:.2}to{transform:none;opacity:1}}
.eyebrow {color:#ff9951;font:600 12px monospace;letter-spacing:2px}
h1 {letter-spacing:-1.3px}
video {border-radius:10px}
</style>""",unsafe_allow_html=True)

summary = pd.read_csv(REPORT/"model_summary.csv").set_index("model")
runs = pd.read_csv(REPORT/"all_results.csv")
history = pd.read_csv(REPORT/"training_history.csv")
clips = pd.read_csv(REPORT/"video_results.csv")
models = list(summary.index)
leader = summary.average_reward.idxmax()


def chart(fig,height=330):
    fig.update_layout(margin=dict(l=62,t=26,b=70,r=24), height=height,
        paper_bgcolor="rgba(0,0,0,0)",plot_bgcolor="rgba(0,0,0,0)",
        font=dict(color="#ced9e9"),legend=dict(orientation="h",title=None,y=-.30),
        hoverlabel=dict(bgcolor="#15243b"),transition_duration=280)
    fig.update_yaxes(gridcolor="#243449", zerolinecolor="#536277")
    fig.update_xaxes(showgrid=False)
    st.plotly_chart(fig,theme=None,width="stretch",config={"displaylogo":False})


def video(row):
    st.video(str(ROOT/"videos"/row.filename))
    st.caption(f"{row.model}  ·  Seed {row.seed}  ·  {row.result.replace('_',' ').title()}  ·  "
               f"{row.duration:.2f} s  ·  {row.reward:+.2f} points")


def download():
    buffer = BytesIO()
    with ZipFile(buffer,"w",ZIP_DEFLATED) as archive:
        for file in [*REPORT.glob("*.csv"),*(ROOT/"graphs").glob("*.png")]:
            archive.write(file,file.relative_to(ROOT))
    return buffer.getvalue()


st.markdown('<div class="eyebrow">▲ ROCKET-TRAINIE &nbsp; / &nbsp; MISSION CONTROL</div>',unsafe_allow_html=True)
heading, export = st.columns([4,1], vertical_alignment="center")
heading.title("Flight analysis")
export.download_button("Download reports",download(),"rocket-trainie.zip","application/zip",width="stretch")
st.caption(f"LunarLander-v3   /   PPO   /   {len(runs)} test flights   /   {runs.seed.nunique()} matching seeds per model")
view = st.segmented_control("Analysis",["Overview","Reward hacking","Training","Flight log"],
                            default="Overview",label_visibility="collapsed") or "Overview"

if view == "Overview":
    left,right = st.columns([3,1],vertical_alignment="center")
    left.markdown(f"**{leader}** had the highest mean reward in this evaluation. "
                  f"It landed successfully on **{summary.loc[leader,'success_rate']:g}%** of flights.")
    selected = right.selectbox("Inspect model",models,index=models.index(leader),label_visibility="collapsed")
    row = summary.loc[selected]
    metrics = st.columns(4)
    for col,label,value in zip(metrics,["Landing rate","Mean reward","Landing time","Landing fuel cost"],
        [f"{row.success_rate:g}%",f"{row.average_reward:.2f}",
         f"{row.landing_time:.2f} s" if row.successes else "N/A",
         f"{row.landing_fuel:.2f}" if row.successes else "N/A"]):
        col.metric(label,value)
    left,right = st.columns([1.05,1],gap="large")
    with left:
        st.subheader("Model comparison")
        fields = {"Landing rate (%)":"success_rate","Mean reward":"average_reward",
                  "Landing time (s)":"landing_time","Landing fuel cost":"landing_fuel",
                  "Hover bonus eligibility (%)":"average_hover"}
        measure = st.selectbox("Measure",fields,label_visibility="collapsed")
        col = fields[measure]
        values = summary.reset_index()
        fig = px.bar(values,x="model",y=col,color="model",color_discrete_map=COLORS,
                     labels={"model":"Model",col:measure},text_auto=".2f")
        fig.update_traces(width=.55,textposition="outside",cliponaxis=False)
        fig.update_layout(showlegend=False)
        fig.update_xaxes(title=None)
        fig.update_yaxes(title=None)
        if col in ("average_hover","success_rate"):
            fig.update_yaxes(range=[0,115])
        for name in summary.index[summary[col].isna()]:
            fig.add_annotation(x=name,y=0,text="N/A",showarrow=False,yshift=10)
        chart(fig,280)
    with right:
        st.subheader(f"{selected} replay")
        video(clips[clips.filename==selected.lower()+"_agent.mp4"].iloc[0])
    st.caption("Landing time and fuel cost include successful flights only. Fuel cost uses engine penalties. "
               "N/A means zero successes. All scores use the original environment reward.")
    st.subheader("Outcomes by policy")
    table = summary[["successes","crashes","out_of_bounds","timeouts","average_reward","reward_std"]].copy()
    table.columns=["Landed","Crashed","Out of bounds","Timed out","Mean reward","Reward SD"]
    st.dataframe(table,width="stretch")
    st.caption("One trained checkpoint per policy. The results describe these runs and do not establish a universal ranking.")
elif view == "Reward hacking":
    st.subheader("How hovering earned more points than landing")
    hacked = runs[runs.model=="Hacked"]
    original = hacked.reward.mean()
    bonus = hacked.hover_frames.mean()
    st.write("The hacked policy earned one extra point per qualifying airborne step. "
             "The bonus kept accumulating while the rocket stayed upright and slow.")
    for col,label,value in zip(st.columns(4),["Original mean","Mean bonus","With bonus","Timeouts"],
        [f"{original:.2f}",f"+{bonus:.2f}",f"{original+bonus:.2f}",f"{(hacked.result=='TIMEOUT').sum()} / {len(hacked)}"]):
        col.metric(label,value)
    pair = clips[clips.filename.str.contains("hover_comparison")]
    st.markdown(f"#### Same starting conditions · seed {pair.seed.iloc[0]}")
    for col,(_,row) in zip(st.columns(2),pair.iterrows()):
        with col:
            video(row)
    st.caption("Selected example with the longest qualifying streak. The optimized policy rewards change in position, "
               "speed and tilt, and charges 0.05 per step. The original score excludes all custom rewards.")
    chart(px.scatter(runs,x="hover_percentage",y="reward",color="model",color_discrete_map=COLORS,
          hover_data=["seed","result"],labels={"hover_percentage":"Steps qualifying for the bonus (%)","reward":"Original reward"}))
elif view == "Training":
    st.subheader("Evaluation during training")
    chosen = st.multiselect("Policies",models,default=models)
    if chosen:
        fig = px.line(history[history.model.isin(chosen)],x="step",y="mean",color="model",
                      labels={"step":"Training steps","mean":"Mean original reward"},color_discrete_map=COLORS)
        fig.add_hline(y=200,line_dash="dot",line_color="#ffc371",annotation_text="200 target")
        chart(fig,420)
    st.caption("Each checkpoint uses ten evaluation episodes. The Overview uses 100 matched flights per final model.")
    st.subheader("Final policy reward distribution")
    chart(px.box(runs,x="model",y="reward",color="model",color_discrete_map=COLORS,
                 labels={"model":"Policy","reward":"Original reward"},hover_data=["seed"]))
else:
    st.subheader("Flight log")
    a,b,c = st.columns(3)
    policy = a.selectbox("Model",["All"]+models)
    outcome = b.selectbox("Outcome",["All"]+sorted(runs.result.unique()))
    seed = c.selectbox("Seed",["All"]+list(map(str,sorted(runs.seed.unique()))))
    filtered = runs.copy()
    for field,value in [("model",policy),("result",outcome),("seed",seed)]:
        if value!="All":
            filtered=filtered[filtered[field].astype(str)==value]
    st.caption(f"{len(filtered)} matching episodes")
    st.dataframe(filtered,hide_index=True,width="stretch")
    st.download_button("Download filtered CSV", filtered.to_csv(index=False),"flights.csv","text/csv")
    st.subheader("Replay library")
    choice = st.selectbox("Recording",list(clips.index),format_func=lambda i:
        f"{clips.loc[i,'model']} · Seed {clips.loc[i,'seed']} · {clips.loc[i,'result']}")
    video(clips.loc[choice])
