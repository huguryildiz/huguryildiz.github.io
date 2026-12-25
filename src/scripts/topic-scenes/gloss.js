/* Lacquer, thin rods and a page that takes the shadow, for the scenes that stand on the page itself. */
import { CylinderGeometry, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, PlaneGeometry, PMREMGenerator, Quaternion, ShadowMaterial, Vector3 } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/* many equal shapes, and rods between two points, each set drawn in one call */
export function pipes(scene) {
  const matrix = new Matrix4(), spin = new Quaternion(), way = new Vector3(), size = new Vector3(), middle = new Vector3(), Y = new Vector3(0, 1, 0), GONE = new Matrix4().makeScale(0, 0, 0);
  const many = (geometry, material, count) => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  return {
    GONE, many,
    rods: (material, count) => many(new CylinderGeometry(1, 1, 1, 12), material, count),
    /* puts rod k between two points; a rod without length or thickness is gone */
    rod(mesh, k, a, b, r) {
      const long = way.copy(b).sub(a).length();
      if (long < 1e-4 || r < 1e-4) return mesh.setMatrixAt(k, GONE);
      mesh.setMatrixAt(k, matrix.compose(middle.copy(a).add(b).multiplyScalar(.5), spin.setFromUnitVectors(Y, way.divideScalar(long)), size.set(r, long, r)));
    }
  };
}

export function gloss(kit, {light = .34, dark = .42} = {}) {
  const {scene} = kit;
  /* the light of a small studio, mirrored softly */
  const studio = new PMREMGenerator(kit.renderer), room = new RoomEnvironment();
  const mirror = studio.fromScene(room, .05);
  scene.environment = mirror.texture;
  scene.dispose = () => mirror.dispose();
  kit.paint(p => { scene.environmentIntensity = p.dark ? dark : light; });
  room.dispose();
  studio.dispose();

  return {
    ...pipes(scene),
    /* a shiny material; `pick` gives its colour in each theme */
    lacquer(pick, extra = {}) {
      const m = new MeshPhysicalMaterial({roughness: .42, clearcoat: .9, clearcoatRoughness: .18, fog: false, ...extra});
      if (pick) kit.paint(p => m.color.set(pick(p)));
      return m;
    },
    /* the page: only the shadow is visible */
    page(floor, light, dark) {
      const shade = new ShadowMaterial({transparent: true}), page = new Mesh(new PlaneGeometry(16, 16).rotateX(-Math.PI / 2), shade);
      kit.paint(p => { shade.color.set(p.dark ? '#000309' : '#12314e'); shade.opacity = p.dark ? dark : light; });
      page.position.y = floor;
      page.receiveShadow = true;
      scene.add(page);
    }
  };
}
