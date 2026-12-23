# Lighting systems

Contents: Lighting baseline · Three-point lighting · Golden hour · Blue hour and night · Emissive and practical lights · Shells lit from inside · Fresnel rim on materials · Area lights · Baked bounce light with probes · Light mapping

## Lighting baseline

**Does:** Replaces "everything equally bright" with one dominant light, soft fill and visible shadows.
**Use when:** The scene feels flat. Do this before adding any effect.
**Fixes:** Flat lighting, no focal point, floating objects.
**Needs:** One `DirectionalLight` with shadows, environment or hemisphere fill, tone mapping.
**Steps:**
1. Remove `AmbientLight`, or reduce it to almost nothing.
2. Place the key light 30 to 60° to the side of the camera axis, not behind the camera.
3. Aim for a key-to-fill ratio of about 3:1 to 4:1 for natural, 8:1 or more for dramatic.
4. Give key and fill different color temperature: warm key, cool fill.
5. Turn on shadows and tone mapping.

```js run=webgl
scene.traverse( o => { if ( o.isAmbientLight ) o.intensity = 0; } );
sun.color.set( 0xffe2bf ); sun.intensity = 4.2; sun.position.set( 7, 6, 2 );
scene.add( new THREE.HemisphereLight( 0x9fbfe6, 0x5a4a3a, 0.9 ) );      // sky color above, ground bounce below
renderer.shadowMap.enabled = true; sun.castShadow = true;
sun.shadow.mapSize.set( 2048, 2048 ); sun.shadow.normalBias = 0.03;
Object.assign( sun.shadow.camera, { left: - 10, right: 10, top: 10, bottom: - 10, far: 40 } ); sun.shadow.camera.updateProjectionMatrix();
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.1;
```

**Parameters:** Intensities are physical since r155: `PointLight` and `SpotLight` use candela and fall off with distance squared, so values of 50 to 1000 are normal.
**Performance:** Each shadow-casting light re-renders the scene. One is usually enough.
**Mistakes:** Light placed at the camera, which removes all modelling. Adding lights to fix darkness: raise exposure first. Copying intensities from tutorials older than r155.

## Three-point lighting

**Does:** Separates a subject from the background: key shapes it, fill opens shadows, rim draws the outline.
**Use when:** Characters, products, hero objects, "make it cinematic".
**Fixes:** Subject blending into the background.
**Needs:** `SpotLight` or `RectAreaLight` key, weak fill, strong back light.
**Steps:**
1. Key: 45° to the side, 30 to 45° above, warm, soft penumbra.
2. Fill: opposite side, no shadow, about a quarter of the key.
3. Rim: behind and above the subject, pointing towards the camera side, cooler and strong.
4. Darken the background so the rim is visible.

```js run=webgl
scene.traverse( o => { if ( o.isAmbientLight ) o.intensity = 0.05; } ); sun.visible = false;
scene.background = new THREE.Color( 0x11151c );
const spot = ( color, power, pos, shadow = false ) => {
	const l = new THREE.SpotLight( color, power, 0, Math.PI / 6, 0.8 );
	l.position.set( ...pos ); l.target = mesh; l.castShadow = shadow; scene.add( l ); return l;
};
renderer.shadowMap.enabled = true;
const key = spot( 0xffd9b0, 320, [ 4, 5, 5 ], true ); key.shadow.mapSize.set( 2048, 2048 ); key.shadow.normalBias = 0.02; key.shadow.radius = 4;
spot( 0x9db8e8, 45, [ - 5, 2, 5 ] );
spot( 0x8fc0ff, 500, [ - 3, 5, - 6 ] );
renderer.toneMapping = THREE.ACESFilmicToneMapping;
```

**Parameters:** `penumbra` 0.5 to 1 softens the cone edge. Moving the key farther to the side makes it more dramatic.
**Performance:** Only the key needs shadows.
**Mistakes:** Fill as strong as the key. A rim that hits the camera-facing side. Lights with the same color.

## Golden hour

**Does:** Low, warm sun with long shadows, cool sky fill and haze.
**Use when:** "Warm", "sunset", "cinematic outdoor".
**Fixes:** Neutral noon light with no mood.
**Needs:** Directional light, `Sky` (environment-maps.md), fog in the horizon color.
**Steps:**
1. Lower the sun to 4 to 12° above the horizon, to the side or slightly behind the subject.
2. Color the sun orange and keep shadows blue, never gray.
3. Tint fog towards the color of the horizon near the sun.
4. Expose for the highlights.

```js run=webgl
scene.traverse( o => { if ( o.isAmbientLight ) o.intensity = 0; } );
sun.position.set( 14, 3, - 4 ); sun.color.set( 0xff9a4d ); sun.intensity = 6;
scene.add( new THREE.HemisphereLight( 0x7f9ccf, 0x6b4a35, 1.1 ) );
scene.background = new THREE.Color( 0xe8b48a ); scene.fog = new THREE.FogExp2( 0xe8b48a, 0.035 );
renderer.shadowMap.enabled = true; sun.castShadow = true; sun.shadow.mapSize.set( 2048, 2048 ); sun.shadow.normalBias = 0.04;
Object.assign( sun.shadow.camera, { left: - 14, right: 14, top: 14, bottom: - 14, far: 60 } ); sun.shadow.camera.updateProjectionMatrix();
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.05;
```

**With `Sky`:** the sky needs a lower exposure, so the sun must be stronger. Working set: AgX exposure 0.55, sun 13, `environmentIntensity` 0.55, elevation 10°, `mieCoefficient` 0.003, fog density 0.017. Full scene: examples/cinematic.html.
**Parameters:** Elevation controls shadow length: shadow = height / tan(elevation).
**Performance:** Long shadows need a larger shadow frustum, so consider `SunLight` cascades (shadows.md).
**Mistakes:** Neon green or blue surfaces contain almost no red, so they cannot show warm light: fix base color first. Making everything orange, including shadows. The warm and cool contrast is what sells it.

## Blue hour and night

**Does:** Cool, dim ambient from the sky with small warm sources as the focus.
**Use when:** Dusk, night city, winter village, moody scenes.
**Fixes:** Night made only by lowering brightness, which looks muddy.
**Needs:** Blue hemisphere light, weak moon or afterglow light, emissive windows, bloom.
**Steps:**
1. Keep the sky brighter than the ground.
2. Use saturated blue fill, and keep shadows readable.
3. Add warm emissive sources and real lights next to a few of them.
4. Add restrained bloom (post-processing.md).

```js run=webgl
scene.traverse( o => { if ( o.isAmbientLight ) o.intensity = 0; } );
scene.background = new THREE.Color( 0x27365c ); scene.fog = new THREE.FogExp2( 0x27365c, 0.03 );
scene.add( new THREE.HemisphereLight( 0x4a6cc0, 0x141824, 1.6 ) );
sun.color.set( 0x9fb8ff ); sun.intensity = 0.5; sun.position.set( - 6, 8, - 4 );
const lamp = new THREE.Mesh( new THREE.SphereGeometry( 0.14, 24, 16 ), new THREE.MeshStandardMaterial( { color: 0x000000, emissive: 0xffb060, emissiveIntensity: 9 } ) );
lamp.position.set( - 1.7, 1.7, 1 );
const light = new THREE.PointLight( 0xffa04d, 28, 12 ); lamp.add( light ); scene.add( lamp );
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.4;
```

**Parameters:** Warm sources around 2000 to 3000 K (0xffa04d to 0xffd6a0) against a sky above 9000 K.
**Performance:** Many point lights are costly on `WebGLRenderer`. Light only a few and leave the rest emissive. `WebGPURenderer` has `ClusteredLighting` for hundreds.
**Mistakes:** Pure black shadows. A real light for every window.

## Emissive and practical lights

**Does:** Makes visible sources (windows, lamps, screens) glow, and pairs them with a real light so they affect their surroundings.
**Use when:** Lit windows, lanterns, signs, engines, bioluminescence.
**Fixes:** Lamps that look painted, light with no visible source.
**Needs:** `emissive`, `emissiveIntensity`, `emissiveMap`, a companion light, bloom.
**Steps:**
1. Set `emissive` to the light color and push `emissiveIntensity` above 1.
2. Add a point, spot or rect light at the same place with the same color.
3. Vary intensity between sources and switch some off.
4. Add bloom with a threshold of about 1 so only true sources glow.

```js run=webgl
sun.intensity = 0.4; scene.background = new THREE.Color( 0x1a2238 );
const rnd = THREE.MathUtils.seededRandom; rnd( 5 );
for ( let i = 0; i < 12; i ++ ) {
	const on = rnd() > 0.3, w = new THREE.Mesh( new THREE.PlaneGeometry( 0.5, 0.7 ), new THREE.MeshStandardMaterial( {
		color: 0x10131a, roughness: 0.2, emissive: new THREE.Color().setHSL( 0.09 + rnd() * 0.04, 0.8, 0.6 ), emissiveIntensity: on ? 1.5 + rnd() * 3 : 0 } ) );
	w.position.set( - 2.4 + ( i % 6 ) * 0.9, 1 + Math.floor( i / 6 ) * 1.1, - 1.6 ); scene.add( w );
}
const glow = new THREE.RectAreaLight( 0xffb566, 5, 5, 2 );      // one light stands in for all windows
glow.position.set( 0, 1.5, - 1.5 ); glow.rotation.y = Math.PI; scene.add( glow );
const { RectAreaLightUniformsLib } = await import( 'three/addons/lights/RectAreaLightUniformsLib.js' ); RectAreaLightUniformsLib.init();
renderer.toneMapping = THREE.AgXToneMapping;
```

**Parameters:** `emissiveIntensity` 1 to 3 window, 5 to 20 bulb.
**Performance:** Emissive itself is free. Only the companion lights cost.
**Mistakes:** A point light right in front of a window burns a hotspot into the wall: use a spot light aimed outward and down. Expecting emissive to light other objects: it does not, unless you use SSGI, probes or baking. All windows with the same brightness.

## Shells lit from inside

**Does:** Makes thin paper, fabric or wax glow as if a lamp sits inside: bright near the flame, darker towards the outline and at the ribs.
**Use when:** Paper lanterns, lampshades, tents, candles.
**Fixes:** Lanterns that are evenly bright blobs, or painted balls that light nothing.
**Needs:** Emissive that depends on view angle and distance to the flame, plus a real `PointLight`.
**Steps:**
1. Compute the glow from the angle: seen at a grazing angle, light crosses more paper and gets weaker and redder.
2. Fade it with height from the flame, and darken the ribs.
3. Put a `PointLight` at the same place in the same color, so that the surroundings receive the light.

```js run=webgl
const paper = new THREE.MeshStandardMaterial( { color: 0xb5531c, roughness: 0.9 } );
paper.onBeforeCompile = ( shader ) => {
	shader.vertexShader = shader.vertexShader.replace( '#include <common>', '#include <common>\nvarying vec3 vShell;' ).replace( '#include <begin_vertex>', '#include <begin_vertex>\nvShell = position;' );
	shader.fragmentShader = shader.fragmentShader.replace( '#include <common>', '#include <common>\nvarying vec3 vShell;' ).replace( '#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
		float facing = abs( dot( normal, normalize( vViewPosition ) ) );
		float flame = exp( - pow( ( vShell.y + 0.12 ) * 2.2, 2.0 ) );                     // flame a little below the center
		float rib = smoothstep( 0.0, 0.25, abs( fract( vShell.y * 11.0 ) - 0.5 ) );
		totalEmissiveRadiance += mix( vec3( 0.75, 0.14, 0.02 ), vec3( 1.0, 0.6, 0.2 ), facing * flame ) * ( 0.25 + 1.9 * pow( facing, 1.5 ) * flame ) * ( 0.45 + 0.55 * rib );` );
};
const lantern = new THREE.Mesh( new THREE.SphereGeometry( 0.5, 48, 48 ).scale( 1, 1.25, 1 ), paper ); lantern.position.set( 1.5, 2.1, 0.6 );
const flameLight = new THREE.PointLight( 0xff9a45, 14, 9 ); lantern.add( flameLight ); scene.add( lantern );      // leave lantern.castShadow off, or the shell blocks its own light
scene.background = new THREE.Color( 0x141a30 ); sun.intensity = 0.4; sun.color.set( 0x8fa4d8 );
```

**Parameters:** The `1.9` is brightness: above 1 it is caught by bloom. The exponent on `facing` sets how dark the outline gets. Rib count 11 per meter.
**Performance:** Shader cost is small. Every point light costs on all materials: give real lights to the nearest few lanterns only.
**Mistakes:** Uniform emissive, which hides the form. Glow without a light, so the wall next to it stays dark. For objects lit from outside (leaves, skin), use translucency from character-rendering.md.

## Fresnel rim on materials

**Does:** Adds a soft bright edge where a surface turns away from the camera.
**Use when:** Dark objects melt into a dark background, stylized or night scenes, and a real light from behind is not practical.
**Fixes:** Lost outlines, dull round props.
**Needs:** View direction and normal, a color taken from the sky or a visible lamp.
**Steps:**
1. First try a real rim light (Three-point): it reacts to form and shadow.
2. Otherwise add `pow( 1 - dot( N, V ), 4 )` times a sky color.
3. Weight it by the up direction, so that undersides stay dark.

```js run=webgl
const rimmed = new THREE.MeshStandardMaterial( { color: 0x7a1f1a, roughness: 0.6 } );
rimmed.onBeforeCompile = ( shader ) => {
	shader.fragmentShader = shader.fragmentShader.replace( '#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
		float rimEdge = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 4.0 );
		float rimUp = 0.5 + 0.5 * inverseTransformDirection( normal, viewMatrix ).y;
		totalEmissiveRadiance += vec3( 0.55, 0.6, 1.0 ) * rimEdge * rimUp * 0.8;` );
};
mesh.material = rimmed; scene.background = new THREE.Color( 0x141a30 ); sun.intensity = 0.8;
```

**Parameters:** Exponent 3 wide to 6 thin. Strength 0.2 to 0.8.
**Performance:** Free.
**Mistakes:** Flat walls and floors: at grazing angles the whole face lights up, so use it on rounded objects. White rim everywhere, which looks like a hologram.

## Area lights

**Does:** Light from a rectangle, with soft, shaped highlights.
**Use when:** Windows, softboxes, screens, light strips.
**Fixes:** Tiny dot highlights on glossy objects.
**Needs:** `RectAreaLight`, `RectAreaLightUniformsLib.init()` on `WebGLRenderer`.
**Steps:**
1. Initialize the uniforms library once.
2. Size the light like the real source.
3. Pair it with a shadow-casting spot light, because area lights cast no shadows here.

```js run=webgl
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
RectAreaLightUniformsLib.init();
sun.intensity = 0.3;
const soft = new THREE.RectAreaLight( 0xfff0dd, 9, 2.5, 3 );
soft.position.set( - 4, 2.6, 2.5 ); soft.lookAt( mesh.position ); scene.add( soft );
mesh.material = new THREE.MeshStandardMaterial( { color: 0x2b4b6f, roughness: 0.25 } );
```

**Parameters:** Intensity is in nits: a larger area at the same intensity gives more light.
**Performance:** More expensive per pixel than a point light. Keep to a few.
**Mistakes:** Only `MeshStandardMaterial` and `MeshPhysicalMaterial` react to it. No shadows.

## Baked bounce light with probes

**Does:** Samples indirect light on a grid, so a red wall tints the floor next to it.
**Use when:** Interiors and courtyards on `WebGLRenderer`, where screen-space GI is not available.
**Fixes:** Dead gray shadows, rooms lit only by direct light.
**Needs:** `LightProbeGridWebGL` (r186+, named `LightProbeGrid` in r184 and r185). On `WebGPURenderer` use `LightProbeGrid`, or SSGI (post-processing.md).
**Steps:**
1. Size the grid to cover the area. Surfaces outside get nothing.
2. Bake after lights and static geometry are in place.
3. Use `bounces: 1` or more for light that travels further.

```js run=webgl
import { LightProbeGridWebGL } from 'three/addons/lighting/LightProbeGridWebGL.js';
scene.traverse( o => { if ( o.isAmbientLight ) o.intensity = 0; } );
renderer.shadowMap.enabled = true; sun.castShadow = true;
const wall = new THREE.Mesh( new THREE.BoxGeometry( 0.2, 4, 7 ), new THREE.MeshStandardMaterial( { color: 0xc42a1c } ) );
wall.position.set( - 2.2, 2, 0 ); scene.add( wall );
const probes = new LightProbeGridWebGL( 9, 5, 9, 6, 4, 6 ); probes.position.set( 0, 2.4, 0 );
probes.bake( renderer, scene, { cubemapSize: 16, near: 0.05, far: 60, bounces: 1 } );
scene.add( probes );
```

**Parameters:** Probe count trades accuracy for bake time and memory. `cubemapSize` 8 to 32.
**Performance:** Bake cost is probes × 6 renders × (1 + bounces). Runtime is cheap.
**Mistakes:** Probes inside walls, which leak darkness. Using the old `LightProbe`: since r188 it no longer contributes light.

## Light mapping

**Does:** Stores full lighting in a texture, for the best static quality at almost no runtime cost.
**Use when:** Static architecture and showrooms, mobile targets.
**Fixes:** Noise and cost of real-time global illumination.
**Needs:** A bake from Blender (Cycles) exported as a texture, a second UV set, `lightMap`.
**Steps:**
1. Unwrap a second, non-overlapping UV channel.
2. Bake diffuse direct and indirect without color.
3. Load it, set `texture.channel = 1`, assign to `material.lightMap`.
4. Remove the lights that were baked, or they count twice.

```js run=webgl
// maps.aoMap stands in for a baked lightmap here
const lightMap = maps.aoMap.clone(); lightMap.channel = 1; lightMap.colorSpace = THREE.SRGBColorSpace;   // .hdr/.exr stay linear
ground.geometry.setAttribute( 'uv1', ground.geometry.attributes.uv.clone() );
lightMap.repeat.set( 6, 6 );
ground.material = new THREE.MeshStandardMaterial( { color: 0x9a938a, lightMap, lightMapIntensity: 2 } );
sun.intensity = 0.6;
```

**Parameters:** `lightMapIntensity`, `texture.channel`.
**Performance:** One texture read. Best quality per millisecond available.
**Mistakes:** Overlapping UVs in channel 1. Moving objects in a lightmapped scene need probes to match.
