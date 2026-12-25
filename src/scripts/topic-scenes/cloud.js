/* A quiet cloud that holds a drawing: a soft body behind it, and only a thin edge in front of it. */
import { BackSide, FrontSide, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { OUT } from './kit.js';

export function cloud(kit, puffs, base) {
  /* distance to the round puffs, melted together, and cut flat at the base */
  const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
  const far = p => {
    const d = puffs.reduce((d, [x, y, z, r]) => melt(d, Math.hypot(p.x - x, p.y - y, p.z - z) - r, .16), 9), cut = base - p.y;
    return -melt(-d, -cut, .3);
  };
  const middle = puffs.reduce((m, [x, y, z]) => m.add(new Vector3(x, y, z)), new Vector3()).divideScalar(puffs.length);
  /* every point of a ball moves out from the middle until it meets the surface */
  const shape = new SphereGeometry(1, 110, 66), at = shape.attributes.position, normal = shape.attributes.normal, way = new Vector3(), p = new Vector3(), q = new Vector3();
  for (let i = 0; i < at.count; i++) {
    way.fromBufferAttribute(at, i).normalize();
    let s = 4;
    for (let n = 0; n < 40; n++) { const d = far(p.copy(middle).addScaledVector(way, s)); s -= d * .8; if (Math.abs(d) < 1e-3) break; }
    p.copy(middle).addScaledVector(way, s);
    at.setXYZ(i, p.x, p.y, p.z);
    const e = .004, slope = ['x', 'y', 'z'].map(k => { q.copy(p)[k] += e; const a = far(q); q[k] -= 2 * e; return a - far(q); });
    way.fromArray(slope).normalize();
    normal.setXYZ(i, way.x, way.y, way.z);
  }
  const body = kit.colour(p => p.dark ? '#22384e' : '#e2ebf2'), low = kit.colour(p => p.dark ? '#13212f' : '#bdcfdc'), edge = kit.colour(p => p.dark ? '#86aecd' : '#7f9db4');
  const make = (side, order, inner, outer) => {
    const mesh = new Mesh(shape, new ShaderMaterial({
      side, transparent: true, depthWrite: false, uniforms: {uBody: body, uLow: low, uEdge: edge},
      vertexShader: 'varying vec3 vN, vV; varying float vUp; void main(){ vec4 v = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -v.xyz; vUp = normal.y; gl_Position = projectionMatrix * v; }',
      fragmentShader: `varying vec3 vN, vV; varying float vUp; uniform vec3 uBody, uLow, uEdge;
        void main(){
          float rim = pow(1. - abs(dot(normalize(vN), normalize(vV))), 3.);
          vec3 c = mix(mix(uLow, uBody, smoothstep(-1., .7, vUp)), uEdge, rim * .75);
          gl_FragColor = vec4(c, mix(${inner.toFixed(2)}, ${outer.toFixed(2)}, rim)); ${OUT}
        }`
    }));
    mesh.renderOrder = order;
    kit.scene.add(mesh);
  };
  make(BackSide, -2, .62, .8);
  make(FrontSide, 6, 0, .7);
}
