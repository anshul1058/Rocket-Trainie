import * as T from 'three';
import {addReflection} from './surfaces.js';

const vertexShader = `
    varying vec2 coord;
    void main() {
        coord = uv;
        gl_Position = vec4(position.xy,0.,1.);
    }`;

// Integrate scattering in the exhaust and the thin cloud of illuminated
// regolith. Clip each viewing ray to the visible scene depth and plume bounds.
const scattering = `
    varying vec2 coord;
    uniform sampler2D depth;
    uniform mat4 inverseViewProjection;
    uniform vec3 eye, nozzle, axis;
    uniform float burn, lift;
    void main(){
        float z = texture2D(depth,coord).r;
        vec4 hit = inverseViewProjection * vec4(coord*2.-1., z*2.-1., 1.);
        vec3 ray = hit.xyz/hit.w-eye;
        float distanceToScene = length(ray);
        ray /= distanceToScene;
        vec3 offset = eye-nozzle;
        float along = dot(-offset,ray);
        float bound = 6.25-dot(offset+ray*along,offset+ray*along);
        if(bound<=0. || burn<=0.) {gl_FragColor=vec4(0.);return;}
        float start = max(0.,along-sqrt(bound));
        float end = min(distanceToScene,along+sqrt(bound));
        float stride = max(0.,end-start)/24.;
        vec3 light = vec3(0.);
        for(int i=0;i<24;i++){
            vec3 p = offset+ray*(start+(float(i)+.5)*stride);
            float h = dot(p,axis);
            float radial = length(p-axis*h);
            float width = .16+.35*max(h,0.);
            float cone = smoothstep(-.15,.15,h)*(1.-smoothstep(.5,2.25,h));
            float plume = exp(-3.5*radial*radial/(width*width))*cone;
            float dust = exp(-abs(p.y+lift-.16)*5.-length(p.xz)*1.7)
                        *(1.-smoothstep(.25,2.5,lift));
            light += (plume*vec3(1.9,.61,.12)+dust*vec3(.8,.5,.26))*stride;
        }
        gl_FragColor=vec4(light*burn,1.);
    }`;

// Average four filtered HDR samples before blurring to keep small lights
// stable as they move across the quarter-resolution bloom grid.
const extract = `
    varying vec2 coord;
    uniform sampler2D source;
    vec3 bright(vec2 offset){
        vec3 c=texture2D(source,coord+offset/vec2(textureSize(source,0))).rgb;
        float peak=max(max(c.r,c.g),c.b);
        return min(c,vec3(9.))*smoothstep(3.,5.,peak);
    }
    void main(){
        vec3 c=bright(vec2(-1.,-1.))+bright(vec2(1.,-1.))
              +bright(vec2(-1.,1.))+bright(vec2(1.,1.));
        gl_FragColor=vec4(.25*c,1.);
    }`;

const blur = `
    varying vec2 coord;
    uniform sampler2D source;
    uniform vec2 stepUV;
    vec3 tap(float k){return texture2D(source,coord+stepUV*k).rgb;}
    void main(){
        vec3 c=.227027*tap(0.);
        c+=.316216*(tap(1.3846)+tap(-1.3846));
        c+=.070270*(tap(3.2308)+tap(-3.2308));
        gl_FragColor=vec4(c,1.);
    }`;

const composite = `
    varying vec2 coord;
    uniform sampler2D base, glow, haze;
    void main(){
        vec3 c = texture2D(base,coord).rgb + texture2D(glow,coord).rgb*.68
               + texture2D(haze,coord).rgb;
        float l = dot(c,vec3(.2126,.7152,.0722));
        vec3 tint = mix(vec3(.83,.96,1.16),vec3(1.07,1.015,.94),smoothstep(.04,.8,l));
        c = mix(vec3(l),c,1.09)*tint;
        c *= 1.-.32*smoothstep(.15,.73,length(coord-.5));
        gl_FragColor = vec4(max(c,vec3(0.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }`;

export function cinematicRenderer(renderer,scene,camera,world,rocket,button) {
    if (!renderer.extensions.has('EXT_color_buffer_float')) {
        button.disabled = true;
        button.textContent = 'Standard';
        button.title = 'HDR render targets unavailable';
        return ()=>renderer.render(scene,camera);
    }
    const {pad,surface} = world.landingPad;
    const mirror = addReflection(pad,surface);
    const hdr = {type:T.HalfFloatType,depthBuffer:false};
    const base = new T.WebGLRenderTarget(1,1,{...hdr,depthBuffer:true,
        depthTexture:new T.DepthTexture(1,1),samples:2});
    const haze = new T.WebGLRenderTarget(1,1,hdr);
    const ping = new T.WebGLRenderTarget(1,1,hdr);
    const pong = new T.WebGLRenderTarget(1,1,hdr);
    const screen = new T.OrthographicCamera(-1,1,1,-1,0,1);
    const quad = new T.Mesh(new T.PlaneGeometry(2,2));
    quad.frustumCulled = false;
    function pass(fragmentShader,params) {
        const uniforms = Object.fromEntries(Object.entries(params).map(([key,value])=>[key,{value}]));
        return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false});
    }
    const volume = pass(scattering,{depth:base.depthTexture,inverseViewProjection:new T.Matrix4(),
        eye:camera.position,nozzle:new T.Vector3(),axis:new T.Vector3(),burn:0,lift:0});
    const highlights = pass(extract,{source:base.texture});
    const filter = pass(blur,{source:null,stepUV:new T.Vector2()});
    const finish = pass(composite,{base:base.texture,glow:pong.texture,haze:haze.texture});
    function draw(material,target) {
        quad.material = material;
        renderer.setRenderTarget(target);
        renderer.render(quad,screen);
    }
    function spread(input,output,x,y) {
        filter.uniforms.source.value = input.texture;
        filter.uniforms.stepUV.value.set(x/output.width,y/output.height);
        draw(filter,output);
    }
    let enabled = true;
    button.onclick = () => {
        enabled = !enabled;
        mirror.visible = enabled;
        button.setAttribute('aria-pressed',enabled);
        button.textContent = enabled ? 'Cinematic' : 'Standard';
    };
    const size = new T.Vector2();
    return (active,clearance) => {
        if (!enabled) return renderer.render(scene,camera);
        renderer.getDrawingBufferSize(size);
        base.setSize(size.x,size.y);
        haze.setSize(Math.ceil(size.x/2),Math.ceil(size.y/2));
        for (const target of [ping,pong]) target.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4));
        renderer.setRenderTarget(base);
        renderer.render(scene,camera);
        const u = volume.uniforms;
        u.inverseViewProjection.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
        rocket.engine.exhaustPoint.getWorldPosition(u.nozzle.value);
        u.axis.value.set(0,-1,0).transformDirection(rocket.group.matrixWorld);
        u.burn.value = active ? 1 : 0;
        u.lift.value = clearance;
        draw(volume,haze);
        draw(highlights,pong);
        spread(pong,ping,1,0);
        spread(ping,pong,0,1);
        spread(pong,ping,2.2,0);
        spread(ping,pong,0,2.2);
        draw(finish,null);
    };
}
