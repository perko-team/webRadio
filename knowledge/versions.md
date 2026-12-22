# Three.js version notes

Contents: Checked state · Choosing a renderer · Removed or renamed · Look changes · Migration reminders

## Checked state

Checked against three 0.188.0 (r188), its npm package, and the official migration guide, in December 2026. For newer versions read the migration guide first: https://github.com/mrdoob/three.js/wiki/Migration-Guide

Always read the project's installed version before writing code: `npm ls three`, or `THREE.REVISION`.

## Choosing a renderer

- Existing project on `WebGLRenderer`: stay there. Do not migrate for one effect.
- New project where realism is the goal, r183 or newer: `WebGPURenderer`. From r188, AO, SSR, SSGI and TRAA exist officially only there. It falls back to WebGL 2.
- Needs custom GLSL (`ShaderMaterial`, `onBeforeCompile`) or an ecosystem built on it: `WebGLRenderer`.
- In React Three Fiber: check that the installed version supports the async WebGPU renderer. This was not verified here.

## Removed or renamed

- r188, removed for `WebGLRenderer`: `GTAOPass`, `SAOPass`, `SSAOPass`, `SSRPass`, `ReflectorForSSRPass`, `TAARenderPass`, `SavePass`, `Refractor`, `Water2`, `SubsurfaceScatteringShader`, `GammaCorrectionShader`, `ACESFilmicToneMappingShader`, `ProgressiveLightMap` (use `ProgressiveLightMapGPU`)
- r188: `builtinGIContext` became `builtinIndirectDiffuseContext`; `SSRNode` integrates through `builtinIndirectSpecularContext`; `LightProbe` is deprecated
- r187: `iridescenceThicknessRange` split into `iridescenceThicknessMinimum` and `iridescenceThicknessMaximum`
- r186: `LightProbeGrid` for WebGL became `LightProbeGridWebGL`; `SunLight` added; `SimplifyModifier` is async
- r185: `directionToColor` became `packNormalToRGB`; `colorToDirection` became `unpackRGBToNormal`; `TiledLighting` became `ClusteredLighting`
- r183: `PostProcessing` became `RenderPipeline`; `Clock` became `Timer`; `GodRaysShader` removed
- r182: `PCFSoftShadowMap` deprecated. In r188 it only logs a warning and falls back: use `PCFShadowMap`
- r180: `RGBELoader` became `HDRLoader`; new `DepthOfFieldNode` signature
- r179: `TRAAPassNode` became `TRAANode`

## Look changes

After an upgrade across these versions, retune light and exposure:
- r188: ambient and hemisphere light now add specular to PBR, so metals are brighter; multi-bounce AO looks weaker
- r187: environment filtering changed slightly
- r185: GTAO darker and wider
- r183: `RoomEnvironment` and `Sky` look different
- r181: rough materials brighter
- r155: physical light units, old intensities look too dark

## Migration reminders

- `WebGPURenderer` needs `await renderer.init()` or `setAnimationLoop`.
- TSL on `WebGLRenderer` works through `WebGLNodesHandler` (r184+), without VSM, MRT, transmission and the node post stack.
- Add-ons under `three/addons/` have no stability promise. Pin the version of three.
