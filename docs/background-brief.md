# Backdrop brief

One still image shown behind the 3D board. The game draws the board on a transparent canvas over it, so the image can be dropped in with no code change beyond one CSS line.

## What to make first

**Winter, one image.** Summer, spring and autumn variants come later with the same layout.

- **Filename:** `bg_winter.png` (PNG master; I will convert to WebP and keep it under about 300 KB for phones).
- **Size and shape:** 3200 x 1800 px, 16:9, landscape.
- **Cropping:** the game scales the image to cover the screen, so wide phones (about 2.2:1) lose roughly 10% from the top and bottom, and a 4:3 desktop window loses about 20% from each side. Keep anything important in the central 70% of both width and height.

## Look

- **Viewpoint:** looking down at an angle (about 55 degrees), like the game camera, at a frozen lake in a Nordic archipelago. Do not draw a horizon line or sky across the middle, because it clashes with a board seen from above.
- **Centre:** calm and low contrast. A smooth, slightly mottled pale blue-grey ice and snow surface with very soft detail. The board sits here, so nothing sharp or dark may sit behind it.
- **Edges and corners:** more going on, kept soft and slightly out of focus (shallow depth of field, like a miniature): distant snowy fir forest and rocky shore at the top and sides, a few faint ice cracks and open dark-water leads, drifting mist, a hint of far-off islands.
- **Mood:** cozy, quiet, early winter morning, warm low light from the upper left (the game's sun is upper left too). Painterly or soft-3D, flat-shaded and simple, to match the low-poly models.
- **Not wanted:** text, logos, characters, boats, buildings near the centre, a bright sun disc, strong vignette, bright saturated colours.

## Colours it must sit well with

The board uses these, so the centre of the backdrop should be a little lighter and calmer than the dark water tile and clearly different from the white snow tiles:

| Part | Colour |
| --- | --- |
| Open water tile | #2f6c9a (dark blue) |
| Thin ice | #9ccfe6 (light blue) |
| Thick ice | #cfeaf8 (pale blue-white) |
| Snow | #eaf0f5 |
| Rock | #868d96 (grey) |
| Warm accents (stone glow, windows) | #ffa83a |

Suggested centre colour: around #d7e3ec to #c4d5e0, fading towards deeper blue-grey (#8fa6b8) and dark fir green (#2f4a44) at the very edges.

## Prompt you can paste into an image generator

> Miniature diorama style, soft painterly low-poly look. High-angle view of a frozen lake in a Nordic archipelago on a quiet early winter morning. The centre is a smooth, calm, pale blue-grey ice and snow surface with very soft, low-contrast detail. Toward the edges and corners: out-of-focus snowy fir forest, grey rocky shores, faint ice cracks, dark open-water channels, drifting mist, small distant islands. Soft warm low light from the upper left, muted desaturated palette of pale blue, grey and white, with deeper blue-grey and dark green only at the extreme edges. No text, no people, no buildings, no boats, no horizon line, no sun disc. 16:9, 3200x1800.

## Where to put it

Upload the file in the chat or commit it as `public/assets/bg_winter.png`. I will then wire it up, add the WebP, and check it on desktop and landscape phone screenshots for contrast with every tile type.

Status: delivered as public/assets/bg_winter.jpg (1376x768), set as the #app background in src/main.ts.
