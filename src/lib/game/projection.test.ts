import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  boxFaces,
  createCamera,
  isFacingCamera,
  project,
  type Vec3,
} from "./projection";

const SIZES = [
  [320, 420],
  [900, 522],
  [1200, 620],
] as const;

function visibleFaces(y0: number, y1: number): string[] {
  const cam = createCamera(900, 560, 200);
  const center: Vec3 = { x: 436, y: (y0 + y1) / 2, z: 0 };
  return boxFaces(400, 472, y0, y1, -45, 45)
    .filter((face) => isFacingCamera(cam, face.vertices, center))
    .map((face) => face.side);
}

describe("projection", () => {
  it("puts the camera target at the drone column, mid height", () => {
    const cam = createCamera(900, 560, 198);
    const point = project(cam, { x: 198, y: 280, z: 0 });
    assert.equal(point.x, 198);
    assert.equal(point.y, 280);
  });

  it("keeps floor, ceiling and the first gate on screen", () => {
    for (const [width, height] of SIZES) {
      const droneX = width * 0.22;
      const cam = createCamera(width, height, droneX);
      for (const y of [0, height]) {
        const edge = project(cam, { x: droneX, y, z: 0 });
        assert.ok(edge.y >= 0 && edge.y <= height, `${width}x${height} y=${y}`);
      }
      const gate = project(cam, { x: droneX + 320, y: height / 2, z: 0 });
      assert.ok(gate.x >= 0 && gate.x <= width, `${width}x${height} gate`);
    }
  });

  it("shrinks things that are farther away", () => {
    const cam = createCamera(900, 560, 200);
    const near = project(cam, { x: 300, y: 280, z: 0 });
    const far = project(cam, { x: 600, y: 280, z: 0 });
    assert.ok(far.scale < near.scale);
    assert.ok(far.x > near.x);
    assert.ok(project(cam, { x: 300, y: 280, z: 100 }).scale < near.scale);
  });

  it("stays finite far behind the camera", () => {
    const cam = createCamera(900, 560, 200);
    const point = project(cam, { x: -100000, y: 0, z: -100000 });
    for (const value of [point.x, point.y, point.scale, point.depth]) {
      assert.ok(Number.isFinite(value));
    }
  });

  it("shows only the box faces turned toward the camera", () => {
    const below = visibleFaces(400, 560);
    assert.ok(below.includes("front"));
    assert.ok(below.includes("near-x"));
    assert.ok(!below.includes("back"));
    assert.ok(!below.includes("far-x"));
    assert.ok(below.includes("top"));
    assert.ok(!below.includes("bottom"));

    const above = visibleFaces(0, 160);
    assert.ok(above.includes("bottom"));
    assert.ok(!above.includes("top"));
  });
});
