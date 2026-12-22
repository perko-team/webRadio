# Geometry and surface detail

Contents: Bevels · Natural scattering · Decals · Alpha-masked foliage · Branching trees · Massing and silhouette · Built-in generators

## Bevels

**Does:** Rounds edges so they catch a thin highlight, as every real edge does.
**Use when:** Boxes, furniture, buildings and props look computer-made.
**Fixes:** Razor-sharp edges, "made of cubes" look.
**Needs:** `RoundedBoxGeometry`, or `ExtrudeGeometry` with `bevelEnabled`, or bevels in Blender.
**Steps:**
1. Replace visible `BoxGeometry`.
2. Use a radius of 1 to 3% of the object size.
3. Light from the side so the highlight shows.

```js run=webgl
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
mesh.geometry = new RoundedBoxGeometry( 1.8, 1.8, 1.8, 4, 0.06 ); mesh.rotation.y = 0.6;
mesh.material = new THREE.MeshStandardMaterial( { color: 0x8a5a3a, roughness: 0.35 } );
```

**Parameters:** `segments` 2 to 4, `radius`.
**Performance:** 3 segments give about 600 triangles per box. Instance them, and use plain boxes far away.
**Mistakes:** The same large radius everywhere, which looks like soap or toys.

## Natural scattering

**Does:** Distributes plants, rocks and debris with minimum spacing, clusters and slope rules.
**Use when:** Bare ground, or vegetation in a visible grid.
**Fixes:** Empty environments, overlapping or gridded plants.
**Needs:** Poisson-disk sampling, `InstancedMesh`. `MeshSurfaceSampler` for placement on any mesh.
**Steps:**
1. Sample points with a minimum distance (Poisson disk).
2. Reject by a low-frequency density mask, so clusters and clearings appear.
3. Vary scale, rotation, tilt and color.
4. Mix sizes: few large, some medium, many small.

```js run=webgl
function poissonDisk( w, h, r, rnd, tries = 20 ) {                       // Bridson's algorithm
	const cell = r / Math.SQRT2, gw = Math.ceil( w / cell ), gh = Math.ceil( h / cell ), grid = new Array( gw * gh ).fill( null ), pts = [], active = [];
	const add = p => { pts.push( p ); active.push( p ); grid[ Math.floor( p[ 1 ] / cell ) * gw + Math.floor( p[ 0 ] / cell ) ] = p; };
	const fits = p => { if ( p[ 0 ] < 0 || p[ 1 ] < 0 || p[ 0 ] >= w || p[ 1 ] >= h ) return false; const cx = Math.floor( p[ 0 ] / cell ), cy = Math.floor( p[ 1 ] / cell );
		for ( let y = Math.max( 0, cy - 2 ); y <= Math.min( gh - 1, cy + 2 ); y ++ ) for ( let x = Math.max( 0, cx - 2 ); x <= Math.min( gw - 1, cx + 2 ); x ++ ) { const q = grid[ y * gw + x ]; if ( q && Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) < r ) return false; } return true; };
	add( [ rnd() * w, rnd() * h ] );
	while ( active.length ) {
		const i = Math.floor( rnd() * active.length ), s = active[ i ]; let found = false;
		for ( let k = 0; k < tries; k ++ ) { const a = rnd() * Math.PI * 2, d = r * ( 1 + rnd() ), p = [ s[ 0 ] + Math.cos( a ) * d, s[ 1 ] + Math.sin( a ) * d ]; if ( fits( p ) ) { add( p ); found = true; break; } }
		if ( ! found ) active.splice( i, 1 );
	}
	return pts;
}
const rnd = THREE.MathUtils.seededRandom; rnd( 11 );
const density = ( x, z ) => 0.5 + 0.5 * Math.sin( x * 0.7 + Math.sin( z * 0.5 ) * 2 ) * Math.cos( z * 0.6 );   // replace with noise
const points = poissonDisk( 24, 18, 0.32, rnd ).map( p => [ p[ 0 ] - 12, p[ 1 ] - 14 ] ).filter( p => rnd() < density( ...p ) * 1.2 );
const tuft = new THREE.ConeGeometry( 0.09, 0.5, 5 ).translate( 0, 0.25, 0 );
const plants = new THREE.InstancedMesh( tuft, new THREE.MeshStandardMaterial( { roughness: 0.9 } ), points.length ), o = new THREE.Object3D(), c = new THREE.Color();
points.forEach( ( [ x, z ], i ) => {
	o.position.set( x, 0, z ); o.rotation.set( ( rnd() - 0.5 ) * 0.4, rnd() * 6.28, ( rnd() - 0.5 ) * 0.4 ); o.scale.setScalar( 0.5 + Math.pow( rnd(), 3 ) * 1.4 ); o.updateMatrix();
	plants.setMatrixAt( i, o.matrix ); plants.setColorAt( i, c.setHSL( 0.24 + rnd() * 0.07, 0.4 + rnd() * 0.2, 0.18 + rnd() * 0.14 ) );
} );
scene.add( plants );
```

**Parameters:** `r` is minimum spacing. The exponent 3 on scale produces many small and few large.
**Performance:** Instancing gives one draw call. Split large fields into chunks, so culling works.
**Mistakes:** Cones as grass: use thin blades (animation-vfx.md, Wind in vegetation), dense near the camera and thinning out. Pure random placement, which makes clumps and holes that look wrong. Equal sizes. Plants that float on slopes.

## Decals

**Does:** Projects an image onto existing geometry: emblems, cracks, stains, posters, bullet holes.
**Use when:** One local detail is needed, without changing the UVs or the material.
**Fixes:** Logos as floating planes, clean surfaces without history.
**Needs:** `DecalGeometry`, an alpha texture, `polygonOffset`.
**Steps:**
1. Update the target world matrix.
2. Project from a position and orientation with a box size.
3. Use `depthWrite: false` and polygon offset against flicker.

```js run=webgl
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
const cv = document.createElement( 'canvas' ); cv.width = cv.height = 256; const g = cv.getContext( '2d' );
g.strokeStyle = g.fillStyle = '#efe6d2'; g.lineWidth = 22; g.beginPath(); g.arc( 128, 128, 90, 0, 7 ); g.stroke(); g.font = 'bold 120px sans-serif'; g.textAlign = 'center'; g.fillText( '7', 128, 170 );
const map = new THREE.CanvasTexture( cv ); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
mesh.updateMatrixWorld();
const decal = new THREE.Mesh( new DecalGeometry( mesh, new THREE.Vector3( 0, 1.1, 1 ), new THREE.Euler( 0, 0, 0 ), new THREE.Vector3( 1, 1, 1 ) ),
	new THREE.MeshStandardMaterial( { map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: - 4, roughness: 0.8 } ) );
scene.add( decal );
```

**Parameters:** Size Z is the projection depth: keep it short, so the decal does not come out on the back.
**Performance:** Generated once per decal. Merge many static decals.
**Mistakes:** The geometry is in world space, so for moving targets attach it with `mesh.attach( decal )`. It does not follow skinned animation.

## Alpha-masked foliage

**Does:** Cuts leaf shapes out of simple cards with a texture.
**Use when:** Leaves, fronds, grass, fences and lace are solid shapes.
**Fixes:** Origami leaves, thick cardboard plants.
**Needs:** `alphaMap` or alpha in `map`, `alphaTest`, `DoubleSide`, matching shadows.
**Steps:**
1. Use `alphaTest` and not `transparent`, so sorting and shadows stay right.
2. Add `alphaToCoverage` when MSAA is on, for soft edges.
3. Bend the cards a little and cross two or three of them.
4. Point normals away from the crown center, or up, so the plant is lit as one volume. `DoubleSide` flips normals on back faces and undoes this, so restore them:
   `material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace( '#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );' ); };`

```js run=webgl
const cv = document.createElement( 'canvas' ); cv.width = 128; cv.height = 512; const g = cv.getContext( '2d' );
g.fillStyle = '#000'; g.fillRect( 0, 0, 128, 512 ); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 7; g.beginPath(); g.moveTo( 64, 512 ); g.lineTo( 64, 12 ); g.stroke();
for ( let y = 470; y > 20; y -= 17 ) { const w = 58 * Math.sin( Math.PI * ( y / 520 ) * 0.85 + 0.35 ); g.lineWidth = 8; g.beginPath(); g.moveTo( 64 - w, y - 42 ); g.quadraticCurveTo( 64 - w * 0.4, y - 26, 64, y ); g.quadraticCurveTo( 64 + w * 0.4, y - 26, 64 + w, y - 42 ); g.stroke(); }
const alphaMap = new THREE.CanvasTexture( cv );
const frond = new THREE.PlaneGeometry( 0.7, 2.6, 4, 14 ).translate( 0, 1.3, 0 ), p = frond.attributes.position;
for ( let i = 0; i < p.count; i ++ ) { const y = p.getY( i ), x = p.getX( i ); p.setZ( i, y * y * 0.22 - Math.abs( x ) * 0.35 ); p.setY( i, y - y * y * 0.13 ); }
frond.computeVertexNormals();
const leaves = new THREE.MeshStandardMaterial( { color: 0x4c7a2a, roughness: 0.65, alphaMap, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide } );
for ( let i = 0; i < 11; i ++ ) { const f = new THREE.Mesh( frond, leaves ); f.rotation.set( 0, i * 2.4, 0 ); f.rotateX( 0.25 + ( i % 3 ) * 0.22 ); f.position.y = 0.1; f.castShadow = f.receiveShadow = true; scene.add( f ); }
mesh.visible = false; renderer.shadowMap.enabled = true; sun.castShadow = true;
```

**Parameters:** `alphaTest` 0.3 to 0.5. Lower keeps thin leaves in the distance.
**Performance:** Overdraw is the cost: trim cards close to the leaf shape.
**Mistakes:** White sheen on leaves: on `MeshPhysicalMaterial` lower `specularIntensity` to about 0.25. `transparent: true` for foliage, which causes sorting errors. Leaves that disappear far away: preserve alpha coverage in mipmaps or lower `alphaTest`.

## Branching trees

**Does:** Builds trunk, branches and twigs recursively, then adds leaves at the tips.
**Use when:** Trees are cones or balls on sticks.
**Fixes:** Low-poly toy trees in a realistic scene.
**Needs:** Recursion with cylinders on `WebGLRenderer`, or `TreeGenerator` (r185+) for skinned-looking tubes on `WebGPURenderer`.
**Steps:**
1. Each child is thinner and shorter than its parent (about 0.7).
2. Spread children by the golden angle and pull them slightly up.
3. Instance leaf cards on the last levels.

```js run=webgl
const segs = [], tips = [], rnd = THREE.MathUtils.seededRandom; rnd( 4 );
( function grow( pos, dir, len, rad, level ) {
	const end = pos.clone().addScaledVector( dir, len ); segs.push( [ pos, end, rad ] );
	if ( level === 0 ) return tips.push( end );
	if ( level < 3 ) tips.push( end );
	const n = level > 4 ? 2 : 3, side = new THREE.Vector3( 1, 0, 0 ).cross( dir ).normalize();
	for ( let i = 0; i < n; i ++ ) {
		const d = dir.clone().applyAxisAngle( side, 0.35 + rnd() * 0.45 ).applyAxisAngle( dir, i * 2.4 + rnd() );
		d.y += 0.12; grow( end, d.normalize(), len * ( 0.7 + rnd() * 0.15 ), rad * 0.62, level - 1 );
	}
} )( new THREE.Vector3( - 0.3, 0, - 1 ), new THREE.Vector3( 0.05, 1, 0 ).normalize(), 1.0, 0.16, 5 );
const wood = new THREE.InstancedMesh( new THREE.CylinderGeometry( 0.62, 1, 1, 7 ).translate( 0, 0.5, 0 ), new THREE.MeshStandardMaterial( { color: 0x4b3a2b, roughness: 0.95 } ), segs.length ), o = new THREE.Object3D(), up = new THREE.Vector3( 0, 1, 0 );
segs.forEach( ( [ a, b, r ], i ) => { o.position.copy( a ); o.quaternion.setFromUnitVectors( up, b.clone().sub( a ).normalize() ); o.scale.set( r, a.distanceTo( b ), r ); o.updateMatrix(); wood.setMatrixAt( i, o.matrix ); } );
const leaf = new THREE.CircleGeometry( 0.09, 5 ).scale( 0.7, 1.4, 1 ), perTip = 7, crown = new THREE.InstancedMesh( leaf, new THREE.MeshStandardMaterial( { roughness: 0.7, side: THREE.DoubleSide } ), tips.length * perTip ), c = new THREE.Color();
for ( let i = 0; i < crown.count; i ++ ) { o.position.copy( tips[ Math.floor( i / perTip ) ] ).add( new THREE.Vector3( rnd() - 0.5, rnd() - 0.5, rnd() - 0.5 ).multiplyScalar( 0.45 ) ); o.rotation.set( rnd() * 6, rnd() * 6, rnd() * 6 ); o.scale.setScalar( 0.7 + rnd() * 0.7 ); o.updateMatrix(); crown.setMatrixAt( i, o.matrix ); crown.setColorAt( i, c.setHSL( 0.25 + rnd() * 0.06, 0.5, 0.2 + rnd() * 0.14 ) ); }
scene.add( wood, crown ); mesh.visible = false;
```

**Parameters:** Levels, children per level, angle, thickness ratio.
**Performance:** Two draw calls per tree. For forests build 3 to 5 variants, instance them, and use billboards or `Impostor` (r188, WebGPU) far away.
**Mistakes:** Umbrella-shaped crowns: put leaves on inner levels too and let some branches grow down and out. Straight, symmetric branches. One tree cloned with the same rotation.

## Massing and silhouette

**Does:** Fixes large forms before texture: footprint, height variation, setbacks, roof objects.
**Use when:** Cities and buildings are boxes, before spending time on materials.
**Fixes:** Box skylines, equal roof heights, empty flat roofs.
**Needs:** Merged or instanced boxes, a height distribution, reference of the real place.
**Steps:**
1. Lay out the real street grid and vary lot footprints.
2. Use a skewed height distribution: many low, very few tall.
3. Step tall towers back in tiers (1916 New York zoning gives this shape).
4. Add roof clutter: water tanks, parapets, vents.
5. Only then add cladding, window grids and glass.

```js run=webgl
const boxes = [], rnd = THREE.MathUtils.seededRandom; rnd( 21 );
const add = ( x, y, z, w, h, d ) => boxes.push( [ x, y + h / 2, z, w, h, d ] );
for ( let i = 0; i < 9; i ++ ) for ( let j = 0; j < 7; j ++ ) {
	const x = ( i - 4 ) * 2.1, z = - 4 - j * 2.6, w = 1.2 + rnd() * 0.6, d = 1.4 + rnd() * 0.8, h = 0.8 + Math.pow( rnd(), 4 ) * 9;
	if ( h > 3 ) { add( x, 0, z, w, h * 0.45, d ); add( x, h * 0.45, z, w * 0.78, h * 0.3, d * 0.78 ); add( x, h * 0.75, z, w * 0.55, h * 0.2, d * 0.55 ); add( x, h * 0.95, z, w * 0.12, h * 0.25, w * 0.12 ); }
	else { add( x, 0, z, w, h, d ); add( x + w * 0.2, h, z - d * 0.15, 0.25, 0.25, 0.25 ); if ( rnd() > 0.5 ) add( x - w * 0.25, h, z + d * 0.2, 0.15, 0.4, 0.15 ); }
}
const city = new THREE.InstancedMesh( new THREE.BoxGeometry(), new THREE.MeshStandardMaterial( { color: 0xb0a48f, roughness: 0.85 } ), boxes.length ), o = new THREE.Object3D();
boxes.forEach( ( b, i ) => { o.position.set( b[ 0 ], b[ 1 ], b[ 2 ] ); o.scale.set( b[ 3 ], b[ 4 ], b[ 5 ] ); o.updateMatrix(); city.setMatrixAt( i, o.matrix ); } );
city.castShadow = city.receiveShadow = true; scene.add( city ); mesh.visible = false;
renderer.shadowMap.enabled = true; sun.castShadow = true; Object.assign( sun.shadow.camera, { left: - 15, right: 15, top: 20, bottom: - 15, near: - 20, far: 50 } ); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set( 2048, 2048 ); sun.shadow.normalBias = 0.05;
```

**Parameters:** Exponent 4 sets how rare towers are. Tier ratios set the profile.
**Performance:** One draw call.
**Mistakes:** Adding textures to a wrong silhouette. Uniform random heights.

## Built-in generators

**Does:** Ready procedural terrain, forest, trees and city blocks from the official add-ons.
**Use when:** `WebGPURenderer` projects on r185+ that need a believable environment fast.
**Fixes:** Weeks of modelling for background scenery.
**Needs:** `TerrainGenerator`, `ForestGenerator`, `TreeGenerator`, `CityGenerator` in `three/addons/generators/`.
**Steps:**
1. Build the terrain.
2. Pass it to the forest generator.
3. Place your hero objects with `sampleHeight`.

```js run=webgpu
import { TerrainGenerator } from 'three/addons/generators/TerrainGenerator.js';
const terrain = new TerrainGenerator( { seed: 1 } );
const land = terrain.build();
const { size } = terrain.parameters;
land.scale.setScalar( 60 / size ); land.position.set( 0, - 3, - 24 );
scene.add( land ); ground.visible = mesh.visible = false;
```

**Parameters:** `seed`, `size` and more in the static `defaults` of each class.
**Performance:** Generation takes time at load. Cache or generate in idle time.
**Mistakes:** These add-ons are new and change between releases: pin the version.
