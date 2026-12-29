import * as T from 'three';

// Each exhaust starts at the corresponding physical nozzle.
function jet(anchor, rotation, size) {
    const group = new T.Group();
    anchor.add(group);
    group.rotation.z = rotation;
    for (const [radius, length, color, opacity] of [
        [.245,1.55,0xff6216,.48], [.17,1.12,0xffbf46,.85], [.12,.65,0xbaf7ff,1]
    ]) {
        const flame = new T.Mesh(new T.ConeGeometry(radius,length,24),
            new T.MeshBasicMaterial({color, transparent:true, opacity, depthWrite:false,
                blending:T.AdditiveBlending, toneMapped:false}));
        flame.material.color.multiplyScalar(3.2);
        flame.rotation.x = Math.PI;
        flame.position.y = -length/2;
        group.add(flame);
    }
    return (active, t) => {
        group.visible = active;
        group.scale.set(size, size*(.92+.12*Math.sin(116*t)), size);
    };
}

export function makeEffects(scene, rocket) {
    const main = jet(rocket.engine.exhaustPoint,0,1);
    const left = jet(rocket.thrusters.left.exhaustPoint,-Math.PI/2,.32);
    const right = jet(rocket.thrusters.right.exhaustPoint,Math.PI/2,.32);
    const glow = new T.PointLight(0xff8939,0,4);
    rocket.engine.exhaustPoint.add(glow);
    const flash = new T.PointLight(0xff6821,0,7);
    scene.add(flash);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(32,32,0,32,32,32);
    gradient.addColorStop(0,'white');
    gradient.addColorStop(1,'transparent');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,64,64);
    const map = new T.CanvasTexture(canvas);
    const particles = Array.from({length:72}, () => {
        const sprite = new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
        scene.add(sprite);
        return sprite;
    });
    // Derive particles from replay time so pausing and seeking are repeatable.
    return (f,t,clearance,impact,ended) => {
        const active = f.main_engine && !ended;
        main(active,t);
        left(f.left_engine && !ended,t);
        right(f.right_engine && !ended,t);
        glow.intensity = active ? 3 : 0;
        rocket.engine.interior.material.emissiveIntensity = active ? 4 : .08;
        const crash = impact >= 0;
        flash.position.copy(rocket.group.position);
        flash.intensity = crash ? 65*Math.exp(-impact*7) : 0;
        rocket.group.visible = !crash || impact < .09;
        particles.forEach((p,i) => {
            const angle = i*2.4;
            const age = crash ? impact : (t*1.7+i*.137)%1;
            p.visible = crash ? age < 1.2 : active && clearance < 2.6;
            if (!p.visible) return;
            const r = crash ? age*(1+i%8*.55) : .25+age*2;
            const h = crash ? .35+age*(2+i%7)-5*age*age : .08+.3*age;
            p.position.set(f.x+Math.cos(angle)*r, f.y-clearance+h,Math.sin(angle)*r);
            p.scale.setScalar(crash ? .4+age*1.45 : .25+age*.8);
            const fire = crash && age < .38+i%4*.07;
            p.material.color.set(fire ? (i%2 ? 0xff6b18 : 0xffda62) : 0xc2b6a4);
            if (fire) p.material.color.multiplyScalar(4);
            p.material.opacity = crash ? Math.max(0,.92-age*.76) : (1-age)*.19*(1-clearance/2.6);
        });
    };
}
