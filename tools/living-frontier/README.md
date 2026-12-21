# Living Frontier native terrain
Authoring origin: owner's "Alpha_Husky_World_Map_V3_24V_FULL_SOURCE_BACKUP.zip" (private). Verify its internal PACKED_SHA256.txt, unpack source-and-deployment.tar.xz, then run from its project directory. Avoid applying the patch to unrelated region generators.

```sh
patch -p1 < /path/to/alpha-husky-webapp/tools/living-frontier/geometry.patch
LIVING_TERRITORY=1 python tools/generate.py locked_horizons
python tools/generate_world.py
REGION=locked_horizons RENDER_ANGLES=25,40,55,70,85,100,115,130,145,160,175,190,205,220,235,250,265,280,295,310,325,340,355,10 RES=560 ASPECT=1.22 SAMPLES=18 NIGHT_SAMPLES=16 DENOISE=0 blender -b --factory-startup -t 8 --python tools/render.py -- orbit
REGION=world RENDER_ANGLES=10 RES=720 ASPECT=1.95 SAMPLES=22 NIGHT_SAMPLES=18 DENOISE=0 blender -b --factory-startup -t 6 --python tools/render.py -- orbit
python /path/to/alpha-husky-webapp/tools/living-frontier/pack.py public/assets/locked_horizons /path/to/alpha-husky-webapp/world-map-v3/24v-rc1/assets/shattered-front-terrain-v1 region
python /path/to/alpha-husky-webapp/tools/living-frontier/pack.py public/assets/world /path/to/alpha-husky-webapp/world-map-v3/24v-rc1/assets/world world
```

Use Blender 4.3.2 Cycles CPU, SciPy/NumPy for the world stitch, and Pillow for WebP. Do not ship PNG, mesh payloads or test data. Update the regional views digest in main.js when intentionally changing the asset pack, and cache keys in the native host chain when releasing. The new world art pair falls back to the earlier expanded and baseline World Map V3 panoramas; failed regional projections use the old orbit without actionable pins.

Geometry: existing local coordinates and original broken western span retained. East road follows the expansion, parallel logistics link crosses the ravine without repairing the original break, and four independent landmark silhouettes are bound to existing sector IDs. Planar bounding rectangle grows from 118×134 to 172×183 source units (1.99× bounding area, not a precise playable surface measure). Full rotation uses 24 actual camera views; no video, painted-in owner visual, new WebGL context, or live mesh. Ground boundaries are ray-checked for occlusion for each view. Source clock, owner, open-window influence and private PvE remain separate.
