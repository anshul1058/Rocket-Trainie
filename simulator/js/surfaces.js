import * as T from 'three';
import {Reflector} from '../vendor/Reflector.js';

// Periodic height field: derive aligned linear normal and roughness maps
// from the same grooves/grains as the sRGB albedo.
export function surfaceMaps(kind, repeat) {
    const size = 512, n = size*size;
    const height = new Float32Array(n);
    const color = new Uint8Array(n*4), normal = color.slice(), roughness = color.slice();
    let seed = 173;
    const noise = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)-.5;
    const deck = kind === 'deck';
    const index = (x,y) => ((y+size)%size)*size+(x+size)%size;
    for (let y=0; y<size; y++) {
        const brush = noise();
        for (let x=0; x<size; x++) {
            const i = index(x,y);
            const grain = noise();
            const seam = deck && (x%128<2 || y%128<2);
            const v = brush*.35+grain*.2;
            height[i] = seam ? -.65 : v;
            const shade = seam ? 88 : Math.min(255, 238+v*46);
            color.set([shade,shade,shade,255],4*i);
            roughness.set([255,seam ? 245 : 190+v*100,255,255],4*i);
        }
    }
    const slope = new T.Vector3();
    for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
        slope.set(height[index(x-1,y)]-height[index(x+1,y)],
            height[index(x,y-1)]-height[index(x,y+1)],2).normalize();
        normal.set([128+slope.x*127,128+slope.y*127,128+slope.z*127,255],4*index(x,y));
    }
    function map(bytes) {
        const tex = new T.DataTexture(bytes,size,size);
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.setScalar(repeat);
        tex.magFilter = T.LinearFilter;
        tex.minFilter = T.LinearMipmapLinearFilter;
        tex.generateMipmaps = true;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        return tex;
    }
    const albedo = map(color);
    albedo.colorSpace = T.SRGBColorSpace;
    return {map:albedo,normalMap:map(normal),roughnessMap:map(roughness)};
}

// Mirror only the pad. Use the deck's roughness to soften the reflected image.
export function addReflection(pad, surface) {
    const mirror = new Reflector(new T.CircleGeometry(2.37,96), {
        textureWidth:512,textureHeight:512,clipBias:.0003,multisample:0
    });
    mirror.rotation.x = -Math.PI/2;
    mirror.position.y = .004;
    const material = mirror.material;
    material.transparent = true;
    material.depthWrite = false;
    material.uniforms.grain = {value:surface.material.roughnessMap};
    material.vertexShader = `
        uniform mat4 textureMatrix;
        varying vec4 projected;
        varying vec2 deckUv;
        void main(){
            projected = textureMatrix*vec4(position,1.);
            deckUv = uv;
            gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`;
    material.fragmentShader = `
        uniform sampler2D tDiffuse, grain;
        varying vec4 projected;
        varying vec2 deckUv;
        void main(){
            float rough = texture2D(grain,deckUv).g;
            vec2 p = projected.xy/projected.w;
            vec2 d = vec2(.002,.004)*rough;
            vec3 c = texture2D(tDiffuse,p).rgb*.4;
            c += .15*(texture2D(tDiffuse,p+d).rgb+texture2D(tDiffuse,p-d).rgb
                    +texture2D(tDiffuse,p+vec2(d.x,-d.y)).rgb
                    +texture2D(tDiffuse,p+vec2(-d.x,d.y)).rgb);
            gl_FragColor = vec4(min(c,vec3(3.)),.36*(1.-smoothstep(.84,1.,rough)));
        }`;
    pad.add(mirror);
    return mirror;
}
