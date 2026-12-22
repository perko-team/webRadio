# Water and reflections

Contents: Planar reflection · Ocean surface · Flowing water with a flow map · Caustics · Bioluminescence and glow lines

Version note: `Refractor` and `Water2` for `WebGLRenderer` were removed in r188. `Water`, `Reflector`, `WaterMesh` and `Water2Mesh` remain.

## Planar reflection

**Does:** Renders the scene mirrored through one plane, for exact reflections.
**Use when:** Calm water, mirrors, polished floors.
**Fixes:** Water that is only a blue plane.
**Needs:** `Reflector` (WebGL) or `reflector()` from `three/tsl` (WebGPU).
**Steps:**
1. Use it on one flat surface.
2. Distort the lookup with a moving normal map.
3. Blend by Fresnel: weak from above, strong at grazing angles.

```js run=webgpu
import { reflector, texture, uv, time, vec2, color, mix, positionViewDirection, normalView } from 'three/tsl';
const wave = texture( maps.normalMap, uv().mul( 8 ).add( vec2( time.mul( 0.02 ), 0 ) ) ).rg.sub( 0.5 );
const mirror = reflector( { resolutionScale: 0.5 } );
mirror.target.rotation.x = - Math.PI / 2; scene.add( mirror.target );
mirror.uvNode = mirror.uvNode.add( wave.mul( 0.06 ) );
const fresnel = positionViewDirection.dot( normalView ).saturate().oneMinus().pow( 3 ).mul( 0.9 ).add( 0.08 );
const water = new THREE.MeshStandardNodeMaterial( { roughness: 0.2 } );
water.colorNode = color( 0x0b3a40 ); water.emissiveNode = mix( color( 0x000000 ), mirror, fresnel );
ground.material = water;
```

```js run=webgl
import { Reflector } from 'three/addons/objects/Reflector.js';
const mirror = new Reflector( new THREE.PlaneGeometry( 12, 12 ), { textureWidth: 1024, textureHeight: 1024, clipBias: 0.003, color: 0x8a9499 } );
mirror.rotation.x = - Math.PI / 2; mirror.position.y = 0.01; scene.add( mirror );
```

**Parameters:** Resolution, distortion strength, Fresnel exponent.
**Performance:** Renders the scene again. Exclude small objects through layers.
**Mistakes:** Several reflectors at once. A perfect mirror for outdoor water.

## Ocean surface

**Does:** Animated water with reflection, sun glitter and waves from a normal map.
**Use when:** Sea, lakes, harbours.
**Fixes:** Flat turquoise water.
**Needs:** `Water` (WebGL) or `WaterMesh` (WebGPU), a tileable water normal map with `RepeatWrapping`.
**Steps:**
1. Share the sun direction and color with the light.
2. Set `size` for wave scale and `distortionScale` for roughness.
3. Animate the `time` uniform.

```js run=webgl
import { Water } from 'three/addons/objects/Water.js';
const water = new Water( new THREE.PlaneGeometry( 200, 200 ), {
	textureWidth: 512, textureHeight: 512, waterNormals: maps.normalMap,      // use a real water normal map here
	sunDirection: sun.position.clone().normalize(), sunColor: 0xfff0d8, waterColor: 0x0c3038, distortionScale: 2.2, fog: false
} );
water.rotation.x = - Math.PI / 2; water.position.y = 0.35; water.material.uniforms.size.value = 6; scene.add( water );
const update = ( t, dt ) => { water.material.uniforms.time.value += dt * 0.6; };
```

**Parameters:** `distortionScale` 1 calm to 8 rough, `size` larger gives smaller waves.
**Performance:** One extra scene render for the reflection.
**Mistakes:** Waves too large for the world scale, which makes an ocean look like a bathtub. No shoreline: add foam or a depth fade where water meets land.

## Flowing water with a flow map

**Does:** Moves texture along a direction field with two blended phases, so it flows without stretching.
**Use when:** Waterfalls, rivers, streams, lava.
**Fixes:** Water as sliding stripes.
**Needs:** A flow direction (texture, vertex color or constant), a noise texture, alpha.
**Steps:**
1. Sample noise twice, half a cycle apart, and cross-fade.
2. Stretch noise along the flow for strands.
3. Cut holes with alpha, more towards the edges.
4. Add spray particles and mist where it lands (animation-vfx.md).

```js run=webgl
const falls = new THREE.Mesh( new THREE.PlaneGeometry( 1.6, 4.5, 1, 1 ), new THREE.ShaderMaterial( {
	uniforms: { uTime: { value: 0 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
	vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
	fragmentShader: /* glsl */`uniform float uTime; varying vec2 vUv;
		float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
		float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1.0 ), f.x ), f.y ); }
		float strands( vec2 p ) { return n( p * vec2( 26.0, 2.2 ) ) * 0.55 + n( p * vec2( 60.0, 5.0 ) ) * 0.3 + n( p * vec2( 9.0, 1.2 ) ) * 0.25; }
		void main() {
			vec2 flow = vec2( ( n( vUv * vec2( 4.0, 1.5 ) ) - 0.5 ) * 0.12, - 1.0 );            // replace with a flow map: texture.rg * 2 - 1
			float t = uTime * 0.7, a = fract( t ), b = fract( t + 0.5 );
			float w = mix( strands( vUv - flow * a ), strands( vUv + 7.3 - flow * b ), abs( a * 2.0 - 1.0 ) );
			float edge = smoothstep( 0.0, 0.3, vUv.x ) * smoothstep( 1.0, 0.7, vUv.x );
			float alpha = smoothstep( 0.38, 0.75, w + edge * 0.3 - ( 1.0 - edge ) * 0.35 );
			gl_FragColor = vec4( mix( vec3( 0.28, 0.5, 0.55 ), vec3( 0.95, 0.99, 1.0 ), smoothstep( 0.45, 0.85, w ) ), alpha );
			#include <colorspace_fragment>
		}`
} ) );
falls.position.set( - 2.4, 2.25, 0 ); scene.add( falls );
const update = t => { falls.material.uniforms.uTime.value = t; };
```

**Parameters:** Speed, stretch ratio (26 to 2.2), alpha threshold.
**Performance:** Six noise evaluations per pixel. Use a texture for wide falls.
**Mistakes:** One phase only, which jumps on every loop. Even density across the width.

## Caustics

**Does:** Projects moving bright lines on surfaces below water.
**Use when:** Shallow water, pools, beaches, underwater.
**Fixes:** Seabeds with no light movement.
**Needs:** A caustic pattern added to the light received by the floor. Physically based version: `webgpu_caustics` example.
**Steps:**
1. Build thin bright lines from overlapping warped waves.
2. Add them to the floor material in world space.
3. Fade with depth and in shadow.

```js run=webgl
const material = new THREE.MeshStandardMaterial( { color: 0xb9a878, roughness: 0.95 } ), uTime = { value: 0 };
material.onBeforeCompile = ( shader ) => {
	shader.uniforms.uTime = uTime;
	shader.vertexShader = shader.vertexShader.replace( '#include <common>', '#include <common>\nvarying vec3 vCPos;' ).replace( '#include <fog_vertex>', '#include <fog_vertex>\nvCPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;' );
	shader.fragmentShader = shader.fragmentShader
		.replace( '#include <common>', /* glsl */`#include <common>
			varying vec3 vCPos; uniform float uTime;
			float caustic( vec2 p, float t ) {                                   // iterated warped sines
				p = mod( p, 6.28318 ) - 250.0; vec2 i = p; float c = 1.0;
				for ( int k = 0; k < 4; k ++ ) { float s = t * ( 1.0 - 3.5 / float( k + 1 ) ); i = p + vec2( cos( s - i.x ) + sin( s + i.y ), sin( s - i.y ) + cos( s + i.x ) ); c += 1.0 / length( p * 0.005 / vec2( sin( i.x + s ), cos( i.y + s ) ) ); }
				return pow( abs( 1.17 - pow( c / 4.0, 1.4 ) ), 8.0 );
			}` )
		.replace( '#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
			reflectedLight.directDiffuse *= vec3( 0.5, 0.82, 0.95 ) * ( 0.7 + 1.6 * min( caustic( vCPos.xz * 1.6, uTime * 0.5 ), 2.0 ) );` );
};
ground.material = material;
const update = t => { uTime.value = t; };
```

**Parameters:** Scale (1.6), speed, strength. The tint absorbs red as water does.
**Performance:** Four iterations per pixel.
**Mistakes:** Adding it as emissive: then it also shines in shadow. Multiplying direct light, as here, avoids that.

## Bioluminescence and glow lines

**Does:** Glowing threads and sparks that follow water movement or a hull.
**Use when:** Night water, magic, sci-fi surfaces.
**Fixes:** Night water that is a black surface.
**Needs:** Ridged noise as emissive, a mask around the object, bloom.
**Steps:**
1. Use ridged noise for thin lines.
2. Limit it to the area around the disturbance.
3. Push above 1 so bloom catches it.

```js run=webgpu
import { positionWorld, mx_noise_float, mx_fractal_noise_float, vec2, vec3, time, color, smoothstep, pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
scene.background = new THREE.Color( 0x131a3c ); sun.intensity = 0.4;
const p = positionWorld.xz, warp = mx_fractal_noise_float( vec3( p.mul( 0.5 ), time.mul( 0.08 ) ), 2 );
const line = mx_noise_float( vec3( p.mul( 1.1 ).add( warp.mul( 1.6 ) ), time.mul( 0.1 ) ) ).abs().oneMinus().pow( 22 );
const near = smoothstep( 4.5, 0.9, p.sub( vec2( 0, 0 ) ).length() );
const water = new THREE.MeshStandardNodeMaterial( { color: 0x050b1c, roughness: 0.15 } );
water.emissiveNode = color( 0x18c8ff ).mul( line ).mul( near ).mul( 2.2 );
ground.material = water;
const renderPipeline = new THREE.RenderPipeline( renderer ), scenePass = pass( scene, camera );
renderPipeline.outputNode = scenePass.add( bloom( scenePass, 0.35, 0.4, 0.6 ) );
```

**Parameters:** The exponent (22) sets line thinness, the radius sets reach.
**Performance:** Three noise evaluations.
**Mistakes:** Glow over the whole surface: it needs dark areas to read.
