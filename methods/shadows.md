# Shadows

Contents: Clean soft shadows · Cascaded sun shadows · Contact shadows · Screen-space contact shadows

Version note: `PCFSoftShadowMap` was deprecated in r182. In r188 the constant still exists, but the renderer warns and uses `PCFShadowMap`. `PCFShadowMap` is now soft by itself. Use it, or `VSMShadowMap` for wide blur.

## Clean soft shadows

**Does:** Grounds objects with shadows that are sharp enough to read, with a soft border.
**Use when:** Objects float, or shadows are blocky, striped or detached.
**Fixes:** Floating objects, jagged edges, shadow acne, peter-panning.
**Needs:** `renderer.shadowMap`, `castShadow`, `receiveShadow`, a tight shadow camera.
**Steps:**
1. Enable the map, and flag casters and receivers.
2. Fit the orthographic shadow camera tightly around what is visible. This matters more than resolution.
3. Fix acne with `normalBias` first, then a tiny negative `bias`.
4. Raise `radius` for softness.

```js run=webgl
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.set( 2048, 2048 );
const c = sun.shadow.camera; c.left = c.bottom = - 6; c.right = c.top = 6; c.near = 0.5; c.far = 25; c.updateProjectionMatrix();
sun.shadow.normalBias = 0.03; sun.shadow.bias = - 0.0002; sun.shadow.radius = 6;
sun.shadow.intensity = 0.95;
scene.traverse( o => { if ( o.isMesh ) { o.castShadow = o !== ground; o.receiveShadow = true; } } );
```

**Parameters:** Texel size = frustum width / map size, so 12 m / 2048 = 6 mm. Scale `normalBias` with it: start at about 5 texels (0.03 here, 0.12 for a 48 m frustum), more with a larger `radius`. `shadow.intensity` lightens shadows without extra ambient.
**Performance:** Cost is one depth render per light (six for point lights). Set `shadowMap.autoUpdate = false` for static scenes and trigger `needsUpdate`.
**Mistakes:** A 500 m frustum for a 10 m scene. Large negative `bias`, which detaches the shadow. Forgetting `receiveShadow`.

## Cascaded sun shadows

**Does:** Splits the view into several shadow maps: detailed near the camera, coarse far away.
**Use when:** Large outdoor scenes: streets, terrain, villages.
**Fixes:** Blurry shadows near the camera or shadows that stop at a distance.
**Needs:** `SunLight` (r186+). For older versions use the `CSM` add-on.
**Steps:**
1. Replace the directional light with `SunLight`.
2. Set only its direction (`position` points to the sun).
3. Set the maximum shadow distance with `shadow.camera.far`.

```js run=webgl
import { SunLight } from 'three/addons/lights/SunLight.js';
sun.visible = false;
renderer.shadowMap.enabled = true;
const daylight = new SunLight( 0xfff2e3, 3.2 ); daylight.position.set( 4, 3, 2 ); daylight.castShadow = true;
daylight.shadow.camera.far = 60; daylight.shadow.mapSize.setScalar( 2048 ); daylight.shadow.normalBias = 0.05;
scene.add( daylight );
```

On `WebGPURenderer` register its node first: `SunLight.registerNode( SunLightNode )`, imported from `three/addons/lights/SunLightNode.js`.

**Parameters:** `shadow.camera.far` is the quality-against-distance trade.
**Performance:** Several depth renders per frame.
**Mistakes:** Using it for a single room or product viewer: a fitted `DirectionalLight` is sharper there.

## Contact shadows

**Does:** Adds a dark, soft patch directly under an object, where light cannot reach.
**Use when:** Product viewers, characters on a floor, mobile projects without shadow maps.
**Fixes:** Objects that hover over the ground even with a sun shadow.
**Needs:** A radial gradient texture on a plane. Official example with a real depth blur: `webgl_shadow_contact`.
**Steps:**
1. Create a gradient that is darkest in the center.
2. Lay it slightly above the ground, sized a little larger than the footprint.
3. Fade and shrink it as the object rises.

```js run=webgl
const cv = document.createElement( 'canvas' ); cv.width = cv.height = 128; const g = cv.getContext( '2d' );
const grad = g.createRadialGradient( 64, 64, 4, 64, 64, 64 );
grad.addColorStop( 0, 'rgba(0,0,0,.85)' ); grad.addColorStop( 0.4, 'rgba(0,0,0,.35)' ); grad.addColorStop( 1, 'rgba(0,0,0,0)' );
g.fillStyle = grad; g.fillRect( 0, 0, 128, 128 );
const blob = new THREE.Mesh( new THREE.PlaneGeometry( 2.6, 2.6 ), new THREE.MeshBasicMaterial( { map: new THREE.CanvasTexture( cv ), transparent: true, depthWrite: false, toneMapped: false } ) );
blob.rotation.x = - Math.PI / 2; blob.position.set( mesh.position.x, 0.01, mesh.position.z ); blob.renderOrder = 1; scene.add( blob );
```

**Parameters:** For boxes, draw a rectangle with `g.filter = 'blur(12px)'` in place of the radial gradient, with the footprint's proportions. Center opacity and radius. Soft, large objects need a wider falloff.
**Performance:** Almost free.
**Mistakes:** Z-fighting when the plane lies exactly on the ground. A hard edge.

## Screen-space contact shadows

**Does:** Traces short rays in the depth buffer towards the sun, to add small shadows that shadow maps miss.
**Use when:** Grass, pebbles, facial features, cloth folds, on `WebGPURenderer`.
**Fixes:** Small details that look pasted on.
**Needs:** `sss()` from `SSSNode.js` (here SSS means screen-space shadows, not subsurface scattering), `builtinShadowContext`, a depth pre-pass.
**Steps:**
1. Render a pre-pass for depth.
2. Create the node with depth, camera and the main light.
3. Feed it to the scene pass as shadow context.

```js run=webgpu
import { pass, screenUV, builtinShadowContext } from 'three/tsl';
import { sss } from 'three/addons/tsl/display/SSSNode.js';
renderer.shadowMap.enabled = true; sun.castShadow = true;
const renderPipeline = new THREE.RenderPipeline( renderer );
const prePass = pass( scene, camera ); prePass.transparent = false;
const scenePass = pass( scene, camera );
const contact = sss( prePass.getTextureNode( 'depth' ), camera, sun );
contact.maxDistance.value = 0.3; contact.thickness.value = 0.02;
scenePass.contextNode = builtinShadowContext( contact.getTextureNode().sample( screenUV ).r, sun );
renderPipeline.outputNode = scenePass;
```

**Parameters:** `maxDistance` ray length in world units, `thickness` assumed object depth, `quality` 0 to 1.
**Performance:** One depth pre-pass and a half-screen trace. Enable `useTemporalFiltering` only together with TRAA.
**Mistakes:** Speckles on curved surfaces mean `thickness` or `maxDistance` is too high. Long distances: it only knows what is on screen. It adds to shadow maps and does not replace them.
