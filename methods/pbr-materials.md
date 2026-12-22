# PBR materials

Contents: Physically plausible base values · Metal that reads as metal · Clearcoat · Fabric with sheen · Glass and liquids

Reference values (Filament guide, sRGB hex, use as `color` with `metalness: 1`): silver #f7f4e8, aluminum #e8eaea, titanium #c1baaf, iron #c4c6c6, platinum #d3cec6, gold #ffd891, brass #f9e596, copper #f7bc9e. AgX desaturates bright metals: if gold looks pale, use a deeper color such as #ffc766, or ACES.
IOR: water 1.33, skin 1.4, plastic and glass 1.5 to 1.58, hair 1.55. Default is 1.5 (4% reflectance).

## Physically plausible base values

**Does:** Puts color, roughness and metalness inside ranges that real materials have, so light responds believably.
**Use when:** Materials look plastic, neon, or chalky. This is the first material fix.
**Fixes:** Plastic look, oversaturated colors, surfaces that glow or go pitch black.
**Needs:** `MeshStandardMaterial`, an environment map (environment-maps.md) and tone mapping.
**Steps:**
1. Replace `MeshBasicMaterial`, `MeshLambertMaterial` and `MeshPhongMaterial` with `MeshStandardMaterial`.
2. Keep non-metal albedo between about sRGB 30 and 240 per channel. Pure 0 and 255 do not occur in nature.
3. Set `metalness` to 0 or 1. Values in between only make sense for mixed pixels such as dust on metal.
4. Lower saturation: most natural materials sit well below 60%.
5. Vary roughness between objects, then inside each object (roughness-metalness.md).

```js run=webgl
const presets = {                          // color, roughness, metalness
	limestone: [ 0xb8ab93, 0.92, 0 ], oak: [ 0x8a6844, 0.7, 0 ], brick: [ 0x8c4a38, 0.88, 0 ],
	asphalt: [ 0x3d3d3e, 0.95, 0 ], paintedMetal: [ 0x7d2b25, 0.45, 0 ], iron: [ 0xc4c6c6, 0.4, 1 ]
};
const make = ( [ color, roughness, metalness ] ) => new THREE.MeshStandardMaterial( { color, roughness, metalness } );
mesh.material = make( presets.brick );
ground.material = make( presets.asphalt );
```

**Parameters:** `color` is reflectance, not brightness: brighten with light, not with color. `roughness` 0.05 wet or polished, 0.4 satin, 0.7 wood, 0.9 stone.
**Performance:** `MeshStandardMaterial` costs more than Lambert. On low-end mobile, keep Lambert for tiny or distant objects.
**Mistakes:** Judging PBR values without an environment map. Painted metal is `metalness: 0`, because light hits paint. Fixing dark scenes by raising albedo to white.

## Metal that reads as metal

**Does:** Turns flat yellow or gray into gold, brass or steel by giving it something to reflect.
**Use when:** Metals look like colored plastic, or black.
**Fixes:** "Yellow blob" coins, black chrome.
**Needs:** `metalness: 1`, measured color, `scene.environment`, roughness variation, geometry with small bevels.
**Steps:**
1. Set `metalness: 1` and a measured metal color.
2. Add an environment map with contrast: bright windows and dark areas.
3. Use a roughness map or per-instance values so highlights break up.
4. Round the edges, because edges are where metal catches light.

```js run=webgl
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const pmrem = new THREE.PMREMGenerator( renderer );
scene.environment = pmrem.fromScene( new RoomEnvironment(), 0.04 ).texture;
scene.environmentIntensity = 0.45;          // it adds to existing lights: rebalance, or the scene burns out
mesh.material = new THREE.MeshStandardMaterial( {
	color: 0xffd891, metalness: 1, roughness: 0.55, roughnessMap: maps.roughnessMap,
	normalMap: maps.normalMap, normalScale: new THREE.Vector2( 0.25, 0.25 )
} );
```

**Parameters:** `roughness` 0.1 to 0.25 polished, 0.3 to 0.5 brushed, 0.6+ old. `scene.environmentIntensity` scales all reflections.
**Performance:** `PMREMGenerator` runs once at load. Reflection lookups are cheap.
**Mistakes:** Metal in an empty scene: it has nothing to reflect. Before r188 it renders black without an environment. Since r188 ambient and hemisphere lights add some reflection, but it is flat. Perfectly uniform roughness of 0.

## Clearcoat

**Does:** Adds a second, thin, glossy layer above the base: lacquer, car paint, varnish, wet stone.
**Use when:** An object should look polished on top while the material underneath stays rough or grainy.
**Fixes:** Flat car paint, dead varnished wood, "wet" that looks only darker.
**Needs:** `MeshPhysicalMaterial`, environment map.
**Steps:**
1. Keep the base rough (0.4 to 0.8).
2. Set `clearcoat` near 1 with low `clearcoatRoughness`.
3. Do not apply the base normal map to the coat, unless the coat itself is bumpy.

```js run=webgl
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
scene.environment = new THREE.PMREMGenerator( renderer ).fromScene( new RoomEnvironment(), 0.04 ).texture;
scene.environmentIntensity = 0.45;
mesh.material = new THREE.MeshPhysicalMaterial( {
	color: 0x5a0f12, roughness: 0.6, metalness: 0, normalMap: maps.normalMap,
	clearcoat: 1, clearcoatRoughness: 0.06
} );
```

**Parameters:** `clearcoat` 0 to 1 layer strength. `clearcoatRoughness` 0.03 showroom, 0.3 worn. `clearcoatNormalMap` for orange peel.
**Performance:** One extra specular lobe per light. Avoid it on large ground planes on mobile.
**Mistakes:** Using clearcoat to fix a missing environment map.

## Fabric with sheen

**Does:** Adds the soft glow that fibers show at grazing angles.
**Use when:** Clothes, curtains, velvet, felt, sails.
**Fixes:** Cloth that looks like painted plastic.
**Needs:** `MeshPhysicalMaterial` with `sheen`, a weave normal map.
**Steps:**
1. Raise `roughness` to 0.8 or more.
2. Set `sheen` to 1 with a lighter, desaturated version of the base color.
3. Add a small-scale weave normal map.

```js run=webgl
maps.normalMap.repeat.set( 14, 14 );
mesh.material = new THREE.MeshPhysicalMaterial( {
	color: 0x3a1f3d, roughness: 0.95, normalMap: maps.normalMap, normalScale: new THREE.Vector2( 0.4, 0.4 ),
	sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color( 0xb08fb5 ), side: THREE.DoubleSide
} );
```

**Parameters:** `sheenRoughness` 0.3 satin to 0.8 felt. `sheenColor` near white for dusty cloth.
**Performance:** Moderate extra cost per pixel.
**Mistakes:** Strong sheen on cotton. Forgetting `DoubleSide` on open cloth meshes.

## Glass and liquids

**Does:** Refracts the opaque scene behind the object, with tint that deepens with thickness.
**Use when:** Windows, bottles, drops, ice.
**Fixes:** Glass faked with `opacity`, which also fades its reflections.
**Needs:** `MeshPhysicalMaterial.transmission`, environment map, opaque objects behind.
**Steps:**
1. Set `transmission: 1`, keep `opacity: 1` and `metalness: 0`.
2. Set `thickness` to the real thickness in world units.
3. Color with `attenuationColor` and `attenuationDistance`, not with `color`.

```js run=webgl
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
scene.environment = new THREE.PMREMGenerator( renderer ).fromScene( new RoomEnvironment(), 0.04 ).texture;
scene.environmentIntensity = 0.45;
mesh.material = new THREE.MeshPhysicalMaterial( {
	transmission: 1, roughness: 0.04, ior: 1.5, thickness: 1.2,
	attenuationColor: new THREE.Color( 0x7fc4b0 ), attenuationDistance: 5, dispersion: 0.2
} );
```

**Parameters:** `ior` 1.33 water, 1.5 glass, 2.4 diamond. `roughness` 0.3+ gives frosted glass. `dispersion` splits colors.
**Performance:** Expensive: the scene is rendered an extra time into a transmission buffer. For many windows use `transparent` with low opacity plus an environment map.
**Mistakes:** Transmissive objects do not see each other. Combining `transparent: true` with low `opacity`. Zero `thickness` gives no volume tint.
