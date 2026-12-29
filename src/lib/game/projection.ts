// Perspective view of the flat game plane. Game x runs right, game y runs down,
// and z runs away from the viewer. The simulation itself stays at z = 0.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Camera {
  targetX: number;
  targetY: number;
  centerX: number;
  centerY: number;
}

export interface Projected {
  x: number;
  y: number;
  scale: number;
  depth: number;
}

export type BoxSide = "front" | "back" | "near-x" | "far-x" | "top" | "bottom";

export interface BoxFace {
  side: BoxSide;
  vertices: Vec3[];
}

export const CAMERA_YAW = Math.PI / 6;
export const CAMERA_DISTANCE = 900;
export const FOCAL = 810;
export const NEAR = 50;

const SIN = Math.sin(CAMERA_YAW);
const COS = Math.cos(CAMERA_YAW);

export function createCamera(
  _canvasWidth: number,
  canvasHeight: number,
  droneX: number
): Camera {
  // The camera never moves vertically, so floor and ceiling stay in view.
  return {
    targetX: droneX,
    targetY: canvasHeight / 2,
    centerX: droneX,
    centerY: canvasHeight / 2,
  };
}

export function project(cam: Camera, p: Vec3): Projected {
  const dx = p.x - cam.targetX;
  const dy = p.y - cam.targetY;
  const camX = dx * COS - p.z * SIN;
  const depth = Math.max(NEAR, dx * SIN + p.z * COS + CAMERA_DISTANCE);
  const scale = FOCAL / depth;
  return {
    x: cam.centerX + camX * scale,
    y: cam.centerY + dy * scale,
    scale,
    depth,
  };
}

export function cameraPosition(cam: Camera): Vec3 {
  return {
    x: cam.targetX - CAMERA_DISTANCE * SIN,
    y: cam.targetY,
    z: -CAMERA_DISTANCE * COS,
  };
}

/** True when the outer side of a face of a convex solid points at the camera. */
export function isFacingCamera(
  cam: Camera,
  faceVertices: Vec3[],
  solidCenter: Vec3
): boolean {
  const [a, b, c] = faceVertices;
  const u = subtract(b, a);
  const v = subtract(c, a);
  let normal = {
    x: u.y * v.z - u.z * v.y,
    y: u.z * v.x - u.x * v.z,
    z: u.x * v.y - u.y * v.x,
  };

  const faceCenter = faceVertices.reduce(
    (sum, p) => ({
      x: sum.x + p.x / faceVertices.length,
      y: sum.y + p.y / faceVertices.length,
      z: sum.z + p.z / faceVertices.length,
    }),
    { x: 0, y: 0, z: 0 }
  );
  if (dot(normal, subtract(faceCenter, solidCenter)) < 0) {
    normal = { x: -normal.x, y: -normal.y, z: -normal.z };
  }

  return dot(normal, subtract(cameraPosition(cam), faceCenter)) > 0;
}

export function boxFaces(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number
): BoxFace[] {
  const at = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
  return [
    { side: "front", vertices: [at(x0, y0, z0), at(x1, y0, z0), at(x1, y1, z0), at(x0, y1, z0)] },
    { side: "back", vertices: [at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1)] },
    { side: "near-x", vertices: [at(x0, y0, z0), at(x0, y0, z1), at(x0, y1, z1), at(x0, y1, z0)] },
    { side: "far-x", vertices: [at(x1, y0, z0), at(x1, y0, z1), at(x1, y1, z1), at(x1, y1, z0)] },
    { side: "top", vertices: [at(x0, y0, z0), at(x1, y0, z0), at(x1, y0, z1), at(x0, y0, z1)] },
    { side: "bottom", vertices: [at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y1, z1)] },
  ];
}

/**
 * Gate alpha. Far gates dim with depth. A new gate appears about 920 units ahead
 * and is removed once its right edge is 120 behind the drone, both of which can
 * be on screen, so it also ramps in and out of those two distances.
 */
export function gateFade(cam: Camera, x: number, width: number): number {
  const center = { x: x + width / 2, y: cam.targetY, z: 0 };
  const dim = clamp(1 - (project(cam, center).depth - 1000) / 800, 0.35, 1);
  const rampIn = clamp((920 - (x - cam.targetX)) / 150, 0, 1);
  const rampOut = clamp((x + width - cam.targetX + 120) / 80, 0, 1);
  return dim * rampIn * rampOut;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function subtract(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
