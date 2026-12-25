# Network flow scene

A 3D scene for a card of the Research page. Users send packets over relays to three base stations, and a mixed-integer
program decides which stations are on and which links carry the packets. The site does not publish it.

To use it again:

1. Copy `scene.js` to `src/scripts/topic-scenes/flow.js` and `model.js` to `src/lib/research-models/flow.js`.
2. Add `flow: () => import('../scripts/topic-scenes/flow.js')` to the scenes in `src/components/TopicModel.astro`.
3. Add the entry below to `src/lib/research-models/topics.js`.
4. In `scripts/build_research_models.mjs`, import the model and add `out.flow = {cases: [flow.solveCases(highs)]};`, then
   run the script.
5. Put a picture of the first step into `public/assets/images/research/models/` as `flow-light.webp` and `flow-dark.webp`.

```js
  flow: {
    about: 'A network flow from users over relays to three base stations. At every step a model decides which stations are on and how many packets each link carries. When the traffic grows, a second station opens; when a relay fails, the packets take new routes and another station takes over.',
    hold: 3400, steps: [[0, 0], [0, 1], [0, 2]],
    event: c => `${c.name} …`,
    caption: c => `${c.name} → ${c.on.filter(Boolean).length > 1 ? 'stations' : 'only station'} ${c.on.flatMap((v, s) => v ? ['ABC'[s]] : []).join(' and ')} on · cost ${c.total}`,
  },
```
