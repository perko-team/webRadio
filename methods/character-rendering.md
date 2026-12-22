# Character and object rendering

Contents: Skin · Eyes · Hair · Character lighting · Idle life · Thin translucent surfaces

Order that works: eyes, lighting, idle motion, skin, hair. Eyes and motion change how alive a character feels more than any shader.

## Skin

**Does:** Breaks the "plastic doll" look with roughness zones, fine pores, and light that bleeds red at the shadow border.
**Use when:** Faces and hands look like wax or plastic.
**Fixes:** Uniform shine, hard gray shadow border, flat pink color.
**Needs:** `MeshPhysicalMaterial`, roughness map, tiling pore normal map, wrap lighting or `MeshSSSNodeMaterial` for ears and fingers.
**Steps:**
1. Base roughness 0.45 to 0.6, T-zone and lips lower, cheeks higher.
2. Color zones: redder nose, ears and knuckles, yellower forehead, bluer jaw.
3. Add micro normals from a tiling pore texture at low strength.
4. Add a reddish band at the light terminator, as below.
5. Never use pure black shadows on skin.

```js run=webgl
const skin = new THREE.MeshPhysicalMaterial( { color: 0xc98d72, roughness: 0.5, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color( 0xffc9b0 ), specularIntensity: 0.7 } );
skin.onBeforeCompile = ( shader ) => {
	// Cheap subsurface approximation: red light wraps further around the terminator than green and blue.
	shader.fragmentShader = shader.fragmentShader.replace( '#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n#undef RE_Direct\n' + /* glsl */`
		void RE_Direct_Skin( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
			RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
			float ndl = dot( geometryNormal, directLight.direction );
			vec3 wrap = max( ( vec3( ndl ) + vec3( 0.45, 0.16, 0.1 ) ) / ( 1.0 + vec3( 0.45, 0.16, 0.1 ) ), 0.0 ) - max( ndl, 0.0 );
			reflectedLight.directDiffuse += max( wrap, 0.0 ) * directLight.color * BRDF_Lambert( material.diffuseColor );
		}
		#define RE_Direct RE_Direct_Skin` );
};
mesh.material = skin;
```

**Parameters:** Wrap vector per color channel: larger is softer and more translucent.
**Performance:** Almost free, compared to blur-based subsurface scattering.
**Mistakes:** Too much wrap, which looks like wax. One roughness value for the whole face. The code relies on internal chunk names: retest it after upgrades.

## Eyes

**Does:** Makes eyes wet, deep and focused.
**Use when:** A character looks dead or stares.
**Fixes:** Flat painted eyes, white glowing sclera.
**Needs:** Two layers: eyeball with iris, and a clear cornea with a bulge. Environment map for the highlight.
**Steps:**
1. Sclera off-white and slightly shaded by the lids, never pure white.
2. Dark limbal ring around the iris, darker top half of the iris.
3. Cornea shell with roughness near 0 on top.
4. Make sure one light gives a catchlight in the upper part of the eye.
5. Add small eye movements and blinking (Idle life).

```js run=webgl
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
scene.environment = new THREE.PMREMGenerator( renderer ).fromScene( new RoomEnvironment(), 0.02 ).texture; scene.environmentIntensity = 0.5;
const cv = document.createElement( 'canvas' ); cv.width = cv.height = 512; const g = cv.getContext( '2d' );
g.fillStyle = '#d9cfc6'; g.fillRect( 0, 0, 512, 512 ); g.translate( 256, 256 );
const iris = g.createRadialGradient( 0, 0, 30, 0, 0, 112 ); iris.addColorStop( 0, '#8a6a34' ); iris.addColorStop( 0.55, '#3f6b5a' ); iris.addColorStop( 0.85, '#23443f' ); iris.addColorStop( 1, '#0d1514' );
g.fillStyle = iris; g.beginPath(); g.arc( 0, 0, 112, 0, 7 ); g.fill();
for ( let i = 0; i < 160; i ++ ) { g.rotate( 2.4 ); g.strokeStyle = `rgba(${ i % 2 ? '230,220,170' : '10,20,18' },.22)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo( 44, 0 ); g.lineTo( 78 + i % 28, 3 ); g.stroke(); }
g.fillStyle = '#050505'; g.beginPath(); g.arc( 0, 0, 42, 0, 7 ); g.fill();
const map = new THREE.CanvasTexture( cv ); map.colorSpace = THREE.SRGBColorSpace;
const ball = new THREE.SphereGeometry( 1, 64, 48 ), p = ball.attributes.position, uv = ball.attributes.uv;
for ( let i = 0; i < p.count; i ++ ) uv.setXY( i, p.getZ( i ) > 0 ? 0.5 + p.getX( i ) * 0.55 : 0.02, p.getZ( i ) > 0 ? 0.5 + p.getY( i ) * 0.55 : 0.02 );   // project iris from the front (+Z)
mesh.geometry = ball; mesh.material = new THREE.MeshStandardMaterial( { map, roughness: 0.55 } );
const cornea = new THREE.Mesh( new THREE.SphereGeometry( 1.02, 64, 48 ), new THREE.MeshPhysicalMaterial( { transparent: true, opacity: 0.12, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false } ) );
mesh.add( cornea ); mesh.lookAt( camera.position );
```

**Parameters:** Iris diameter is about half of the visible eyeball width.
**Performance:** Trivial.
**Mistakes:** Pure white sclera. No occlusion under the upper lid. Both eyes perfectly parallel when looking at something close.

## Hair

**Does:** Replaces a helmet of hair with layered cards and a stretched highlight.
**Use when:** Hair or fur looks like solid plastic.
**Fixes:** Hard silhouette, round highlight spots.
**Needs:** Hair cards with alpha, `anisotropy` on `MeshPhysicalMaterial` with tangents or UVs along the strand. For fur: shell layers.
**Steps:**
1. Build cards in layers: solid base, break-up, flyaways.
2. Use `alphaTest` plus `alphaToCoverage`, not plain transparency.
3. Set anisotropy along the strand direction, roughness 0.3 to 0.5.
4. Darken roots, lighten tips, vary per card.

```js run=webgl
const cv = document.createElement( 'canvas' ); cv.width = 256; cv.height = 512; const g = cv.getContext( '2d' );
const rnd = THREE.MathUtils.seededRandom; rnd( 2 );
for ( let i = 0; i < 150; i ++ ) { const x = rnd() * 256, l = 330 + rnd() * 180; g.strokeStyle = `hsl(${ 22 + rnd() * 10 },45%,${ 20 + rnd() * 26 }%)`; g.lineWidth = 1.5 + rnd() * 2.5; g.beginPath(); g.moveTo( x, 0 ); g.quadraticCurveTo( x + ( rnd() - 0.5 ) * 20, l * 0.5, x + ( rnd() - 0.5 ) * 46, l ); g.stroke(); }
const map = new THREE.CanvasTexture( cv ); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
const hair = new THREE.MeshPhysicalMaterial( { map, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.4, anisotropy: 0.9, anisotropyRotation: Math.PI / 2 } );
const card = new THREE.PlaneGeometry( 0.6, 1.9, 1, 10 ), p = card.attributes.position;
for ( let i = 0; i < p.count; i ++ ) { const k = ( 0.95 - p.getY( i ) ) / 1.9; p.setXYZ( i, p.getX( i ), 1.06 * Math.cos( Math.min( k * 1.9, 1.5 ) ) - Math.max( 0, k - 0.79 ) * 1.6, 1.06 * Math.sin( Math.min( k * 1.9, 1.5 ) ) ); }
card.computeVertexNormals();
for ( let i = 0; i < 54; i ++ ) { const c = new THREE.Mesh( card, hair ); c.rotation.y = 0.95 + ( i / 53 ) * 4.4 + rnd() * 0.1; /* leaves the face (+Z) open */ c.scale.setScalar( 1 + ( i % 3 ) * 0.025 ); c.position.y = 1; scene.add( c ); }
mesh.material = new THREE.MeshStandardMaterial( { color: 0xc98d72, roughness: 0.55 } );
```

**Parameters:** `anisotropy` 0.6 to 1, `anisotropyRotation` until the highlight runs across the strands.
**Performance:** Overdraw heavy. 50 to 200 cards per head.
**Mistakes:** `transparent: true` sorting errors. Uniform color. Black hair at 0x000000: use very dark brown.

## Character lighting

**Does:** Models the face with a soft key, open shadows and a rim.
**Use when:** A character looks pasted on or flat, even with good materials.
**Fixes:** Flat face, no eye highlight, subject merges with the background.
**Needs:** Three-point lighting (lighting.md), environment map, tight shadow camera.
**Steps:**
1. Key at 45° from the front, slightly above the eyes, so the far cheek gets a small lit triangle (Rembrandt light).
2. Rim from behind, on the fill side.
3. Fit the shadow camera to the head and shoulders for eyelid and nose shadows.
4. Add a contact shadow at the feet.
5. Portrait camera: FOV 20 to 35, further away.

```js run=webgl
scene.traverse( o => { if ( o.isAmbientLight ) o.intensity = 0.15; } );
scene.background = new THREE.Color( 0x20252d ); ground.material.color.set( 0x33373d );
renderer.shadowMap.enabled = true;
sun.color.set( 0xffe3c8 ); sun.intensity = 3.4; sun.position.set( 5, 4.5, 6 ); sun.castShadow = true;
Object.assign( sun.shadow.camera, { left: - 2, right: 2, top: 3, bottom: - 1.5, near: 1, far: 20 } ); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = 0.01; sun.shadow.radius = 5;
const rim = new THREE.DirectionalLight( 0x9cc4ff, 5 ); rim.position.set( - 5, 4, - 6 ); scene.add( rim );
mesh.castShadow = mesh.receiveShadow = true;
const target = mesh.position.clone(), dir = camera.position.clone().sub( target ).normalize();
camera.fov = 24; camera.position.copy( target ).addScaledVector( dir, 10 ); camera.lookAt( target ); camera.updateProjectionMatrix();
```

**Parameters:** Key angle, key-to-fill ratio, FOV.
**Performance:** One shadow map.
**Mistakes:** Wide FOV close to the face, which distorts the nose. Light from below, unless horror is wanted.

## Idle life

**Does:** Adds breathing, weight shift, blinking and gaze, so a still character feels alive.
**Use when:** "More natural", "looks frozen", mannequin effect.
**Fixes:** Perfect stillness, looping robotic motion.
**Needs:** `AnimationMixer` base clip, additive offsets on bones, morph targets for blinking.
**Steps:**
1. Play the idle clip and offset its start and speed per character.
2. After `mixer.update`, add small procedural rotation to spine, neck and head.
3. Blink every 2 to 6 s, 0.15 s long, sometimes twice.
4. Move eyes first, then the head, about 0.1 to 0.2 s later.

```js run=webgl same-look
const head = new THREE.Group(); head.position.copy( mesh.position ); scene.add( head ); mesh.position.set( 0, 0, 0 ); head.add( mesh );
const eyes = [ - 0.33, 0.33 ].map( x => { const e = new THREE.Mesh( new THREE.SphereGeometry( 0.16, 24, 16 ), new THREE.MeshStandardMaterial( { color: 0x15100d, roughness: 0.1 } ) ); e.position.set( x, 0.12, 0.87 ); head.add( e ); return e; } );
let nextBlink = 2, blink = 0;
const noise = ( t, s ) => ( Math.sin( t * 0.7 + s ) + Math.sin( t * 1.13 + s * 2.1 ) * 0.6 + Math.sin( t * 2.3 + s * 3.7 ) * 0.25 ) / 1.85;   // never repeats visibly
const update = ( t, dt ) => {
	head.scale.y = 1 + Math.sin( t * 1.5 ) * 0.006;                       // breathing, about 14 per minute
	head.rotation.set( noise( t, 1 ) * 0.04, noise( t * 0.6, 5 ) * 0.12 + 0.2, noise( t * 0.8, 9 ) * 0.03 );
	if ( t > nextBlink ) { blink = 1; nextBlink = t + 2 + Math.random() * 4; }
	blink = Math.max( 0, blink - dt / 0.15 );
	const open = 1 - Math.sin( Math.min( blink, 1 ) * Math.PI ) * 0.95; eyes.forEach( e => e.scale.set( 1, open, 0.5 ) );
	// rigged model: apply the same offsets to bones after mixer.update( dt ), and blink through morphTargetInfluences
};
```

**Parameters:** Keep head motion under 3 to 7°.
**Performance:** Free.
**Mistakes:** One sine wave, which reads as a machine. Several characters in sync.

## Thin translucent surfaces

**Does:** Lets light pass through leaves, ears, candles, cloth and snow.
**Use when:** Backlit organic objects look opaque, dark and dead.
**Fixes:** Plastic leaves, stone-like wax.
**Needs:** `MeshSSSNodeMaterial` (WebGPU), a thickness map if available. WebGL alternative for solids: `transmission` with `thickness`.
**Steps:**
1. Place a light behind the object.
2. Set `thicknessColorNode` to the inner color: yellow-green for leaves, red for skin.
3. Lower power for a wide glow.

```js run=webgpu
import { color, float } from 'three/tsl';
const m = new THREE.MeshSSSNodeMaterial( { color: 0x4d7d2a, roughness: 0.6 } );
m.thicknessColorNode = color( 0x9fd23a ); m.thicknessDistortionNode = float( 0.3 ); m.thicknessAmbientNode = float( 0.05 );
m.thicknessAttenuationNode = float( 0.8 ); m.thicknessPowerNode = float( 3 ); m.thicknessScaleNode = float( 0.6 );
mesh.material = m;
const back = new THREE.PointLight( 0xfff0c0, 40 ); back.position.set( - 1.6, 2.4, - 2.6 ); scene.add( back );
```

**Parameters:** `thicknessPowerNode` focus of the glow, `thicknessScaleNode` strength, `thicknessDistortionNode` spread over the shape.
**Performance:** Cheap approximation, one term per light.
**Mistakes:** Using it with only front light, where nothing changes. The old `SubsurfaceScatteringShader` was removed in r188.
