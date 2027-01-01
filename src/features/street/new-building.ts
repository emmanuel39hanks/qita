import { BoxGeometry, ExtrudeGeometry, Group, Matrix4, Object3D } from "three";
import type { Use } from "@/domain/feasibility";
import { FLOOR_M } from "@/shared/lib/building-shape";
import { BACK_M, FRAME, type Finish } from "./finishes";
import type { Materials } from "./materials";
import { copies, placed, shapeOf, turnOf, Walls } from "./meshes";
import { along, inset, tidy, type Point } from "./shapes";

const RAIL_M = 1.05;
const MANY = 4000;

/** The building that the numbers ask for: its real footprint and number of floors, in the chosen finish. */
export function newBuilding(outline: Point[], floors: number, use: Use, finish: Finish, m: Materials): Group {
  const group = new Group();
  const ring = tidy(outline, 1);
  const { slab, finEvery, finWidth, finDepth } = FRAME[finish];
  const frame = m.frames[finish];
  const glassLine = inset(ring, BACK_M[use]);
  const top = floors * FLOOR_M;

  const glass = new Walls();
  glass.add(glassLine, FLOOR_M, top, 4);
  const lobby = new Walls();
  lobby.add(inset(ring, BACK_M[use] + 1.2), 0, FLOOR_M, 4);
  group.add(glass.mesh(m.facades.own), lobby.mesh(m.lobby));

  const floor = new ExtrudeGeometry(shapeOf([ring]), { depth: slab, bevelEnabled: false });
  floor.rotateX(-Math.PI / 2);
  group.add(
    copies(
      floor,
      frame,
      Array.from({ length: floors }, (_, i) => new Matrix4().makeTranslation(0, (i + 1) * FLOOR_M - slab, 0)),
    ),
  );

  const closed = [...ring, ring[0]];
  const fins = along(inset(closed.slice(0, -1), 0.02).concat([ring[0]]), finEvery).slice(0, MANY);
  const fin = new BoxGeometry(finWidth, top + slab, finDepth);
  fin.translate(0, (top + slab) / 2, 0);
  group.add(
    copies(
      fin,
      frame,
      fins.map(({ at, way }) => placed(at, turnOf(way) + Math.PI / 2)),
    ),
  );

  // A low wall hides the machines on the roof.
  const parapet = new Walls();
  parapet.add(ring, top, top + 1.3, 4);
  parapet.add([...inset(ring, 0.35)].reverse(), top, top + 1.3, 4);
  group.add(parapet.mesh(frame));

  if (use === "apartments" || use === "hotel") group.add(...rails(ring, floors, m));
  return group;
}

/** Glass rails along the edge of every balcony, with a thin bar on top. */
function rails(ring: Point[], floors: number, m: Materials) {
  const glass = new Walls();
  const line = inset(ring, 0.14);
  for (let i = 1; i < floors; i++) glass.add(line, i * FLOOR_M, i * FLOOR_M + RAIL_M, 4);
  const bars: Matrix4[] = [];
  const hand = new Object3D();
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length];
    const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let f = 1; f < floors && bars.length < MANY * 2; f++) {
      hand.position.set((a[0] + b[0]) / 2, f * FLOOR_M + RAIL_M, -(a[1] + b[1]) / 2);
      hand.rotation.set(0, Math.atan2(b[1] - a[1], b[0] - a[0]), 0);
      hand.scale.set(far, 1, 1);
      hand.updateMatrix();
      bars.push(hand.matrix.clone());
    }
  });
  const pane = glass.mesh(m.rail);
  pane.castShadow = false;
  return [pane, copies(new BoxGeometry(1, 0.05, 0.05), m.pole, bars, false)];
}
