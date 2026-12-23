# Intent map: everyday words to techniques

Contents: How to use · Realism · Materials and texture · Light and mood · Depth and space · Environments · Characters · Motion · Image quality · Combining and ranking

## How to use

Search this file for the user's words (English or Hebrew). Each entry gives what people usually mean, what normally causes it (most likely first), and the methods to open. Causes are hypotheses: confirm them in the code or the image before prescribing. Never apply a whole list. Pick the two to four causes that are really present.

Word that names a wish (realistic, nicer, cinematic) = diagnose first. Word that names an effect (snow, fog, bloom) = go to the method, but ask yourself where in the scene it belongs.

## Realism

### "more realistic" / "יותר ריאליסטי", "יותר אמיתי"
- Means: the scene should pass as a photo. Usually several weak areas together.
- Causes in order: no environment map; no tone mapping; one flat ambient light; no or detached shadows; constant roughness; sharp edges; no surface variation; no atmosphere.
- Terms: image-based lighting, PBR, tone mapping, contact shadow, roughness variation, bevel, aerial perspective.
- Methods: environment-maps, color-tonemapping, lighting, shadows, roughness-metalness, geometry-detail (Bevels).
- Do first: environment + tone mapping + one shadow-casting key light. That changes every pixel.

### "less like a video game" / "פחות כמו משחק מחשב", "נראה כמו משחק"
- Means: remove real-time giveaways.
- Causes: over-saturated albedo; even light everywhere; visible tiling; everything clean and equally sharp; heavy bloom; wide FOV; repeated identical props; hard mesh intersections.
- Terms: albedo range, light hierarchy, texture splatting, edge wear, depth of field, instance variation, global illumination.
- Methods: pbr-materials (base values), lighting, roughness-metalness (Edge wear, Variation between instances), shaders-procedural (Texture splatting), post-processing.

### "looks cheap / fake / like a toy" / "נראה זול", "נראה צעצוע"
- Causes: wrong scale cues (thick edges, large bevels, big texture grain), uniform saturated colors, strong DOF on a large scene, too few small details.
- Terms: scale cue, texel density, massing, secondary and tertiary detail.
- Methods: textures-uv, geometry-detail, pbr-materials.

### "too clean / too perfect" / "נקי מדי", "מושלם מדי"
- Terms: edge wear, dirt in crevices, roughness breakup, decal projection, peeling paint, per-instance variation, silhouette irregularity.
- Methods: roughness-metalness, geometry-detail (Decals), shaders-procedural (Texture splatting).

## Materials and texture

### "less plastic", "less artificial", "fake materials" / "פחות פלסטיק", "פחות מלאכותי"
- Means: the highlight looks the same everywhere and the color is too pure.
- Causes: constant mid roughness (0.2 to 0.5); no environment map; saturated albedo; metalness between 0 and 1; no micro relief.
- Terms: roughness map, micro-surface, energy conservation, specular breakup, normal map.
- Methods: roughness-metalness (Roughness variation), pbr-materials (base values), environment-maps, surface-relief. No texture files: shaders-procedural (Procedural surface on WebGL, Node material with noise).

### "textures more detailed" / "טקסטורות יותר מפורטות", "יותר פרטים"
- Causes in order: low texel density or blur (repeat, anisotropy, mipmaps); only a color map; no detail layer near the camera; visible tiling. More resolution is rarely the first fix.
- Terms: texel density, anisotropic filtering, detail map, normal map, displacement, parallax occlusion, tiling breakup.
- Methods: textures-uv, surface-relief, shaders-procedural.
- Ask or look: is the detail missing in color, in relief, or in shape?

### "metal does not look like metal" / "המתכת לא נראית כמו מתכת"
- Causes: metalness 1 with no environment; dark base color; roughness constant.
- Terms: IBL, specular color, anisotropy, clearcoat.
- Methods: environment-maps, pbr-materials (Metal).

### "looks old / worn / lived in" / "ישן", "משומש", "בלוי"
- Terms: edge wear, peeling paint, rust, patina, moss, stains, tile color variation.
- Methods: roughness-metalness, shaders-procedural (Texture splatting), geometry-detail (Decals).

### "wet / shiny floor" / "רטוב", "רצפה מבריקה"
- Terms: wetness mask (darker color plus low roughness), puddles, planar reflection, SSR.
- Methods: shaders-procedural (Extending a PBR material), water (Planar reflection), post-processing (SSR).

### "glass / transparent / windows look empty" / "זכוכית", "חלונות ריקים"
- Terms: transmission, IOR, thickness, Fresnel, interior mapping, stained glass (colored transmission or emissive texture with dark lead lines).
- Methods: pbr-materials (Glass), shaders-procedural (Interior mapping, Lit facade).

## Light and mood

### "cinematic lighting" / "תאורה קולנועית"
- Means: a clear light direction, contrast, color separation and a chosen mood. It is not bloom.
- Causes of its absence: light from the camera; equal fill; neutral white everywhere; no dark areas; light sources not visible or motivated.
- Terms: key, fill, rim; motivated light; low-key and high-key; warm and cool contrast; volumetric light; tone curve; grading.
- Methods: lighting (Three-point, Golden hour, Blue hour), shadows, atmosphere-environment (Light shafts, God rays), color-tonemapping.
- Recipe: choose time of day and source, set key-to-fill of 4:1 to 8:1, separate color temperature, let part of the frame go dark, add thin haze, then grade.

### "warm / cozy" / "חמים", "נעים"
- Terms: practical lights, low color temperature, soft shadows, light falloff. Methods: lighting (Emissive, Blue hour, Area lights).

### "dramatic / moody / dark" / "דרמטי", "אפל"
- Terms: low-key, high contrast ratio, rim light, silhouette, vignette. Methods: lighting (Three-point), color-tonemapping.
- Watch: dark is not low exposure. Keep one bright area.

### "sunset / golden hour" / "שקיעה", "שעת זהב"
- Methods: lighting (Golden hour), atmosphere-environment (Sky), environment-maps (Environment from the scene sky).

### "wet / after the rain / puddles" / "רטוב", "אחרי הגשם", "שלוליות"
- Means: dark ground with mirror-like patches that catch lamps and sky.
- Causes: one roughness value for everything; wet areas not darkened; nothing bright to reflect.
- Terms: puddle mask, roughness map, planar reflection.
- Methods: roughness-metalness (Wet surfaces and puddles), environment-maps, water (Planar reflection), lighting (Blue hour and night).

### "lanterns that really glow" / "עששיות שבאמת מאירות", "מואר מבפנים"
- Causes: uniform emissive; no light source at the lamp; no bloom; surroundings too bright.
- Terms: translucent shell, practical light, emissive, bloom.
- Methods: lighting (Shells lit from inside, Emissive and practical lights), post-processing (Bloom).

### "night / blue hour" / "לילה", "דמדומים"
- Methods: lighting (Blue hour), shaders-procedural (Lit facade), post-processing (Bloom), animation-vfx (Light trails).

### "too bright / washed out / burnt" / "שרוף", "חיוור", "בהיר מדי"
- Causes: no tone mapping; environment plus ambient plus sun all added; wrong color space on textures; bloom threshold too low.
- Methods: color-tonemapping, lighting (baseline), textures-uv (color space).

### "too dark / dull" / "חשוך מדי", "דהוי"
- Causes: missing `OutputPass`; old light intensities (before r155); textures without sRGB; metal without environment.

### "glow / magical" / "זוהר", "קסום"
- Terms: emissive, bloom, bioluminescence, particles. Methods: lighting (Emissive), post-processing (Bloom), water (Bioluminescence).

### "sun rays / light beams" / "קרני אור", "קרני שמש"
- Terms: volumetric lighting, god rays, crepuscular rays. Methods: atmosphere-environment.

## Depth and space

### "more depth" / "יותר עומק", "נראה שטוח"
- Two meanings, decide which: depth of the space, or depth of surfaces.
- Space: aerial perspective, foreground-middle-background layers, light and dark layers, depth of field, parallax camera.
- Surface: side light, normal map, ambient occlusion, shadows, displacement.
- Methods: atmosphere-environment, lighting, ambient-occlusion, surface-relief, post-processing (Depth of field).

### "objects float / not connected" / "מרחף", "לא מחובר לרצפה"
- Terms: contact shadow, ambient occlusion, shadow bias, bounced light. Methods: shadows, ambient-occlusion.

### "feels small / like a miniature" / "נראה מיניאטורי"
- Terms: scale cues, haze density, texture scale, long shadows, weak DOF, slow motion of large things. Methods: atmosphere-environment, textures-uv.

## Environments

### "empty / boring environment" / "ריק", "משעמם"
- Terms: Poisson-disk scattering, set dressing, silhouette variation, sky, particles, fog. Methods: geometry-detail, atmosphere-environment, animation-vfx.

### "city looks like boxes" / "עיר שנראית כמו קופסאות"
- Order: street grid, footprints, roof heights, stepped massing, landmark, cladding, curtain wall, roof objects, street life, time of day, haze, windows, trails, bloom.
- Methods: geometry-detail (Massing), shaders-procedural (Lit facade, Interior mapping), lighting, animation-vfx (Light trails).

### "forest / jungle looks like paper" / "ג׳ונגל", "עצים לא אמיתיים"
- Terms: alpha mask, fractal tree, translucency, wind, scatter, dappled shadows, splatting. Methods: geometry-detail, character-rendering (Thin translucent surfaces), animation-vfx (Wind).

### "water looks fake" / "המים לא אמיתיים"
- Terms: Fresnel, planar reflection, normal-map waves, depth absorption, foam, flow map, caustics. Methods: water.

### "snowy / winter" / "מושלג", "חורפי"
- Terms: snow accumulation, snow flurry, breath and chimney vapor, blue shade, warm windows. Methods: shaders-procedural (Snow), animation-vfx, lighting (Blue hour).

## Characters

### "character more natural" / "דמות יותר טבעית"
- Decide first: is it the look, or the motion? A still image can answer only the look.
- Motion: idle life, blink, gaze, secondary motion, easing, foot contact.
- Look: skin roughness zones, subsurface scattering, wet eyes with a catchlight, hair cards, soft key and rim, contact shadow.
- Methods: character-rendering, lighting, shadows.

### "dead eyes / creepy" / "עיניים מתות", "מפחיד"
- Terms: catchlight, cornea, limbal ring, sclera shading, micro saccades. Methods: character-rendering (Eyes, Idle life).

### "looks like wax / a doll" / "נראה כמו בובה"
- Terms: pore normals, roughness zones, terminator color, less wrap light. Methods: character-rendering (Skin).

## Motion

### "movement robotic" / "תנועה רובוטית"
- Terms: easing, overlap, phase offset, layered noise, damping. Methods: animation-vfx, character-rendering (Idle life).

### "add life / air" / "להוסיף חיים"
- Terms: dust, wind, vapor, flickering light, slow camera drift. Methods: animation-vfx.

## Image quality

### "jagged / shimmering" / "משונן", "מרצד"
- Edges: MSAA samples on the composer target, SMAA, TRAA. Texture shimmer: mipmaps, anisotropy. Specular sparkle: higher roughness, TRAA. Methods: post-processing, textures-uv.

### "blurry" / "מטושטש"
- Causes: pixel ratio 1; low texel density; DOF; TRAA without sharpening.

### "slow / laggy" / "איטי", "נתקע"
- Methods: performance. Measure first.

## Combining and ranking

Rank by share of the image affected, then by effort:
1. Exposure, tone mapping, environment light
2. Key light direction and shadows
3. Large forms and silhouette
4. Material response (roughness, base color)
5. Atmosphere
6. Small surface detail
7. Post effects and particles

Do not start at 7 because it is easy.
