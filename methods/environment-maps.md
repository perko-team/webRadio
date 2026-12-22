# Environment maps and image-based lighting

Contents: HDRI environment · Environment without assets · Environment from the scene sky · Local reflections

## HDRI environment

**Does:** Lights every PBR material from a full 360° photo, giving soft directional fill and real reflections.
**Use when:** Any scene that should look realistic. It is the largest single gain for the least code.
**Fixes:** Flat fill light, black or plastic metals, objects that do not belong to their background.
**Needs:** `HDRLoader` (named `RGBELoader` before r180), `EXRLoader` or `UltraHDRLoader`, `EquirectangularReflectionMapping`, `scene.environment`.
**Steps:**
1. Pick an HDRI that matches the time of day and place in the scene.
2. Assign it to `scene.environment`. The renderer prefilters it.
3. Remove `AmbientLight` and `HemisphereLight`, or lower them strongly.
4. Rotate it so its sun matches the `DirectionalLight` that casts shadows.
5. Set exposure last.

```js
// Not run in tests: needs an .hdr file.
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
const hdr = await new HDRLoader().loadAsync( '/hdri/overcast_street_2k.hdr' );
hdr.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = hdr;
scene.environmentIntensity = 0.8;
scene.environmentRotation.y = Math.PI * 0.35;
scene.background = hdr; scene.backgroundRotation.copy( scene.environmentRotation );
scene.backgroundBlurriness = 0.15;                    // hides low resolution, adds depth of field feeling
```

**Parameters:** `environmentIntensity` fill strength. `environmentRotation` and `backgroundRotation` must match (their direction was changed in r184). `backgroundBlurriness` 0 to 1.
**Performance:** 1K is enough for lighting, 2K to 4K only when the image is also the visible background. UltraHDR JPEG or KTX2 cut the download.
**Mistakes:** Using a JPG sky as environment: it has no real highlights, so metals stay dull. Leaving the old ambient light on, which washes out contrast. The HDRI casts no shadows by itself, so keep one shadow-casting light.

## Environment without assets

**Does:** Generates a studio-like environment from a small built-in scene, or from your own emissive panels.
**Use when:** No HDRI is available, product shots, prototypes.
**Fixes:** Same as above, with no download.
**Needs:** `PMREMGenerator.fromScene`, `RoomEnvironment` or a custom light-card scene.
**Steps:**
1. Build a dark room with a few bright `MeshBasicMaterial` panels (values above 1 are allowed).
2. Use large panels for soft gradients, thin strips for crisp edge highlights.
3. Convert once with `fromScene`.

```js run=webgl
const studio = new THREE.Scene(); studio.background = new THREE.Color( 0x15171c );
const panel = ( w, h, color, power, pos ) => {
	const m = new THREE.Mesh( new THREE.PlaneGeometry( w, h ), new THREE.MeshBasicMaterial( { color: new THREE.Color( color ).multiplyScalar( power ), side: THREE.DoubleSide } ) );
	m.position.set( ...pos ); m.lookAt( 0, 0, 0 ); studio.add( m );
};
panel( 6, 4, 0xfff1dd, 9, [ 5, 5, 4 ] );        // key softbox
panel( 1, 8, 0xbcd4ff, 14, [ - 7, 2, - 2 ] );   // cool rim strip
panel( 10, 10, 0x8899aa, 0.6, [ 0, 8, 0 ] );    // dim ceiling
scene.environment = new THREE.PMREMGenerator( renderer ).fromScene( studio, 0.02 ).texture;
scene.traverse( o => { if ( o.isAmbientLight ) o.intensity = 0; } );
sun.intensity = 1;
mesh.material = new THREE.MeshStandardMaterial( { color: 0xc4c6c6, metalness: 1, roughness: 0.22 } );
```

**Parameters:** Second argument of `fromScene` blurs the result. Panel power sets contrast.
**Performance:** One-time cost at load.
**Outdoor variant:** replace the panels with a large sphere, blue-white above and ground color below the horizon, plus one small bright disc for the sun. It lights the scene without changing `scene.background`.
**Mistakes:** Even brightness on all sides, which gives reflections with no shape. Dispose the generator after use in long-lived apps.

## Environment from the scene sky

**Does:** Renders the procedural sky into the environment, so fill light and reflections follow time of day.
**Use when:** Outdoor scenes with `Sky`, day and night cycles, golden hour.
**Fixes:** Objects lit in a different color than the sky behind them.
**Needs:** `Sky`, `PMREMGenerator`, a sun direction shared with the light.
**Steps:**
1. Compute one sun vector and give it to both the sky and the light.
2. Hide the sun disc while baking, because the light already represents it.
3. Rebuild only when the sun has moved noticeably, and dispose the previous target.

```js run=webgl
import { Sky } from 'three/addons/objects/Sky.js';
const sky = new Sky(); sky.scale.setScalar( 150 );
const u = sky.material.uniforms; u.rayleigh.value = 2; u.mieCoefficient.value = 0.006; u.showSunDisc.value = 0;
const dir = new THREE.Vector3().setFromSphericalCoords( 1, THREE.MathUtils.degToRad( 90 - 9 ), THREE.MathUtils.degToRad( 60 ) );
u.sunPosition.value.copy( dir ); sun.position.copy( dir ).multiplyScalar( 20 );
sun.color.set( 0xffb070 ); sun.intensity = 4;
const envScene = new THREE.Scene(); envScene.add( sky );
const bounce = new THREE.Mesh( new THREE.CircleGeometry( 60, 48 ), new THREE.MeshBasicMaterial( { color: 0x6b5a48 } ) );
bounce.rotation.x = - Math.PI / 2; bounce.position.y = - 1; envScene.add( bounce );   // sunlit ground: undersides get its color
const target = new THREE.PMREMGenerator( renderer ).fromScene( envScene );
scene.environment = target.texture; scene.environmentIntensity = 0.6;
scene.add( sky );                                  // moves the sky back into the visible scene
scene.traverse( o => { if ( o.isAmbientLight ) o.intensity = 0; } );
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 0.7;
```

**Parameters:** Sun elevation 2 to 10° golden hour, 45°+ midday. `rayleigh` deepens blue and orange, `mieCoefficient` adds haze around the sun. Starting point for a clear day: sun 30 to 45° high, intensity 7, `environmentIntensity` 0.3, AgX exposure 0.8. A weak sun with a strong environment looks overcast.
**Performance:** Do not rebuild every frame. Every few seconds, or per 1° of sun movement, is enough.
**Mistakes:** Mismatch between sky sun and light direction. Default output with no tone mapping, where the sky burns out. The look of `Sky` changed in r183.

## Local reflections

**Does:** Captures the actual surroundings with a cube camera, so a hero object reflects its own room.
**Use when:** Reflective hero object in an interior, or a scene very different from the global HDRI.
**Fixes:** Chrome that reflects an unrelated forest.
**Needs:** `CubeCamera`, `WebGLCubeRenderTarget`. For flat mirrors see water.md, for full-screen SSR see post-processing.md.
**Steps:**
1. Place the cube camera at the object center.
2. Hide the object, update, show it.
3. Assign the result to that material only.

```js run=webgl
const target = new THREE.WebGLCubeRenderTarget( 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter } );
const probe = new THREE.CubeCamera( 0.1, 100, target ); probe.position.copy( mesh.position ); scene.add( probe );
mesh.visible = false; probe.update( renderer, scene ); mesh.visible = true;
mesh.material = new THREE.MeshStandardMaterial( { color: 0xf0f0f0, metalness: 1, roughness: 0.05, envMap: target.texture } );
```

**Parameters:** Resolution 128 to 512. `envMapIntensity` applies to `material.envMap`.
**Performance:** Six scene renders per update. Update once for static scenes, or every few frames when things move.
**Mistakes:** Updating every frame by default. Expecting correct parallax on large flat surfaces.
