/* Small houses with windows whose lamps can be switched on. A row of the list is [x, z, width, height, depth]. */
import { BoxGeometry, Color, InstancedMesh, Matrix4, Mesh } from 'three';
import { part, random, smooth } from './kit.js';

export function houses(kit, list, plaster) {
  const {scene} = kit, panes = [], matrix = new Matrix4(), luck = random(462);
  const block = (x, y, z, w, h, d, material) => { const m = new Mesh(new BoxGeometry(w, h, d), material); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m); };
  list.forEach(([x, z, w, h, d], k) => {
    block(x, 0, z, w, h, d, plaster[k % 4]);
    block(x, h, z, w - .07, .03, d - .07, plaster[(k + 2) % 4]);
    const row = Math.floor((h - .06) / .125), across = Math.max(1, Math.round(w / .095)), deep = Math.max(2, Math.round(d / .1));
    for (let r = 0; r < row; r++) {
      const y = .09 + r * .125;
      for (let i = 0; i < across; i++) panes.push([x - w / 2 + w * (i + .5) / across, y, z + d / 2, 0]);
      for (let i = 0; i < deep; i++) panes.push([x - w / 2, y, z - d / 2 + d * (i + .5) / deep, 1]);
    }
  });
  /* a window without light needs shading, one with light does not: the lamp is mixed in after the shading */
  const glass = kit.solid(() => '#ffffff', {roughness: .5}), glow = {value: 0};
  glass.onBeforeCompile = shader => {
    shader.uniforms.uGlow = glow;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;')
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb, step(.5, diffuseColor.r) * uGlow);\n#include <opaque_fragment>');
  };
  const lamps = new InstancedMesh(new BoxGeometry(.05, .07, .01), glass, panes.length), when = panes.map(() => luck()), off = new Color(), low = new Color(), full = new Color(), lamp = new Color(), ink = new Color();
  panes.forEach(([x, y, z, side], i) => lamps.setMatrixAt(i, matrix.makeRotationY(side ? Math.PI / 2 : 0).setPosition(x, y, z)));
  lamps.frustumCulled = false;
  scene.add(lamps);
  kit.paint(p => { off.set(p.dark ? '#1c2a39' : '#8296a8'); low.set(p.dark ? '#a5552c' : '#b5673a'); full.set(p.dark ? '#ffd98a' : '#ffc23d'); glow.value = p.dark ? 1 : .75; });
  return {
    /* share: part of the windows with light; bright: 0 is dark, 1 is full light */
    light(share, bright) {
      ink.copy(low).lerp(full, smooth(part(bright, .35, 1)));
      lamp.copy(off).lerp(ink, smooth(part(bright, 0, .4)));
      /* near its turn a window goes on softly */
      when.forEach((w, i) => lamps.setColorAt(i, ink.copy(off).lerp(lamp, part(share, w - .03, w + .03))));
      lamps.instanceColor.needsUpdate = true;
    }
  };
}
