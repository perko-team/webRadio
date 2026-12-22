# Open points

Read before promising something. Move an item to the right file once it is verified, and delete it here.

- Real WebGPU backend: not tested. All WebGPU snippets ran on the WebGL 2 fallback.
- `WoodNodeMaterial`: renders black on the WebGL 2 fallback, because it uses WGSL. Not seen working here.
- Frame rates: none measured. Tests used a software renderer.
- Third-party AO and effects for `WebGLRenderer` on r188 (`postprocessing`, `n8ao`, `three-good-godrays`): compatibility not checked.
- React Three Fiber and drei with r188 and `WebGPURenderer`: not checked.
- Rigged characters, real scanned skin and hair assets: methods were tested on simple shapes only.
- Compute shaders and GPU particles with collisions: not covered.
- Gaussian splats (`GaussianSplat`, r186): exists, not covered.
- The guides offered at the end of the reference videos: not available.
- Acceptance cases 4 to 11 in tests/cases.md: written, not run yet. Cases 1 to 3 were run once each, without a comparison run that lacks the skill.
