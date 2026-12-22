# Shaders and procedural materials

Contents: Extending a PBR material · Procedural surface on WebGL · Node material with noise · Texture splatting · Snow accumulation · Interior mapping · Lit facade · Procedural wood

Choose by renderer: `WebGLRenderer` = `onBeforeCompile`, or node materials through `WebGLNodesHandler` (r184+, with limits: no VSM, MRT or transmission). `WebGPURenderer` = node materials only.

## Extending a PBR material

**Does:** Adds custom logic to `MeshStandardMaterial` while keeping its lights, shadows, fog and environment.
**Use when:** A custom look is needed on WebGL. Prefer this over a new `ShaderMaterial`, which loses PBR lighting.
**Fixes:** Custom shaders that look unlit or ignore shadows.
**Needs:** `onBeforeCompile`, knowledge of the shader chunks.
**Steps:**
1. Pass world position from the vertex shader.
2. Change `diffuseColor` after `map_fragment`, `roughnessFactor` after `roughnessmap_fragment`, `normal` after `normal_fragment_maps`, `totalEmissiveRadiance` after `emissivemap_fragment`.
3. Store uniforms on the material for later updates.
4. Set `customProgramCacheKey` when the injected code differs between materials.

```js run=webgl
const material = new THREE.MeshStandardMaterial( { color: 0x8b8378, roughness: 0.9 } );
material.userData.uniforms = { uWet: { value: 0.8 } };
material.onBeforeCompile = ( shader ) => {
	Object.assign( shader.uniforms, material.userData.uniforms );
	shader.vertexShader = shader.vertexShader
		.replace( '#include <common>', '#include <common>\nvarying vec3 vWPos;' )
		.replace( '#include <fog_vertex>', '#include <fog_vertex>\nvWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;' );
	shader.fragmentShader = shader.fragmentShader
		.replace( '#include <common>', '#include <common>\nvarying vec3 vWPos; uniform float uWet; float wet;' )
		.replace( '#include <map_fragment>', `#include <map_fragment>
			wet = uWet * smoothstep( 1.1, 0.3, vWPos.y );          // wet from the ground up
			diffuseColor.rgb *= mix( 1.0, 0.45, wet );             // wet surfaces are darker` )
		.replace( '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.12, wet );' );
};
material.customProgramCacheKey = () => 'wet-v1';
mesh.material = material;
```

**Parameters:** Your own uniforms.
**Performance:** Wetness needs an environment map to show reflections. Avoid many noise octaves on full-screen surfaces.
**Mistakes:** `replace` on a chunk that does not exist fails silently: check the chunk names in `ShaderLib/meshphysical.glsl.js`. Vertex displacement without a matching `customDepthMaterial` gives wrong shadows. With instancing, `transformed` is before `instanceMatrix`.

## Procedural surface on WebGL

**Does:** Gives plaster, soil, bark or stone color, roughness and relief from one noise height, without UVs or image files.
**Use when:** A `WebGLRenderer` scene has plain colored materials and no textures.
**Fixes:** Every object with the same smooth finish.
**Needs:** `onBeforeCompile`, value noise, screen derivatives for relief.
**Steps:**
1. Sample noise in object space, so it sticks to moving objects.
2. Fade each octave when it gets smaller than a pixel. Procedural noise has no mipmaps, so otherwise it shimmers.
3. Drive color, roughness and relief from the same height.
4. Clamp relief at grazing angles, or it sparkles.
5. Give each material its own scale and values: wood, plaster and grass must not share one recipe.

```js run=webgl
function proceduralSurface( { color, dark, scale = 3, rough = [ 0.65, 0.95 ], relief = 0.03 } ) {
	const m = new THREE.MeshStandardMaterial( { color } );
	const uniforms = { uDark: { value: new THREE.Color( dark ) }, uScale: { value: scale }, uRough: { value: new THREE.Vector2( ...rough ) }, uRelief: { value: relief } };
	m.onBeforeCompile = ( shader ) => {
		Object.assign( shader.uniforms, uniforms );
		shader.vertexShader = shader.vertexShader.replace( '#include <common>', '#include <common>\nvarying vec3 vObj;' ).replace( '#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;' );
		shader.fragmentShader = shader.fragmentShader
			.replace( '#include <common>', /* glsl */`#include <common>
				varying vec3 vObj; uniform vec3 uDark; uniform float uScale, uRelief; uniform vec2 uRough; float surfH;
				float h13( vec3 p ) { p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
				float vnoise( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
					return mix( mix( mix( h13( i ), h13( i + vec3( 1, 0, 0 ) ), f.x ), mix( h13( i + vec3( 0, 1, 0 ) ), h13( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
						mix( mix( h13( i + vec3( 0, 0, 1 ) ), h13( i + vec3( 1, 0, 1 ) ), f.x ), mix( h13( i + vec3( 0, 1, 1 ) ), h13( i + 1.0 ), f.x ), f.y ), f.z ); }
				float fbm( vec3 p ) { float px = length( fwidth( p ) ), s = 0.0, a = 0.5;
					for ( int i = 0; i < 4; i ++ ) { s += a * mix( vnoise( p ), 0.5, smoothstep( 0.4, 1.2, px ) ); p = p * 2.03 + 17.0; px *= 2.03; a *= 0.5; } return s / 0.9375; }` )
			.replace( '#include <map_fragment>', '#include <map_fragment>\nsurfH = fbm( vObj * uScale ); diffuseColor.rgb = mix( uDark, diffuseColor.rgb, smoothstep( 0.3, 0.65, surfH ) );' )
			.replace( '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( uRough.y, uRough.x, smoothstep( 0.3, 0.7, surfH ) );' )
			.replace( '#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
				{ vec3 dx = dFdx( - vViewPosition ), dy = dFdy( - vViewPosition ), r1 = cross( dy, normal ), r2 = cross( normal, dx ); float det = dot( dx, r1 ) * faceDirection;
				vec3 slope = uRelief * ( dFdx( surfH ) * r1 + dFdy( surfH ) * r2 ) * sign( det ) / max( abs( det ), 1e-9 );
				slope *= smoothstep( 0.05, 0.35, abs( dot( normal, normalize( vViewPosition ) ) ) ) * min( 1.0, 1.2 / max( length( slope ), 1e-5 ) );
				normal = normalize( normal - slope ); }` );
	};
	m.customProgramCacheKey = () => 'procedural-surface';
	return m;
}
mesh.material = proceduralSurface( { color: 0xcdb692, dark: 0x8f7a5c, scale: 3, relief: 0.12 } );          // plaster
ground.material = proceduralSurface( { color: 0x5f7038, dark: 0x5b4a35, scale: 0.8, relief: 0.25 } );        // grass and bare soil
```

**Parameters:** `scale` is noise cells per unit, `relief` is height in world units, `rough` is the range from high to low places.
**Performance:** Four octaves of 3D noise per pixel. Lower the count for ground that fills a phone screen.
**Mistakes:** Object space ignores scale: a stretched object gets stretched noise. The same recipe on everything, which gives everything the same look again.

## Node material with noise

**Does:** Builds layered procedural color, roughness and relief in TSL, for WebGPU and WebGL 2.
**Use when:** New projects on `WebGPURenderer`: stone, dirt, rust, marble.
**Fixes:** Flat materials without any texture files.
**Needs:** `MeshStandardNodeMaterial`, `mx_fractal_noise_float`, `mx_worley_noise_float`, `bumpMap` from `three/tsl`.
**Steps:**
1. Large noise for color zones.
2. Fine noise for grain.
3. Reuse the same height for color, roughness and bump, so they agree.

```js run=webgpu
import { positionWorld, mx_fractal_noise_float, mx_worley_noise_float, mix, color, bumpMap, smoothstep } from 'three/tsl';
const p = positionWorld;
const zones = mx_fractal_noise_float( p.mul( 0.9 ), 4 ).mul( 0.5 ).add( 0.5 );
const cracks = smoothstep( 0.0, 0.22, mx_worley_noise_float( p.mul( 2.2 ) ) );
const grain = mx_fractal_noise_float( p.mul( 14 ), 3 );
const height = cracks.mul( 0.6 ).add( grain.mul( 0.25 ) );
const material = new THREE.MeshStandardNodeMaterial();
material.colorNode = mix( color( 0x5b5348 ), color( 0xa39a86 ), zones ).mul( cracks.mul( 0.5 ).add( 0.5 ) );
material.roughnessNode = zones.mul( 0.25 ).add( 0.7 );
material.normalNode = bumpMap( height, 0.6 );
mesh.material = ground.material = material;
```

**Parameters:** Position multiplier is frequency. Second noise argument is octaves.
**Performance:** Count octaves: this uses 7 plus one Worley. Lower them with distance.
**Mistakes:** `positionWorld` on moving objects: use `positionLocal`. Large height differences, which give noisy normals.

## Texture splatting

**Does:** Blends several materials on one surface by slope, height and noise: moss on rock, dirt on road.
**Use when:** Terrain, cliffs and ruins have one uniform texture.
**Fixes:** Rock without life, hard border between grass and stone.
**Needs:** Two or more material sets, a mask from slope and noise.
**Steps:**
1. Take the up-facing amount from the world normal.
2. Distort it with noise so the border is irregular.
3. Sharpen it with `smoothstep`, and blend color and roughness together.

```js run=webgl
const material = new THREE.MeshStandardMaterial( { map: maps.map, normalMap: maps.normalMap, roughness: 0.85 } );
material.onBeforeCompile = ( shader ) => {
	shader.vertexShader = shader.vertexShader
		.replace( '#include <common>', '#include <common>\nvarying vec3 vSPos; varying vec3 vSNor;' )
		.replace( '#include <fog_vertex>', '#include <fog_vertex>\nvSPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vSNor = normalize( mat3( modelMatrix ) * objectNormal );' );
	shader.fragmentShader = shader.fragmentShader
		.replace( '#include <common>', '#include <common>\nvarying vec3 vSPos; varying vec3 vSNor; float moss;' )
		.replace( '#include <map_fragment>', /* glsl */`#include <map_fragment>
			float detail = texture2D( map, vSPos.xz * 0.6 + vSPos.y * 0.4 ).g;
			moss = smoothstep( 0.45, 0.65, normalize( vSNor ).y * 0.75 + detail * 0.6 );
			vec3 green = mix( vec3( 0.045, 0.085, 0.018 ), vec3( 0.16, 0.24, 0.05 ), detail * 1.6 );
			diffuseColor.rgb = mix( diffuseColor.rgb, green, moss );` )
		.replace( '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 1.0, moss );' );
};
mesh.material = material;
```

**Parameters:** Thresholds set how much is covered. The detail weight sets how ragged the border is.
**Performance:** One read per extra layer and map.
**Mistakes:** A linear cross-fade, which looks like fog between two textures. Height-based blending keeps moss in the crevices.

## Snow accumulation

**Does:** Covers up-facing surfaces with snow that has thickness, and thins on slopes.
**Use when:** Winter scenes. The same idea works for sand, dust and ash.
**Fixes:** White ground next to bare roofs, snow that looks like paint.
**Needs:** World normal, noise, vertex offset, matching depth material for shadows.
**Steps:**
1. Mask by world normal Y, broken up by noise.
2. Push vertices up where the mask is high.
3. Use off-white, rough, slightly blue in shade.

```js run=webgpu
import { positionLocal, positionWorld, normalWorldGeometry, normalLocal, mx_fractal_noise_float, smoothstep, mix, color, float, uniform } from 'three/tsl';
const amount = uniform( 0.6 );                                       // 0 = bare, 1 = buried
const n = mx_fractal_noise_float( positionWorld.mul( 2.5 ), 3 ).mul( 0.18 );
const edge = float( 1 ).sub( amount );
const snow = smoothstep( edge, edge.add( 0.12 ), normalWorldGeometry.y.add( n ) );
scene.traverse( o => {
	if ( ! o.isMesh ) return;
	const m = new THREE.MeshStandardNodeMaterial();
	m.colorNode = mix( color( o.material.color ), color( 0xe9eff6 ), snow );
	m.roughnessNode = mix( float( 0.7 ), float( 0.92 ), snow );
	if ( o === mesh ) m.positionNode = positionLocal.add( normalLocal.mul( snow ).mul( 0.07 ) );    // needs dense, smooth geometry
	o.material = m;
} );
```

**Parameters:** `amount` can be animated to let snow build up. The 0.12 width is border softness.
**Performance:** Three noise octaves per pixel.
**Mistakes:** Displacing hard-edged boxes, which splits them at the corners: add bevels or a separate snow mesh. Pure white albedo, which clips.

## Interior mapping

**Does:** Fakes a full room behind each window with ray-box math on one flat quad.
**Use when:** Windows seen from outside: shops, houses, towers.
**Fixes:** Windows that are flat yellow or black rectangles.
**Needs:** A shader that intersects the view ray with a box in tangent space.
**Steps:**
1. Take the view direction in the local space of the wall.
2. Intersect it with walls, floor and back plane of a unit room per window.
3. Shade each plane, vary color and light by a room id hash.
4. Add glass reflection on top through low roughness.

```js run=webgl
const material = new THREE.MeshStandardMaterial( { color: 0x000000, roughness: 0.15 } );
material.onBeforeCompile = ( shader ) => {
	shader.vertexShader = shader.vertexShader
		.replace( '#include <common>', '#include <common>\nvarying vec3 vRay; varying vec2 vWin;' )
		.replace( '#include <begin_vertex>', '#include <begin_vertex>\nvWin = uv * vec2( 4.0, 3.0 ); vRay = position - ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz;' );
	shader.fragmentShader = shader.fragmentShader
		.replace( '#include <common>', '#include <common>\nvarying vec3 vRay; varying vec2 vWin; float hash21( vec2 p ) { return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 43758.5453 ); }' )
		.replace( '#include <emissivemap_fragment>', /* glsl */`
			vec2 id = floor( vWin ), f = fract( vWin );
			vec3 rd = normalize( vRay ); rd.z = - abs( rd.z );                   // plane faces +Z, room extends to -Z
			vec3 inv = 1.0 / ( rd + vec3( 1e-5 ) ), ro = vec3( f, 0.0 );
			float tx = ( step( 0.0, rd.x ) - ro.x ) * inv.x, ty = ( step( 0.0, rd.y ) - ro.y ) * inv.y, tz = - 0.9 * inv.z;
			float t = min( tz, min( tx, ty ) ); vec3 hit = ro + rd * t;
			float rnd = hash21( id );
			vec3 wall = mix( vec3( 0.85, 0.62, 0.38 ), vec3( 0.55, 0.66, 0.75 ), step( 0.7, rnd ) );
			vec3 room = wall * ( t == ty ? ( rd.y > 0.0 ? 1.0 : 0.35 ) : t == tx ? 0.65 : 0.8 );
			if ( t == tz ) room *= mix( 1.0, 0.35, step( abs( hit.x - 0.3 - rnd * 0.4 ), 0.13 ) * step( hit.y, 0.55 ) );   // furniture silhouette
			room *= exp( hit.z * 0.9 ) * mix( 0.15, 1.6, step( 0.3, hash21( id + 7.0 ) ) );                          // depth falloff, some rooms off
			float frame = step( 0.06, f.x ) * step( f.x, 0.94 ) * step( 0.08, f.y ) * step( f.y, 0.92 );
			totalEmissiveRadiance = room * frame;
			diffuseColor.rgb = mix( vec3( 0.32, 0.27, 0.22 ), vec3( 0.0 ), frame );` );
};
const facade = new THREE.Mesh( new THREE.PlaneGeometry( 5, 3.6 ), material ); facade.position.set( - 0.4, 2, 0.4 ); facade.rotation.y = 0.35; scene.add( facade );
mesh.visible = false;
```

**Parameters:** `vec2( 4, 3 )` windows per quad, `0.9` room depth, share of lit rooms.
**Performance:** Very cheap: constant math, no geometry, no extra draw calls.
**Mistakes:** Rooms are square in UV space, so match windows per quad to the quad proportions. The code assumes a plane that faces +Z in local space.

## Lit facade

**Does:** Lights random windows on instanced towers, in one draw call.
**Use when:** City at dusk or night, seen from a distance.
**Fixes:** Box cities, towers where all windows are equal.
**Needs:** `InstancedMesh`, a window grid in local position scaled by instance size.
**Steps:**
1. Derive the window cell from local position times real size.
2. Hash cell and instance for on or off, warmth and brightness.
3. Only on walls, never on roofs.

```js run=webgl
const material = new THREE.MeshStandardMaterial( { color: 0x2a2f3a, roughness: 0.6 } );
material.onBeforeCompile = ( shader ) => {
	shader.vertexShader = shader.vertexShader
		.replace( '#include <common>', '#include <common>\nvarying vec3 vCell; varying vec3 vNo; varying float vSeed;' )
		.replace( '#include <begin_vertex>', /* glsl */`#include <begin_vertex>
			vec3 sz = vec3( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 1 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );
			vCell = ( position + 0.5 ) * sz; vNo = normal; vSeed = float( gl_InstanceID );` );
	shader.fragmentShader = shader.fragmentShader
		.replace( '#include <common>', '#include <common>\nvarying vec3 vCell; varying vec3 vNo; varying float vSeed; float h3( vec3 p ) { return fract( sin( dot( p, vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.55 ); }' )
		.replace( '#include <emissivemap_fragment>', /* glsl */`
			vec2 q = vec2( abs( vNo.x ) > 0.5 ? vCell.z : vCell.x, vCell.y ) * vec2( 5.0, 4.0 );
			vec2 c = floor( q ), g = fract( q ); float side = abs( vNo.x ) > 0.5 ? 1.0 : 0.0, seed = floor( vSeed + 0.5 );
			float win = step( 0.2, g.x ) * step( g.x, 0.8 ) * step( 0.25, g.y ) * step( g.y, 0.8 ) * ( 1.0 - step( 0.5, abs( vNo.y ) ) );
			float on = step( 0.55, h3( vec3( c, seed + side * 17.0 ) ) );
			vec3 tint = mix( vec3( 1.0, 0.62, 0.28 ), vec3( 0.85, 0.92, 1.0 ), step( 0.75, h3( vec3( c.yx, seed ) ) ) );
			totalEmissiveRadiance += win * on * tint * ( 0.4 + 1.6 * h3( vec3( c, seed + 3.0 ) ) );` );
};
const towers = new THREE.InstancedMesh( new THREE.BoxGeometry(), material, 60 ), o = new THREE.Object3D(), rnd = THREE.MathUtils.seededRandom; rnd( 9 );
for ( let i = 0; i < 60; i ++ ) {
	const h = 2 + Math.pow( rnd(), 3 ) * 12;
	o.position.set( ( i % 10 - 4.5 ) * 2.4, h / 2, - 5 - Math.floor( i / 10 ) * 3 ); o.scale.set( 1.4 + rnd() * 0.6, h, 1.6 ); o.updateMatrix(); towers.setMatrixAt( i, o.matrix );
}
scene.add( towers ); mesh.visible = false;
scene.background = new THREE.Color( 0x2b3763 ); scene.fog = new THREE.Fog( 0x2b3763, 8, 40 ); sun.intensity = 0.4;
```

**Parameters:** Windows per unit, lit share, warm to cool ratio.
**Performance:** One draw call for all towers. Far windows alias: fade them to an average color with distance.
**Mistakes:** A varying for the instance id must be rounded in the fragment shader. A high lit share looks like a Christmas tree: offices at dusk show 30 to 50%.

## Procedural wood

**Does:** Solid 3D wood with growth rings and pores that continue correctly around corners.
**Use when:** Furniture, planks and beams on `WebGPURenderer`.
**Fixes:** Wood texture that wraps wrongly around edges.
**Needs:** `WoodNodeMaterial` add-on (r180+) and a real WebGPU backend: check `renderer.backend.isWebGPUBackend` and fall back to a texture (textures-uv.md).
**Steps:**
1. Choose a species and a finish.
2. Scale the object so rings have real size.
3. Offset each plank, so grain is not continuous between boards.

```js
// Not run in tests: the add-on is written in WGSL, so it renders black on the WebGL 2 fallback.
import { WoodNodeMaterial } from 'three/addons/materials/WoodNodeMaterial.js';
mesh.geometry = new THREE.BoxGeometry( 2.4, 1.4, 1.4 );
mesh.material = WoodNodeMaterial.fromPreset( 'walnut', 'semigloss' );   // teak, walnut, white_oak, pine, poplar, maple, red_oak, cherry, cedar, mahogany
```

**Parameters:** Finish: raw, matte, semigloss, gloss. Custom ring values through the constructor.
**Performance:** Heavy fragment shader. Use it for hero objects and bake it for whole houses.
**Mistakes:** Using it on hundreds of objects that fill the screen.
