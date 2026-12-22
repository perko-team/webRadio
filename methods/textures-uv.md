# Texture mapping and UVs

Contents: Texture setup · Break up tiling · Triplanar mapping · Procedural texture from canvas

## Texture setup

**Does:** Loads each map with the right color space, wrapping and filtering so the shader receives correct data.
**Use when:** Always. Check this before any other material change, because a wrong color space makes correct PBR values look wrong.
**Fixes:** Washed-out or too-dark textures, blur at grazing angles, shimmering in the distance, stretched texels.
**Needs:** `TextureLoader` or `KTX2Loader`, `SRGBColorSpace`, `renderer.capabilities.getMaxAnisotropy()`.
**Steps:**
1. Mark color textures (`map`, `emissiveMap`, `sheenColorMap`, `specularColorMap`) as `SRGBColorSpace`.
2. Leave data textures (`normalMap`, `roughnessMap`, `metalnessMap`, `aoMap`, `displacementMap`, `alphaMap`) at the default `NoColorSpace`.
3. Set `RepeatWrapping` and a repeat that gives a believable real-world texel size.
4. Raise anisotropy on ground and walls.

```js run=webgl
// `maps` stands for your loaded textures: await new THREE.TextureLoader().loadAsync( url )
maps.map.colorSpace = THREE.SRGBColorSpace;           // color data only
for ( const t of [ maps.map, maps.normalMap, maps.roughnessMap ] ) {
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.repeat.set( 12, 12 );                            // 60 m plane / 12 = one tile every 5 m
	t.anisotropy = renderer.capabilities.getMaxAnisotropy();
}
ground.material = new THREE.MeshStandardMaterial( {
	map: maps.map, normalMap: maps.normalMap, roughnessMap: maps.roughnessMap,
	roughness: 1                                       // multiplies the map, so 1 = use the map as authored
} );
```

**Parameters:** `repeat` controls real-world scale. `anisotropy` 4 to 16 sharpens grazing angles. `offset` and `rotation` hide alignment between neighbours.
**Performance:** A 2048² RGBA texture with mipmaps takes about 22 MB of GPU memory uncompressed. KTX2 cuts that by 4 to 8 times. Changing `anisotropy` after first upload needs `needsUpdate`.
**Mistakes:** Setting sRGB on a normal or roughness map. Using one `repeat` for objects of different sizes, which gives inconsistent texel density. Assuming `GLTFLoader` needs this: it already sets color spaces.

## Break up tiling

**Does:** Multiplies the tiled albedo by a much larger, low-contrast noise (macro variation) so the eye stops finding the grid.
**Use when:** Ground, walls or cliffs show an obvious repeating pattern from mid distance.
**Fixes:** "Wallpaper" look, video-game ground.
**Needs:** `onBeforeCompile` on `WebGLRenderer`, or `colorNode` on `WebGPURenderer`.
**Steps:**
1. Keep the detail texture at its natural scale.
2. Sample the same texture again at a non-integer fraction of that scale.
3. Use the second sample as a brightness multiplier around 1.

```js run=webgl
maps.map.repeat.set( 16, 16 );
const material = new THREE.MeshStandardMaterial( { map: maps.map, roughness: 0.9 } );
material.onBeforeCompile = ( shader ) => {
	shader.fragmentShader = shader.fragmentShader.replace( '#include <map_fragment>', /* glsl */`
		#include <map_fragment>
		float macroA = texture2D( map, vMapUv * 0.137 ).g;       // irrational-looking ratios
		float macroB = texture2D( map, vMapUv.yx * 0.053 ).g;    // swapped axes hide the source
		diffuseColor.rgb *= mix( 0.65, 1.35, macroA * 0.5 + macroB * 0.5 );
	` );
};
ground.material = material;
```

**Parameters:** The `0.65, 1.35` range is the strength. Ratios should not be simple fractions of each other.
**Performance:** Two extra texture reads per pixel.
**Mistakes:** Strong contrast, which reads as dirt or cloud shadow. Applying it in screen space instead of UV or world space.

## Triplanar mapping

**Does:** Projects a texture along X, Y and Z and blends by normal, so no UVs are needed.
**Use when:** Cliffs, terrain, displaced or generated meshes with missing or stretched UVs.
**Fixes:** Streaked texture on steep slopes, visible UV seams.
**Needs:** `triplanarTexture` from `three/tsl` with a node material, or a small shader patch on `WebGLRenderer`.
**Steps:**
1. Use world position when neighbouring meshes must line up, local position when the object moves.
2. Pick a scale in tiles per world unit.
3. Sharpen the blend so diagonal faces do not look doubled.

```js run=webgpu
import { texture, triplanarTexture, positionWorld, normalWorld, float } from 'three/tsl';
const material = new THREE.MeshStandardNodeMaterial( { roughness: 0.9 } );
material.colorNode = triplanarTexture( texture( maps.map ), null, null, float( 0.5 ), positionWorld, normalWorld );
mesh.material = material;
```

```js run=webgl
const material = new THREE.MeshStandardMaterial( { roughness: 0.9 } );
material.onBeforeCompile = ( shader ) => {
	shader.uniforms.triMap = { value: maps.map };
	shader.vertexShader = shader.vertexShader
		.replace( '#include <common>', '#include <common>\nvarying vec3 vTriPos; varying vec3 vTriNormal;' )
		.replace( '#include <fog_vertex>', `#include <fog_vertex>
			vTriPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
			vTriNormal = normalize( mat3( modelMatrix ) * objectNormal );` );   // assumes uniform scale
	shader.fragmentShader = shader.fragmentShader
		.replace( '#include <common>', '#include <common>\nuniform sampler2D triMap; varying vec3 vTriPos; varying vec3 vTriNormal;' )
		.replace( '#include <map_fragment>', /* glsl */`
			vec3 w = pow( abs( normalize( vTriNormal ) ), vec3( 4.0 ) ); w /= w.x + w.y + w.z;
			vec3 p = vTriPos * 0.5;
			diffuseColor.rgb *= texture2D( triMap, p.zy ).rgb * w.x + texture2D( triMap, p.xz ).rgb * w.y + texture2D( triMap, p.xy ).rgb * w.z;` );
};
mesh.material = material;
```

**Parameters:** Scale (0.5 = one tile per 2 units). Exponent 4 sets blend sharpness: higher is sharper.
**Performance:** Three reads per map. With color, normal and roughness that is nine, so skip it on low-end mobile.
**Mistakes:** World-space projection on moving objects, where the texture swims. Ignoring non-uniform scale when transforming normals.

## Procedural texture from canvas

**Does:** Bakes grain, planks, stains or noise into a texture at load time, with no asset files.
**Use when:** A prototype or a generated scene has flat colors and there are no textures to load.
**Fixes:** "Flat color toy" look on wood, stone, fabric.
**Needs:** `CanvasTexture`. For high-quality wood on `WebGPURenderer` see `WoodNodeMaterial` in shaders-procedural.md.
**Steps:**
1. Draw the large structure first (planks), then medium (grain lines), then rare accents (knots).
2. Bake roughness from the same drawing so that color and gloss agree.
3. Give every plank its own shade.

```js run=webgl
function plankTexture( size = 512, planks = 6 ) {
	const color = document.createElement( 'canvas' ); color.width = color.height = size;
	const rough = color.cloneNode(); const c = color.getContext( '2d' ), r = rough.getContext( '2d' );
	const rnd = THREE.MathUtils.seededRandom; rnd( 7 );
	const h = size / planks;
	for ( let i = 0; i < planks; i ++ ) {
		const y = i * h, l = 34 + rnd() * 16;
		c.fillStyle = `hsl(${26 + rnd() * 8} 45% ${l}%)`; c.fillRect( 0, y, size, h );
		r.fillStyle = `rgb(0,${150 + rnd() * 60},0)`; r.fillRect( 0, y, size, h );
		for ( let k = 0; k < 40; k ++ ) {                          // grain
			const gy = y + rnd() * h, a = 0.05 + rnd() * 0.18;
			for ( const [ g, s ] of [ [ c, `rgba(40,20,8,${a})` ], [ r, `rgba(0,255,0,${a})` ] ] ) {
				g.strokeStyle = s; g.lineWidth = 0.5 + rnd(); g.beginPath(); g.moveTo( 0, gy );
				g.bezierCurveTo( size * 0.3, gy + 3, size * 0.7, gy - 3, size, gy ); g.stroke();
			}
		}
		if ( rnd() > 0.4 ) { c.fillStyle = 'rgba(35,16,6,.8)'; c.beginPath(); c.ellipse( rnd() * size, y + h / 2, 7, 4, 0, 0, 7 ); c.fill(); }   // knot
		c.fillStyle = r.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect( 0, y, size, 2 );   // gap between planks
	}
	const map = new THREE.CanvasTexture( color ), roughnessMap = new THREE.CanvasTexture( rough );
	map.colorSpace = THREE.SRGBColorSpace;
	for ( const t of [ map, roughnessMap ] ) t.wrapS = t.wrapT = THREE.RepeatWrapping;
	return { map, roughnessMap };
}
const wood = plankTexture();
ground.material = new THREE.MeshStandardMaterial( { ...wood, bumpMap: wood.map, bumpScale: 1.5 } );
ground.material.map.repeat.set( 10, 10 ); ground.material.roughnessMap.repeat.set( 10, 10 );
```

**Parameters:** `planks`, per-plank lightness range, grain count, knot probability.
**Performance:** Baked once, so it costs the same as a loaded texture. Bake in a worker above 2048².
**Mistakes:** `roughnessMap` reads the green channel only. A gray canvas works, a red one does not. Drawing uniform random dots, which reads as noise and not as material.
