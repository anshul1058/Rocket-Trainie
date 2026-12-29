import {OrbitControls} from '../vendor/OrbitControls.js';

export function cameraRig(camera, canvas) {
    const selector = document.querySelector('#camera');
    const controls = new OrbitControls(camera,canvas);
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI/2-.04;
    controls.minDistance = 3;
    controls.maxDistance = 50;
    controls.addEventListener('start', () => { selector.value = 'Orbit'; });
    function reset() { selector.value = 'Follow'; }
    document.querySelector('#reset').onclick = reset;
    function update(f, centerY) {
        const mode = selector.value;
        if (mode === 'Orbit') return;
        const wide = mode === 'Wide';
        const focus = mode === 'Side' ? .9 : .65;
        const x = wide ? 0 : f.x*(mode==='Side' ? 1 : .78);
        const y = wide ? 5.6 : 1.25+(centerY-1.35)*focus;
        const z = (wide ? 23 : 7.5+Math.max(0,centerY-1.35)*(mode === 'Side' ? .22 : 1.44))
            * Math.max(1, (wide ? 1.4 : .85)/camera.aspect);
        controls.target.set(x,y,0);
        camera.position.set(x+(mode==='Side'?0:.105*z), y+z*(mode === 'Side' ? 0 : .115), z);
        controls.update();
    }
    return {reset,update};
}

export function shortcuts(toggle, reset, scrub) {
    const full = document.querySelector('#full');
    full.onclick = async () => {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
    };
    if (!document.fullscreenEnabled) full.hidden = true;
    window.addEventListener('keydown', e => {
        if (e.altKey || e.metaKey || e.ctrlKey || e.target.matches('select,input')) return;
        if (e.code === 'Space') {
            e.preventDefault();
            if (!e.repeat) toggle();
        }
        if (e.code === 'KeyR') reset();
        if (e.code === 'KeyF' && !e.repeat) full.click();
        if (e.code === 'ArrowLeft') scrub(-.25);
        if (e.code === 'ArrowRight') scrub(.25);
    });
}
