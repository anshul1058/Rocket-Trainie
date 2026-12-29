import * as THREE from "three";


// --------------------------------------------------
// SEEDED RANDOM NUMBER GENERATOR
// --------------------------------------------------

function createRandom(seed = 42) {

    return function () {

        seed = (
            Math.imul(1664525, seed) + 1013904223
        ) >>> 0;

        return seed / 4294967296;

    };

}


// --------------------------------------------------
// TERRAIN HEIGHT
// --------------------------------------------------

export function terrainHeight(x, z) {

    const distance = Math.sqrt(x * x + z * z);

    // Flat surface around landing platform
    const influence = THREE.MathUtils.smoothstep(
        distance,
        3.3,
        11
    );

    const largeHills =
        Math.sin(x * 0.13) * 1.5 +
        Math.cos(z * 0.16) * 1.2 +
        Math.sin((x + z) * 0.09) * 1.4;

    const smallHills =
        Math.sin(x * 0.53 + z * 0.34) * 0.4 +
        Math.cos(z * 0.75 - x * 0.22) * 0.3;

    const details =
        Math.sin(x * 2.1 + z * 1.7) * 0.08 +
        Math.cos(z * 3.2) * 0.05;

    const ridges = Math.sin(x*1.53+Math.cos(z*1.12))*Math.sin(z*1.9+x*.62)*.15
        + Math.cos(x*.53-z*.91)*Math.sin(z*.63+x)*.32;
    const mountains =
        THREE.MathUtils.smoothstep(
            distance,
            20,
            60
        ) * (
            2.5 +
            Math.sin(x * 0.19) * 2.0 +
            Math.cos(z * 0.23) * 1.8
        );

    return (
        (largeHills*.75 + smallHills + details + ridges + mountains*.8)
        * influence
        - 0.15
    );

}


// --------------------------------------------------
// LUNAR SURFACE
// --------------------------------------------------

function createTerrain(scene) {

    const geometry = new THREE.PlaneGeometry(
        180,
        180,
        360,
        360
    );

    geometry.rotateX(-Math.PI / 2);

    const positions = geometry.attributes.position;

    const colors = [];

    const random = createRandom(123);

    for (let i = 0; i < positions.count; i++) {

        const x = positions.getX(i);
        const z = positions.getZ(i);

        const height = terrainHeight(x, z);

        positions.setY(i, height);

        const shade = 0.155 + random() * 0.085;

        colors.push(
            shade * 0.95,
            shade * 0.97,
            shade
        );

    }

    geometry.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(colors, 3)
    );

    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({

        vertexColors: true,
        roughness: 1,
        metalness: 0,
        flatShading: true,

    });

    // Fine regolith detail independent of the physics mesh.
    const grain = new Uint8Array(256 * 256);
    for (let i = 0; i < grain.length; i++) grain[i] = random() * 255;
    const bump = new THREE.DataTexture(grain, 256, 256, THREE.RedFormat);
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.set(36, 36);
    bump.magFilter = THREE.LinearFilter;
    bump.minFilter = THREE.LinearMipmapLinearFilter;
    bump.generateMipmaps = true;
    bump.needsUpdate = true;
    material.bumpMap = bump;
    material.bumpScale = 0.14;
    const terrain = new THREE.Mesh(
        geometry,
        material
    );

    terrain.receiveShadow = true;

    scene.add(terrain);

    return terrain;

}


// --------------------------------------------------
// LUNAR ROCKS
// --------------------------------------------------

function createRocks(scene) {

    const random = createRandom(765);

    const geometry = new THREE.DodecahedronGeometry(
        1,
        0
    );

    const material = new THREE.MeshStandardMaterial({

        color: 0x77787c,
        roughness: 1,
        flatShading: true,

    });

    const count = 1500;

    const rocks = new THREE.InstancedMesh(
        geometry,
        material,
        count
    );

    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {

        const angle = random() * Math.PI * 2;

        const distance = 3.6 + random() * 65;

        const x = Math.cos(angle) * distance;

        const z = Math.sin(angle) * distance;

        const size = 0.035 + Math.pow(
            random(),
            3
        ) * 0.45;

        const y = terrainHeight(x, z);

        dummy.position.set(
            x,
            y + size * 0.15,
            z
        );

        dummy.rotation.set(
            random() * Math.PI,
            random() * Math.PI,
            random() * Math.PI
        );

        dummy.scale.set(
            size,
            size * (0.4 + random() * 0.5),
            size * (0.7 + random())
        );

        dummy.updateMatrix();

        rocks.setMatrixAt(i, dummy.matrix);

    }

    rocks.instanceMatrix.needsUpdate = true;

    rocks.castShadow = true;
    rocks.receiveShadow = true;

    scene.add(rocks);
    return rocks;

}


// --------------------------------------------------
// STAR FIELD
// --------------------------------------------------

function createStars(scene) {

    const random = createRandom(921);

    const positions = [];

    const colors = [];

    for (let i = 0; i < 8500; i++) {

        const radius = 220 + random() * 180;

        const theta = random() * Math.PI * 2;

        const phi = Math.acos(
            2 * random() - 1
        );

        const x = radius * Math.sin(phi) * Math.cos(theta);

        const y = radius * Math.cos(phi);

        const z = radius * Math.sin(phi) * Math.sin(theta);

        positions.push(x, y, z);

        const brightness = 0.25 + random() * 0.75;

        colors.push(
            brightness * 0.90,
            brightness * 0.95,
            brightness
        );

    }

    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3)
    );

    geometry.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(colors, 3)
    );

    const material = new THREE.PointsMaterial({

        size: 1.3,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        fog: false,
        depthWrite: false,

    });

    const stars = new THREE.Points(
        geometry,
        material
    );

    scene.add(stars);

    return stars;

}


// --------------------------------------------------
// PROCEDURAL EARTH TEXTURE
// --------------------------------------------------

function createEarthTexture() {

    const canvas = document.createElement("canvas");

    canvas.width = 1024;
    canvas.height = 512;

    const ctx = canvas.getContext("2d");

    const random = createRandom(723);

    // Ocean
    const ocean = ctx.createLinearGradient(
        0,
        0,
        0,
        canvas.height
    );

    ocean.addColorStop(0, "#386992");
    ocean.addColorStop(0.5, "#12488b");
    ocean.addColorStop(1, "#153660");

    ctx.fillStyle = ocean;

    ctx.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    // Stylized continents
    for (let i = 0; i < 22; i++) {

        const cx = random() * 1024;

        const cy = 80 + random() * 350;

        const radius = 20 + random() * 80;

        ctx.beginPath();

        for (let j = 0; j <= 45; j++) {

            const angle = (j / 45) * Math.PI * 2;

            const r = radius * (
                0.55 + random() * 0.65
            );

            const x = cx + Math.cos(angle) * r;

            const y = cy + Math.sin(angle) * r * 0.7;

            if (j === 0) {

                ctx.moveTo(x, y);

            } else {

                ctx.lineTo(x, y);

            }

        }

        ctx.closePath();

        ctx.fillStyle = random() > 0.5
            ? "#527f72"
            : "#718c71";

        ctx.fill();

    }

    // Cloud formations
    for (let i = 0; i < 4200; i++) {

        const x = random() * 1024;

        const y = random() * 512;

        ctx.beginPath();

        ctx.ellipse(
            x,
            y,
            3 + random() * 18,
            1 + random() * 4,
            random() * 0.6,
            0,
            Math.PI * 2
        );

        ctx.fillStyle = `rgba(
            255,255,255,${random() * 0.25}
        )`;

        ctx.fill();

    }

    // Polar ice
    ctx.fillStyle = "rgba(230,245,255,0.65)";

    ctx.fillRect(0, 0, 1024, 14);

    ctx.fillRect(0, 498, 1024, 14);

    const texture = new THREE.CanvasTexture(canvas);

    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;

}


// --------------------------------------------------
// EARTH
// --------------------------------------------------

function createEarth(scene) {

    const group = new THREE.Group();

    const geometry = new THREE.SphereGeometry(
        8,
        64,
        64
    );

    const material = new THREE.MeshStandardMaterial({

        map: createEarthTexture(),
        roughness: 0.85,
        metalness: 0,
        emissive: 0x07172c,
        emissiveIntensity: 0.5,
        fog: false,

    });

    const earth = new THREE.Mesh(
        geometry,
        material
    );

    earth.rotation.z = -0.35;

    group.add(earth);

    // Blue atmospheric rim
    const atmosphere = new THREE.Mesh(

        new THREE.SphereGeometry(8.25, 64, 64),

        new THREE.MeshBasicMaterial({

            color: 0x5caeff,
            transparent: true,
            opacity: 0.22,
            side: THREE.BackSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,

        })

    );

    group.add(atmosphere);

    group.position.set(20, 14, -95);

    scene.add(group);

    return earth;

}


// --------------------------------------------------
// GLOW TEXTURE
// --------------------------------------------------

function createGlowTexture() {

    const canvas = document.createElement("canvas");

    canvas.width = 128;
    canvas.height = 128;

    const ctx = canvas.getContext("2d");

    const gradient = ctx.createRadialGradient(
        64, 64, 0,
        64, 64, 64
    );

    gradient.addColorStop(
        0,
        "rgba(255,255,255,1)"
    );

    gradient.addColorStop(
        0.15,
        "rgba(255,190,80,0.9)"
    );

    gradient.addColorStop(
        0.45,
        "rgba(255,125,20,0.25)"
    );

    gradient.addColorStop(
        1,
        "rgba(255,90,0,0)"
    );

    ctx.fillStyle = gradient;

    ctx.fillRect(0, 0, 128, 128);

    return new THREE.CanvasTexture(canvas);

}


// --------------------------------------------------
// LANDING PLATFORM
// --------------------------------------------------

function createLandingPad(scene) {

    const pad = new THREE.Group();

    const lights = [];

    // Metallic foundation
    const base = new THREE.Mesh(

        new THREE.CylinderGeometry(
            2.5,
            2.7,
            0.22,
            64
        ),

        new THREE.MeshStandardMaterial({
            color: 0x30343b,
            metalness: 0.65,
            roughness: 0.55,
        })

    );

    base.position.y = -0.11;

    base.castShadow = true;
    base.receiveShadow = true;

    pad.add(base);

    // Upper landing surface
    const surface = new THREE.Mesh(

        new THREE.CylinderGeometry(
            2.38,
            2.38,
            0.04,
            64
        ),

        new THREE.MeshStandardMaterial({
            color: 0x555b63,
            roughness: 0.8,
            metalness: 0.35,
        })

    );

    surface.position.y = -0.019;

    surface.receiveShadow = true;

    pad.add(surface);

    // Landing rings
    function addRing(inner, outer, color) {

        const ring = new THREE.Mesh(

            new THREE.RingGeometry(
                inner,
                outer,
                96
            ),

            new THREE.MeshBasicMaterial({
                color: color,
                side: THREE.DoubleSide,
            })

        );

        ring.rotation.x = -Math.PI / 2;

        ring.position.y = 0.009;

        pad.add(ring);

    }

    addRing(1.25, 1.32, 0xffb13b);

    addRing(2.15, 2.19, 0xffa323);

    addRing(0.15, 0.18, 0xffffff);

    // Center markings
    const lineMaterial = new THREE.MeshBasicMaterial({
        color: 0xe4e7e9,
    });

    for (let i = 0; i < 4; i++) {

        const angle = i * Math.PI / 2;

        const marker = new THREE.Mesh(

            new THREE.BoxGeometry(
                0.045,
                0.008,
                0.5
            ),

            lineMaterial

        );

        marker.position.set(
            Math.sin(angle) * 0.75,
            0.01,
            Math.cos(angle) * 0.75
        );

        marker.rotation.y = angle;

        pad.add(marker);

    }

    // Structural platform segments
    for (let i = 0; i < 32; i++) {

        const angle = (i / 32) * Math.PI * 2;

        const segment = new THREE.Mesh(

            new THREE.BoxGeometry(
                0.38,
                0.16,
                0.18
            ),

            new THREE.MeshStandardMaterial({
                color: 0x424750,
                metalness: 0.7,
                roughness: 0.6,
            })

        );

        segment.position.set(
            Math.sin(angle) * 2.5,
            -0.07,
            Math.cos(angle) * 2.5
        );

        segment.rotation.y = angle;

        pad.add(segment);

    }

    const glowTexture = createGlowTexture();

    // Illuminated landing lights
    for (let i = 0; i < 16; i++) {

        const angle = (i / 16) * Math.PI * 2;

        const x = Math.cos(angle) * 2.35;
        const z = Math.sin(angle) * 2.35;

        const housing = new THREE.Mesh(

            new THREE.CylinderGeometry(
                0.075,
                0.095,
                0.13,
                12
            ),

            new THREE.MeshStandardMaterial({
                color: 0x24272c,
                metalness: 0.7,
            })

        );

        housing.position.set(x, 0.065, z);

        pad.add(housing);

        const bulb = new THREE.Mesh(

            new THREE.SphereGeometry(
                0.055,
                12,
                12
            ),

            new THREE.MeshBasicMaterial({
                color: 0xffbb44,
            })

        );

        bulb.position.set(x, 0.155, z);

        pad.add(bulb);

        const glow = new THREE.Sprite(

            new THREE.SpriteMaterial({

                map: glowTexture,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                opacity: 0.85,

            })

        );

        glow.position.set(x, 0.16, z);

        glow.scale.set(0.65, 0.65, 1);

        pad.add(glow);

        lights.push(glow);

    }

    scene.add(pad);

    return {
        pad,
        lights,
    };

}


// --------------------------------------------------
// CINEMATIC LIGHTING
// --------------------------------------------------

function createLighting(scene) {

    const ambient = new THREE.HemisphereLight(
        0xc7dcff,
        0x41404a,
        0.65
    );

    scene.add(ambient);

    // Sunlight
    const sun = new THREE.DirectionalLight(
        0xffebd1,
        3.3
    );

    sun.position.set(-25, 18, 12);

    sun.castShadow = true;

    sun.shadow.mapSize.set(2048, 2048);

    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 18;
    sun.shadow.camera.bottom = -18;

    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 80;

    sun.shadow.normalBias = 0.025;

    sun.shadow.bias = -0.0002;

    scene.add(sun);

    // Cool rim lighting
    const rim = new THREE.DirectionalLight(
        0x739dff,
        0.45
    );

    rim.position.set(10, 8, -18);

    scene.add(rim);

}


// --------------------------------------------------
// CREATE COMPLETE ENVIRONMENT
// --------------------------------------------------

export function createEnvironment(scene) {

    scene.background = new THREE.Color(0x02040a);

    createLighting(scene);

    const terrain = createTerrain(scene);

    const rocks = createRocks(scene);

    const stars = createStars(scene);

    const earth = createEarth(scene);

    const landingPad = createLandingPad(scene);

    return {
        terrain,
        rocks,
        stars,
        earth,
        landingPad,
    };

}


// --------------------------------------------------
// ENVIRONMENT ANIMATION
// --------------------------------------------------

export function updateEnvironment(
    environment,
    elapsedTime
) {

    // Slowly rotating Earth
    environment.earth.rotation.y = elapsedTime * 0.012;

    // Pulsing landing lights
    environment.landingPad.lights.forEach(
        (light, index) => {

            const pulse = 0.8 + Math.sin(
                elapsedTime * 2.5 + index * 0.4
            ) * 0.15;

            light.material.opacity = pulse;

        }
    );

}
// The physical flight is in the z=0 plane. Blend the exported cross-section
// into the decorative hills away from the flight path.
export function fitTerrain(world, flight) {
    const profile = flight.terrain;
    const radius = flight.pad_width / 2;
    const datum = profile.find(point => point.x === 0)?.y ?? 0;
    world.landingPad.pad.scale.set(radius / 2.5, 1, radius / 2.5);
    function ground(x) {
        const right = profile.findIndex(point => point.x >= x);
        if (right < 1) return profile[right === 0 ? 0 : profile.length - 1].y - datum;
        const a = profile[right - 1], b = profile[right];
        return THREE.MathUtils.lerp(a.y, b.y, (x - a.x) / (b.x - a.x)) - datum;
    }
    function height(x, z) {
        const blend = Math.max(THREE.MathUtils.smoothstep(Math.abs(z), 1, 6),
            THREE.MathUtils.smoothstep(Math.abs(x), 10, 16));
        const deck = Math.hypot(x,z) <= radius ? 0.12 : 0.015;
        return THREE.MathUtils.lerp(ground(x) - deck, terrainHeight(x, z), blend);
    }
    const geometry = world.terrain.geometry;
    const p = geometry.attributes.position;
    for (let i=0; i<p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    p.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const matrix = new THREE.Matrix4();
    for (let i=0; i<world.rocks.count; i++) {
        world.rocks.getMatrixAt(i, matrix);
        const x = matrix.elements[12], z = matrix.elements[14];
        matrix.elements[13] = Math.abs(z) < 1 ? -10 : height(x,z);
        world.rocks.setMatrixAt(i, matrix);
    }
    world.rocks.instanceMatrix.needsUpdate = true;
    return ground;
}
