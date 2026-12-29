const $ = selector => document.querySelector(selector);
const main = $('main');
const colors = ['#63c7ff','#bb9aff','#ff836e','#51e7bd'];
const fixed = n => n == null ? 'N/A' : n.toFixed(2);
const metrics = entries => '<div class="metrics">' + Object.entries(entries)
  .map(([key,value]) => `<article>${key}<b>${value}</b></article>`).join('') + '</div>';
const options = values => values.map(v => `<option>${v}</option>`).join('');
const video = v => `<video controls playsinline preload="metadata" src="${v.filename}"></video>
  <small>${v.model} · Seed ${v.seed} · ${v.result.replaceAll('_',' ')} · ${fixed(v.duration)} s · ${fixed(v.reward)} points</small>`;

function table(rows, fields) {
  const headers = Object.values(fields).map(label => `<th>${label}</th>`).join('');
  const body = rows.map(row => '<tr>' + Object.keys(fields)
    .map(field => `<td>${row[field] ?? 'N/A'}</td>`).join('') + '</tr>').join('');
  return `<div class="scroll"><table><thead><tr>${headers}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function plot(id, traces, x, y, layout={}) {
  Plotly.react(id, traces, {
    height:360, margin:{l:60,t:28,b:55,r:20}, paper_bgcolor:'transparent', plot_bgcolor:'transparent',
    font:{color:'#ced9e9'}, legend:{orientation:'h',y:-.28},
    xaxis:{title:{text:x},showgrid:false,automargin:true},
    yaxis:{title:{text:y},gridcolor:'#243449',zerolinecolor:'#536277',automargin:true},
    ...layout
  }, {displaylogo:false,responsive:true,displayModeBar:false});
}

function start({model_summary:summary,all_results:runs,training_history:history,video_results:clips}) {
  const models = summary.map(r => r.model);
  const leader = summary.reduce((a,b) => a.average_reward > b.average_reward ? a : b);
  $('#subtitle').textContent = `LunarLander-v3  /  PPO  /  ${runs.length} test flights  /  ${new Set(runs.map(r=>r.seed)).size} matching seeds per model`;

  function overview() {
    const measures = {'Landing rate (%)':'success_rate','Mean reward':'average_reward',
      'Landing time (s)':'landing_time','Landing fuel cost':'landing_fuel','Hover bonus eligibility (%)':'average_hover'};
    main.innerHTML = `<div class="row"><span><b>${leader.model}</b> had the highest mean reward. It landed successfully on <b>${leader.success_rate}%</b> of flights.</span>
      <select id="policy" aria-label="Inspect model">${options(models)}</select></div>
      <div id="stats"></div><div class="columns"><section><h2>Model comparison</h2>
      <select id="measure" aria-label="Measure">${options(Object.keys(measures))}</select><div id="bars"></div></section>
      <section id="replay"></section></div>
      <small>Landing time and fuel cost include successful flights only. Fuel cost uses engine penalties. N/A means zero successes. Scores use the original environment reward.</small>
      <h2>Outcomes by policy</h2>${table(summary,{model:'Model',successes:'Landed',crashes:'Crashed',out_of_bounds:'Out of bounds',timeouts:'Timed out',average_reward:'Mean reward',reward_std:'Reward SD'})}
      <small>Each policy used a single trained checkpoint. Results describe these runs only.</small>`;
    const policy = $('#policy');
    policy.value = leader.model;
    policy.onchange = () => {
      const r = summary[policy.selectedIndex];
      $('#stats').innerHTML = metrics({'Landing rate':r.success_rate+'%','Mean reward':fixed(r.average_reward),
        'Landing time':r.successes ? fixed(r.landing_time)+' s':'N/A','Landing fuel cost':fixed(r.landing_fuel)});
      $('#replay').innerHTML = `<h2>${r.model} replay</h2>` + video(clips.find(c=>c.filename===r.model.toLowerCase()+'_agent.mp4'));
    };
    policy.onchange();
    const measure = $('#measure');
    measure.onchange = () => {
      const values = summary.map(r=>r[measures[measure.value]]);
      plot('bars',[{type:'bar',x:models,y:values.map(v=>v??0),marker:{color:colors},width:.55,
        text:values.map(fixed),textposition:'outside',cliponaxis:false,hovertemplate:'%{x} · %{text}<extra></extra>'}],
        '', '', {height:300,yaxis:{gridcolor:'#243449',range:[Math.min(0,...values)*1.35,Math.max(...values)*1.18]}});
    };
    measure.onchange();
  }

  function series(rows, type, y, x) {
    return models.map((name,i) => {
      const group = rows.filter(row=>row.model===name);
      return {name,type,marker:{color:colors[i]},x:group.map(r=>x?r[x]:name),y:group.map(r=>r[y]),
        text:group.map(r=>r.seed ? `Seed ${r.seed} · ${r.result}` : name)};
    });
  }

  function hacking() {
    const hacked = runs.filter(r=>r.model==='Hacked');
    const mean = field => hacked.reduce((sum,r)=>sum+r[field],0)/hacked.length;
    const bonus = mean('hover_frames'), original = mean('reward');
    const pair = clips.filter(c=>c.filename.includes('hover_comparison'));
    main.innerHTML = `<h2>How hovering earned more points than landing</h2>
      <p>The hacked policy earned one extra point per qualifying airborne step. The bonus grew while the rocket stayed upright and slow.</p>
      ${metrics({'Original mean':fixed(original),'Mean bonus':'+'+fixed(bonus),'With bonus':fixed(original+bonus),
        'Timeouts':hacked.filter(r=>r.result==='TIMEOUT').length+' / '+hacked.length})}
      <h2>Same starting conditions · seed ${pair[0].seed}</h2>
      <div class="columns">${pair.map(c=>`<section>${video(c)}</section>`).join('')}</div>
      <small>This example has the longest qualifying streak. The optimized policy rewards changes in position, speed and tilt and charges 0.05 per step. The original score excludes custom rewards.</small>
      <div id="scatter"></div>`;
    plot('scatter',series(runs,'scatter','reward','hover_percentage').map(t=>({...t,mode:'markers'})),
      'Steps qualifying for the bonus (%)','Original reward');
  }

  function training() {
    main.innerHTML = `<h2>Evaluation during training</h2><div class="filters">${models.map(name=>
      `<label><input type="checkbox" value="${name}" checked> ${name}</label>`).join('')}</div>
      <div id="lines"></div><small>Each checkpoint uses ten evaluation episodes. The overview uses 100 matched flights per final model.</small>
      <h2>Final policy reward distribution</h2><div id="boxes"></div>`;
    const update = () => {
      const chosen = Array.from(main.querySelectorAll(':checked'),el=>el.value);
      $('#lines').hidden = !chosen.length;
      if (chosen.length) plot('lines',series(history,'scatter','mean','step').filter(t=>chosen.includes(t.name)),
        'Training steps','Mean original reward',{height:420,
          shapes:[{type:'line',xref:'paper',x0:0,x1:1,y0:200,y1:200,line:{color:'#ffc371',dash:'dot'}}],
          annotations:[{xref:'paper',x:0,y:200,text:'200 target',showarrow:false,yshift:12}]});
    };
    $('.filters').onchange = update;
    update();
    plot('boxes',series(runs,'box','reward'),'Policy','Original reward',{showlegend:false});
  }

  function log() {
    const filters = ['model','result','seed'];
    const fields = Object.keys(runs[0]);
    main.innerHTML = `<h2>Flight log</h2><div class="filters">${filters.map(field=>
      `<label>${field} <select id="${field}">${options(['All',...new Set(runs.map(r=>r[field]).sort())])}</select></label>`).join('')}</div>
      <div id="episodes"></div><a id="csv" download="flights.csv">Download filtered CSV ↓</a>
      <h2>Replay library</h2><select id="record" aria-label="Recording">${options(clips.map(v=>`${v.model} · Seed ${v.seed} · ${v.result}`))}</select>
      <div id="library"></div>`;
    const update = () => {
      const rows = runs.filter(r=>filters.every(field=>{
        const val = $('#'+field).value;
        return val==='All' || val===String(r[field]);
      }));
      $('#episodes').innerHTML = `<small>${rows.length} matching episodes</small>` +
        table(rows,Object.fromEntries(fields.map(f=>[f,f.replaceAll('_',' ')])));
      const csv = [fields,...rows.map(r=>fields.map(f=>r[f]))].map(row=>row.join(',')).join('\n');
      $('#csv').href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    };
    $('.filters').onchange = update;
    update();
    const record = $('#record');
    record.onchange = () => $('#library').innerHTML = video(clips[record.selectedIndex]);
    record.onchange();
  }

  const buttons = document.querySelectorAll('nav button');
  buttons.forEach((button,i) => button.onclick = () => {
    main.querySelectorAll('.js-plotly-plot').forEach(el=>Plotly.purge(el));
    buttons.forEach(b=>b.setAttribute('aria-pressed',b===button));
    [overview,hacking,training,log][i]();
  });
  buttons[0].click();
}

fetch('reports.json').then(response=>response.json()).then(start).catch(error=>{
  main.textContent = 'Could not load flight reports. Please reload the page.';
  console.error(error);
});
