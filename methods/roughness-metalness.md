# Roughness and metalness

Contents: Roughness variation · Edge wear and exposed layers · Variation between instances

## Roughness variation

**Does:** Changes gloss across one surface, so highlights break into smudges, scratches and dry patches.
**Use when:** A surface has a color texture but still looks like plastic. This is usually the missing part.
**Fixes:** Plastic look, one smooth uniform highlight.
**Needs:** `roughnessMap`, or a shader patch that derives roughness from the albedo.
**Steps:**
1. Prefer an authored roughness map.
2. If there is none, derive one: dark crevices are usually rougher, worn high points smoother.
3. Aim for a spread of about 0.2 to 0.3 around the base value.

```js run=webgl
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
scene.environment = new THREE.PMREMGenerator( renderer ).fromScene( new RoomEnvironment(), 0.04 ).texture;
scene.environmentIntensity = 0.45;
const material = new THREE.MeshStandardMaterial( { map: maps.map, roughness: 0.6 } );
material.onBeforeCompile = ( shader ) => {
	shader.fragmentShader = shader.fragmentShader.replace( '#include <roughnessmap_fragment>', /* glsl */`
		#include <roughnessmap_fragment>
		float lum = dot( texture2D( map, vMapUv ).rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
		float smudge = texture2D( map, vMapUv * 0.31 ).g;                    // larger, slower variation
		roughnessFactor = clamp( roughnessFactor + ( 0.35 - lum ) * 0.5 + ( smudge - 0.3 ) * 0.5, 0.08, 1.0 );` );
};
mesh.material = material;
```

**Parameters:** The two `0.5` factors set detail and smudge strength. The clamp floor stops mirror spots.
**Performance:** One or two extra reads.
**Mistakes:** Marking the roughness map as sRGB. Leaving `roughness` below 1 with an authored map: it multiplies the map and makes everything glossier than authored.

## Edge wear and exposed layers

**Does:** Reveals a second material (bare wood, metal, primer) through a noise mask: peeling paint, chipped edges, rust.
**Use when:** Man-made objects look factory new.
**Fixes:** "Toy set" buildings, props with no history.
**Needs:** A mask from noise, baked curvature or vertex color, and per-pixel mixing of color, roughness and metalness.
**Steps:**
1. Define the top layer and the layer under it.
2. Build a mask with a hard threshold. Paint chips have crisp borders, dirt has soft ones.
3. Mix all channels by the same mask.
4. Darken a thin rim at the border to suggest layer thickness.

```js run=webgl
const material = new THREE.MeshStandardMaterial( { color: 0x1f9e94, roughness: 0.5 } );
material.onBeforeCompile = ( shader ) => {
	shader.vertexShader = shader.vertexShader
		.replace( '#include <common>', '#include <common>\nvarying vec3 vWearPos;' )
		.replace( '#include <begin_vertex>', '#include <begin_vertex>\nvWearPos = position;' );
	shader.fragmentShader = shader.fragmentShader
		.replace( '#include <common>', /* glsl */`#include <common>
			varying vec3 vWearPos; float wearMask;
			float h13( vec3 p ) { p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
			float vnoise( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
				return mix( mix( mix( h13( i ), h13( i + vec3( 1, 0, 0 ) ), f.x ), mix( h13( i + vec3( 0, 1, 0 ) ), h13( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
					mix( mix( h13( i + vec3( 0, 0, 1 ) ), h13( i + vec3( 1, 0, 1 ) ), f.x ), mix( h13( i + vec3( 0, 1, 1 ) ), h13( i + 1.0 ), f.x ), f.y ), f.z ); }
			float fbm( vec3 p ) { return vnoise( p ) * 0.5 + vnoise( p * 2.03 ) * 0.25 + vnoise( p * 4.01 ) * 0.125 + vnoise( p * 8.05 ) * 0.0625; }` )
		.replace( '#include <map_fragment>', /* glsl */`#include <map_fragment>
			float n = fbm( vWearPos * vec3( 3.0, 9.0, 3.0 ) );                 // stretched along the planks
			wearMask = smoothstep( 0.50, 0.52, n );                            // crisp chip border
			float rim = smoothstep( 0.46, 0.50, n ) * ( 1.0 - wearMask );
			vec3 bare = vec3( 0.21, 0.10, 0.045 ) * ( 0.7 + 0.6 * vnoise( vWearPos * vec3( 6.0, 60.0, 6.0 ) ) );
			diffuseColor.rgb = mix( diffuseColor.rgb * ( 1.0 - rim * 0.5 ), bare, wearMask );` )
		.replace( '#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.9, wearMask );' );
};
mesh.material = material;
```

**Parameters:** First threshold (0.50) is how much paint is gone. Width between thresholds is border softness. Noise stretch follows the wood direction.
**Performance:** About five noise evaluations per pixel, 32 hashes. Bake to a texture for large areas on mobile.
**Mistakes:** Wear spread evenly everywhere. Real wear sits on edges, handles and areas exposed to rain: multiply the mask by baked curvature, AO or height. Changing only color and not roughness.

## Variation between instances

**Does:** Gives each shingle, brick, plank or leaf its own shade.
**Use when:** Repeated elements look stamped.
**Fixes:** Uniform roofs, cloned trees, copy-paste look.
**Needs:** `InstancedMesh.setColorAt`, or a hash of the cell id in a shader.
**Steps:**
1. Offset hue slightly, lightness more.
2. Add rare outliers (about 5%), such as one replaced tile.
3. Vary rotation and scale as well.

```js run=webgl
const count = 14 * 16, tiles = new THREE.InstancedMesh( new THREE.BoxGeometry( 0.42, 0.06, 0.34 ), new THREE.MeshStandardMaterial( { roughness: 0.8 } ), count );
const o = new THREE.Object3D(), base = new THREE.Color( 0x46606e ), c = new THREE.Color(), rnd = THREE.MathUtils.seededRandom; rnd( 3 );
for ( let i = 0; i < count; i ++ ) {
	const row = Math.floor( i / 14 ), col = i % 14;
	o.position.set( ( col - 7 + ( row % 2 ) * 0.5 ) * 0.44, 0.1 + row * 0.13, 3 - row * 0.22 );
	o.rotation.set( 0.5 + ( rnd() - 0.5 ) * 0.06, 0, ( rnd() - 0.5 ) * 0.04 ); o.updateMatrix(); tiles.setMatrixAt( i, o.matrix );
	c.copy( base ).offsetHSL( ( rnd() - 0.5 ) * 0.04, ( rnd() - 0.5 ) * 0.08, ( rnd() - 0.5 ) * 0.14 );
	if ( rnd() > 0.95 ) c.offsetHSL( 0, 0, 0.12 );
	tiles.setColorAt( i, c );
}
scene.add( tiles ); mesh.visible = false;
```

**Parameters:** Lightness spread 0.1 to 0.2, hue spread under 0.05, outlier rate.
**Performance:** One draw call for all instances.
**Mistakes:** Large hue shifts, which look like confetti. Using `Math.random()` when the scene must look the same on each load.
