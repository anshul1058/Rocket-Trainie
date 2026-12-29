import {surfaceMaps} from './surfaces.js';
import * as THREE from "three";


// ==================================================
// ROCKET MATERIALS
// ==================================================

function createMaterials() {

    return {

        white: new THREE.MeshStandardMaterial({
            color: 0xe7e9ed,
            metalness: 0.35,
            roughness: 0.38,
        }),

        black: new THREE.MeshStandardMaterial({
            color: 0x171b23,
            metalness: 0.55,
            roughness: 0.42,
        }),

        metal: new THREE.MeshStandardMaterial({
            color: 0x929ba8,
            metalness: 0.8,
            roughness: 0.3,
        }),

        darkMetal: new THREE.MeshStandardMaterial({
            color: 0x363c45,
            metalness: 0.75,
            roughness: 0.38,
        }),

        orange: new THREE.MeshStandardMaterial({
            color: 0xff7218,
            metalness: 0.25,
            roughness: 0.4,
        }),

        seam: new THREE.MeshStandardMaterial({
            color: 0x808894,
            metalness: 0.5,
            roughness: 0.5,
        }),

        engine: new THREE.MeshStandardMaterial({
            color: 0x292d34,
            metalness: 0.9,
            roughness: 0.32,
            side: THREE.DoubleSide,
        }),

        engineInterior: new THREE.MeshStandardMaterial({
            color: 0x101116,
            emissive: 0xff5a10,
            emissiveIntensity: 0.12,
        }),

        redLight: new THREE.MeshBasicMaterial({
            color: 0xff3030,
        }),

        greenLight: new THREE.MeshBasicMaterial({
            color: 0x33ffaa,
        }),

    };

}


// ==================================================
// CYLINDER HELPER
// ==================================================

function createCylinder(
    parent,
    radiusTop,
    radiusBottom,
    height,
    y,
    material,
    segments = 64
) {

    const geometry = new THREE.CylinderGeometry(
        radiusTop,
        radiusBottom,
        height,
        segments
    );

    const mesh = new THREE.Mesh(
        geometry,
        material
    );

    mesh.position.y = y;

    mesh.castShadow = true;
    mesh.receiveShadow = true;

    parent.add(mesh);

    return mesh;

}


// ==================================================
// METALLIC SUPPORT RODS
// ==================================================

function createRod(
    parent,
    start,
    end,
    radius,
    material
) {

    const direction = new THREE.Vector3()
        .subVectors(end, start);

    const length = direction.length();

    const geometry = new THREE.CylinderGeometry(
        radius,
        radius,
        length,
        12
    );

    const rod = new THREE.Mesh(
        geometry,
        material
    );

    rod.position.copy(start)
        .add(end)
        .multiplyScalar(0.5);

    rod.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        direction.normalize()
    );

    rod.castShadow = true;
    rod.receiveShadow = true;

    parent.add(rod);

    return rod;

}


// ==================================================
// ROCKET BRANDING
// ==================================================

function createBrandTexture() {

    const canvas = document.createElement("canvas");

    canvas.width = 512;
    canvas.height = 1024;

    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, 512, 1024);

    // Orange rocket symbol
    ctx.fillStyle = "#ff7218";

    ctx.beginPath();

    ctx.moveTo(256, 85);
    ctx.lineTo(350, 255);
    ctx.lineTo(256, 215);
    ctx.lineTo(162, 255);

    ctx.closePath();

    ctx.fill();

    // Rocket identification
    ctx.fillStyle = "#182232";

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.font = "bold 130px Arial";

    ctx.fillText("RT", 256, 390);

    // Identification line
    ctx.fillStyle = "#ff7218";

    ctx.fillRect(110, 490, 292, 14);

    // Serial number
    ctx.fillStyle = "#273142";

    ctx.font = "bold 105px Arial";

    ctx.fillText("01", 256, 615);

    // Small branding
    ctx.font = "bold 34px Arial";

    ctx.fillText("ROCKET", 256, 775);

    ctx.fillText("TRAINIE", 256, 825);

    const texture = new THREE.CanvasTexture(canvas);

    texture.colorSpace = THREE.SRGBColorSpace;

    texture.anisotropy = 4;

    return texture;

}


// ==================================================
// MAIN ROCKET BODY
// ==================================================

function createBody(parent, materials) {

    // Main white fuel tank
    createCylinder(
        parent,
        0.46,
        0.46,
        2.55,
        2.15,
        materials.white
    );

    // Lower black section
    createCylinder(
        parent,
        0.465,
        0.465,
        0.39,
        0.85,
        materials.black
    );

    // Lower metallic engine connection
    createCylinder(
        parent,
        0.46,
        0.34,
        0.25,
        0.55,
        materials.darkMetal
    );

    // Upper black section
    createCylinder(
        parent,
        0.465,
        0.465,
        0.26,
        3.38,
        materials.black
    );

    // Main orange identification stripe
    createCylinder(
        parent,
        0.469,
        0.469,
        0.12,
        2.82,
        materials.orange
    );

    // Secondary orange stripe
    createCylinder(
        parent,
        0.469,
        0.469,
        0.035,
        2.68,
        materials.orange
    );

    // Lower orange stripe
    createCylinder(
        parent,
        0.468,
        0.468,
        0.055,
        1.08,
        materials.orange
    );

    // Metallic panel seams
    const seamPositions = [
        1.18,
        1.48,
        2.38,
        2.58,
        3.12,
        3.23,
    ];

    seamPositions.forEach((y) => {

        createCylinder(
            parent,
            0.463,
            0.463,
            0.012,
            y,
            materials.seam
        );

    });

    // Vertical external cable channel
    const channel = new THREE.Mesh(

        new THREE.BoxGeometry(
            0.055,
            2.15,
            0.04
        ),

        materials.metal

    );

    channel.position.set(
        0,
        2.15,
        -0.465
    );

    channel.castShadow = true;

    parent.add(channel);

    // Curved branding decal
    const brandMaterial = new THREE.MeshBasicMaterial({

        map: createBrandTexture(),
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        toneMapped: false,

    });

    const brandGeometry = new THREE.CylinderGeometry(
        0.472,
        0.472,
        1.12,
        40,
        1,
        true,
        -0.65,
        1.3
    );

    const branding = new THREE.Mesh(
        brandGeometry,
        brandMaterial
    );

    branding.position.y = 1.94;

    parent.add(branding);

}


// ==================================================
// AERODYNAMIC NOSE CONE
// ==================================================

function createNoseCone(parent, materials) {

    const points = [

        new THREE.Vector2(0.46, 0),
        new THREE.Vector2(0.455, 0.12),
        new THREE.Vector2(0.43, 0.26),
        new THREE.Vector2(0.38, 0.40),
        new THREE.Vector2(0.31, 0.53),
        new THREE.Vector2(0.22, 0.65),
        new THREE.Vector2(0.11, 0.75),
        new THREE.Vector2(0.035, 0.79),
        new THREE.Vector2(0, 0.8),

    ];

    const geometry = new THREE.LatheGeometry(
        points,
        64
    );

    const nose = new THREE.Mesh(
        geometry,
        materials.white
    );

    nose.position.y = 3.5;

    nose.castShadow = true;
    nose.receiveShadow = true;

    parent.add(nose);

    // Nose cone connection ring
    createCylinder(
        parent,
        0.463,
        0.463,
        0.035,
        3.52,
        materials.metal
    );

    // Top sensor
    createCylinder(
        parent,
        0.025,
        0.045,
        0.08,
        4.32,
        materials.darkMetal,
        16
    );

    // Antenna
    createCylinder(
        parent,
        0.006,
        0.009,
        0.12,
        4.41,
        materials.metal,
        8
    );

}


// ==================================================
// MAIN ENGINE
// ==================================================

function createMainEngine(parent, materials) {

    const engineGroup = new THREE.Group();

    // Upper engine mount
    createCylinder(
        engineGroup,
        0.28,
        0.24,
        0.14,
        0.43,
        materials.metal
    );

    // Engine combustion chamber
    createCylinder(
        engineGroup,
        0.17,
        0.13,
        0.13,
        0.34,
        materials.darkMetal
    );

    // Bell-shaped engine nozzle
    const points = [

        new THREE.Vector2(0.27, 0),
        new THREE.Vector2(0.245, 0.06),
        new THREE.Vector2(0.20, 0.13),
        new THREE.Vector2(0.15, 0.19),
        new THREE.Vector2(0.115, 0.24),

    ];

    const nozzleGeometry = new THREE.LatheGeometry(
        points,
        48
    );

    const nozzle = new THREE.Mesh(
        nozzleGeometry,
        materials.engine
    );

    nozzle.position.y = 0.075;

    nozzle.castShadow = true;

    engineGroup.add(nozzle);

    // Engine opening
    const interior = createCylinder(
        engineGroup,
        0.245,
        0.245,
        0.012,
        0.082,
        materials.engineInterior
    );

    // Engine rim
    const rim = new THREE.Mesh(

        new THREE.TorusGeometry(
            0.27,
            0.018,
            12,
            48
        ),

        materials.metal

    );

    rim.rotation.x = Math.PI / 2;

    rim.position.y = 0.075;

    engineGroup.add(rim);

    // Engine piping
    for (let i = 0; i < 8; i++) {

        const angle = (i / 8) * Math.PI * 2;

        const x = Math.cos(angle);

        const z = Math.sin(angle);

        createRod(

            engineGroup,

            new THREE.Vector3(
                x * 0.23,
                0.46,
                z * 0.23
            ),

            new THREE.Vector3(
                x * 0.17,
                0.26,
                z * 0.17
            ),

            0.012,

            materials.metal

        );

    }

    parent.add(engineGroup);

    // Attachment point for future flame effects
    const exhaustPoint = new THREE.Object3D();

    exhaustPoint.position.set(0, 0.07, 0);

    parent.add(exhaustPoint);

    return {
        engineGroup,
        interior,
        exhaustPoint,
    };

}


// ==================================================
// LANDING LEGS
// ==================================================

function createLandingLegs(parent, materials) {

    const legs = [];

    for (let i = 0; i < 4; i++) {

        const angle = (
            i * Math.PI / 2
        ) + Math.PI / 4;

        const leg = new THREE.Group();

        leg.rotation.y = angle;

        // Main structural support
        createRod(

            leg,

            new THREE.Vector3(
                0,
                1.4,
                0.42
            ),

            new THREE.Vector3(
                0,
                0.07,
                1.28
            ),

            0.055,

            materials.black

        );

        // Secondary support
        createRod(

            leg,

            new THREE.Vector3(
                0,
                0.68,
                0.42
            ),

            new THREE.Vector3(
                0,
                0.07,
                1.28
            ),

            0.035,

            materials.darkMetal

        );

        // Hydraulic cylinder
        createRod(

            leg,

            new THREE.Vector3(
                0,
                1.05,
                0.445
            ),

            new THREE.Vector3(
                0,
                0.38,
                0.97
            ),

            0.038,

            materials.metal

        );

        // Hydraulic piston
        createRod(

            leg,

            new THREE.Vector3(
                0,
                0.38,
                0.97
            ),

            new THREE.Vector3(
                0,
                0.09,
                1.25
            ),

            0.018,

            materials.white

        );

        // Landing foot
        const foot = new THREE.Mesh(

            new THREE.CylinderGeometry(
                0.13,
                0.18,
                0.065,
                24
            ),

            materials.darkMetal

        );

        foot.position.set(
            0,
            0.0325,
            1.28
        );

        foot.castShadow = true;

        foot.receiveShadow = true;

        leg.add(foot);

        // Upper hinge
        const hinge = new THREE.Mesh(

            new THREE.SphereGeometry(
                0.075,
                16,
                16
            ),

            materials.metal

        );

        hinge.position.set(
            0,
            1.4,
            0.43
        );

        leg.add(hinge);

        // Orange safety marking
        const marking = new THREE.Mesh(

            new THREE.BoxGeometry(
                0.13,
                0.055,
                0.08
            ),

            materials.orange

        );

        marking.position.set(
            0,
            0.15,
            1.225
        );

        marking.rotation.x = -0.55;

        leg.add(marking);

        parent.add(leg);

        legs.push(leg);

    }

    return legs;

}


// ==================================================
// SIDE THRUSTERS
// ==================================================

function createSideThrusters(parent, materials) {

    const thrusters = {};

    for (const direction of [-1, 1]) {

        const thruster = new THREE.Group();

        const housing = new THREE.Mesh(

            new THREE.BoxGeometry(
                0.12,
                0.18,
                0.22
            ),

            materials.darkMetal

        );

        housing.castShadow = true;

        thruster.add(housing);

        const nozzle = new THREE.Mesh(

            new THREE.CylinderGeometry(
                0.065,
                0.045,
                0.11,
                20
            ),

            materials.metal

        );

        nozzle.rotation.z = -direction * Math.PI / 2;

        nozzle.position.x = direction * 0.08;

        thruster.add(nozzle);

        const exhaustPoint = new THREE.Object3D();

        exhaustPoint.position.x = direction * 0.145;

        thruster.add(exhaustPoint);

        thruster.position.set(
            direction * 0.46,
            3.38,
            0
        );

        parent.add(thruster);

        const name = direction === -1
            ? "left"
            : "right";

        thrusters[name] = {
            group: thruster,
            exhaustPoint,
        };

    }

    return thrusters;

}


// ==================================================
// NAVIGATION LIGHTS
// ==================================================

function createNavigationLights(parent, materials) {

    const red = new THREE.Mesh(

        new THREE.SphereGeometry(
            0.035,
            12,
            12
        ),

        materials.redLight

    );

    red.position.set(
        -0.40,
        3.15,
        0.265
    );

    parent.add(red);

    const green = new THREE.Mesh(

        new THREE.SphereGeometry(
            0.035,
            12,
            12
        ),

        materials.greenLight

    );

    green.position.set(
        0.40,
        3.15,
        0.265
    );

    parent.add(green);

    return {
        red,
        green,
    };

}


// ==================================================
// BODY DETAILS
// ==================================================

function createBodyDetails(parent, materials) {

    // Small metallic bolts
    const boltGeometry = new THREE.SphereGeometry(
        0.014,
        8,
        8
    );

    const bolts = new THREE.InstancedMesh(boltGeometry,materials.metal,60);
    const placement = new THREE.Matrix4();
    for (let i=0; i<60; i++) {
        const angle = i*Math.PI/10;
        const y = [1.14,2.61,3.19][Math.floor(i/20)];
        placement.makeTranslation(Math.cos(angle)*.462,y,Math.sin(angle)*.462);
        bolts.setMatrixAt(i,placement);
    }
    parent.add(bolts);

    // Side equipment panels
    for (const side of [-1, 1]) {

        const panel = new THREE.Mesh(

            new THREE.BoxGeometry(
                0.025,
                0.38,
                0.16
            ),

            materials.seam

        );

        panel.position.set(
            side * 0.458,
            1.85,
            0
        );

        panel.castShadow = true;

        parent.add(panel);

    }

}


// ==================================================
// CREATE COMPLETE ROCKET
// ==================================================

export function createRocket(scene) {

    const rocket = new THREE.Group();

    rocket.name = "RT-01";

    const body = new THREE.Group();

    const materials = createMaterials();
    const alloy = surfaceMaps('alloy', 2);
    for (const m of [materials.white, materials.metal, materials.darkMetal]) {
        Object.assign(m,alloy);
        m.normalScale.setScalar(.3);
    }

    createBody(body, materials);

    createNoseCone(body, materials);

    const engine = createMainEngine(
        body,
        materials
    );

    const legs = createLandingLegs(
        body,
        materials
    );

    const thrusters = createSideThrusters(
        body,
        materials
    );

    const lights = createNavigationLights(
        body,
        materials
    );

    createBodyDetails(body, materials);

    // Place rotation pivot near the rocket's center
    body.position.y = -2.0;

    rocket.add(body);

    // Rest the landing feet on the platform
    rocket.position.set(
        0,
        2.02,
        0
    );

    scene.add(rocket);

    return {

        group: rocket,

        body,

        engine,

        legs,

        thrusters,

        lights,

        materials,

    };

}


// ==================================================
// ROCKET VISUAL UPDATES
// ==================================================

export function updateRocket(
    rocket,
    elapsedTime
) {

    // Blinking navigation lights
    rocket.lights.red.visible =
        Math.sin(elapsedTime * 4) > 0;

    rocket.lights.green.visible =
        Math.sin(elapsedTime * 4 + 0.5) > 0;

}