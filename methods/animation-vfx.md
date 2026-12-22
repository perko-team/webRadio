# Animation and VFX

Contents: Falling snow, rain and dust · Spray and sparks · Smoke and vapor · Vortex · Wind in vegetation · Light trails · Camera motion

Motion rule: nothing real moves at constant speed or in perfect sync. Vary phase, speed and size per element.

## Falling snow, rain and dust

**Does:** Fills the air with particles that wrap around the camera forever.
**Use when:** Weather, dust in light, underwater particles.
**Fixes:** Empty, static air.
**Needs:** `Points` with a shader that computes position from time, so nothing is updated on the CPU.
**Steps:**
1. Random start positions in a box.
2. Fall with modulo, sway with sine per particle.
3. Size by distance, fade near the camera.
4. Three size groups give depth: near large and soft, far small.

```js run=webgl
const count = 5000, box = new THREE.Vector3( 16, 9, 16 ), pos = new Float32Array( count * 3 ), seed = new Float32Array( count ), rnd = THREE.MathUtils.seededRandom; rnd( 3 );
for ( let i = 0; i < count; i ++ ) { pos.set( [ rnd() * box.x, rnd() * box.y, rnd() * box.z ], i * 3 ); seed[ i ] = rnd(); }
const geo = new THREE.BufferGeometry(); geo.setAttribute( 'position', new THREE.BufferAttribute( pos, 3 ) ); geo.setAttribute( 'seed', new THREE.BufferAttribute( seed, 1 ) );
const material = new THREE.ShaderMaterial( {
	uniforms: { uTime: { value: 0 }, uBox: { value: box }, uScale: { value: renderer.getDrawingBufferSize( new THREE.Vector2() ).y } }, transparent: true, depthWrite: false,
	vertexShader: `uniform float uTime, uScale; uniform vec3 uBox; attribute float seed; varying float vA;
		void main() {
			vec3 p = position; p.y -= uTime * ( 0.6 + seed * 0.6 ); p.x += sin( uTime * ( 0.5 + seed ) + seed * 40.0 ) * 0.35 + uTime * 0.25; p.z += cos( uTime * 0.6 + seed * 70.0 ) * 0.3;
			p = mod( p - cameraPosition + uBox * 0.5, uBox ) - uBox * 0.5 + cameraPosition;          // wraps around the camera
			vec4 mv = viewMatrix * vec4( p, 1.0 ); vA = smoothstep( 0.4, 1.6, - mv.z ) * smoothstep( 8.0, 5.0, - mv.z ) * ( p.y > 0.0 ? 1.0 : 0.0 );
			gl_PointSize = uScale * ( 0.018 + seed * 0.03 ) / - mv.z; gl_Position = projectionMatrix * mv;
		}`,
	fragmentShader: 'varying float vA; void main() { float d = length( gl_PointCoord - 0.5 ); gl_FragColor = vec4( vec3( 0.95, 0.97, 1.0 ), smoothstep( 0.5, 0.1, d ) * vA * 0.9 );\n#include <colorspace_fragment>\n}'
} );
const snow = new THREE.Points( geo, material ); snow.frustumCulled = false; scene.add( snow );
const update = t => { material.uniforms.uTime.value = t; };
```

**Parameters:** Fall speed: dust 0.05, snow 1, rain 9 m/s. Rain needs stretched quads instead of points.
**Performance:** One draw call. 5k to 50k points are fine on desktop.
**Mistakes:** Updating position arrays in JavaScript. All particles the same size. `Points` size is limited to 1 pixel on `WebGPURenderer`: use instanced sprites there.

## Spray and sparks

**Does:** Short-lived particles with launch velocity and gravity.
**Use when:** Waterfall base, fountains, fire sparks, impacts.
**Fixes:** Water and fire that end abruptly.
**Needs:** Age from time, ballistic formula, soft sprite.
**Steps:**
1. Each particle loops with its own offset.
2. Position = start + v·t + ½·g·t².
3. Grow and fade over life.

```js run=webgpu
import { instanceIndex, hash, time, vec3, vec2, uv, float, smoothstep, color, sin, cos } from 'three/tsl';
const count = 2500, i = instanceIndex;
const life = float( 0.7 ).add( hash( i ).mul( 0.6 ) ), age = time.add( hash( i.add( 11 ) ).mul( 10 ) ).mod( life ), k = age.div( life );
const a = hash( i.add( 23 ) ).mul( 6.283 ), speed = hash( i.add( 37 ) ).mul( 1.3 ).add( 0.3 );
const velocity = vec3( cos( a ).mul( speed ), hash( i.add( 51 ) ).mul( 2.6 ).add( 1.6 ), sin( a ).mul( speed ) );
const spray = new THREE.SpriteNodeMaterial( { transparent: true, depthWrite: false } );
spray.positionNode = vec3( - 1.8, 0.05, 1 ).add( velocity.mul( age ) ).add( vec3( 0, - 4.9, 0 ).mul( age.mul( age ) ) );
spray.scaleNode = vec2( k.mul( 0.1 ).add( 0.025 ) );
spray.colorNode = color( 0xf2fbff );
spray.opacityNode = smoothstep( 0.5, 0.0, uv().sub( 0.5 ).length() ).mul( k.oneMinus() ).mul( 0.6 );
const sprites = new THREE.Sprite( spray ); sprites.count = count; sprites.frustumCulled = false; scene.add( sprites );
```

**Parameters:** Life, launch speed, gravity, growth.
**Performance:** All on the GPU, one draw call.
**Mistakes:** No size variation. Additive blending for water: it is for fire and sparks.

## Smoke and vapor

**Does:** Rising wisps that expand, twist and dissolve.
**Use when:** Chimneys, hot drinks, fog patches, exhaust.
**Fixes:** Cotton-ball smoke, solid white tubes.
**Needs:** A few large soft sprites, or one strip with scrolling noise. `softParticles()` on WebGPU hides hard cuts with geometry.
**Steps:**
1. Use a tall card facing the camera.
2. Scroll noise upward, wider and weaker with height.
3. Cut with a noise threshold, so it breaks into wisps.

```js run=webgl
const vapor = new THREE.Mesh( new THREE.PlaneGeometry( 1.4, 3, 1, 1 ).translate( 0, 1.5, 0 ), new THREE.ShaderMaterial( {
	uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
	vertexShader: `varying vec2 vUv; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4( 0.0, position.y, 0.0, 1.0 ); mv.x += position.x; gl_Position = projectionMatrix * mv; }`,   // cylindrical billboard
	fragmentShader: /* glsl */`uniform float uTime; varying vec2 vUv;
		float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
		float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1.0 ), f.x ), f.y ); }
		float fbm( vec2 p ) { return n( p ) * 0.5 + n( p * 2.1 + 3.0 ) * 0.27 + n( p * 4.3 + 9.0 ) * 0.14; }
		void main() {
			float y = vUv.y, x = ( vUv.x - 0.5 ) * 2.0;
			x += ( fbm( vec2( y * 2.0 - uTime * 0.35, 1.7 ) ) - 0.45 ) * 1.8 * y;                       // sway grows with height
			float width = mix( 0.1, 0.62, y ), body = smoothstep( width, 0.0, abs( x ) );
			float wisps = smoothstep( 0.22, 0.75, fbm( vec2( x * 2.2 / width * 0.35, y * 3.0 - uTime * 0.6 ) ) + body * 0.35 );
			float a = body * wisps * smoothstep( 0.0, 0.06, y ) * pow( 1.0 - y, 1.1 );
			gl_FragColor = vec4( vec3( 0.92, 0.94, 0.97 ), a * 0.75 );
			#include <colorspace_fragment>
		}`
} ) );
vapor.position.set( - 1.7, 0, 1.2 ); scene.add( vapor );
const update = t => { vapor.material.uniforms.uTime.value = t + 5; };
```

**Parameters:** Rise speed, spread, threshold.
**Performance:** One quad. Watch overdraw with many.
**Mistakes:** Sprites that rotate too fast. Pure white smoke at night: tint it by the scene light.

## Vortex

**Does:** Spins particles around an axis, faster near the center, rising with height.
**Use when:** Snow swirls, tornadoes, magic, portals.
**Fixes:** Straight, lifeless particle motion.
**Needs:** Cylindrical coordinates in the shader.
**Steps:**
1. Give each particle radius, height and phase.
2. Angular speed proportional to 1/radius.
3. Widen the radius with height, add slight noise.

```js run=webgpu
import { instanceIndex, hash, time, vec3, vec2, uv, smoothstep, sin, cos, color } from 'three/tsl';
const i = instanceIndex, h = hash( i.add( 5 ) ).add( time.mul( 0.08 ) ).fract();
const radius = h.mul( 1.5 ).add( 0.35 ).mul( hash( i ).mul( 0.5 ).add( 0.75 ) );
const angle = hash( i.add( 9 ) ).mul( 6.283 ).add( time.mul( 1.6 ).div( radius ) );
const m = new THREE.SpriteNodeMaterial( { transparent: true, depthWrite: false } );
m.positionNode = vec3( cos( angle ).mul( radius ), h.mul( 3.8 ), sin( angle ).mul( radius ) );
m.scaleNode = vec2( hash( i.add( 13 ) ).mul( 0.04 ).add( 0.02 ) ); m.colorNode = color( 0xffffff );
m.opacityNode = smoothstep( 0.5, 0.1, uv().sub( 0.5 ).length() ).mul( smoothstep( 0, 0.1, h ) ).mul( smoothstep( 1, 0.75, h ) );
const vortex = new THREE.Sprite( m ); vortex.count = 4000; vortex.frustumCulled = false; scene.add( vortex );
```

**Parameters:** Spin, rise speed, funnel shape.
**Performance:** One draw call.
**Mistakes:** Constant angular speed, which looks like a rigid spinning object.

## Wind in vegetation

**Does:** Bends plants by gusts that travel across the field.
**Use when:** Static or identically swaying plants.
**Fixes:** Frozen nature.
**Needs:** Vertex offset weighted by height squared, world-space phase.
**Steps:**
1. Weight = (height / total)², so roots stay fixed.
2. A slow, large gust plus fast, small flutter.
3. Take the phase from world position, not from the instance index.

```js run=webgpu
import { positionLocal, instanceIndex, hash, time, mx_noise_float, vec3, color, mix, sin, cos, transformNormalToView } from 'three/tsl';
const blade = new THREE.PlaneGeometry( 0.05, 0.8, 1, 5 ).translate( 0, 0.4, 0 ), bp = blade.attributes.position;
for ( let k = 0; k < bp.count; k ++ ) bp.setX( k, bp.getX( k ) * ( 1 - bp.getY( k ) / 0.82 ) );
const i = instanceIndex, x = hash( i ).mul( 9 ).sub( 4.5 ), z = hash( i.add( 77 ) ).mul( 7 ).sub( 4 ), a = hash( i.add( 5 ) ).mul( 6.283 );
const size = hash( i.add( 31 ) ).mul( 0.6 ).add( 0.6 ), k = positionLocal.y.div( 0.8 ), bend = k.mul( k );
const gust = mx_noise_float( vec3( x.mul( 0.35 ).sub( time.mul( 0.9 ) ), z.mul( 0.35 ), time.mul( 0.15 ) ) ).add( 0.35 );
const flutter = sin( time.mul( 7 ).add( a.mul( 9 ) ) ).mul( 0.03 );
const grass = new THREE.MeshStandardNodeMaterial( { side: THREE.DoubleSide, roughness: 0.8 } );
grass.positionNode = vec3( positionLocal.x.mul( cos( a ) ).add( x ).add( gust.add( flutter ).mul( bend ).mul( 0.5 ) ), positionLocal.y.mul( size ).sub( gust.abs().mul( bend ).mul( 0.12 ) ), positionLocal.x.mul( sin( a ) ).add( z ) );
grass.colorNode = mix( color( 0x1f3312 ), color( 0x8fae45 ), k ).mul( hash( i.add( 3 ) ).mul( 0.4 ).add( 0.75 ) ); grass.normalNode = transformNormalToView( vec3( 0, 1, 0 ) );   // lit like the ground, no dark blades
const field = new THREE.InstancedMesh( blade, grass, 14000 ), id = new THREE.Matrix4(); for ( let n = 0; n < field.count; n ++ ) field.setMatrixAt( n, id );
field.frustumCulled = false; scene.add( field );
```

**Parameters:** Gust scale and speed, bend strength.
**Performance:** GPU only. Reduce blade segments and density far away.
**Mistakes:** The same sine for all plants. Shadows that do not move: node materials share `positionNode` with the shadow pass, on WebGL set `customDepthMaterial`.

## Light trails

**Does:** Streaks of head and tail lights, as in long exposure photos.
**Use when:** Night city, speed, energy lines.
**Fixes:** Empty night roads.
**Needs:** Tubes along a curve with an emissive shader and bloom.
**Steps:**
1. Draw the lane as `CatmullRomCurve3`.
2. Animate dashes along U with soft tails.
3. White-yellow one direction, red the other.

```js run=webgl
scene.background = new THREE.Color( 0x141a2e ); sun.intensity = 0.3; ground.material.color.set( 0x22242a );
const uTime = { value: 0 };
const trail = ( z, color, dir ) => {
	const curve = new THREE.CatmullRomCurve3( [ [ - 14, z - 3 ], [ - 5, z ], [ 3, z + 0.6 ], [ 14, z - 2 ] ].map( p => new THREE.Vector3( p[ 0 ], 0.12, p[ 1 ] ) ) );
	scene.add( new THREE.Mesh( new THREE.TubeGeometry( curve, 120, 0.025, 6 ), new THREE.ShaderMaterial( {
		uniforms: { uTime, uColor: { value: new THREE.Color( color ) }, uDir: { value: dir } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
		vertexShader: 'varying float vU; void main() { vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
		fragmentShader: `uniform float uTime, uDir; uniform vec3 uColor; varying float vU;
			void main() { float s = fract( vU * 4.0 * uDir - uTime * 0.5 ); float cars = 0.25 + pow( s, 3.0 ) * 2.5; gl_FragColor = vec4( uColor * cars * smoothstep( 0.0, 0.1, vU ) * smoothstep( 1.0, 0.9, vU ), 1.0 );\n#include <colorspace_fragment>\n}`
	} ) ) );
};
for ( let i = 0; i < 4; i ++ ) { trail( 1.8 + i * 0.22, 0xffe2b0, 1 ); trail( 3 + i * 0.22, 0xff2a14, - 1 ); }
const update = t => { uTime.value = t; };
```

**Parameters:** Dash count, tail exponent, speed.
**Performance:** Cheap. Merge tubes for many lanes.
**Mistakes:** Even intensity along the line. No bloom.

## Camera motion

**Does:** Moves the camera with weight: eased, slightly imperfect, with a clear subject.
**Use when:** "Cinematic", turntables, intros, scroll scenes.
**Fixes:** Robotic orbit, sudden starts, floating viewpoint.
**Needs:** Frame-rate independent damping, low-amplitude noise, long lens.
**Steps:**
1. Use FOV 25 to 40 and compose on thirds.
2. Use `damp` for follow, never a plain lerp per frame.
3. Add handheld noise below 0.3°.
4. Put something in the foreground for parallax.

```js run=webgl
const goal = new THREE.Vector3( 2.6, 1.5, 5.4 ), look = new THREE.Vector3( 0, 1, 0 ), { damp } = THREE.MathUtils;
camera.fov = 32; camera.updateProjectionMatrix();
const update = ( t, dt ) => {
	camera.position.set( damp( camera.position.x, goal.x, 1.6, dt ), damp( camera.position.y, goal.y, 1.6, dt ), damp( camera.position.z, goal.z, 1.6, dt ) );
	camera.lookAt( look );
	camera.rotateX( Math.sin( t * 0.9 ) * 0.0025 + Math.sin( t * 2.3 ) * 0.001 ); camera.rotateY( Math.sin( t * 0.7 + 2 ) * 0.003 );
};
```

**Parameters:** Damping 1 (heavy) to 6 (snappy).
**Performance:** Free.
**Mistakes:** Constant-speed orbit. Shake that makes viewers sick. Ignoring `prefers-reduced-motion`.
