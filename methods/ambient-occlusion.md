# Ambient occlusion

Contents: Baked AO map · Screen-space AO on WebGPURenderer · AO on WebGLRenderer

Version note: `GTAOPass`, `SAOPass`, `SSAOPass` and their shaders were removed in r188. Up to r187 they work with `EffectComposer`. From r188, screen-space AO ships only as nodes for `WebGPURenderer`. Since r188 PBR materials also use multi-bounce AO, which looks weaker on bright and metallic surfaces.

## Baked AO map

**Does:** Darkens crevices in indirect light, from a texture.
**Use when:** Models with baked maps, mobile, `WebGLRenderer`.
**Fixes:** Details that look painted on, no depth in corners.
**Needs:** `aoMap` (red channel), environment, hemisphere or ambient light, UVs without overlap.
**Steps:**
1. Bake AO in Blender or Substance.
2. Assign `aoMap`. glTF packs AO, roughness and metalness in one texture (R, G, B).
3. If it uses the second UV set, set `aoMap.channel = 1`.

```js run=webgl
scene.traverse( o => { if ( o.isAmbientLight ) o.intensity = 2; } ); sun.intensity = 1;
maps.aoMap.repeat.set( 3, 3 );
mesh.material = new THREE.MeshStandardMaterial( { color: 0x9c8f7e, roughness: 0.9, aoMap: maps.aoMap, aoMapIntensity: 1 } );
```

**Parameters:** `aoMapIntensity` 0 to 1. Above 1 causes artifacts: darken the texture instead.
**Performance:** One read, or none extra when packed with roughness.
**Mistakes:** Expecting it to darken direct sunlight. It affects only indirect light, which is physically right.

## Screen-space AO on WebGPURenderer

**Does:** Computes occlusion for the whole scene, including moving and generated objects.
**Use when:** Generated scenes, dense vegetation, interiors, when nothing is baked.
**Fixes:** Objects that do not feel connected, flat cracks and corners.
**Needs:** `ao()` from `GTAONode.js` (better) or `ssao()` from `SSAONode.js` (cheaper), `RenderPipeline`, `builtinAOContext`.
**Steps:**
1. Render a pre-pass that outputs normals and depth.
2. Create the AO node from it.
3. Give it to the scene pass as AO context, so it affects only indirect light. Do not multiply it over the final image.

```js run=webgpu
import { pass, mrt, normalView, screenUV, builtinAOContext } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
scene.traverse( o => { if ( o.isAmbientLight ) o.intensity = 2.5; } ); sun.intensity = 1;
const renderPipeline = new THREE.RenderPipeline( renderer );
const prePass = pass( scene, camera ); prePass.transparent = false;
prePass.setMRT( mrt( { output: normalView } ) );
const aoPass = ao( prePass.getTextureNode( 'depth' ), prePass.getTextureNode(), camera );
aoPass.radius.value = 0.6; aoPass.scale.value = 1.3; aoPass.resolutionScale = 0.5;
const scenePass = pass( scene, camera );
scenePass.contextNode = builtinAOContext( aoPass.getTextureNode().sample( screenUV ).r );
renderPipeline.outputNode = scenePass;
```

**Parameters:** `radius` in world units: 0.2 to 0.5 for rooms, 1 to 3 for architecture. `samples` 16 by default. `scale` is strength. `distanceExponent` and `distanceFallOff` have no effect since r186.
**Performance:** A pre-pass plus AO at half resolution. Combine with TRAA and `useTemporalFiltering = true` for less noise.
**Mistakes:** A radius so large that everything gets a dirty halo. Old code that multiplies AO over the beauty pass also darkens direct light and emissive.

## AO on WebGLRenderer

**Does:** Gives projects that stay on `WebGLRenderer` a path to occlusion.
**Use when:** An existing WebGL project cannot move to `WebGPURenderer`.
**Fixes:** Same as above.
**Needs:** One of the options below.
**Steps:**
1. r187 or older: use `GTAOPass` from `three/addons/postprocessing/GTAOPass.js`.
2. r188 or newer: prefer baked `aoMap`, vertex-color AO or contact shadows.
3. If dynamic AO is required on r188+, use a maintained third-party pass. Check that its peer dependency accepts the installed version first.
4. For generated geometry, bake AO into vertex colors as below.

```js run=webgl
// Height-based fake AO: darkens geometry near the ground, where occlusion is strongest.
const bakeGroundAO = ( m, height = 1.2, strength = 0.75 ) => {
	m.updateWorldMatrix( true, false );
	const p = m.geometry.attributes.position, v = new THREE.Vector3(), colors = new Float32Array( p.count * 3 );
	for ( let i = 0; i < p.count; i ++ ) {
		const t = THREE.MathUtils.smoothstep( v.fromBufferAttribute( p, i ).applyMatrix4( m.matrixWorld ).y, 0, height );
		colors.fill( 1 - strength * ( 1 - t ), i * 3, i * 3 + 3 );
	}
	m.geometry.setAttribute( 'color', new THREE.BufferAttribute( colors, 3 ) );
	m.material = m.material.clone(); m.material.vertexColors = true;
};
scene.traverse( o => { if ( o.isMesh && o !== ground ) bakeGroundAO( o ); } );
```

**Parameters:** `height` and `strength` of the gradient.
**Performance:** Free at runtime.
**Mistakes:** Vertex-color AO on a plain box: it has vertices only at its corners, so the gradient covers the full side. Add height segments. Importing `GTAOPass` after upgrading to r188: the module no longer exists and the build breaks. Vertex-color AO also darkens direct light, so keep it subtle.
