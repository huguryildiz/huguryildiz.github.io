/* A laptop that runs short commands: the command that runs now is typed on a bright line. */
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export function laptop(kit, lines) {
  const group = new Group(), lid = new Group(), metal = kit.solid(p => p.dark ? '#c3d3e2' : '#aeb9c3', {roughness: .4, metalness: .15}), keys = kit.solid(p => p.dark ? '#33475c' : '#4a5a69', {roughness: .7});
  const add = (geometry, material, x, y, z, to) => { const m = new Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  add(new RoundedBoxGeometry(1.02, .035, .68, 3, .015), metal, 0, .0175, 0, group);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 11; k++) add(new BoxGeometry(.066, .008, .062), keys, (k - 5) * .082, .038, -.2 + r * .082, group).castShadow = false;
  add(new BoxGeometry(.3, .004, .17), kit.solid(p => p.dark ? '#a9bccd' : '#c5ced6', {roughness: .5}), 0, .036, .22, group);
  add(new RoundedBoxGeometry(1.02, .66, .028, 3, .012), metal, 0, .33, 0, lid);
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), face = new CanvasTexture(canvas);
  canvas.width = 960; canvas.height = 600;
  face.colorSpace = SRGBColorSpace;
  face.anisotropy = 8;
  add(new PlaneGeometry(.95, .594), new MeshBasicMaterial({map: face, toneMapped: false}), 0, .335, .0155, lid).castShadow = false;
  lid.position.set(0, .03, -.33);
  lid.rotation.x = -.3;
  group.add(lid);
  kit.scene.add(group);
  /* `share` is how much of the command is typed */
  function type(line, share) {
    pen.fillStyle = '#0e2236';
    pen.fillRect(0, 0, 960, 600);
    pen.fillStyle = '#1b3550';
    pen.fillRect(0, 0, 960, 62);
    ['#e2725b', '#e8b34b', '#5fb58f'].forEach((c, i) => { pen.fillStyle = c; pen.beginPath(); pen.arc(38 + i * 38, 31, 11, 0, 7); pen.fill(); });
    pen.font = '600 47px ui-monospace, Menlo, Consolas, monospace';
    pen.textBaseline = 'middle';
    lines.forEach((text, i) => {
      const y = 140 + i * 118, now = i === line;
      if (now) { pen.fillStyle = '#214a6e'; pen.fillRect(0, y - 50, 960, 100); pen.fillStyle = '#efb233'; pen.fillRect(0, y - 50, 12, 100); }
      pen.fillStyle = now ? '#ffffff' : '#7f9db8';
      pen.fillText(now ? text.slice(0, Math.ceil(text.length * share)) : text, 40, y, 890);
    });
    face.needsUpdate = true;
  }
  return {group, type};
}
