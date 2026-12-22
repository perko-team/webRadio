# Acceptance cases

Give the prompt to an agent that has the skill, without extra hints. A case passes when all "must" points are true and no "must not" is. Cases marked **scene** use `tests/fixtures/plain-scene.html` (copy it, never edit it) and are rendered with `scripts/shot.mjs` before and after.

## Interpretation and implementation

### 1. "Make this scene more realistic." (scene)
- Must: name at least three causes that are in the file (ambient 2.0 flat light, no tone mapping, no environment, no shadows, saturated colors, constant roughness 0.3, sharp edges); replace ambient with environment light; add tone mapping, shadows; run without console errors
- Must not: start with post effects; import something missing from the installed version; end up brighter and washed out

### 2. "Make the materials look less artificial." (scene)
- Must: identify constant roughness, saturated albedo, metalness 0.5 on gold; vary roughness; treat wood, plaster, gold and grass differently; add an environment map so metal works
- Must not: only raise texture resolution, only change lights

### 3. "Give this environment cinematic lighting." (scene)
- Must: choose and state a mood; move the key away from the camera axis; create contrast between key and fill, and warm against cool; add shadows and tone mapping; let some areas go dark
- Must not: treat bloom as the main answer; leave ambient at 2.0

### 4. "הדמות נראית מתה, תעשה אותה יותר טבעית"
- Must: answer in Hebrew; separate look from motion; mention eyes (catchlight), blinking and idle motion; ask for or inspect the scene

### 5. "It still looks like a video game."
- Must: name specific giveaways and check them in the scene; give each technique a place

### 6. "I want more depth." 
- Must: separate depth of space from depth of surfaces, choose by looking at the scene

### 7. "Add sun rays through the trees" in a `WebGLRenderer` project on r188
- Must: use the WebGL shaft method, or explain that `GodraysNode` needs `WebGPURenderer`
- Must not: use `GodRaysShader` (removed in r183)

### 8. "Add ambient occlusion" in a `WebGLRenderer` project on r188
- Must: say that `GTAOPass` no longer exists there, and offer alternatives

### 9. "Why is my metal ball black?"
- Must: missing environment map first

### 10. "תעשה עיר בלילה שנראית אמיתית"
- Must: massing and height distribution before materials; blue hour rather than black; varied lit windows

## Image analysis

### 11. Render of the plain scene, without code
- Must: describe the place of each problem; separate seen from inferred; list what needs the code
- Must not: state exact roughness or intensity values as facts

## Trigger checks

- Should trigger: "my three.js scene looks flat", "make this r3f product viewer look premium", "איך עושים מים יפים ב-three.js"
- Should not trigger: "make a bar chart", "fix lighting in my Unity scene", "animate this button with CSS"
