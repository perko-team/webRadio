# Atmosphere and realistic environments

Contents: Aerial perspective · Height fog · Light shafts on WebGL · God rays on WebGPU · Volumetric fog volume · Sky and scattering · Aurora

## Aerial perspective

**Does:** Fades distant objects towards the sky color, with lower contrast and saturation. It is the strongest depth cue outdoors.
**Use when:** "No depth", far objects look as close as near ones, large scenes.
**Fixes:** Flat distance, cut-out skylines, visible far-plane clipping.
**Needs:** `FogExp2` or `Fog`, a matching background color.
**Steps:**
1. Take the fog color from the horizon of the sky, not from gray.
2. Place content in three layers: foreground, middle, background.
3. Tune density so the farthest layer is 60 to 90% fog.

```js run=webgl
const haze = new THREE.Color( 0xb7c9d9 );
scene.background = haze; scene.fog = new THREE.FogExp2( haze, 0.035 );
for ( let i = 0; i < 26; i ++ ) {
	const h = 2 + ( i * 37 % 7 ), t = new THREE.Mesh( new THREE.ConeGeometry( 1.6, h, 7 ), new THREE.MeshStandardMaterial( { color: 0x3b4d3a, flatShading: true } ) );
	t.position.set( ( i * 53 % 41 ) - 20, h / 2, - 6 - i * 2 ); scene.add( t );
}
```

**Parameters:** `FogExp2` transmission is exp(-(density × distance)²): 50% at distance 0.83 / density.
**Performance:** Free.
**Mistakes:** Fog color different from the background, which shows silhouettes in the wrong color. Fog dense enough to gray the foreground. `Sky` ignores scene fog, so match its horizon by eye.

## Height fog

**Does:** Fog that is dense near the ground and clears upward.
**Use when:** Valleys, swamps, floating islands, mornings, ravines.
**Fixes:** "Empty" scenes, objects without a base.
**Needs:** `exponentialHeightFogFactor` with `scene.fogNode` on WebGPU, or a patch of the fog chunks on WebGL.
**Steps:**
1. Choose the height where fog ends.
2. Combine height and distance, so near objects stay clear.
3. Match the color to the horizon.

```js run=webgpu
import { fog, color, uniform, exponentialHeightFogFactor } from 'three/tsl';
const density = uniform( 0.12 ), height = uniform( 1.2 );
scene.fogNode = fog( color( 0xcfdbe6 ), exponentialHeightFogFactor( density, height ) );
scene.background = new THREE.Color( 0xcfdbe6 );
```

```js run=webgl
// Patch the shared chunks once, before any material compiles. Affects every material with fog enabled.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying float vFogY;\n#endif';
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z; vFogY = ( inverse( viewMatrix ) * mvPosition ).y;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying float vFogY; uniform float fogDensity;\n#endif';
THREE.ShaderChunk.fog_fragment = /* glsl */`#ifdef USE_FOG
	float fogLow = exp( - max( vFogY, 0.0 ) * 1.4 );                       // 1.4 = falloff per meter
	float fogAmount = 1.0 - exp( - vFogDepth * fogDensity * fogLow );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogAmount );
#endif`;
scene.fog = new THREE.FogExp2( 0xcfdbe6, 0.12 ); scene.background = new THREE.Color( 0xcfdbe6 );
scene.traverse( o => { if ( o.isMesh ) o.material.needsUpdate = true; } );
```

**Parameters:** Falloff 0.5 thick layer, 3 thin ground mist.
**Performance:** Free.
**Mistakes:** Patching chunks after the first render without `needsUpdate`. The WebGL patch expects `FogExp2`.

## Light shafts on WebGL

**Does:** Fakes beams with additive geometry: cones for lamps, crossed quads for sun through trees or windows.
**Use when:** `WebGLRenderer`, few known light directions, mobile.
**Fixes:** "Add sun rays", lanterns without a visible beam.
**Needs:** A `ShaderMaterial` with additive blending, fade by height and view angle.
**Steps:**
1. Place a cone or open cylinder along the light.
2. Fade it along its length and at its edges.
3. Animate slow noise for dust.
4. Disable `depthWrite`.

```js run=webgl
const shaft = new THREE.Mesh( new THREE.CylinderGeometry( 0.25, 1.5, 4.4, 48, 1, true ), new THREE.ShaderMaterial( {
	uniforms: { uColor: { value: new THREE.Color( 0xffd9a0 ) }, uTime: { value: 0 }, uPower: { value: 0.9 } },
	vertexShader: `varying vec2 vUv; varying vec3 vN, vV;
		void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); vV = normalize( - mv.xyz ); gl_Position = projectionMatrix * mv; }`,
	fragmentShader: `uniform vec3 uColor; uniform float uTime, uPower; varying vec2 vUv; varying vec3 vN, vV;
		void main() {
			float edge = pow( abs( dot( normalize( vN ), normalize( vV ) ) ), 2.5 );            // hides the cone outline
			float along = pow( vUv.y, 1.6 ) * smoothstep( 0.0, 0.25, vUv.y );
			float dust = 0.8 + 0.2 * sin( vUv.x * 40.0 + uTime * 0.4 ) * sin( vUv.x * 17.0 - uTime * 0.25 );
			gl_FragColor = vec4( uColor * uPower * edge * along * dust, 1.0 );
			#include <colorspace_fragment>
		}`,
	blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide
} ) );
shaft.position.set( 0, 2.4, 0 ); scene.add( shaft );
scene.background = new THREE.Color( 0x18202c ); sun.intensity = 0.6;
const spot = new THREE.SpotLight( 0xffd9a0, 220, 0, 0.36, 0.7 ); spot.position.set( 0, 4.8, 0.01 ); spot.target = mesh; scene.add( spot );
const update = t => { shaft.material.uniforms.uTime.value = t; };
```

**Parameters:** `uPower`, exponent of `edge` (softness), cylinder radii (beam spread).
**Performance:** Cheap, but overlapping shafts add overdraw.
**Mistakes:** Objects do not block the beam, so place it with care. A visible hard outline or hard cut at the ground.

## God rays on WebGPU

**Does:** Marches through the shadow map, so real objects cut real beams.
**Use when:** Sun through trees, windows or clouds, on `WebGPURenderer`.
**Fixes:** Fake shafts that ignore geometry.
**Needs:** `godrays()` (r183+), a shadow-casting directional or point light, scene depth.
**Steps:**
1. Turn on shadows and fit the shadow camera: rays exist only inside it.
2. Create the effect from depth, camera and light.
3. Blur it and blend with depth awareness.

```js run=webgpu
import { pass, color } from 'three/tsl';
import { godrays } from 'three/addons/tsl/display/GodraysNode.js';
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js';
import { depthAwareBlend } from 'three/addons/tsl/display/depthAwareBlend.js';
renderer.shadowMap.enabled = true; sun.castShadow = true; sun.position.set( 5, 7, - 8 );
Object.assign( sun.shadow.camera, { left: - 12, right: 12, top: 12, bottom: - 12, near: 0.5, far: 40 } ); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set( 1024, 1024 );
for ( let i = 0; i < 6; i ++ ) { const slat = new THREE.Mesh( new THREE.BoxGeometry( 0.5, 5, 0.3 ), new THREE.MeshStandardMaterial( { color: 0x2c241d } ) ); slat.position.set( i * 1.1 - 2.8, 2.5, - 3 ); slat.castShadow = true; scene.add( slat ); }
scene.background = new THREE.Color( 0x3a4656 );
const renderPipeline = new THREE.RenderPipeline( renderer );
const scenePass = pass( scene, camera, { samples: 0 } ), depth = scenePass.getTextureNode( 'depth' );
const rays = godrays( depth, camera, sun ); rays.density.value = 0.9; rays.maxDensity.value = 0.8;
renderPipeline.outputNode = depthAwareBlend( scenePass.getTextureNode( 'output' ), bilateralBlur( rays.getTextureNode() ).getTextureNode(), depth, camera, { blendColor: color( 0xffd9a8 ) } );
```

**Parameters:** `raymarchSteps` 24 to 120, `density`, `maxDensity`, `distanceAttenuation`.
**Performance:** Medium. Steps are the main cost.
**Mistakes:** Density so high that everything is milky. A light that casts no shadow.

## Volumetric fog volume

**Does:** Fills a box with lit, noisy smoke that reacts to every light and shadow.
**Use when:** Stages, rooms with smoke, waterfalls mist, moody interiors on `WebGPURenderer`.
**Fixes:** Air that feels empty.
**Needs:** `VolumeNodeMaterial`, a separate low-resolution pass, blur, 3D noise.
**Steps:**
1. Put the volume mesh and its lights on their own layer.
2. Render that layer at 25 to 50% resolution.
3. Dither with `bayer16`, blur, then add over the scene.

```js run=webgpu
import { Fn, pass, screenCoordinate, screenUV, mx_fractal_noise_float, time, vec3, vec4 } from 'three/tsl';
import { bayer16 } from 'three/addons/tsl/math/Bayer.js';
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js';
const LAYER = 10;
scene.background = new THREE.Color( 0x0c0f16 ); sun.intensity = 0.3;
renderer.shadowMap.enabled = true;
const spot = new THREE.SpotLight( 0x8fc4ff, 500, 0, 0.45, 0.6 ); spot.position.set( - 3, 6, - 3 ); spot.target = mesh; spot.castShadow = true; spot.layers.enable( LAYER ); scene.add( spot );
const smoke = new THREE.VolumeNodeMaterial(); smoke.steps = 12; smoke.offsetNode = bayer16( screenCoordinate );
smoke.scatteringNode = Fn( ( { positionRay } ) => mx_fractal_noise_float( positionRay.mul( 0.6 ).add( vec3( time.mul( 0.1 ), 0, 0 ) ), 2 ).mul( 0.5 ).add( 0.6 ) );
const volume = new THREE.Mesh( new THREE.BoxGeometry( 14, 7, 12 ), smoke ); volume.position.y = 3.5; volume.receiveShadow = true;
volume.layers.disableAll(); volume.layers.enable( LAYER ); scene.add( volume );
const renderPipeline = new THREE.RenderPipeline( renderer );
const scenePass = pass( scene, camera, { samples: 0 } );
smoke.depthNode = scenePass.getTextureNode( 'depth' ).sample( screenUV );
const layers = new THREE.Layers(); layers.disableAll(); layers.enable( LAYER );
const fogPass = pass( scene, camera, { depthBuffer: false, samples: 0 } ); fogPass.setLayers( layers ); fogPass.setResolutionScale( 0.35 );
const soft = gaussianBlur( fogPass, 0.6 );
renderPipeline.outputNode = vec4( scenePass.rgb.mul( soft.a.oneMinus().max( 0 ) ).add( soft.rgb ), 1 );
```

**Parameters:** `steps`, resolution scale, scattering value, `scatteringAnisotropyNode` (forward glow towards the light).
**Performance:** Heavy: steps × lights × pixels. Lower the resolution first.
**Mistakes:** Lights missing from the volume layer. Too few steps without dithering, which shows bands.

## Sky and scattering

**Does:** Physically inspired sky: blue at noon, orange at sunset, with clouds.
**Use when:** A flat background color outdoors.
**Fixes:** Studio-like outdoor scenes.
**Needs:** `Sky` (WebGL) or `SkyMesh` (WebGPU), tone mapping, exposure around 0.5 to 0.7.
**Steps:**
1. Scale the sky inside the camera far plane.
2. Set the sun from elevation and azimuth, and reuse it for the light.
3. Bake it into `scene.environment` (environment-maps.md).

```js run=webgl
import { Sky } from 'three/addons/objects/Sky.js';
const sky = new Sky(); sky.scale.setScalar( 150 ); scene.add( sky );
const u = sky.material.uniforms;
u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.008; u.mieDirectionalG.value = 0.85;
u.cloudCoverage.value = 0.45; u.cloudDensity.value = 0.5; u.cloudElevation.value = 0.5;
sun.position.setFromSphericalCoords( 20, THREE.MathUtils.degToRad( 84 ), THREE.MathUtils.degToRad( 200 ) );
u.sunPosition.value.copy( sun.position ).normalize(); sun.color.set( 0xffa45c );
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.6;
const update = t => { u.time.value = t; };
```

**Parameters:** `rayleigh` blue scatter, `mieCoefficient` haze, `mieDirectionalG` sun glow size, cloud settings. `turbidity` is deprecated since r188.
**Performance:** Cheap.
**Mistakes:** Sky scale beyond `camera.far`. No tone mapping. Copying parameters from before r183: the result is different now.

## Aurora

**Does:** Draws glowing vertical curtains across the night sky.
**Use when:** Arctic and fantasy nights.
**Fixes:** Empty night sky.
**Needs:** Curved ribbons with an additive shader. True raymarched version: official `webgpu_volume_aurora` example.
**Steps:**
1. Bend a wide strip along a noisy curve.
2. Streak it vertically with stretched noise.
3. Bright green lower edge, fading to purple upward.

```js run=webgl
scene.background = new THREE.Color( 0x0b1230 ); sun.intensity = 0.5; sun.color.set( 0x9fb8ff );
const material = new THREE.ShaderMaterial( {
	uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
	vertexShader: `uniform float uTime; varying vec2 vUv;
		void main() { vUv = uv; vec3 p = position; p.z += sin( p.x * 0.22 + uTime * 0.15 ) * 4.0 + sin( p.x * 0.55 - uTime * 0.1 ) * 1.5; p.y += sin( p.x * 0.3 + uTime * 0.2 ) * 1.2; gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 ); }`,
	fragmentShader: `uniform float uTime; varying vec2 vUv;
		float h( float n ) { return fract( sin( n * 91.7 ) * 43758.5 ); }
		float n1( float x ) { float i = floor( x ), f = fract( x ); return mix( h( i ), h( i + 1.0 ), f * f * ( 3.0 - 2.0 * f ) ); }
		void main() {
			float streak = n1( vUv.x * 90.0 + uTime * 0.6 ) * 0.5 + n1( vUv.x * 28.0 - uTime * 0.3 ) * 0.5;
			float body = smoothstep( 0.0, 0.08, vUv.y ) * pow( 1.0 - vUv.y, 1.2 + streak * 2.0 );
			float ends = smoothstep( 0.0, 0.15, vUv.x ) * smoothstep( 1.0, 0.85, vUv.x );
			vec3 c = mix( vec3( 0.08, 0.95, 0.55 ), vec3( 0.5, 0.12, 0.9 ), smoothstep( 0.1, 0.75, vUv.y ) );
			gl_FragColor = vec4( c * body * ends * ( 0.05 + streak * 0.45 ), 1.0 );
			#include <colorspace_fragment>
		}`
} );
for ( let i = 0; i < 3; i ++ ) { const s = new THREE.Mesh( new THREE.PlaneGeometry( 60, 9, 160, 1 ), material ); s.position.set( i * 6 - 6, 9 + i * 1.5, - 34 - i * 5 ); scene.add( s ); }
const update = t => { material.uniforms.uTime.value = t; };
```

**Parameters:** Streak frequencies, ribbon height, color stops.
**Performance:** Cheap.
**Mistakes:** Fast motion: auroras drift slowly. Saturated color over the whole height.
