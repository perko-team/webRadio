# Performance

Contents: Measure first · Fewer draw calls · Levels of detail · Texture memory · Adaptive quality · Shadow updates on demand

Typical budgets, as starting points and not measured limits: mobile 100 draw calls, 200k to 500k triangles, pixel ratio 1.5, no heavy post. Desktop 500 draw calls, 1 to 5M triangles, pixel ratio 2. Always measure on the real target device.

## Measure first

**Does:** Finds out if the limit is draw calls, triangles, pixels or JavaScript.
**Use when:** Any performance complaint, and before adding an expensive effect.
**Fixes:** Optimizing the wrong thing.
**Needs:** `renderer.info`, browser profiler, `Inspector` for `WebGPURenderer`.
**Steps:**
1. Halve the pixel ratio. If it becomes fast, the limit is pixels: post, overdraw, shaders.
2. If not, hide half of the objects. If it becomes fast, the limit is draw calls or vertices.
3. If neither helps, profile JavaScript.

```js run=webgl same-look
renderer.info.autoReset = false;                       // count all composer passes, not only the last one
const report = () => { const { calls, triangles } = renderer.info.render; const { geometries, textures } = renderer.info.memory; renderer.info.reset(); return { calls, triangles, geometries, textures }; };
const update = () => { mesh.userData.stats = report(); };
```

**Parameters:** None.
**Performance:** Free.
**Mistakes:** Testing only on a strong laptop. Reading FPS capped by vsync: look at frame time.

## Fewer draw calls

**Does:** Draws many objects at once.
**Use when:** More than a few hundred meshes.
**Fixes:** CPU-limited scenes: cities, forests, villages.
**Needs:** `InstancedMesh` (same geometry), `BatchedMesh` (different geometries, one material), `mergeGeometries` (static).
**Steps:**
1. Share materials.
2. Instance repeated props with `setColorAt` for variety.
3. Batch different shapes with one material.

```js run=webgl
const shapes = [ new THREE.BoxGeometry( 0.5, 0.5, 0.5 ), new THREE.ConeGeometry( 0.3, 0.7, 12 ), new THREE.TorusGeometry( 0.25, 0.1, 8, 20 ) ];
const vertices = shapes.reduce( ( n, g ) => n + g.attributes.position.count, 0 ), indices = shapes.reduce( ( n, g ) => n + g.index.count, 0 );
const batch = new THREE.BatchedMesh( 300, vertices, indices, new THREE.MeshStandardMaterial( { roughness: 0.6 } ) );
const ids = shapes.map( g => batch.addGeometry( g ) ), o = new THREE.Object3D(), c = new THREE.Color();
for ( let i = 0; i < 300; i ++ ) { const id = batch.addInstance( ids[ i % 3 ] ); o.position.set( ( i % 20 - 10 ) * 0.8, 0.35, - 1 - Math.floor( i / 20 ) * 0.8 ); o.rotation.y = i; o.updateMatrix(); batch.setMatrixAt( id, o.matrix ); batch.setColorAt( id, c.setHSL( ( i * 0.618 ) % 1, 0.4, 0.5 ) ); }
scene.add( batch );
```

**Parameters:** Capacities are fixed at creation: vertices, indices, instances.
**Performance:** 300 objects in one call here.
**Mistakes:** One giant instanced mesh over the whole world: it is never culled. Split by area.

## Levels of detail

**Does:** Uses simpler geometry far away.
**Use when:** Many detailed objects at varying distances.
**Fixes:** Vertex-limited scenes.
**Needs:** `LOD`, simplified versions from Blender, glTF Transform or `SimplifyModifier` (async since r186).
**Steps:**
1. Make 2 to 3 levels at about 100%, 30% and 8% of the triangles.
2. Switch where the change is not visible, with some hysteresis.

```js run=webgl same-look
const lod = new THREE.LOD();
[ [ 48, 0 ], [ 20, 12 ], [ 8, 30 ] ].forEach( ( [ s, d ] ) => lod.addLevel( new THREE.Mesh( new THREE.SphereGeometry( 1, s, s / 2 ), mesh.material ), d, 0.1 ) );
lod.position.copy( mesh.position ); mesh.visible = false; scene.add( lod );
```

**Parameters:** Distance, hysteresis (0.1 = 10%).
**Performance:** Adds JavaScript per object: with thousands of objects use chunked instancing.
**Mistakes:** Levels with visibly different colors.

## Texture memory

**Does:** Reduces GPU memory and load time.
**Use when:** Slow loading, crashes on phones.
**Fixes:** One 4096² RGBA texture with mipmaps takes about 85 MB on the GPU, no matter how small the JPG is.
**Needs:** KTX2 / Basis files, `KTX2Loader`, glTF Transform, Draco or Meshopt for geometry.
**Steps:**
1. Reduce resolution to what is visible on screen.
2. Convert to KTX2: ETC1S for color, UASTC for normal maps.
3. Pack AO, roughness and metalness in one file.
4. Dispose what is removed.

```js
// Not run in tests: needs asset files.
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
const ktx2 = new KTX2Loader().setTranscoderPath( '/basis/' ).detectSupport( renderer );
gltfLoader.setKTX2Loader( ktx2 );
// Command line: npx @gltf-transform/cli optimize in.glb out.glb --texture-compress ktx2
export function disposeTree( root ) {
	root.traverse( o => { o.geometry?.dispose(); [].concat( o.material ?? [] ).forEach( m => { Object.values( m ).forEach( v => v?.isTexture && v.dispose() ); m.dispose(); } ); } );
}
```

**Parameters:** KTX2 uses about 4 to 8 times less GPU memory than PNG or JPG.
**Performance:** Transcoding costs some time at load.
**Mistakes:** ETC1S for normal maps, which shows blocks.

## Adaptive quality

**Does:** Lowers resolution and effects when frames get slow, and raises them again.
**Use when:** Unknown devices, public sites.
**Fixes:** Great on desktop, unusable on phones.
**Needs:** A moving average of frame time, `setPixelRatio`.
**Steps:**
1. Average frame time over about one second.
2. Lower the pixel ratio in steps, then switch effects off: SSGI, SSR, volumetrics, DOF, AO, bloom, in that order.
3. Raise only after several good seconds, to avoid flicker.

```js run=webgl same-look
const quality = { ratio: Math.min( devicePixelRatio, 2 ), avg: 16, hold: 0 };
const update = ( t, dt ) => {
	quality.avg += ( dt * 1000 - quality.avg ) * 0.05; quality.hold -= dt;
	if ( quality.hold > 0 ) return;
	const next = quality.avg > 24 ? quality.ratio - 0.25 : quality.avg < 14 ? quality.ratio + 0.25 : quality.ratio;
	const clamped = THREE.MathUtils.clamp( next, 0.75, Math.min( devicePixelRatio, 2 ) );
	if ( clamped !== quality.ratio ) { quality.ratio = clamped; renderer.setPixelRatio( clamped ); quality.hold = 2; }   // with a composer: composer.setPixelRatio( clamped ) too
};
```

**Parameters:** Thresholds 14 and 24 ms suit a 60 Hz target.
**Performance:** Free.
**Mistakes:** Reacting to a single slow frame.

## Shadow updates on demand

**Does:** Stops rendering shadow maps when nothing moves.
**Use when:** Mostly static scenes.
**Fixes:** Paying twice for geometry in every frame.
**Needs:** `shadowMap.autoUpdate`, `shadowMap.needsUpdate`.
**Steps:**
1. Turn off automatic updates.
2. Trigger one update after a change.

```js run=webgl
renderer.shadowMap.enabled = true; sun.castShadow = true;
renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;   // set needsUpdate again when a caster or the light moves
```

**Parameters:** None.
**Performance:** Saves one scene render per light and frame.
**Mistakes:** Forgetting the update after models finish loading.
