---
name: Hüseyin Uğur Yıldız — Academic Website
description: An academic record with a scientific-instrument character and a scroll-driven opening dive.
colors:
  accent: "#A0451C"
  accent-strong: "#7F3512"
  bg: "#FAF8F4"
  surface: "#F2EFE8"
  surface-raise: "#FFFFFF"
  ink: "#232B33"
  ink-soft: "#49535D"
  ink-faint: "#616B76"
  head: "#12314E"
  hairline: "#DCD7CC"
  hairline-strong: "#C2BCB0"
  btn-ink: "#F6F2EA"
  dark-accent: "#E09A6A"
  dark-accent-strong: "#EBB289"
  dark-bg: "#0E1621"
  dark-surface: "#15202E"
  dark-surface-raise: "#1A2634"
  dark-ink: "#E6E2D9"
  dark-ink-soft: "#B9B4AA"
  dark-ink-faint: "#93989E"
  dark-head: "#E9ECF2"
  dark-hairline: "#27333F"
  dark-hairline-strong: "#3A4754"
  dark-btn-ink: "#101821"
  obs-plate: "#061524"
  obs-ink: "#EEF3F5"
  obs-ink-soft: "#C0D0D8"
  obs-ink-faint: "#93AAB5"
  obs-line: "rgba(196,220,232,.30)"
  obs-panel: "rgba(5,17,27,.88)"
  obs-button-ink: "#0B1E2C"
typography:
  display:
    fontFamily: "'STIX Two Text', 'Times New Roman', serif"
    fontSize: "clamp(2.1rem,3.6vw,3.3rem)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-.016em"
  headline:
    fontFamily: "'STIX Two Text', 'Times New Roman', serif"
    fontSize: "clamp(2rem,3.6vw,2.75rem)"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-.016em"
  body:
    fontFamily: "'Source Sans 3', 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.0625rem"
    lineHeight: 1.68
  navigation:
    fontFamily: "'Source Sans 3', 'Helvetica Neue', Arial, sans-serif"
    fontSize: ".92rem"
    fontWeight: 500
  button:
    fontFamily: "'Source Sans 3', 'Helvetica Neue', Arial, sans-serif"
    fontSize: ".92rem"
    fontWeight: 600
    lineHeight: 1
rounded:
  control: "6px"
  navigation: "4px"
  select: "6px"
  tag: "3px"
  pill: "999px"
  portrait: "50%"
spacing:
  sp-1: ".25rem"
  sp-2: ".5rem"
  sp-3: ".75rem"
  sp-4: "1rem"
  sp-5: "1.5rem"
  sp-6: "2rem"
  sp-7: "3rem"
  sp-8: "4.5rem"
components:
  button-primary:
    backgroundColor: "{colors.head}"
    textColor: "{colors.btn-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: ".62rem 1.05rem"
  button-primary-dark:
    backgroundColor: "{colors.dark-head}"
    textColor: "{colors.dark-btn-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: ".62rem 1.05rem"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: ".62rem 1.05rem"
  button-observatory:
    backgroundColor: "{colors.obs-ink}"
    textColor: "{colors.obs-button-ink}"
    rounded: "{rounded.control}"
    padding: ".62rem 1.05rem"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.control}"
    width: "44px"
    height: "44px"
---


# Design System: Hüseyin Uğur Yıldız

## Overview

**Creative North Star: "The Academic Observatory"**

The interface combines an editorial academic record with a restrained scientific-instrument character. STIX Two Text headings, Source Sans 3 body text, rust accents, compact records, and a subtly animated topographic background define the site. Light and dark themes retain the same hierarchy and component language.

The home page opens on one continuous dark scene, a dive driven by native scrolling. Identity sits directly over the first picture without an opaque identity card. Content order, typography, navigation, portrait ornament, metrics, publication rows, software list, and academic page layouts are the design authority.

**Key Characteristics:**

- Compact academic records with serif headings and sans-serif metadata.
- Map-like imagery, existing subtle animation, and semantic scientific overlays.
- A continuous dark opening in both page themes.

This document describes the source as it is. Source locations are `public/assets/css/redesign.css`, `src/layouts/Academic.astro`, `src/pages/index.astro`, `src/components/Dive.astro`, `src/scripts/dive.js`, and `public/assets/js/topographic-bg.js`. Read the complete CSS cascade, including the dive rules.

## Colors

### Primary

Rust (`accent`) marks links and selected emphasis on light reading surfaces; its stronger companion serves hover states. Dark mode uses the lighter `dark-accent` pair. Primary reading-page buttons use heading ink. The main button over the dive is pale, with dark text; its companion link uses translucent dark fills and light borders.

### Neutral

The light theme uses off-white (`bg`), recessed paper (`surface`), and white (`surface-raise`). Ink, soft ink, and faint ink distinguish body text and metadata. Blue heading ink and thin hairlines define hierarchy. The `dark-*` entries mirror these roles on ink-blue backgrounds.

The layout ships with a dark default and restores the saved `hy-theme` preference. The dive has its own fixed `obs-*` roles in both themes.

**The Semantic Overlay Rule.** Editorial colors do not replace scientific assignments: cyan network, red confirmed security, amber uncertainty or ecological thresholds, green-teal habitat, orange-violet seismic, and gray offline. Pair color with labels, symbols, or line styles. Research-topic and publication-quartile colors are separate existing scales in the CSS.

## Typography

STIX Two Text and Source Sans 3 are self-hosted under `public/assets/fonts/`, including Latin Extended coverage. The existing monospace stack (`ui-monospace`, SF Mono, Menlo, Consolas) supports technical readouts and compact instrument labels.

Frontmatter `display` describes the homepage identity; `headline` describes ordinary page titles. Both use semibold serif text. Every ordinary page shares one title size; only an essay, whose title is long, takes a smaller one. The sentence under a page title is serif too, like the research statement on the home page. Section headings use a compact responsive scale (`clamp(1.22rem,2.4vw,1.42rem)`) and weight (600), with a rule, icon, and optional count. The rule starts in the accent and settles into the hairline, as the sand rule does under the name on the home page. Preserve the displayed Turkish characters; the homepage name wraps naturally.

Body prose remains left-aligned without automatic hyphenation. Do not impose the declared `--measure` token globally: academic paragraphs intentionally use the shared shell width. Selected publication titles remain compact serif text (1.08rem, weight 600), followed by smaller sans-serif metadata (.9rem). Do not inherit larger cinematic heading sizes into reading lists.

## Layout

The shared shell is centered with a maximum width (1280px) and fluid side padding (`clamp(20px,4.5vw,48px)`). The sticky masthead begins at a minimum height (4rem). Over the dive it is transparent at the opening, slides away while the reader scrolls down, and returns with a translucent dark background on the way up; outside the scene it returns to the page palette.

The dive extends under the masthead. One sticky stage fills the viewport (`100svh`) under a long track, and the scroll position selects the picture and the words. Wide and tall viewports load their own picture sets; the switch is at an aspect ratio of 11/10. Pictures load as the reader approaches them. Where the camera rests above the sea, a slow film of the same view lets the waves move. It loops without a visible seam and follows the Pause button. The still picture stays with reduced motion, with data saving, and wherever the film cannot play. The identity aligns with the shared reading lane on wide screens and stands at the top on tall ones.

Under the name, the post is set in serif, the university and the IEEE grade share one quiet line, and a thin sand rule leads to the two research fields, which stand side by side. On a phone the fields stand one below the other, and on a small one they become running lines so that the buttons stay on the first screen. The portrait and name stack below 400px; homepage action buttons can take full rows below 360px. Below a viewport height of 540px the charts and the scroll cue give way to the words. When the viewport is narrower or shorter than 17 root ems, as with strongly enlarged text on a phone, the opening becomes one plain screen that grows with the identity. The compact navigation container query (78rem) accommodates enlarged text alongside the existing viewport breakpoint (51.25em).

Below the scene comes a quiet reading page with a single photograph, the award named in the biography, as a pause between the dive and the research areas. The research statement and the biography run in one column of at most 44rem at the left. The profile links and the three metrics stand in a narrow column at the right. The section builds itself once when it comes into view (`src/scripts/record-assemble.js`): empty frames fly in from the sides, the letters of the heading arrive out of depth, the small texts land in the frames, and the metrics count up. The biography never moves. A press or the keyboard focus ends it at once, and reduced motion shows the finished section. In a window of at least 1200 by 760 px this column stays in view while the biography scrolls. The biography is cut into short paragraphs, one subject each. The photograph is shown as a mounted print: a narrow mat with a hairline border, and a caption with the award in serif type, a thin rule and the conference. A muted film tone over the whole picture calms the bright stage screen and keeps the skin tones natural. Below 900px the right column follows the biography. After it come the current research areas, selected publications, software list, writing, and news. Selected publications (`src/components/PaperPile.astro`, `src/scripts/paper-pile.js`) are a dark reading table in both themes: a pile of first pages under a warm lamp at the left and the list at the right, one paper per field of the research statement. As the section scrolls in, the lamp comes on and the camera rises over the table. The paper of the row under the pointer or the keyboard is lifted into the light and comes to the top, and one of its figures slides out as a smaller sheet. The sheets below it lie outside the light and slightly out of focus. The table leans a few degrees towards the pointer, and the light on the paper follows it. Nothing moves by itself. The sheets are pictures of the author versions, never of the publisher's layout, and the note below the table carries the copyright line. Below 900px each sheet stands above its own row. Reduced motion shows the lit table at once and changes the pile without movement. Featured software is one dark stage in both themes, divided by thin lines into three columns. Each column holds a picture without words that fades into the stage, then the project's own logo, name, description, and links. The pictures are decoration; `scripts/research_graph_art.html` draws the one of research-graph. Under Latest writing, the newest post is a card led by its cover, and the next two are smaller cards beside it. News is a timeline: the year stands at the left, and a thin rail joins the round type icons.

The topic network (`src/components/ResearchTopics.astro`, `src/scripts/research-graph.js`, data and places in `src/lib/research-graph.ts`) shows the publications as a slowly turning globe. Each small dot is one keyword printed on one paper, and a thin straight line joins two keywords of the same paper. The keywords of one paper stand together, so each paper reads as a small figure of its own. The research areas are colored nodes of the same web, only a little larger than the dots; large balls made the picture read as planets and not as a network. Operations research, the method, is the node in the middle, ivory on the dark page and navy on the light one, and its lines run to every paper that uses it. The five areas keep the order and the names of the home page, and each has its own muted mineral color. Copper is left to the small lights on the lines and to the broken lines. An area without papers is translucent, hangs on the method with a broken line and is named exploratory. Machine learning is a method too, so it has the same tone and is not in the list of areas. The topics, such as network lifetime or packet size, are not nodes, because a second kind of node looks like another area. The place of a dot has no meaning of its own. At rest the dots and lines have one color; the color of an area appears on them only when the reader chooses its papers. Choosing an area turns the globe until the area stands beside the method, and the text at the left lists the topics of its papers as buttons, with up to two papers. A topic button colors only the keywords of that topic and keeps the rest of those papers in the neutral tone; operations research lists the topics of all areas, so its dots show in which area a topic occurs. A dot shows its keyword and paper under the pointer, and a click holds that paper. The first appearance grows from the middle outwards once. Pause stops the turning, and reduced motion starts with the finished, still picture. The names are buttons that follow the nodes; a name on the far side waits until its node comes forward. Below 1100px the globe stands between the introduction and the list of areas. Without WebGL or scripting a line drawing of the same places remains.

The topics of the Research page are cards like the course cards, three in a row on a wide screen. A card shows the first sentence of its text; the rest, the methods, the publications and the note on the model open below it. Each card carries a 3D model (`src/components/TopicModel.astro`, `src/scripts/topic-scenes/`). It looks like a physical model: matte or softly lacquered material, thin edges, soft shadow. A scene about a place stands on a cut block of ground; an abstract one, such as the linear and integer program, stands on the page itself. Blue is the system; rust is the disturbance or the choice. No glow and no neon. Every model draws a stored, solved example, so the picture and the line under it must agree. The note names the source or says that the example is an illustration. Nothing has to be pressed: a loop of about ten seconds plays by itself, and the reader can hold the model and turn it with the mouse, a finger or the arrow keys. On a touch screen an upright drag tilts it and two fingers zoom it; at the end of the tilt the page scrolls on. A small button pauses the loop; reduced motion starts with a still picture. A model opens near the screen and gives its graphics memory back when it is far away. Before that, and without WebGL or scripting, a picture of the first step takes its place.

The course cards of the Teaching page follow the same rules (`src/components/CourseModel.astro`). The model stands in the place of the card's picture, and no panel opens. Each one shows a single idea of the course, and its numbers are computed from a small model in `src/lib/course-models/`, never drawn by eye. A course without a model keeps its film.

## Elevation & Depth

Rules, tonal surfaces, typography, and measured spacing organize reading pages. Existing cards and panels remain where they serve the content. The metric, service, writing, software, course and topic cards and the panels of the Site Reach page share one finish: a hairline border, a light top edge (`--edge`) and a small shadow (`--lift-1`). The writing, course, topic and talk cards and the linked metric cards answer the pointer with a deeper shadow (`--lift-2`) and stay in place. The plain ground behind a page title fades out at its edges, so the contour lines do not stop at a box. The portrait retains its conic border, inner ring, orbit ornament, and small shadow. Its ornament pauses offscreen and disables animation for reduced motion.

The dive has no rounded border or outer shadow. Dark gradients behind the words keep them readable over the pictures. The shared tooltip shadow is `0 4px 12px rgba(10,16,24,.18)`; navigation and metadata badges have their existing local treatments.

The global topographic background is a contour-line terrain that turns slowly, drawn with WebGL 2 from heights modelled in Blender (`scripts/build_topographic_terrain.py`). It is non-interactive, masked to quiet the reading lane, and uses the existing theme-dependent opacity: blue lines in the dark theme, heading navy in the light theme. A worker animates the terrain while the document is visible. On the home page it runs only while the academic record intersects the viewport, and it fades across the width of the text so that the lines stay in the outer margins. Reduced motion and browsers whose workers cannot draw WebGL 2 get a static rendering; without WebGL 2 the page keeps its plain background. Do not remove or restyle it as part of scroll work.

## Shapes

Buttons and icon controls use softly rounded corners (`control`); navigation links use the smaller `navigation` radius. Select fields retain the existing control radius. Topic/filter pills and quartile badges retain pill silhouettes; standard tags have small corners. Portraits are circular. The dive is one uninterrupted rectangular field.

## Components

### Buttons and links

Primary reading-page buttons use heading ink; quiet buttons use a transparent fill and a strong hairline border. Hover changes fill, border, or ink. Actions over the dive use one pale filled button and one dark translucent button; homepage buttons retain a minimum height (44px).

Prose links have persistent underlines; navigation and standalone action rows retain their existing exceptions. Keyboard focus uses a visible two-pixel outline with an offset and a warm light color over the dive. Disabled buttons use reduced opacity and disabled interaction. Everything that opens carries the same chevron, which turns over when it is open. An arrow takes one small step in its own direction under the pointer or the keyboard. From page to page the content cross-fades for a fifth of a second and the masthead stays in place. Reduced motion turns the step and the cross-fade off.

### Navigation

The serif wordmark, animated favicon, and existing navigation icons remain. Active desktop navigation uses stronger text and an accent underline; compact navigation uses the accent text state. The menu maintains `aria-expanded`; Escape closes it and restores focus. The theme toggle names its next action. Without JavaScript, compact navigation remains visible as wrapping links and unavailable toggle buttons are hidden.

### Footer

The page ends on its own background terrain, seen from the side: `scripts/build_footer_relief.py` smooths the stored heights into a few long profiles and draws them as two masks, and the theme colors them. The land goes from the page color at the horizon to `surface` at the footer, and its lines use the network blue, brightest on the crests. A script (`public/assets/js/footer-relief.js`) moves it like a slow swell while it is on screen; with reduced motion it draws one picture at rest, and without scripting the two masks stay. It is decoration, not data. Below it stand the name, the position and the e-mail address, then the academic profiles and the playlists as ruled rows, and one closing line with the date of the last update.

### CV book

The CV page opens the published LaTeX PDF as a book (`src/scripts/cv-book.js`). The first page stands alone like a cover, then two pages lie side by side; a narrow screen shows one page. A page turns as one sheet around the fold, and changes at once under reduced motion. The paper stays light in both themes. The controls keep to the bottom of the window while the book is in view, and Larger text shows one page at reading size.

### Filters and records

Publication filters use outlined pill buttons with a filled heading-ink selected state and native select fields. Preserve `aria-pressed` and text labels. Selected publications retain their title-then-metadata arrangement, thin row dividers, compact spacing, and inline classification tags. The Publications, Students, Service and CV pages share one kind of metric card; on the CV page each card is a link. On the home page the metrics remain in their typographic strip. Do not redesign these components as a side effect of other work.

The Publications page reads like the index of a journal. Three cards with icons carry the citations with a small line of the years, the h-index in words, and the number of publications with a quartile bar. The last year of the line is dashed because it is not over. The charts and the notes about the metrics wait in one closed section, Statistics and notes. Each publication type has one icon color, shared by its filter pill and its section heading; the label always stands beside it. In a row the year is at the left, the title, authors, venue and quartile tags are in the middle, and PDF, DOI, .bib and Copy BibTeX keep the same places in a column at the right. A year that repeats the row above it steps back. The first rows come down like tilted cards and lock into their places once, and the rows on screen do it again, faster, after a filter (`src/scripts/row-embed.js`). A press, a key or the focus in the list ends it at once, and reduced motion never plays it. Below 900px the parts of a row stand one below the other. A click on a quartile in the chart selects journal articles only, so the list shows the number the chart states; the quartile menu also includes editorials.

The Students page follows the same index. Three cards carry the supervision numbers, and the invitation to prospective students stands above the theses with its methods and networks as colored pills. In a thesis row the year is at the left, the title, student, university and role are in the middle, and the papers written with the student and the YÖK record stand in the column at the right. The page has no 3D scene.

### Dive

The dive goes from drones above the sea to an underwater acoustic network, a quantum hub on the seabed, and algae in the light beside a reef. Every stop tells one story: a network is disturbed, and it decides again. The rules below keep the story honest.

- The pictures and the moving sea are rendered decoration. The sky and the coast of the first stop come from an AI-made picture and show no real place. The networks, numbers and decisions drawn on them come from solved or simulated example cases, and each stop says so.
- Correct meaning comes before spectacle, and realism never makes a network or its state hard to read.
- Enlarged objects are declared not to scale. A topic without publications is called exploratory.
- The light-point shapes at the end are illustrations, not simulations or data, and the text beside them says so.
- A color that carries a scientific meaning keeps it everywhere and is never the only sign of it. Nothing flashes more than three times a second.

Identity, research and publication links, and Skip the scene are semantic HTML available before the script runs. A local still picture stays in place until the canvas is ready. Each stop has a heading, a short text, one line for the state of the network, and a text description for screen readers. A dot list at the edge links to the stops, and Pause stops the drawn motion. Radio and sound links are drawn as travelling waves, never as cables. The hidden identity becomes inert, and a link reached by keyboard brings its text on screen. Reduced motion replaces the camera moves with still pictures. The page scrolls natively in both directions.

Current research areas (`src/components/Networks.astro`, `src/scripts/networks.js`) is a plate as wide as the window between the biography and the selected publications. It names five areas and, in one sentence, the question they share and the methods: operations research, optimization, and machine learning. The methods are not rows of the list, because they serve every area. One field of light points takes the shape of the chosen network, on the page color of the dark theme (`dark-bg`) in both themes. On wide screens the names are buttons, one text is open at a time, and the picture stands to the right. On narrow screens every text is open, the picture stays at the top, and its shape follows the scroll. Pause stops the motion, and reduced motion shows still shapes. Without scripting or WebGL, and with strongly enlarged text, the section is a plain list. A topic without publications keeps its "exploratory" label beside the name.

## Do's and Don'ts

- **Do** preserve the typography, palette, content order, portrait, navigation, lists, and animated topographic background.
- **Do** reuse the existing tokens, local fonts, icons, and the single Astro layout.
- **Do** check both themes, narrow layouts, enlarged text, reduced motion, keyboard focus, and interactive controls after any change.
- **Don't** add an opaque identity card or split the opening into unrelated panels.
- **Don't** enlarge the academic record into display-sized sections or replace compact publication lists with image cards.
- **Don't** replace scientific overlay colors with decorative brand colors or remove simulation disclosures.
- **Don't** intercept normal page scrolling, or hide essential links behind an introduction.
- **Don't** treat this source-derived design inventory as evidence of accessibility certification, physical validation, or measured performance.
