/* Two shapes for a curve that changes: a wire, and the area between two heights. And bars, for masts and frames. */
import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { OUT } from './kit.js';

const strip = steps => {
  const index = [];
  for (let i = 0; i < steps; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
  return index;
};
const live = (count, size) => { const a = new BufferAttribute(new Float32Array(count * size), size); a.setUsage(DynamicDrawUsage); return a; };

/* a flat band that turns towards the reader and is shaded like a round wire; `mark` from 0 to 1 turns it rust */
export function wire(kit, steps, {thick, pick, order = 3, strength = 1}) {
  const geometry = new BufferGeometry(), at = live((steps + 1) * 2, 3), way = live((steps + 1) * 2, 3), kind = live((steps + 1) * 2, 2);
  geometry.setIndex(strip(steps));
  geometry.setAttribute('position', at);
  geometry.setAttribute('aWay', way);
  geometry.setAttribute('aKind', kind);                        /* side, mark */
  const show = {value: strength};
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: {uColor: kit.colour(pick), uRust: kit.colour(p => p.accent), uShow: show}, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `attribute vec3 aWay; attribute vec2 aKind; varying float vSide, vMark;
      void main(){
        vec3 side = normalize(cross(aWay, cameraPosition - position));
        vSide = aKind.x; vMark = aKind.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(position + side * aKind.x * ${thick.toFixed(4)}, 1.);
      }`,
    fragmentShader: `uniform vec3 uColor, uRust; uniform float uShow; varying float vSide, vMark;
      void main(){
        float round = sqrt(max(0., 1. - vSide * vSide));
        gl_FragColor = vec4(mix(uColor, uRust, vMark) * mix(.72, 1.1, round), uShow * (1. - smoothstep(.72, 1., abs(vSide)))); ${OUT}
      }`
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  kit.scene.add(mesh);
  return {
    mesh, show,
    put(i, x, y, z, mark = 0) { for (const k of [0, 1]) { at.setXYZ(2 * i + k, x, y, z); kind.setXY(2 * i + k, k * 2 - 1, mark); } },
    /* after the last point: the direction of the curve at each point */
    done() {
      for (let i = 0; i <= steps; i++) {
        const a = Math.max(0, i - 1) * 2, b = Math.min(steps, i + 1) * 2;
        for (const k of [0, 1]) way.setXYZ(2 * i + k, at.getX(b) - at.getX(a), at.getY(b) - at.getY(a), at.getZ(b) - at.getZ(a));
      }
      at.needsUpdate = way.needsUpdate = kind.needsUpdate = true;
    }
  };
}

export function sheet(kit, steps, {opacity, pick, order = 3}) {
  const geometry = new BufferGeometry(), at = live((steps + 1) * 2, 3);
  geometry.setAttribute('position', at);
  geometry.setIndex(strip(steps));
  const mesh = new Mesh(geometry, new MeshBasicMaterial({transparent: true, opacity, depthWrite: false, side: DoubleSide}));
  kit.paint(p => mesh.material.color.set(pick(p)));
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  kit.scene.add(mesh);
  return {mesh, put(i, x, low, high, z) { at.setXYZ(2 * i, x, low, z); at.setXYZ(2 * i + 1, x, high, z); }, done() { at.needsUpdate = true; }, show(v) { mesh.material.opacity = opacity * v; }};
}

/* round bars; one row is [from, to, thickness] */
export function bars(rows, material) {
  const mesh = new InstancedMesh(new CylinderGeometry(1, 1, 1, 8), material, rows.length), up = new Vector3(0, 1, 0), way = new Vector3(), turn = new Quaternion(), matrix = new Matrix4();
  rows.forEach(([a, b, thick], i) => {
    way.subVectors(b, a);
    const long = way.length();
    mesh.setMatrixAt(i, matrix.compose(a.clone().add(b).multiplyScalar(.5), turn.setFromUnitVectors(up, way.divideScalar(long)), new Vector3(thick, long, thick)));
  });
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
