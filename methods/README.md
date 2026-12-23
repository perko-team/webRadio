# Implementation library: index

Open only the file you need. Each technique has: Does, Use when, Fixes, Needs, Steps, code, Parameters, Performance, Mistakes.

- [textures-uv.md](textures-uv.md): UV scale, tiling, triplanar, color space, texture filtering
- [pbr-materials.md](pbr-materials.md): base color ranges, metals, clearcoat, fabric, glass
- [roughness-metalness.md](roughness-metalness.md): roughness variation, edge wear, peeling paint, wet surfaces and puddles, per-instance variation
- [surface-relief.md](surface-relief.md): normal, bump, displacement, parallax
- [environment-maps.md](environment-maps.md): HDRI, studio environment, sky as environment, local reflections
- [lighting.md](lighting.md): baseline, three-point, golden hour, blue hour, emissive, lanterns, Fresnel rim, area lights, probes, lightmaps
- [shadows.md](shadows.md): soft, cascaded, contact, screen-space
- [ambient-occlusion.md](ambient-occlusion.md): AO map, GTAO, WebGL options
- [color-tonemapping.md](color-tonemapping.md): tone mapping, exposure, grading, LUT
- [post-processing.md](post-processing.md): pass order, bloom, depth of field, TRAA, SSGI, SSR, grain
- [shaders-procedural.md](shaders-procedural.md): extending PBR, noise materials, splatting, snow, interior mapping, lit facades, wood
- [geometry-detail.md](geometry-detail.md): bevels, scattering, decals, foliage, trees, massing, generators
- [atmosphere-environment.md](atmosphere-environment.md): aerial perspective, height fog, light shafts, volumetrics, sky, aurora
- [water.md](water.md): planar reflection, ocean, waterfall, caustics, bioluminescence
- [character-rendering.md](character-rendering.md): skin, eyes, hair, character lighting, idle motion, translucency
- [animation-vfx.md](animation-vfx.md): snow, spray, smoke, vortex, wind, light trails, camera
- [performance.md](performance.md): measuring, draw calls, LOD, texture memory, adaptive quality

## Code conventions

Snippets assume `THREE`, `scene`, `camera`, `renderer` exist. Demo names to replace with your own: `mesh` (the object being improved), `ground`, `sun` (a `DirectionalLight`), `maps` (textures: `map`, `normalMap`, `roughnessMap`, `aoMap`, `heightMap`). If a snippet defines `update( t, dt )`, call it every frame. If it defines `composer`, call `composer.render()`; if it defines `renderPipeline`, call `renderPipeline.render()`, both in place of `renderer.render()`.

The label after the code fence is the renderer: `run=webgl` is `WebGLRenderer` (`import * as THREE from 'three'`), `run=webgpu` is `WebGPURenderer` (`from 'three/webgpu'`, nodes from `three/tsl`).

## Verification status

Every labelled snippet runs without errors and visibly changes a test scene on three 0.188.0, headless Chromium, software WebGL 2. WebGPU snippets ran on the WebGL 2 fallback of `WebGPURenderer`, not on a real WebGPU device. No frame rates were measured: performance notes are reasoning, not benchmarks. Blocks without a label were not run.
