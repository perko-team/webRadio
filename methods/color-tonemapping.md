# Tone mapping and color management

Contents: Tone mapping and exposure · Color grading · LUT grading

## Tone mapping and exposure

**Does:** Compresses scene light into the screen range like a camera, so highlights roll off and do not clip.
**Use when:** Always in realistic scenes. The default is `NoToneMapping`.
**Fixes:** Burnt white patches, neon colors, harsh video-game contrast.
**Needs:** `renderer.toneMapping`, `renderer.toneMappingExposure`. With `EffectComposer`, an `OutputPass` at the end.
**Steps:**
1. Choose a curve. AgX: natural, handles strong colored light, slightly low contrast. ACES Filmic: contrasty, cinematic, shifts hues. Neutral: keeps product and brand colors.
2. Set exposure so mid-tones look right.
3. Only then adjust lights.

```js run=webgl
renderer.toneMapping = THREE.AgXToneMapping;      // ACESFilmicToneMapping | NeutralToneMapping
renderer.toneMappingExposure = 1.25;
sun.intensity = 6;                                // highlights now roll off instead of clipping
```

**Parameters:** Exposure doubles light per doubling of the value. Typical range is 0.5 to 2.
**Performance:** Negligible.
**Mistakes:** Tone mapping twice: once in the renderer and again in a custom pass. Forgetting `OutputPass`, which gives a dark, linear-looking image. UI and logos: set `toneMapped: false` on their materials.

## Color grading

**Does:** Shapes the final image: contrast curve, saturation, and separate tints for shadows and highlights (split toning).
**Use when:** The scene is technically right but has no mood.
**Fixes:** Bland, uncolored image, "raw engine" look.
**Needs:** `ShaderPass` after `OutputPass` on WebGL, or TSL math on the output on WebGPU.
**Steps:**
1. Lower saturation a little (0.85 to 0.95).
2. Tint shadows towards cool and highlights towards warm.
3. Add a mild S-curve and a soft vignette.
4. Compare with the effect off. If you notice the effect itself, halve it.

```js run=webgl
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
renderer.toneMapping = THREE.AgXToneMapping;
const size = renderer.getDrawingBufferSize( new THREE.Vector2() );
const composer = new EffectComposer( renderer, new THREE.WebGLRenderTarget( size.x, size.y, { type: THREE.HalfFloatType, samples: 4 } ) );   // keeps MSAA
composer.addPass( new RenderPass( scene, camera ) );
composer.addPass( new OutputPass() );
composer.addPass( new ShaderPass( {
	uniforms: { tDiffuse: { value: null }, shadows: { value: new THREE.Vector3( 0.94, 1.0, 1.10 ) }, highlights: { value: new THREE.Vector3( 1.07, 1.01, 0.92 ) }, saturation: { value: 0.92 }, contrast: { value: 0.35 }, vignette: { value: 0.35 } },
	vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
	fragmentShader: /* glsl */`
		uniform sampler2D tDiffuse; uniform vec3 shadows, highlights; uniform float saturation, contrast, vignette; varying vec2 vUv;
		void main() {
			vec3 c = clamp( texture2D( tDiffuse, vUv ).rgb, 0.0, 1.0 );
			float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
			c = mix( vec3( l ), c, saturation ) * mix( shadows, highlights, smoothstep( 0.1, 0.9, l ) );
			c = mix( c, c * c * ( 3.0 - 2.0 * c ), contrast );
			c *= 1.0 - vignette * smoothstep( 0.35, 0.85, distance( vUv, vec2( 0.5 ) ) );
			gl_FragColor = vec4( c, 1.0 );
		}`
} ) );
```

**Parameters:** Tint vectors multiply RGB, so stay within ±0.1.
**Performance:** One full-screen pass.
**Mistakes:** Teal and orange at full strength. Grading before tone mapping with 0 to 1 math.

## LUT grading

**Does:** Applies a color look made in Photoshop, DaVinci or Lightroom.
**Use when:** An art director delivers a `.cube` file, or several scenes must match.
**Fixes:** Inconsistent mood between scenes.
**Needs:** `LUTCubeLoader`, `LUTPass` (WebGL) or `lut3D` (WebGPU).
**Steps:**
1. Load the LUT.
2. Place it after `OutputPass`, because most LUTs expect display-referred sRGB.
3. Blend with `intensity`.

```js run=webgl
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LUTPass } from 'three/addons/postprocessing/LUTPass.js';
import { LUTCubeLoader } from 'three/addons/loaders/LUTCubeLoader.js';
// Normally: const { texture3D } = await new LUTCubeLoader().loadAsync( '/luts/film.cube' );
const n = 8, rows = [];
for ( let b = 0; b < n; b ++ ) for ( let g = 0; g < n; g ++ ) for ( let r = 0; r < n; r ++ ) rows.push( [ r / ( n - 1 ) * 0.95 + 0.05, g / ( n - 1 ) * 0.93 + 0.03, b / ( n - 1 ) * 0.8 + 0.08 ].join( ' ' ) );
const { texture3D } = new LUTCubeLoader().parse( `TITLE "warm"\nLUT_3D_SIZE ${n}\n${rows.join( '\n' )}\n` );
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const size = renderer.getDrawingBufferSize( new THREE.Vector2() );
const composer = new EffectComposer( renderer, new THREE.WebGLRenderTarget( size.x, size.y, { type: THREE.HalfFloatType, samples: 4 } ) );   // keeps MSAA
composer.addPass( new RenderPass( scene, camera ) );
composer.addPass( new OutputPass() );
composer.addPass( new LUTPass( { lut: texture3D, intensity: 0.8 } ) );
```

**Parameters:** `intensity` 0.3 to 0.8 is usually enough.
**Performance:** One pass, one 3D texture read.
**Mistakes:** Log-input LUTs, which expect a different color space and look wrong on sRGB.
