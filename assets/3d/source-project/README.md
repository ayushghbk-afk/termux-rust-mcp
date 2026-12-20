# WAT Connect launch video: editable source
The video is a Three.js scene rendered frame by frame (no Blender).
- `scenes/scene_explainer_wat_connect.html`: the 6-stage scene. `models/`: reusable models (WAT hub, app window, host character Nova, label pill).
- `project/lines.json` and `cues.js`: script and timings. `tools/make_voice.py` (edge-tts voice) and `tools/make_music_wat.py` (original music).
- Rendering needs the author's render kit (`lib/stage.js`, headless Chromium capture); it is not included here. Output: 720x1280, 30 fps.
