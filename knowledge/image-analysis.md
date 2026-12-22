# Visual analysis of images and scenes

Contents: Procedure · What an image can and cannot prove · Symptom checklist · Code checklist · Answer format

## Procedure

1. State what the image shows: subject, type of place, time of day, camera angle.
2. Follow the light. Where does the main light come from? Do shadows agree? Is there bounced color? Are there highlights, and what shape do they have?
3. Read materials one by one: does each highlight fit what the thing is made of?
4. Read shape: silhouette, edges, repetition, scale.
5. Read space: contrast and color of near against far.
6. Read the image itself: clipping, aliasing, banding, over-strong effects.
7. Pick the two to four weakest points that cover most of the image. Name the place in the image for each.
8. Map each to a term and a method. Mark confidence: seen, inferred, or needs the code.

If a reference image is also given, compare the same six points between both, and fix the largest difference first.

## What an image can and cannot prove

Seen directly: light direction and hardness, clipped areas, missing contact shadows, tiling, sharp edges, uniform highlights, lack of haze, saturated colors.

Inferred, say "probably": missing environment map (metal black or without shape), no tone mapping (hard clipping, neon color), constant roughness, low texture resolution, ambient light too strong.

Needs code or a running scene: renderer and version, whether maps are assigned, color space of textures, exact values, triangle count, performance, whether geometry has UVs, animation quality, how it looks from another angle.

Do not claim a value from a picture. Say "roughness looks uniform, check whether `roughnessMap` is set".

## Symptom checklist

- Metal is black or flat gray: no environment map. environment-maps
- Same soft highlight on every object: constant roughness, plastic look. roughness-metalness
- Pure white patches with hard borders: clipping, no tone mapping. color-tonemapping
- Shadows equally gray, no color: ambient light dominates, no sky or bounce color. lighting
- No shadow, or a gap between object and shadow: shadow off, or bias too large. shadows
- Stripes or dots on lit surfaces: shadow acne. shadows
- Corners as bright as open areas: no occlusion. ambient-occlusion
- Edges like a knife, no highlight line: no bevel. geometry-detail
- Repeating spots on large surfaces: tiling. textures-uv
- Texture blurred at grazing angles: no anisotropy. textures-uv
- Texture grain larger than in reality: wrong texel density, miniature look. textures-uv
- Bumps visible, but outline smooth: normal map only, needs displacement. surface-relief
- Far objects as saturated and contrasty as near: no aerial perspective. atmosphere-environment
- Black or single-color windows: interior mapping or lit facade. shaders-procedural
- Identical trees, bricks or windows: no instance variation. roughness-metalness, geometry-detail
- Solid leaves with thick edges: no alpha mask, no translucency. geometry-detail, character-rendering
- Water as a uniform blue surface: no Fresnel or reflection. water
- Glow around everything: bloom threshold too low. post-processing
- Everything equally sharp in a close-up: no depth of field. post-processing
- Staircase edges although `antialias: true`: composer target without samples. post-processing
- Objects lit from a different side than the background sky suggests: sun and environment do not match. environment-maps

## Code checklist

Look for these when source is available:
- Three.js version in `package.json`, and import style (`three` or `three/webgpu`)
- `toneMapping`, `toneMappingExposure`, `outputColorSpace`
- `scene.environment`, `environmentIntensity`
- All lights with intensity. `AmbientLight` above about 0.5 together with an environment is suspicious
- `shadowMap.enabled`, `castShadow`, `receiveShadow`, shadow camera size, bias
- Material types: `MeshBasicMaterial`, `MeshLambertMaterial`, `MeshPhongMaterial` do not use environment lighting physically
- `colorSpace = SRGBColorSpace` on color and emissive textures only
- Composer passes, order, `OutputPass`, samples
- `setPixelRatio`, camera FOV, near and far
- Geometry segments and bevels, instancing

## Answer format

1. One sentence: what makes the image look artificial.
2. Two to four findings: place in the image, what is wrong, why it reads as fake, confidence.
3. For each finding: term, technique, exact change with values.
4. Order of work, and what to check after the first step.
5. What could not be judged from the image.
