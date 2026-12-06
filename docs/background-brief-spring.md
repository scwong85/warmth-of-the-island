# Spring backdrop brief

One still image shown behind the 3D board on spring levels, the companion to the winter backdrop (docs/background-brief.md, `public/assets/bg_winter.jpg`). Same layout, same camera, same soft miniature look: only the season changes.

## What to make

- **Filename:** `bg_spring.png` (PNG master; I will convert it to JPG like the winter one and keep it under about 300 KB for phones).
- **Size and shape:** 3200 x 1800 px, 16:9, landscape. (A 1376 x 768 result like the winter image is fine too.)
- **Cropping:** the game scales the image to cover the screen, so wide phones (about 2.2:1) lose roughly 10% from the top and bottom, and a 4:3 desktop window loses about 20% from each side. Keep anything important in the central 70% of both width and height.

## Look

- **Viewpoint:** looking down at an angle (about 55 degrees), like the game camera, at the same Nordic archipelago lake as winter, now in the spring thaw. No horizon line or sky across the middle.
- **Centre:** calm and low contrast, because the board sits here. Rotting grey-white lake ice breaking into soft floes, with thin bands of pale meltwater between them. Very soft detail, nothing sharp or dark.
- **Edges and corners:** more going on, kept soft and slightly out of focus (shallow depth of field, like a miniature):
  - shores of wet grass and brown earth with the last patches of snow;
  - birches in their first pale green, a few dark firs;
  - grey rocks, a little driftwood on the shore, a trickle of meltwater stream into the lake;
  - thin morning mist over the water.
- **Mood:** fresh, hopeful, quiet. Early spring morning, soft warm light from the upper left (the game's sun is upper left too). Painterly or soft-3D, flat-shaded and simple, to match the low-poly models.
- **Continuity with winter:** it should feel like the same place a few months later: the same kind of shoreline at the edges and the same pale, calm centre. Put the two side by side and the change should read as "the ice is going out".
- **Not wanted:** text, logos, characters, animals, boats, buildings near the centre, a bright sun disc, rainbows, flowers in strong colours, strong vignette, saturated greens.

## Colours it must sit well with

The spring board uses these tiles (all from art/palette.json), so the centre of the backdrop must stay lighter and calmer than the grass and the dark water, and clearly different from the slush and snow:

| Part | Colour |
| --- | --- |
| Spring ground (grass top) | #86a95c, sides #5f8546 |
| Open water and meltwater | #2f6c9a (dark blue) |
| Thin ice | #9ccfe6 (light blue) |
| Slush | #c3d2dc (grey-white) |
| Rotten ice | #a4b0b4 (grey) |
| Mud | #6e4c33 frozen, #4b3426 soft |
| Snow (wall, patches) | #eaf0f5 |
| Rock | #868d96 (grey) |
| Sun stone and warm accents | #e6b04a gold, #ffa83a glow |
| Leaves and shrubs | #6fa94a |

Suggested centre colour: around #d9e2df to #c8d6d3 (pale, faintly green-grey meltwater and ice), fading towards soft sage (#8fa79a), wet earth brown (#6b5644) and dark fir green (#2f4a44) only at the very edges.

## Prompt you can paste into an image generator

> Miniature diorama style, soft painterly low-poly look. High-angle view of a lake in a Nordic archipelago on a quiet early spring morning, during the ice thaw. The centre is calm and low contrast: pale grey-white rotting lake ice breaking into soft floes, separated by thin bands of pale meltwater, with very soft detail. Toward the edges and corners: out-of-focus shores of wet green grass and brown earth with the last patches of melting snow, birch trees with their first pale green leaves, a few dark fir trees, grey rocks, a little driftwood, a small meltwater stream running into the lake, thin morning mist. Soft warm low light from the upper left. Muted, desaturated palette of pale grey, soft blue and fresh sage green, with deeper green and earth brown only at the extreme edges. No text, no people, no animals, no buildings, no boats, no horizon line, no sun disc. 16:9, 3200x1800.

If the first result is too busy in the middle, add: "Keep the central two thirds almost empty: only pale ice and meltwater."

## Where to put it

Upload the file in the chat or commit it as `public/assets/bg_spring.png`. I will convert it, set it as the backdrop for spring levels (the winter image is chosen in src/main.ts today), and check it on desktop and landscape-phone screenshots against every spring tile.

Status: delivered as public/assets/bg_spring.jpg (1376x768), shown behind spring levels (`setBackdrop` in src/main.ts).
