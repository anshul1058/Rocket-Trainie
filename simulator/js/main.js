import {cinematicRenderer} from './cinematic.js';
import * as THREE from 'three';
import {createEnvironment, updateEnvironment, fitTerrain} from './environment.js';
import {createRocket, updateRocket} from './rocket.js';
import {cameraRig, shortcuts} from './controls.js';
import {makeEffects} from './effects.js';
import {prepareHUD} from './hud.js';

const el = id => document.getElementById(id);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45,1,.05,1000);
const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
el('simulation').append(renderer.domElement);

function resize() {
    camera.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
    renderer.setSize(innerWidth,innerHeight);
}
resize();
window.addEventListener('resize',resize);
const rig = cameraRig(camera,renderer.domElement);
const world = createEnvironment(scene);
const rocket = createRocket(scene);
const scale = .68;
rocket.group.scale.setScalar(scale);
// The recorded center sits about 0.59 units above the deck at rest.
const footOffset = .59;
rocket.body.position.y = -footOffset/scale;
const effects = makeEffects(scene,rocket);
const paint = cinematicRenderer(renderer,scene,camera,world,rocket,el('quality'));
const path = new THREE.Line(new THREE.BufferGeometry(),
    new THREE.LineDashedMaterial({color:0x71eeff,dashSize:.12,gapSize:.09,transparent:true,opacity:.8}));
path.visible = false;
scene.add(path);
el('path').onclick = () => {
    path.visible = !path.visible;
    el('path').setAttribute('aria-pressed',path.visible);
};

async function json(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(url+' returned '+response.status);
    return response.json();
}
const manifest = await json('data/manifest.json');
const model = el('model'), flight = el('flight');
for (const id of new Set(manifest.map(entry=>entry.model))) {
    model.add(new Option(id[0].toUpperCase()+id.slice(1),id));
}
model.value = 'optimized';
function populateFlights() {
    const previous = flight.value;
    flight.replaceChildren();
    for (const row of manifest.filter(entry=>entry.model===model.value)) {
        flight.add(new Option('Run '+String(row.flight).padStart(2,'0'),row.flight));
    }
    if ([...flight.options].some(opt=>opt.value===previous)) flight.value=previous;
}
let data,ground,hud,playing=false,t=0,impact=-1,request=0;
let last = performance.now();
async function load(initial=false) {
    const token = ++request;
    playing = false;
    try {
        const row = manifest.find(r=>r.model===model.value && r.flight===+flight.value);
        const next = await json(row.file);
        if (token!==request) return;
        data = next;
        ground = fitTerrain(world,data);
        hud = prepareHUD(data);
        path.geometry.dispose();
        path.geometry = new THREE.BufferGeometry().setFromPoints(
            data.frames.map(f=>new THREE.Vector3(f.x,f.y,0)));
        path.computeLineDistances();
        impact = -1;
        // Open on a powered descent still. Play starts the whole flight.
        const burn = initial && data.frames.find(f=>f.main_engine && f.y<2.1);
        t = burn ? burn.time : 0;
        preview = Boolean(burn);
        el('loading').hidden=true;
        last = performance.now();
    } catch(error) {
        if (token!==request) return;
        el('loading').textContent = 'Flight unavailable · '+error.message;
        el('loading').hidden=false;
    }
}
let preview = false;
populateFlights();
await load(true);
model.onchange = () => {populateFlights();load();};
flight.onchange = () => load();

function seek(value) {
    if (!data) return;
    preview = false;
    t = THREE.MathUtils.clamp(value,0,data.duration);
    impact = t===data.duration && data.result==='CRASH' ? 0 : -1;
    last = performance.now();
}
function toggle() {
    if (!data) return;
    if (preview || t>=data.duration) seek(0);
    playing = !playing;
    last = performance.now();
}
el('play').onclick = toggle;
el('restart').onclick = () => {seek(0);playing=true;};
el('seek').oninput = event => {playing=false;seek(+event.target.value);};
shortcuts(toggle,rig.reset,delta=>{playing=false;seek(t+delta);});

function sample(time) {
    const position = time >= data.duration ? data.frames.length-1 : time*data.fps + 1e-8;
    const i = Math.min(Math.floor(position),data.frames.length-1);
    const a = data.frames[i], b = data.frames[i+1] ?? a;
    const f = {...a};
    for (const key of ['x','y','angle','vx','vy']) {
        f[key] = THREE.MathUtils.lerp(a[key],b[key],position-i);
    }
    return f;
}

function render(now) {
    const dt = Math.max(0,(now-last)/1000);
    last = now;
    if (data) {
        if (playing) {
            t = Math.min(data.duration,t+dt*Number(el('rate').value));
            if (t>=data.duration) {
                playing=false;
                if (data.result==='CRASH') impact=0;
            }
        } else if (impact>=0) impact+=dt;
        draw(now/1000);
    }
    requestAnimationFrame(render);
}

function draw(seconds) {
        const f = sample(t);
        const floor = ground(f.x);
        const clearance = Math.max(0,f.y-floor-footOffset);
        const y = Math.max(f.y,floor+footOffset);
        rocket.group.position.set(f.x,y,0);
        rocket.group.rotation.z = f.angle;
        rig.update(f,y+scale*2-footOffset);
        effects(f,t,clearance,impact,t>=data.duration);
        updateEnvironment(world,seconds);
        updateRocket(rocket,seconds);
        hud(f,clearance,t,playing,preview);
        paint(f.main_engine && t<data.duration,clearance);
}

// Offline renderer samples the same scene at fixed timestamps, independent of GPU speed.
export function setRecording(recording) {
    data = recording;
    ground = fitTerrain(world,data);
    hud = prepareHUD(data);
    preview = false;
}
export function recordingFrame(seconds) {
    t = Math.min(seconds,data.duration);
    impact = data.result==='CRASH' && seconds>=data.duration ? seconds-data.duration : -1;
    draw(seconds);
    return renderer.domElement.toDataURL('image/jpeg',.93);
}
document.addEventListener('visibilitychange',()=>{last=performance.now();});
if (!location.search.includes('capture=1')) requestAnimationFrame(render);
