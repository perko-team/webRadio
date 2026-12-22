# Examples

Contents: Before and after · Workflow: improve an existing scene · Workflow: critique a screenshot · Workflow: build from a one-line idea · Workflow: match a reference image

## Before and after

One plain scene (`tests/fixtures/plain-scene.html`, image: [images/before.jpg](images/before.jpg)) and three requests. Each result was made by an agent that had only this skill and the request. All render without errors on three 0.188.0 with `WebGLRenderer`, in a software renderer. Speed was not measured. View one with `node scripts/shot.mjs --three <node_modules/three> --page examples/<file>.html --out out.png`.

### "Make this scene more realistic"
[realistic.html](realistic.html), [image](images/realistic.jpg)
- Diagnosis: ambient light 2.0 flattens everything; no environment, shadows or tone mapping; then neon colors, one roughness, toy shapes, no haze
- Changes in order: sky as environment with ground bounce, one sun at 30° with soft shadows, AgX; plaster, clay, planks, real metal; branching trees, grass, bevels; light haze and hills
- Lesson: a weak sun with a strong environment looked overcast. Sun 7 with environment 0.32 looked sunny

### "Make the materials look less artificial"
[materials.html](materials.html), [image](images/materials.jpg)
- Diagnosis: roughness 0.3 everywhere, saturated colors, gold at metalness 0.5, nothing to reflect
- Changes: a different procedural color, roughness and relief per material; gold at metalness 1 with a local reflection probe; environment and tone mapping so that materials have something to respond to
- Left out on purpose: shadows and tree shapes, because the request was about materials. The answer said so

### "Give this environment cinematic lighting"
[cinematic.html](cinematic.html), [image](images/cinematic.jpg)
- Choice stated to the user: golden hour with lit windows
- Changes: sun at 10° from the side, cool sky fill, warm window light on the grass, haze, AgX, weak bloom, split toning
- Lesson: the grass color had to change, because neon green cannot show warm light

## Workflow: improve an existing scene

1. Render or ask for a screenshot. Read version, lights, environment, tone mapping, shadows, materials.
2. Fix the light baseline first: exposure, environment, one key light, shadows. Render again.
3. Ask what still looks wrong, by symptom (knowledge/image-analysis.md). Often half of the first list is already solved.
4. Fix one named place at a time. Keep the previous render for comparison.
5. Add air, then finish effects. Stop when a change is no longer visible at normal size.

## Workflow: critique a screenshot

Example, for `images/before.jpg` and the question "why does this look fake?":

> It looks fake mainly because the light is the same everywhere. The trees and the house show no shadow on the grass, so they do not stand on it (seen). Second, every object has the same small soft highlight: the tree crowns, the roof and the ball share one plastic finish (seen; roughness is probably constant, check the materials). Third, the green and the red are purer than real paint or grass (seen). Last, the far trees are as strong as the near ones, so the space feels small: aerial perspective is missing.
>
> Start with an environment map in place of ambient light, one sun from the side with soft shadows, and AgX tone mapping. I cannot tell from the image which Three.js version or renderer you use, or if there are textures.

## Workflow: build from a one-line idea

"Make a jungle with a ravine" gives origami if it is sent as is. First turn it into named effects with places, then build in the order of SKILL.md:

- Cliffs: displacement mapping, with moss splatted into ledges
- Canopy: branching trees, alpha-masked leaves, translucency where the sun is behind them
- Banks: Poisson-disk scattering of ferns, three sizes
- Bridge: procedural wood grain, edge wear on planks and frayed ropes
- Waterfall: flow map with turbulence strands, spray particles where it lands
- River: planar reflection with weak distortion
- Air: volumetric light through the canopy, height fog in the gorge
- Light: one sun through the gap, bounced green and water light, occlusion in cracks

With several agents: one effect and one place each, a shared scene file with agreed scale and sun direction, and one agent that joins and balances exposure at the end.

## Workflow: match a reference image

1. Compare six points: light direction and hardness, contrast ratio, color of light against shadow, materials, haze, lens.
2. Match camera FOV and height first. A wrong lens makes every other comparison misleading.
3. Then the light direction (read it from the shadows), then exposure, then color.
4. Render, place side by side, and fix only the largest difference. Repeat.
5. Say what cannot be matched without assets: scanned textures, models, or an HDRI of the place.
