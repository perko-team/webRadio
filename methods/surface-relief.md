# Normal, bump, displacement and parallax

Contents: Normal and bump maps · Displacement mapping · Procedural cliff displacement · Parallax occlusion

Choosing: tiny relief (pores, grain, mortar) = normal map. Relief that must change the outline or cast shadows (cliffs, cobbles up close) = displacement. Deep relief on a flat, light mesh = parallax.

## Normal and bump maps

**Does:** Changes how light hits a flat surface, so it appears to have small relief.
**Use when:** Surfaces are smooth up close.
**Fixes:** Flat, clean, CG-looking surfaces.
**Needs:** `normalMap` with `normalScale`, or `bumpMap` when there is only a grayscale height image.
**Steps:**
1. Use an OpenGL-style (Y+) tangent-space normal map.
2. Start `normalScale` at 1 and lower it if the surface looks like tin foil.
3. Light from the side to judge it. Frontal light hides relief.

```js run=webgl
maps.normalMap.repeat.set( 4, 4 );
mesh.material = new THREE.MeshStandardMaterial( {
	color: 0x9a8f80, roughness: 0.85,
	normalMap: maps.normalMap, normalScale: new THREE.Vector2( 0.8, 0.8 )   // use ( 0.8, -0.8 ) for DirectX maps
} );
ground.material = new THREE.MeshStandardMaterial( { color: 0x777067, roughness: 0.9, bumpMap: maps.heightMap, bumpScale: 4 } );
maps.heightMap.repeat.set( 10, 10 );
```

**Parameters:** `normalScale` 0.3 subtle to 1.5 strong. `bumpScale` depends on the size of the image gradient, so tune by eye.
**Performance:** One read. `bumpMap` takes three reads and looks blocky up close.
**Mistakes:** Inverted green channel: dents look like bumps. sRGB color space on the map. Expecting the silhouette to change.

## Displacement mapping

**Does:** Moves real vertices by a height map, so outline, parallax and shadows all change.
**Use when:** Terrain, cliffs and rocks look too smooth, and the silhouette gives it away.
**Fixes:** Smooth terrain, origami cliffs.
**Needs:** `displacementMap`, a densely subdivided geometry, a matching `normalMap`.
**Steps:**
1. Subdivide: at least two vertices per height-map feature.
2. Set `displacementScale` in world units, and `displacementBias` to keep the base in place.
3. Add the matching normal map. Displacement in the material does not update normals.

```js run=webgl
const plane = new THREE.PlaneGeometry( 20, 20, 256, 256 );
ground.geometry = plane;
ground.material = new THREE.MeshStandardMaterial( {
	color: 0x7d7060, roughness: 0.95,
	displacementMap: maps.heightMap, displacementScale: 0.6, displacementBias: - 0.3,
	normalMap: maps.normalMap
} );
for ( const t of [ maps.heightMap, maps.normalMap ] ) t.repeat.set( 3, 3 );
```

**Parameters:** `displacementScale` is the height range. `displacementBias` = -scale / 2 keeps the average level.
**Performance:** Vertex count: 256 × 256 segments is 131k triangles. Use it near the camera and normal maps farther away.
**Mistakes:** A box or plane with one segment: nothing happens. Hard-edged meshes such as `BoxGeometry` tear at the corners, because each side moves along its own normal.

## Procedural cliff displacement

**Does:** Displaces vertices on the CPU with layered noise and recomputes normals, for rocks without any texture.
**Use when:** Generated islands, cliffs, caves and boulders look like smooth cones or low-poly shapes.
**Fixes:** Smooth or faceted rock.
**Needs:** `ImprovedNoise`, `BufferGeometryUtils.mergeVertices`, `computeVertexNormals`.
**Steps:**
1. Start with a dense indexed mesh and merge duplicate vertices.
2. Add three scales: large shape, horizontal strata, small cracks.
3. Use ridged noise (`1 - abs(n)`) for sharp ridges.
4. Recompute normals, then pair with triplanar texturing.

```js run=webgl
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
let g = new THREE.IcosahedronGeometry( 1.3, 60 ); g.deleteAttribute( 'uv' ); g.deleteAttribute( 'normal' );
g = mergeVertices( g, 1e-4 );
const noise = new ImprovedNoise(), p = g.attributes.position, v = new THREE.Vector3(), d = new THREE.Vector3();
for ( let i = 0; i < p.count; i ++ ) {
	v.fromBufferAttribute( p, i ); d.copy( v ).normalize();
	const big = noise.noise( v.x * 1.1, v.y * 1.1, v.z * 1.1 ) * 0.45;
	const ridge = ( 1 - Math.abs( noise.noise( v.x * 3, v.y * 5, v.z * 3 ) ) * 2 ) * 0.14;
	const strata = Math.sin( ( v.y + big * 0.4 ) * 22 ) * 0.022;
	const crack = noise.noise( v.x * 13, v.y * 13, v.z * 13 ) * 0.035;
	v.addScaledVector( d, big + ridge + strata + crack ); p.setXYZ( i, v.x, v.y, v.z );
}
g.computeVertexNormals();
mesh.geometry = g; mesh.material = new THREE.MeshStandardMaterial( { color: 0x7a6a58, roughness: 0.95 } );
```

**Parameters:** Frequency (inside the noise call) sets feature size. Amplitude sets depth: halve it each time frequency doubles.
**Performance:** Runs once. This mesh has about 37k vertices.
**Mistakes:** Displacing a non-indexed mesh: `computeVertexNormals` then gives faceted shading. A single noise octave, which looks like a potato.

## Parallax occlusion

**Does:** Shifts UVs by the view angle so that brick or cobble joints seem deep, on a flat mesh.
**Use when:** Walls and floors need depth up close and geometry is too expensive.
**Fixes:** Stone walls that look printed.
**Needs:** `WebGPURenderer` with `parallaxUV` for the simple form. On `WebGLRenderer` use displacement or a custom shader.
**Steps:**
1. Read the height at the original UV.
2. Pass it through `parallaxUV`.
3. Use the shifted UV for every map, not only color.

```js run=webgpu
import { texture, parallaxUV, uv, float } from 'three/tsl';
const base = uv().mul( 14 );
const height = texture( maps.heightMap, base ).r;
const shifted = parallaxUV( base, height.sub( 0.5 ).mul( 0.35 ) );
const material = new THREE.MeshStandardNodeMaterial();
material.colorNode = texture( maps.map, shifted ).mul( height.mul( 0.7 ).add( 0.3 ) );
material.roughnessNode = float( 0.9 );
ground.material = material;
```

**Parameters:** The multiplier (0.35) is depth in UV units. Above 0.1 per tile it starts to swim on real textures.
**Performance:** One extra read. True multi-step parallax costs 8 to 32.
**Mistakes:** The silhouette stays flat, so avoid it on object edges. Too much depth at grazing angles smears.
