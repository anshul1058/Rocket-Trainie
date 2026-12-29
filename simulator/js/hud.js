const el = id => document.getElementById(id);
const time = t => t.toFixed(2)+'s';
const metric = (id, value, unit) => {
    el(id).innerHTML = value.toFixed(2)+' <span>'+unit+'</span>';
};

export function prepareHUD(data) {
    el('seed').textContent = data.seed;
    el('duration').textContent = time(data.duration);
    el('seek').max = data.duration;
    const low = Math.min(0,...data.frames.map(f=>f.vy));
    const high = Math.max(0,...data.frames.map(f=>f.vy));
    const points = data.frames.map(f=>[
        (180*f.time/data.duration).toFixed(2),
        (60-56*(f.vy-low)/(high-low || 1)).toFixed(2)
    ]);
    return (f, clearance, t, playing, preview) => {
        const done = t>=data.duration;
        const status = el('status');
        const result = done ? data.result : '';
        const label = preview ? 'PREVIEW' : done ? result.replaceAll('_',' ') : playing ? 'PLAYING' : 'PAUSED';
        if (status.textContent !== label) {
            status.dataset.result = result;
            status.textContent = label;
        }
        el('activity').textContent = 'RT-01 / '+(done?'END OF FLIGHT':
            f.left_contact||f.right_contact?'CONTACT':f.hovering && Math.abs(f.vy)<.5?'HOVER':f.vy>0?'ASCENT':'DESCENT');
        metric('alt',clearance,'m');
        metric('vy',f.vy,'m/s');
        metric('tilt',f.angle*180/Math.PI,'°');
        el('reward').textContent = f.total_reward.toFixed(1);
        el('fuel').textContent = f.fuel_cost.toFixed(2);
        el('engine').textContent = done?'OFF':f.engine.split(' ')[0];
        el('now').textContent = time(t);
        el('seek').value = t;
        el('trace').setAttribute('d','M'+points.slice(0,f.frame+1).join(' L'));
        el('tip').setAttribute('cx',points[f.frame][0]);
        el('tip').setAttribute('cy',points[f.frame][1]);
        el('play').title = preview ? 'Play from start (Space)' : 'Play or pause (Space)';
        el('playIcon').setAttribute('d',playing?'M6 4h4v16H6zM14 4h4v16h-4z':'M6 3L21 12 6 21Z');
        el('play').setAttribute('aria-label',playing?'Pause':done?'Replay':'Play');
    };
}
