# Underwater observatory simulation

An interactive canvas scene of a simulated underwater sensor network. It once stood on the
Research page. It is kept here as a backup and is not published: the build reads nothing from
this folder.

| File | Contents |
| --- | --- |
| `hero-uwsn.html` | The scene: markup, styles and script |
| `observatory.css` | The site stylesheet rules that only the scene uses |
| `observatory-water.js` | WebGL water light, loaded by the scene |
| `observatory-fallback.jpg` | Still picture shown until the canvas is ready |
| `observatory-scroll.js` | Scroll script of an earlier home page version; the scene runs without it |

## Put it back on a page

1. Move `hero-uwsn.html` to `src/fragments/`, `observatory-water.js` to `public/assets/js/` and
   `observatory-fallback.jpg` to `public/assets/images/`.
2. Add the rules of `observatory.css` to `public/assets/css/redesign.css`.
3. In the page's front matter, import the fragment and minify its script:

   ```js
   import observatoryRaw from '../fragments/hero-uwsn.html?raw';
   import { minifySync } from 'rolldown/experimental';

   const observatory = observatoryRaw.replace(/<script>([\s\S]*?)<\/script>/g, (_, source) =>
     '<script>' + minifySync('observatory.js', source).code + '</script>');
   ```

4. Place it in the page body:

   ```astro
   <h2 class="sec" id="observatory"><svg class="hicon" aria-hidden="true"><use href="#i-wave"/></svg>Underwater observatory simulation</h2>
   <Fragment set:html={observatory} />
   ```

The scene uses the icons `chevron-down`, `chevron-up`, `layers`, `pause` and `play` from
`src/fragments/icons.html`.

## Rules for the scene

- It must read as a professional operations console, not a demo. Correct meaning of events,
  routes and states comes before visual effect.
- Colors have fixed meanings: cyan network, red confirmed security, amber uncertainty or
  ecological threshold, green-teal habitat, orange-violet seismic, gray offline. Pair each color
  with a label, symbol or line style.
- Simulated data stay labeled, uncertain positions get an area, and enlarged symbols are declared
  not to scale.
- Pause stops the scene. It also stops while hidden or off screen, and reduced motion draws only
  on demand. Page scroll never advances it.
