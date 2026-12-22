# Reference videos

Five short vertical videos supplied by the owner of this skill as uploaded files. All five were watched completely: transcript of the speech plus one frame per second. The notes below are distilled, not transcribed. File names are the uploaded names, because no public links were given.

Shared limits: none of the videos shows code, parameter values or a Three.js version. Two do not mention Three.js in the prompt (V1, V2). Each ends by offering a guide in exchange for a comment: that guide was not available and is not part of this knowledge. The effect shown in a video is a demonstration by its maker, not proof of how it was built. All implementation details in `methods/` come from research and tests.

Confidence: terms and intended visual result, high (seen and heard). Implementation, not provided by the videos.

## V1 floating castle (Video-88853, 44 s)
Prompt: a floating island with a castle.
- 0:16 Displacement Mapping: smooth underside becomes craggy rock
- 0:22 Aerial Perspective: islands stop looking equally near, far ones fade to pale blue
- 0:27 Height Fog: mist below fills the void
- 0:31 Volumetric Lighting: sun beams through clouds
Point: each effect fixes one named weakness, one after another.

## V2 winter village (Video-63229, 46 s)
Prompt: a small mountain village in winter.
- 0:10 Knotted Pine, 0:12 Snow Accumulation Shader, 0:15 Emissive Material, 0:18 Interior Mapping, 0:20 Stained Glass, 0:23 Wispy Vapor, 0:26 Snow Flurry, 0:28 Volumetric Lighting, 0:31 Auroral Curtain, 0:34 Vortex Field
Point: do not ask for more detail. Name the effect and say where it goes.

## V3 New York (Video-5725, 45 s)
Prompt: a copy of New York in Three.js. First result: boxes.
- 0:06 Manhattan street grid, 0:08 Building footprints, 0:10 Roof heights, 0:12 Stepped massing, 0:14 Art Deco spire, 0:17 Limestone cladding, 0:19 Curtain wall, 0:21 Water towers, 0:23 Yellow cabs, 0:26 Golden hour, 0:27 Aerial perspective, 0:30 Blue hour, 0:32 Interior lighting, 0:34 Light trails, 0:36 Bloom
Point: order matters: layout, form, material, props, light, finish. Words from the subject's own field work as well as graphics words.

## V4 jungle ravine (Video-66414, 56 s)
Prompt: a jungle with a cave and a ravine in Three.js. First result: like origami.
- 0:06 Displacement Mapping, 0:08 Procedural Texture, 0:10 Alpha Mask, 0:12 Fractal Tree, 0:14 Soft Shadows, 0:16 Planar Reflection, 0:19 Flow Map Distortion, 0:22 Particle System, 0:24 Ambient Occlusion, 0:26 Volumetric Lighting
- 0:28: it still looked like a game. Second round, each term tied to one place: 0:33 Poisson Disk Sampling (ferns on banks), 0:36 Texture Splatting (moss in limestone), 0:39 Turbulence Texture (waterfall strands), 0:42 Edge Wear (planks, ropes; the automatic transcript heard "Edgeware"), 0:44 Subsurface Scattering (sunlit leaves), 0:47 Global Illumination (light from the water)
Point: give every term a job and a place. Work is split between agents, one term each.

## V5 pirate cove (Video-55775, 59 s)
Prompt: a pirate cove in Three.js. First result: toy set.
- 0:07 Procedural Texture, 0:09 Tile Color Variation, 0:12 Peeling Paint, 0:15 Interior Mapping, 0:17 Displacement Mapping, 0:21 Texture Splatting, 0:23 Alpha Mask, 0:26 Decal Projection, 0:28 Physically Based Rendering, 0:32 Soft Shadows, 0:34 Caustics, 0:37 Planar Reflection, 0:39 Atmospheric Scattering, 0:42 Emissive Material, 0:44 Bioluminescence
Point: "realistic" can mean anything. Name the detail you can picture. Most effects already have a name.
