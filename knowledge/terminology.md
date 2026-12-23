# Terminology

Contents: Surface · Light · Shape and scatter · Architecture · Atmosphere · Water · Motion and particles · Camera and image

Each line: **term** (Hebrew if common): what it changes for the viewer. How to say it well. Related terms. Method. A `[V1]` to `[V7]` tag means the term came from that reference video (references/videos.md). No tag means it came from research (references/sources.md).

Lesson shared by the videos: a good request names the effect and says where it goes. "More detail" is weak. "Displacement mapping on the underside of the island, so it becomes craggy rock" is strong.

## Surface

- **Physically based rendering, PBR** (חומרים מבוססי פיזיקה) [V5]: one set of properties that reacts correctly to any light. Say what the thing is made of: "gold coins", not "yellow". Related: metalness, roughness, IBL. Method: pbr-materials.
- **Base color / albedo**: color without light or shadow. Realistic values are less saturated and less extreme than expected. Method: pbr-materials.
- **Roughness** (חספוס) [V7]: how wide and soft highlights are. Its variation sells realism more than its value. Method: roughness-metalness.
- **Wet surface, puddle mask** (משטח רטוב, שלוליות) [V7]: puddles are dark and glossy, the material around them stays dry. Say where: "puddles on the deck, dry planks between them". Method: roughness-metalness (Wet surfaces and puddles).
- **Metalness** (מתכתיות): conductor or not. Nearly always 0 or 1. Method: roughness-metalness.
- **Normal map** [V7]: fake relief through light only. The silhouette does not change. Related: bump, displacement. Method: surface-relief.
- **Displacement mapping** (הזחת משטח) [V1, V4, V5, V6]: really moves the surface, so outline and shadows change. For cliffs, island undersides, rock. Needs many vertices. Method: surface-relief.
- **Parallax occlusion**: fakes depth in the shader, without vertices. Fails at silhouettes. Method: surface-relief.
- **Procedural texture** (טקסטורה פרוצדורלית) [V4, V5, V6, V7]: pattern made by math. No repetition, no files. For wood grain on a bridge, stone walls. Method: shaders-procedural.
- **Knotted pine** [V2]: a wood look with visible grain and dark knots. An example of naming a specific material instead of "wood". Method: textures-uv, shaders-procedural (Procedural wood).
- **Tile color variation** [V5]: small color differences between shingles, bricks, planks. Removes the copy-paste look. Method: roughness-metalness (Variation between instances).
- **Peeling paint** (צבע מתקלף) [V5]: upper layer missing in patches, showing the material below. Mask plus different roughness. Method: roughness-metalness (Edge wear and exposed layers).
- **Edge wear** (שחיקת קצוות) [V4]: exposed corners are lighter and rougher, or chipped and frayed. Tells the story of use. Method: roughness-metalness.
- **Texture splatting** [V4, V5]: blending materials by mask, height or slope: moss into limestone, sand to grass. Method: shaders-procedural.
- **Decal projection** (הקרנת מדבקה) [V5]: image projected on existing shape: an emblem that wraps around a sail. Method: geometry-detail.
- **Snow accumulation shader** (הצטברות שלג) [V2]: snow only on surfaces that face up, with thickness. Method: shaders-procedural.
- **Subsurface scattering, SSS** (פיזור תת-משטחי) [V4, V7]: light enters and exits elsewhere: sunlit leaves, skin, wax. Note: the Three.js file `SSSNode` is screen-space shadows, not this. Method: character-rendering.
- **Clearcoat, sheen, anisotropy, transmission**: lacquer layer, fabric fuzz, brushed or hair highlight, light through glass. Method: pbr-materials.
- **Stained glass** (ויטראז׳) [V2]: colored glass pieces between dark lead lines, lit from behind. Emissive or transmissive color texture plus dark, rough, raised lines. Method: pbr-materials (Glass), lighting (Emissive).
- **Emissive material** (חומר פולט אור) [V2, V5, V6, V7]: a surface that looks lit from within. It does not light its neighbours by itself. Method: lighting.
- **Paper lantern glow** (עששית מוארת מבפנים) [V7]: light through a thin shell, brightest near the flame. Often called subsurface scattering. Method: lighting (Shells lit from inside).
- **Interior mapping** [V2, V5]: fake rooms behind flat windows. Method: shaders-procedural.

## Light

- **Key, fill, rim** (אור מפתח, מילוי, קונטור): main light, shadow softener, outline from behind. Method: lighting.
- **Motivated light**: light that appears to come from something visible: a window, a lamp. Method: lighting.
- **Image-based lighting, HDRI, environment map** (מפת סביבה): light and reflections from a 360° image. Method: environment-maps.
- **Golden hour** (שעת הזהב) [V3]: low warm sun, long shadows. Method: lighting.
- **Blue hour** (השעה הכחולה) [V3]: after sunset, cool even sky, warm windows. Method: lighting.
- **Interior lighting** [V3]: windows lit from inside, with different warmth and some off. Method: shaders-procedural (Lit facade).
- **Soft shadows** (צללים רכים) [V4, V5, V6, V7]: border gets wider with distance from the caster. For planks on a path, taverns on a quay. Method: shadows.
- **Fresnel rim light** (קו אור בשוליים) [V7]: soft bright edge on round objects, without an extra light. Method: lighting (Fresnel rim on materials).
- **Contact shadow**: small dark area where things touch. Method: shadows.
- **Ambient occlusion, AO** (הצללת סביבה) [V4, V6, V7]: darkening in cracks and corners, where sky light cannot reach. Affects indirect light only. Method: ambient-occlusion.
- **Global illumination, GI** (תאורה גלובלית) [V4]: light that bounced, carrying color. Examples: glow from water on a cave wall. Method: post-processing (SSGI), lighting (probes, light mapping).
- **Volumetric lighting, god rays** (אור נפחי, קרני אור) [V1, V2, V4, V6]: visible beams in haze: sun through clouds, lantern beams, light in a ravine. Needs contrast and something that blocks the light. Method: atmosphere-environment.
- **Bloom** [V3, V6, V7]: glow around very bright things. Finishing touch for lights. Method: post-processing.

## Shape and scatter

- **Silhouette** (צללית): the outline. If it is wrong, texture does not help. Method: geometry-detail.
- **Bevel** (שיפוע קצוות): rounded edge that catches light. Method: geometry-detail.
- **Alpha mask** (מסכת שקיפות) [V4, V5, V6]: cuts shapes out of flat cards: slits in leaves, palm fronds. Method: geometry-detail.
- **Fractal tree** [V4, V6]: branches that split into smaller copies, for a real canopy. Method: geometry-detail (Branching trees).
- **Poisson disk sampling** [V4]: random but evenly spaced placement: ferns along banks. Method: geometry-detail (Natural scattering).
- **Instancing**: many copies in one draw call. Method: performance.
- **Level of detail, LOD**: simpler model far away. Method: performance.

## Architecture

All from [V3], the New York example. They show that domain words (architecture, city planning) steer the result as much as graphics words. Method for all: geometry-detail (Massing and silhouette), unless noted.

- **Manhattan street grid**: long blocks, wide avenues, narrow streets, plus diagonal Broadway.
- **Building footprints**: the real outline of each lot, not equal squares.
- **Roof heights**: uneven, skewed: many low, few towers.
- **Stepped massing / setbacks**: towers that get narrower in tiers.
- **Art Deco spire**: tapering crown with a needle.
- **Limestone cladding**: pale, matte stone with vertical piers. Method: pbr-materials, textures-uv.
- **Curtain wall** (קיר מסך): glass facade in a thin metal grid. Low roughness, environment reflections, slight tilt per panel. Method: pbr-materials, environment-maps.
- **Water towers**: wooden tanks on roofs: a small object that identifies the city.
- **Yellow cabs**: moving, colored detail that gives scale. Method: performance (instancing).

## Atmosphere

- **Aerial perspective** (פרספקטיבה אווירית) [V1, V3]: distance fades to pale blue. Makes islands or towers look kilometers apart. Method: atmosphere-environment.
- **Height fog** (ערפל גובה) [V1]: fog that lies low: mist under a floating island. Method: atmosphere-environment.
- **Atmospheric scattering** (פיזור אטמוספרי) [V5]: why the sky is blue at noon and rose-gold at sunset. Method: atmosphere-environment (Sky).
- **Auroral curtain** (זוהר צפוני) [V2]: folded sheets of light with vertical streaks. Method: atmosphere-environment (Aurora).
- **Wispy vapor** (אדים) [V2]: thin, breaking smoke from chimneys. Method: animation-vfx (Smoke and vapor).

## Water

- **Planar reflection** (השתקפות מישורית) [V4, V5, V6, V7]: exact mirror in flat water: a gorge, a ship. Method: water.
- **Fresnel** [V7]: surfaces reflect more at grazing angles. Without it, water and glass look wrong. Method: water.
- **Flow map distortion** [V4, V6]: a map of directions that moves the texture: waterfall, river. Method: water.
- **Turbulence texture** [V4]: noise that breaks a smooth sheet of water into strands. Method: water (Flowing water).
- **Caustics** [V5, V7]: dancing light lines on sand below water. Method: water.
- **Bioluminescence** (זוהר ביולוגי) [V5]: living blue glow in ripples around a hull. Method: water.

## Motion and particles

- **Particle system** (מערכת חלקיקים) [V4, V6]: many small sprites: spray where a waterfall lands. Method: animation-vfx.
- **Snow flurry** [V2]: light, irregular snowfall. Method: animation-vfx.
- **Vortex field** [V2]: force that spirals particles around a center. Method: animation-vfx.
- **Light trails** (שובלי אור) [V3]: long-exposure car lights. Method: animation-vfx.
- **Easing, overlap, secondary motion**: gradual start and stop, parts that move at different times, things that follow. Method: animation-vfx, character-rendering.

## Camera and image

- **Tone mapping** (מיפוי טונים) [V7]: compresses real light range for a screen. Method: color-tonemapping.
- **Exposure** (חשיפה): total brightness, as in a camera. Method: color-tonemapping.
- **Color grading, LUT** (תיקון צבע): final look of color. Method: color-tonemapping.
- **Depth of field, bokeh** (עומק שדה): blur outside focus. Method: post-processing.
- **Anti-aliasing, MSAA, TRAA**: smooth edges and stable detail. Method: post-processing.
- **Screen-space reflections, SSR**: reflections computed from the visible image. Method: post-processing.
- **Field of view, focal length**: wide exaggerates space, long flattens and looks cinematic. Method: animation-vfx (Camera motion).
