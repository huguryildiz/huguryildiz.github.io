# Pictures of the research program

The three scenes of the research program on the home page, the drone and the swimming cell are AI-made pictures. They are
decoration, never data. This page keeps the layout and the prompts, so that a new picture fits the old ones.

- **Tool:** `image_gen` in Codex, one call per picture. The current scene goes in as the layout guide.
- **Files:** `public/assets/images/program/`. A scene is a transparent WebP of 1200 x 1077 pixels plus a copy 720 wide.
  `drone.webp` is 300 wide with half-transparent rotors; `cell.webp` is 240 wide, points to the left and has no
  flagella, because the page draws them.
- **Moving sea:** the buoys are cut out of the two sea scenes (`networks-buoy.webp`, `quantum-buoy.webp`), and the water
  behind them is filled with a mirror of the water beside them. `networks-sea.webp` and `quantum-sea.webp` hold the sea
  alone, 1024 x 256 pixels from the horizon to the front edge, above a mask of the same size: white moves, black stands
  still. Land in the sea picture is replaced by mirrored water. A shader on the page makes the sea flow.
- **Places:** the drones, waves, photons and molecules follow the `marks` at the top of
  `src/scripts/research-program.js`. Measure them again after every change of a picture.
- **Facts to keep:** in air the links are radio, drawn as fast trains of a sine wave; in water they are sound, drawn as
  slow round fronts that widen. Only the modem below the buoy has a cable. Photons in sea water are
  blue-green. The cells are *Chlamydomonas reinhardtii*: two flagella, one cup-shaped chloroplast, one eyespot. The
  receiving cell swims faster above a threshold, as in the model on the Research page; it does not glow.

## Networks and quantum: common part

The attached picture is a rough 3D block-out: a rectangular block cut out of the world, seen by an orthographic camera
that looks slightly down at its straight front cut. Treat it as a layout guide only. Make a new picture with the SAME
framing, aspect ratio (1200x1077, landscape 10:9) and the same position and size of every main object, but it must
look like a real high-end macro photograph, not like CGI, a toy, a game or an illustration.
Fixed layout: the block fills the full width and touches the left, right and bottom edges of the picture; the far edge
of the water is a horizontal line at 32% of the height from the top; the front edge of the water surface is a
horizontal line at 57.5% from the top; below it one looks through the straight front cut. Everything above the block
is fully TRANSPARENT background (alpha), with clean edges, no sky, no vignette and no cast shadow outside the block.
Natural daylight, neutral colour grading, fine real-world detail, physically correct scattering and refraction. No
text, no labels, no logos, no people, no light rays, no drawn signals, waves, arcs or connecting lines.

## Networks

a coast. Left third: a rugged wooded headland with real spruce forest, meadow, wet rocks at the shore, four small
Nordic houses with tiled roofs, a galvanised steel lattice telecom mast (top at x 17%, y 10%) with white sector
antennas, and two white wind turbines behind it. The front cut through the land shows real sedimentary rock strata,
soil and roots, like a road cut photographed by a geologist. Right two thirds: real sea water with natural small
waves, foam at the rocks, shallow turquoise turning to deep blue-green. On the surface an orange oceanographic data
buoy (float centre x 68%, y 46%, top of its mast at y 35%). Through the front cut: real underwater photograph look,
light fading with depth, haze, sandy bottom with scattered stones. Under the buoy, on a thin cable, a small acoustic
modem at x 68%, y 65%. Five slim real oceanographic acoustic sensor nodes (yellow-orange float, grey pressure housing,
thin mooring line to a small anchor) with their floats at about x 51% y 68%, x 60% y 69%, x 83% y 64%, x 93% y 71%, x
74% y 79%. Remove nothing else, add no drones.

## Quantum

a deep sea laboratory. Real open-ocean surface with natural small waves in dark blue. On it one orange oceanographic
data buoy (float centre x 65%, y 41%, mast top y 29%). Through the front cut: a real deep-sea ROV photograph look,
blue water, haze, marine snow, rocky seabed with sediment and basalt boulders, the seabed cut at the bottom showing
dark rock with a thin layer of pale sediment. In the middle on the seabed (x 50%, y 80%, width 25% of the picture)
replace the dome by a believable real seabed observatory node like those of cabled ocean observatories: a low trawl-
resistant titanium and steel frame with cylindrical pressure housings, cable connectors, slight corrosion and marine
growth; on top of it two small optical heads with clear glass domes at x 46% y 71% and x 54% y 71%. At left a yellow
torpedo-shaped autonomous underwater vehicle (centre x 17%, y 64%, length 21%) like a real survey AUV, with a small
glass-domed optical head below it at x 19%, y 74%. At right a real instrument tripod lander (x 83%, y 78%) with a
small glass-domed optical head on top at x 83%, y 68%. Under the buoy, on a thin cable, a small glass-domed optical
head at x 65%, y 70%. Inside every glass dome there is only a tiny soft blue-green point of light. No purple anywhere.

## Molecular

First the microscope preparation, from the layout guide:

The attached picture is a rough 3D block-out and a layout guide only. Make a new picture with the same framing and
aspect ratio (1200x1077, landscape 10:9), the same camera (orthographic, looking slightly down at a straight front
cut), that looks like a real high-end scientific macro photograph combined with a real light micrograph, not like CGI,
a toy, a game or an illustration.
SCENE: a sample of living green microalgae under a light microscope, cut open. The block is a microscope preparation:
a wide glass microscope slide at the bottom, a film of slightly green water on it, and a thin cover glass on top, all
cut straight at the front so that one looks into the water film. The block fills the full width and touches the left,
right and bottom edges; the far edge of the cover glass is a horizontal line at 32% of the height from the top, its
front edge a horizontal line at 57.5% from the top. The top face is clean clear glass with real reflections over pale
green water, with a small water meniscus. The bottom 8% of the front cut is the clear green-edged glass slide.
Above it, a real microscope objective turret in the middle (x 50%): black turret with three objectives, polished
chrome and black barrels with coloured rings, the middle objective pointing straight down with its front lens just
above the cover glass (tip at x 50%, y 40%); top of the turret at y 6%.
Inside the water film (from y 58% to y 92%) the view is a true bright-field micrograph with differential interference
contrast: pale luminous yellow-green water, shallow depth of field. At the left (centre x 21%, y 73%, about 22% of the
width) a loose colony of about nine real Chlamydomonas reinhardtii cells of different size: thin smooth transparent
cell wall, translucent cup-shaped bright green chloroplast with fine granules, round pyrenoid, tiny orange eyespot,
two hair-thin flagella. In the background only a few very soft out-of-focus cells. The right half of the water film
must stay EMPTY, clean pale green water, because a cell will be placed there later.
Everything above the block except the microscope is fully TRANSPARENT background (alpha), with clean edges and no cast
shadow outside the block. No text, no labels, no logos, no people, no particles, no drawn signals or lines.

Then the same picture again, with the water changed to dark field:

Keep the microscope objective turret, the camera, the framing, the aspect ratio, the glass edges and the transparent
background exactly as they are. Change only the block of water between the glass:
1. The water film becomes a true DARK-FIELD light micrograph: very dark blue-green, almost black water with a soft
lighter teal zone in the middle, as in real dark-field microscopy of pond algae. The top face of the block is dark
clear glass over the same dark water, with a few real soft reflections. The glass slide at the bottom stays, darker,
with a thin green glass edge.
2. The colony at the left becomes much larger and closer: about six real Chlamydomonas reinhardtii cells, the biggest
one 15% of the picture width, the others 7% to 11%, close together, centred at x 21%, y 74%, all inside x 4% to 38%
and y 61% to 89%. Real microscopy look: thin bright cell wall, translucent cup-shaped green chloroplast with fine
granules and natural irregularity, round pyrenoid, small orange eyespot, two hair-thin flagella; slight differences in
focus between the cells.
3. A few very soft out-of-focus cells far behind at the left. The right half of the water stays EMPTY and dark,
without cells.
It must look like a real photograph, not like CGI or an illustration. No text, labels, particles, signals or lines.

## Swimming cell

Subject: ONE single living Chlamydomonas reinhardtii cell, a real dark-field light micrograph photograph, very sharp,
isolated on a fully TRANSPARENT background (alpha). Square picture. The oval cell body fills about 55% of the picture
width; its front end points to the LEFT; two long hair-thin flagella start at the front end and sweep back above and
below the body in the breast-stroke shape. Thin bright transparent cell wall, translucent cup-shaped green chloroplast
with fine granules and natural irregularity, round pyrenoid near the back, small orange eyespot at the side, clear
cytoplasm at the front. Natural colours, real optical softness at the edges. Not CGI, not an illustration, no text, no
other cells, no glow, no shadow.

## Drone

The attached picture is a rough block-out of a quadcopter. Make a real product-quality photograph of a real
professional survey quadcopter in flight, seen from the same angle (slightly from above, from the front) and with the
same framing, position and proportions: light grey and dark carbon body, four arms, landing skids, a small gimbal
camera below, the four rotors with real motion blur, daylight. Fully TRANSPARENT background (alpha), rotor blur semi-
transparent, no shadow, no text, no logos.
