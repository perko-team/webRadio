# Post-processing

Contents: WebGL composer chain · WebGPU render pipeline · Bloom · Emissive-only bloom · Depth of field · Temporal anti-aliasing · Screen-space global illumination · Screen-space reflections · Film finish

Rule: effects polish a scene that is already lit well. If it looks bad with post-processing off, fix light and materials first.

## WebGL composer chain

**Does:** Sets up ordered full-screen passes on `WebGLRenderer`.
**Use when:** Any effect on a WebGL project.
**Fixes:** Jagged edges, dark output and banding caused by a wrongly built chain.
**Needs:** `EffectComposer`, `RenderPass`, `OutputPass`, a half-float target with MSAA.
**Steps:**
1. Create the target with `samples: 4`. The default composer target has no MSAA, so `antialias: true` on the renderer stops working.
2. Order: render, DOF, bloom, output (tone mapping), then LUT, grain or sharpening.
3. Resize composer and renderer together.

```js run=webgl
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
renderer.toneMapping = THREE.ACESFilmicToneMapping; sun.intensity = 5;
const size = renderer.getDrawingBufferSize( new THREE.Vector2() );
const composer = new EffectComposer( renderer, new THREE.WebGLRenderTarget( size.x, size.y, { type: THREE.HalfFloatType, samples: 4 } ) );
composer.addPass( new RenderPass( scene, camera ) );
composer.addPass( new UnrealBloomPass( size, 0.25, 0.5, 1 ) );
composer.addPass( new OutputPass() );
// on resize: renderer.setSize( w, h ); composer.setSize( w, h );
```

**Parameters:** `samples` 0, 2 or 4. `HalfFloatType` keeps values above 1 for bloom.
**Performance:** Each pass costs a full screen of pixels. Cap `setPixelRatio` at 2, or 1.5 on mobile.
**Mistakes:** Missing `OutputPass`. Bloom after tone mapping. Calling both `renderer.render` and `composer.render`.

## WebGPU render pipeline

**Does:** Builds effects as nodes that share one scene pass, depth, normals and velocity.
**Use when:** New projects that need AO, SSR, GI, TRAA or god rays.
**Fixes:** Missing modern effects on WebGL from r188 on.
**Needs:** `WebGPURenderer` from `three/webgpu`, `RenderPipeline` (named `PostProcessing` before r183), `pass` from `three/tsl`.
**Steps:**
1. Import `THREE` from `three/webgpu` and await `renderer.init()`, or use `setAnimationLoop`.
2. Create `pass( scene, camera )`.
3. Compose nodes and assign `renderPipeline.outputNode`.
4. Call `renderPipeline.render()` in place of `renderer.render()`.

```js run=webgpu
import { pass, vec3, vec4, luminance, mix, smoothstep, screenUV, float } from 'three/tsl';
renderer.toneMapping = THREE.AgXToneMapping;
const renderPipeline = new THREE.RenderPipeline( renderer );
const color = pass( scene, camera );
const toned = mix( vec3( luminance( color.rgb ) ), color.rgb, 0.85 );
const vignette = float( 1 ).sub( smoothstep( 0.35, 0.9, screenUV.distance( 0.5 ) ).mul( 0.6 ) );
renderPipeline.outputNode = vec4( toned.mul( vignette ), color.a );
```

**Parameters:** `pass().setResolutionScale()` renders a pass at lower resolution.
**Performance:** `WebGPURenderer` falls back to WebGL 2 when WebGPU is missing. Then compute-based effects are limited, so test both.
**Mistakes:** `ShaderMaterial`, `RawShaderMaterial` and `onBeforeCompile` do not work on `WebGPURenderer`: port them to node materials. Setting `outputColorTransform = false` without `renderOutput()`.

## Bloom

**Does:** Spreads light from very bright pixels, as a lens does.
**Use when:** Lamps, sun glints, neon, magic, lit windows at night.
**Fixes:** Light sources that look like flat bright paint.
**Needs:** `UnrealBloomPass` (above) or `bloom()` from `BloomNode.js`, HDR values above 1.
**Steps:**
1. Give real sources values above 1.
2. Set the threshold to about 1, so white walls do not glow.
3. Keep strength at 0.1 to 0.4 for realism.

```js run=webgpu
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
mesh.material = new THREE.MeshStandardNodeMaterial( { color: 0x000000, emissive: 0xffa040, emissiveIntensity: 6 } );
scene.background = new THREE.Color( 0x10141f ); sun.intensity = 0.5;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const renderPipeline = new THREE.RenderPipeline( renderer );
const color = pass( scene, camera );
renderPipeline.outputNode = color.add( bloom( color, 0.35, 0.6, 1 ) );   // strength, radius, threshold
```

**Parameters:** `strength`, `radius` (spread), `threshold` (what counts as bright).
**Performance:** A blur chain at decreasing resolutions, moderate cost.
**Mistakes:** `Sky` pixels are far brighter than 1, so with a sky raise the threshold (4 worked in testing) or use emissive-only bloom, or the whole frame gets a white veil. Threshold 0, which turns the whole image into fog. Bloom as a replacement for volumetric light.

## Emissive-only bloom

**Does:** Blooms only the emissive part of materials, no matter how bright the rest is.
**Use when:** Bright daylight scenes with signs or screens, stylized glow control.
**Fixes:** Snow, sky or white walls that glow by accident.
**Needs:** `mrt`, `emissive`, `output` on `WebGPURenderer`.
**Steps:**
1. Write emissive to a second render target.
2. Bloom that texture alone.
3. Add it to the color.

```js run=webgpu
import { pass, mrt, output, emissive, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
mesh.material = new THREE.MeshStandardNodeMaterial( { color: 0x101010, emissive: 0x30c8ff, emissiveIntensity: 1.5 } );
const renderPipeline = new THREE.RenderPipeline( renderer );
const scenePass = pass( scene, camera );
scenePass.setMRT( mrt( { output, emissive: vec4( emissive, output.a ) } ) );
renderPipeline.outputNode = scenePass.getTextureNode( 'output' ).add( bloom( scenePass.getTextureNode( 'emissive' ), 1.2, 0.5 ) );
```

**Parameters:** Same as bloom. No threshold is needed.
**Performance:** One extra render target.
**Mistakes:** Forgetting that sun glints no longer bloom.

## Depth of field

**Does:** Blurs what is in front of and behind the focus distance.
**Use when:** Close-ups, products, portraits, cinematic shots with one subject.
**Fixes:** Everything equally sharp, which looks like a game screenshot. No sense of scale.
**Needs:** `BokehPass` on WebGL, `dof()` on WebGPU.
**Steps:**
1. Compute focus from the distance between camera and subject, and update it each frame.
2. Keep blur small: 3 to 8 pixels.
3. Combine it with a longer lens (FOV 25 to 40).

```js run=webgl
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const composer = new EffectComposer( renderer );
composer.addPass( new RenderPass( scene, camera ) );
const bokeh = new BokehPass( scene, camera, { focus: 7, aperture: 0.004, maxblur: 0.012 } );
composer.addPass( bokeh ); composer.addPass( new OutputPass() );
const update = () => { bokeh.uniforms.focus.value = camera.position.distanceTo( mesh.position ); };
```

```js run=webgpu
import { pass } from 'three/tsl';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
const renderPipeline = new THREE.RenderPipeline( renderer );
const scenePass = pass( scene, camera );
renderPipeline.outputNode = dof( scenePass.getTextureNode(), scenePass.getViewZNode(), camera.position.distanceTo( mesh.position ), 4, 3 );   // focusDistance, focalLength, bokehScale
```

**Parameters:** WebGL: `aperture` and `maxblur`. WebGPU: `focalLength` is the range in world units until full blur, `bokehScale` the blur size.
**Performance:** Medium to high. Turn it off during fast interaction.
**Mistakes:** Strong blur on wide city shots, which makes them look like miniatures. Use that only on purpose.

## Temporal anti-aliasing

**Does:** Accumulates jittered frames, so thin geometry and specular sparkle become stable. It also hides noise from AO, SSR and GI.
**Use when:** Foliage, wires and fine textures shimmer, on `WebGPURenderer`.
**Fixes:** Shimmer and crawling edges.
**Needs:** `traa()` from `TRAANode.js`, depth and `velocity` in the MRT, renderer MSAA off.
**Steps:**
1. Create the renderer with `antialias: false`.
2. Output `velocity` next to color.
3. Put `traa` before bloom and tone mapping.

```js run=webgpu same-look
import { pass, mrt, output, velocity } from 'three/tsl';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
const renderPipeline = new THREE.RenderPipeline( renderer );
const scenePass = pass( scene, camera, { samples: 0 } );
scenePass.setMRT( mrt( { output, velocity } ) );
renderPipeline.outputNode = traa( scenePass.getTextureNode( 'output' ), scenePass.getTextureNode( 'depth' ), scenePass.getTextureNode( 'velocity' ), camera );
```

**Parameters:** Few. Add `sharpen()` from `SharpenNode.js` if the image becomes soft.
**Performance:** Cheap for its quality.
**Mistakes:** Combining it with MSAA. Vertex animation without matching velocity, which ghosts. On `WebGLRenderer` use MSAA samples, `SMAAPass` or `SSAARenderPass` for stills: `TAARenderPass` was removed in r188.

## Screen-space global illumination

**Does:** Bounces color between visible surfaces: emissive panels light the floor, a red wall tints the room.
**Use when:** Interiors, emissive scenes, "light does not feel natural", on `WebGPURenderer`.
**Fixes:** Shadows with no bounced color, emissive that lights nothing.
**Needs:** `ssgi()`, `reprojectedBeauty()`, `builtinIndirectDiffuseContext`, `traa()`, a normal, depth and velocity pre-pass.
**Steps:**
1. Pre-pass: normals (packed), depth, velocity.
2. Give SSGI the previous beauty frame, reprojected.
3. Return its result to the beauty pass as indirect diffuse.
4. Finish with TRAA.

```js run=webgpu
import { pass, mrt, normalView, velocity, vec4, packNormalToRGB, unpackRGBToNormal, sample, screenUV, rtt, builtinIndirectDiffuseContext } from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
mesh.material = new THREE.MeshStandardNodeMaterial( { color: 0, emissive: 0xff5a1f, emissiveIntensity: 3 } ); sun.intensity = 0.4;
const renderPipeline = new THREE.RenderPipeline( renderer );
const prePass = pass( scene, camera, { type: THREE.UnsignedByteType, samples: 0 } );
prePass.setMRT( mrt( { output: packNormalToRGB( normalView ), velocity } ) );
prePass.getTexture( 'velocity' ).type = THREE.HalfFloatType;
const depth = prePass.getTextureNode( 'depth' ), packed = prePass.getTextureNode();
const normal = sample( uv => unpackRGBToNormal( packed.sample( uv ) ) );
const beauty = pass( scene, camera, { samples: 0 } );
const gi = ssgi( rtt( reprojectedBeauty( beauty, prePass ) ), depth, normal, camera );
gi.stepCount.value = 8; gi.giIntensity.value = 8; gi.radius.value = 6;
beauty.contextNode = builtinIndirectDiffuseContext( vec4( gi.getGINode().sample( screenUV ).rgb.mul( Math.PI ), gi.getAONode().sample( screenUV ).r.oneMinus() ) );
renderPipeline.outputNode = traa( beauty.getTextureNode( 'output' ), depth, prePass.getTextureNode( 'velocity' ), camera );
```

**Parameters:** `sliceCount` and `stepCount` quality, `radius` reach in world units, `giIntensity`, `thickness`.
**Performance:** Heavy. Desktop GPUs only. Offer a quality switch.
**Mistakes:** Off-screen surfaces give no light, so bounce changes as the camera turns. Copying setups older than r188: the integration changed.

## Screen-space reflections

**Does:** Reflects what is on screen in any glossy surface: wet streets, polished floors, metal.
**Use when:** Many reflective surfaces that are not one flat mirror, on `WebGPURenderer`.
**Fixes:** Wet or polished floors that reflect only the sky map.
**Needs:** `ssr()`, metalness and roughness in the pre-pass, `builtinIndirectSpecularContext` (r188 integration).
**Steps:**
1. Pre-pass with normals plus metalness and roughness.
2. Create SSR from the reprojected beauty.
3. Feed it back as indirect specular, so it blends with the environment map by itself.

```js run=webgpu
import { pass, mrt, normalView, metalness, roughness, velocity, vec2, packNormalToRGB, unpackRGBToNormal, sample, screenUV, builtinIndirectSpecularContext } from 'three/tsl';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
ground.material = new THREE.MeshStandardNodeMaterial( { color: 0x9a9a9a, metalness: 1, roughness: 0.05 } );
const renderPipeline = new THREE.RenderPipeline( renderer );
const prePass = pass( scene, camera, { samples: 0 } ); prePass.transparent = false;
prePass.setMRT( mrt( { output: packNormalToRGB( normalView ), metalrough: vec2( metalness, roughness ), velocity } ) );
const packed = prePass.getTextureNode(), mr = prePass.getTextureNode( 'metalrough' );
const beauty = pass( scene, camera, { samples: 0 } );
const reflections = ssr( reprojectedBeauty( beauty, prePass ), prePass.getTextureNode( 'depth' ), sample( uv => unpackRGBToNormal( packed.sample( uv ) ) ), { camera, metalnessNode: mr.r, roughnessNode: mr.g } );
reflections.maxDistance.value = 6; reflections.thickness.value = 0.2;
beauty.contextNode = builtinIndirectSpecularContext( reflections.getTextureNode().sample( screenUV ) );
renderPipeline.outputNode = beauty;
```

**Parameters:** `maxDistance`, `thickness`, `quality`, `screenEdgeFade`, `intensity`.
**Performance:** Heavy. Rough surfaces also need `temporalReproject` and `recurrentDenoise`: see the official `webgpu_postprocessing_ssr_stochastic` example.
**Mistakes:** Using SSR for one flat mirror: planar reflection is sharper and complete (water.md). `SSRPass` for WebGL was removed in r188.

## Film finish

**Does:** Adds light grain, so gradients do not band and the image feels photographed.
**Use when:** Final polish of realistic or cinematic scenes.
**Fixes:** Sterile, too-clean CG look, banding in fog and skies.
**Needs:** `FilmPass` or `film()`; for banding alone `material.dithering = true`.
**Steps:**
1. Add it after tone mapping.
2. Keep the intensity just under visible.

```js run=webgl
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FilmPass } from 'three/addons/postprocessing/FilmPass.js';
renderer.toneMapping = THREE.AgXToneMapping;
const composer = new EffectComposer( renderer );
composer.addPass( new RenderPass( scene, camera ) );
composer.addPass( new OutputPass() );
composer.addPass( new FilmPass( 0.18 ) );
```

**Parameters:** Intensity 0.05 to 0.25.
**Performance:** One cheap pass.
**Mistakes:** Stacking grain, chromatic aberration, vignette and lens dirt. One or two is enough.
