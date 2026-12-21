# Continuous world V2 experimental art pipeline
Use the existing World Map V3 source archive and the Living Frontier authoring patch first. Work on a copy, because the expanded orbit writes working files into the authoring scene.
Apply this directory's geometry.patch from the authoring project root. Generates one shared 3D terrain with the established monuments, roads and region anchors intact; private activity never enters terrain assets. Extra ground is scenery, not a new operation or an expansion of faction territory.

```sh
python tools/generate_world.py
REGION=world RES=900 ASPECT=1.29 SAMPLES=10 NIGHT_SAMPLES=8 DENOISE=0 RENDER_ANGLES=25,40,55,70,85,100,115,130,145,160,175,190,205,220,235,250,265,280,295,310,325,340,355,10 blender -b --factory-startup -t 10 --python tools/render.py -- orbit
python /path/to/webapp/tools/world-continuity-v2/pack.py public/assets/world /path/to/webapp/world-map-v3/24v-rc1/assets/shared-world-continuity-v2
python /path/to/webapp/tools/world-continuity-v2/verify_coverage.py /path/to/webapp/world-map-v3/24v-rc1/assets/shared-world-continuity-v2
```

Update the JS's per-region digest map using the packer's output. Keep production fallback to the previous verified pack; ?continuity=baseline uses that atlas for comparison. Only JPEG/WebP QA evidence may leave authoring storage; native game receives only WebP and projected JSON. Browser keeps existing WebGL-free draw path. Keep protected release gates independent of local image evidence.

## Matched close detail pilot (Citadel 025°)
The broad pack resolves the edges but deliberately spends most pixels on context, not one castle. Do not ship the broad pack as a visual quality replacement on its own. The pilot draws the same camera's on-demand inset over its physical coordinates after the camera settles, with a short feather on the detail seam. There is one inset day/night pair in memory per renderer and no asset pull for un-authored angles.

Apply near-detail.patch to the already patched authoring render tool; use a separate directory with the exact same world scene geometry. For the pilot:
```sh
REGION=world REGIONAL_DETAIL_TARGET=citadel RES=2700 ASPECT=1.29 SAMPLES=26 NIGHT_SAMPLES=22 DENOISE=0 RENDER_ANGLES=25 blender -b --factory-startup -t 9 --python tools/render.py -- orbit
python /path/to/webapp/tools/world-continuity-v2/pack_detail.py public/assets/world /path/to/webapp/world-map-v3/24v-rc1/assets/shared-world-continuity-v2 citadel
```
Repin only the changed regional JSON. Extend the capture to all region/angle combinations before release; measure loaded detail tiles as well as the broad pair on a physical device. Do not redefine the experimental pilot as P0 production acceptance.

## Full near matrix
Apply near-matrix.patch **after** near-detail.patch on the authoring renderer.
Run in a fresh authoring directory with the exact continuous world scene. Set
`REGION=world REGIONAL_DETAIL_TARGET=all RES=2700 ASPECT=1.29 SAMPLES=26 NIGHT_SAMPLES=22 DENOISE=0`
and render all 24 original angles with `render.py -- orbit`, recording stdout
in render.log. The default pose and three cardinal checks may be queued first.
One union crop per angle and lighting state is rendered and split offline into
the four regions. Canvas only pulls visible current detail by lighting, blends
it against the same pose's terrain by zoom and decode age, and may warm one
predicted next tile during idle. Run apply_near_matrix.sh on an isolated Git
checkpoint to verify the full orbit, encode/register 192 tiles atomically per
manifest, repin and recheck coverage. Missing tiles deliberately fall back to
the continuous broad atlas rather than showing a misregistered old pose.

Local browser proof (never a physical S26 measurement):
```sh
MAP_V3_CASE=continuity CONTINUITY_DETAIL_MATRIX=day node tools/verify_world_map_v3_native_browser.mjs
MAP_V3_CASE=continuity CONTINUITY_ONLY=390 CONTINUITY_DETAIL_MATRIX=night CONTINUITY_FULL_ORBIT=1 node tools/verify_world_map_v3_native_browser.mjs
MAP_V3_CASE=shattered-rotations node tools/verify_world_map_v3_native_browser.mjs
```
For a full near-orbit visual check specify CONTINUITY_FULL_ORBIT=1 separately for
both lighting runs once all 192 images are installed. During each step only the matching
angle may draw detail; pixel continuity is preserved for a single angle even while
zooming. Cold arbitrary scrubbing is allowed to show the valid broad LOD until decoding
catches up; do not describe it as sharp at every moment. Physical GPU memory and
Telegram motion cadence need S26 separately.
