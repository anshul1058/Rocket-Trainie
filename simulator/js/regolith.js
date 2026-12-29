import * as T from 'three';

// Bake once in the browser. All fields wrap, including impacts across tile edges.
export function regolith(random) {
    const size = 1024, mask = size-1, count = size*size;
    const relief = new Float32Array(count);
    const tone = new Float32Array(count);
    const index = (x,y) => (y & mask)*size+(x & mask);
    const smooth = x => x*x*(3-2*x);
    const mix = (a,b,t) => a+(b-a)*t;

    // Combine broad mineral patches with increasingly fine strata.
    for (let cells=4; cells<=512; cells*=2) {
        const grid = Float32Array.from({length:cells*cells},()=>random()-.5);
        const amplitude = Math.pow(4/cells,.32);
        for (let y=0; y<size; y++) {
            const v = y*cells/size, row = Math.floor(v);
            const a = row*cells, b = ((row+1)%cells)*cells;
            const sy = smooth(v-row);
            for (let x=0; x<size; x++) {
                const u = x*cells/size, left = Math.floor(u), right = (left+1)%cells;
                const sx = smooth(u-left);
                const value = mix(mix(grid[a+left],grid[a+right],sx),
                                  mix(grid[b+left],grid[b+right],sx),sy);
                const i = y*size+x;
                relief[i] += value*amplitude*4;
                tone[i] += value*amplitude*43;
            }
        }
    }

    // Depressed impact bowls, raised lips and lighter ejecta. Gravel clusters
    // inherit the same normal map, so they respond to the engine light.
    function stamp(cx,cy,r,stone) {
        const bound = Math.ceil(1.6*r);
        const stretch = .8+.4*random();
        const depth = stone ? .3+random()*.45 : .15+random()*.24;
        const tint = random()*65-55;
        for (let dy=-bound; dy<=bound; dy++) for (let dx=-bound; dx<=bound; dx++) {
            const d = Math.sqrt(dx*dx+dy*dy*stretch)/r;
            if (d>1.5) continue;
            const i = index(cx+dx,cy+dy);
            if (stone) {
                const core = Math.max(0,1-d*d);
                relief[i] += r*depth*core;
                tone[i] += tint*core - 44*Math.max(0,1-Math.abs(d-.9)*2);
            } else {
                const bowl = Math.max(0,1-d*d);
                const rim = Math.max(0,1-Math.abs(d-.95)*2);
                relief[i] += r*depth*(.34*rim*rim-bowl*bowl);
                tone[i] += 27*rim-40*bowl;
            }
        }
    }
    for (let i=0;i<900;i++) {
        const x = Math.floor(random()*size), y = Math.floor(random()*size);
        stamp(x,y,2+Math.pow(random(),7)*23,false);
    }
    for (let i=0;i<1100;i++) {
        const x = random()*size, y = random()*size;
        for(let j=0;j<10;j++) {
            const radius = .9+Math.pow(random(),5)*4.2;
            stamp(Math.floor(x+random()*48),Math.floor(y+random()*48),radius,true);
        }
    }

    const color = new Uint8ClampedArray(count*4);
    const normals = new Uint8ClampedArray(count*4);
    const rough = new Uint8ClampedArray(count*4);
    for (let i=0;i<count;i++) {
        const grit = random()-.5;
        relief[i] += grit*.27;
        const shade = 191+tone[i]+grit*47;
        color.set([shade*1.025,shade,shade*.965,255],4*i);
        rough.set([255,235+grit*30+tone[i]*.25,255,255],4*i);
    }
    const n = new T.Vector3();
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
        n.set(relief[index(x-1,y)]-relief[index(x+1,y)],
              relief[index(x,y-1)]-relief[index(x,y+1)],2).normalize();
        normals.set([127.5*(1+n.x),127.5*(1+n.y),127.5*(1+n.z),255],4*index(x,y));
    }
    function texture(data, space=T.NoColorSpace) {
        const map = new T.DataTexture(new Uint8Array(data.buffer),size,size);
        map.colorSpace = space;
        map.wrapS = map.wrapT = T.RepeatWrapping;
        map.magFilter = T.LinearFilter;
        map.minFilter = T.LinearMipmapLinearFilter;
        map.generateMipmaps = true;
        map.anisotropy = 8;
        map.needsUpdate = true;
        return map;
    }
    return {map:texture(color,T.SRGBColorSpace),normalMap:texture(normals),roughnessMap:texture(rough)};
}
