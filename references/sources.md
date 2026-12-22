# Sources

Accessed December 2026. Confidence: **high** = primary source and code run here; **medium** = primary source, not run here; **low** = common practice or experience, no primary source checked.

## Primary
- three 0.188.0 npm package, core and `examples/jsm` source: https://www.npmjs.com/package/three . Used for all APIs. High
- Official migration guide: https://github.com/mrdoob/three.js/wiki/Migration-Guide . Used for versions.md. High
- npm packages 0.160, 0.165, 0.170, 0.175, 0.180 and 0.182 to 0.187, file lists compared to find when add-ons appeared or were removed. High
- Official examples r188 (https://threejs.org/examples/): `webgpu_postprocessing_ao`, `_ssgi`, `_ssr_mirror`, `_ssr_stochastic`, `_godrays`, `_sss`, `_traa`, `_bloom_emissive`, `_dof`, `_3dlut`, `webgpu_volume_lighting`, `webgl_lightprobes`, `webgl_shadow_contact`, `webgpu_reflection`. Used for integration patterns. High
- Filament material guide, Google: https://google.github.io/filament/Filament.md.html . Used for base color ranges and metal colors. High for values, applied to Three.js by reasoning

## Well-known algorithms
- Poisson disk sampling: R. Bridson, Fast Poisson Disk Sampling in Arbitrary Dimensions, SIGGRAPH 2007. Implemented and run. Medium: named from knowledge, paper not opened
- Interior mapping: J. van Dongen, Interior Mapping, CGI 2008. Implemented and run. Medium: named from knowledge, paper not opened
- Flow map with two phases: A. Vlachos, Water Flow in Portal 2, SIGGRAPH 2010 course. Implemented and run. Medium: named from knowledge, slides not opened
- Caustic pattern: widely shared iterated-sine shader, adapted. Original author not traced. Low for attribution

## Practice without a primary source
Low confidence, treat as starting values: key-to-fill ratios, shadow and bloom values, performance budgets, share of lit windows, blink and breathing timing, camera FOV suggestions.

## Reference videos
See videos.md. Source of terms and of the principle "name the effect and its place".
