# GAPLINE asset credits

## Shipped assets

- The existing GAPLINE fleet, trees and streetlights come from [cars.mjs](scripts/cars.mjs) and [scenery.mjs](scripts/scenery.mjs). The studio lighting, floor and contact shadow are generated in [World.tsx](src/World.tsx). The garage and race share the fleet and load the Goblin separately on demand.
- The project supplies the cover, dashboard, panoramas and roadside artwork. [sound.mjs](scripts/sound.mjs) synthesizes the local race audio.
- Barlow Condensed, Commissioner and Red Hat Mono are supplied by Fontsource under the SIL Open Font License 1.1. Icons come from Lucide. [Font and icon notices](public/asset-licenses.txt) are included in the built site.
- The supplied Stitch HTML and design notes informed the screen layouts. The game does not load their code or remote images.

## V12 Goblin · car 10

[Fictional supercar – V12 Goblin](https://sketchfab.com/3d-models/fictional-supercar-v12-goblin-0a20e49ad5774d778567cb5c3f345786) by [ollitei](https://sketchfab.com/ollitei), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The user supplied the Sketchfab GLB. The model retains the creator and source information in its metadata. An attribution link appears below the selection button in the garage.

The [converter](scripts/goblin.mjs) scales the car to 4.50 m long and centres the chassis on the ground, with +Y up and −Z forward. The wheels roll about X on steering pivots. Brake calipers follow steering without spinning. The original plate and body geometry remain. A physical clearcoat replaces the second shell, and the game supplies its own contact shadow. The conversion separates paintable panels, glazing and lights, adapts the original specular and gloss maps, and uses WebP and Meshopt. The [runtime model](public/v12-goblin.glb) contains 65,703 triangles and six textures in 1,326,756 bytes. It shares the existing arcade collision envelope and cockpit.

To rebuild from the original file in PowerShell, run this after installing development dependencies.

```powershell
node scripts/goblin.mjs "$HOME\Downloads\fictional_supercar_-_v12_goblin.glb"
```

## Download inspection

All six original GLBs parsed locally. The file lengths, scene bounds, triangle counts, texture headers and embedded attributions were checked. Only the Goblin was adapted and bundled. The other entries document the original files in Downloads. License labels come from the models' embedded metadata.

| Original model | Creator | Triangles | Textures | License |
| --- | --- | ---: | ---: | --- |
| V12 Goblin | ollitei | 86,623 | 9 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [2010 Virgin VR01](https://sketchfab.com/3d-models/2010-virgin-vr01-5992f695d42e4620a65d7a8dfed4377f) | Dave Love SketchFab | 85,649 | 36 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [2010 Aston Martin V12 Vantage](https://sketchfab.com/3d-models/2010-aston-martin-v12-vantage-956e486432dc4eff94d8d305d7fda50d) | OUTPISTON | 162,722 | 17 | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
| [2015 Aston Martin Vantage GT12](https://sketchfab.com/3d-models/2015-aston-martin-vantage-gt12-58f44bb143fa4209ad088f77804e7b38) | Ddiaz Design | 262,494 | 30 | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
| [2020 Aston Martin Vantage GTE](https://sketchfab.com/3d-models/2020-aston-martin-vantage-gte-76701626966347b5ac768fafe7d2602b) | Ddiaz Design | 245,747 | 25 | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
| [2026 Porsche 918 Spyder Asphalt Edition](https://sketchfab.com/3d-models/2026-porsche-918-spyder-asphalt-edition-af0c8754a78f48729e3ca5a4adc0c7ae) | Ddiaz Design | 97,818 | 23 | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) |
