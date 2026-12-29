import {
  boxFaces,
  createCamera,
  isFacingCamera,
  project,
  type BoxSide,
  type Camera,
  type Projected,
  type Vec3,
} from "./projection";
import type { GameState, GateState, Particle, Star } from "./types";

const GATE_HALF_DEPTH = 45;
const GRID_SPACING = 80;
const GRID_DEPTHS = [-120, -40, 40, 120, 200, 300, 400];

const GATE_FILLS: Record<BoxSide, string> = {
  front: "rgba(34, 211, 238, 0.22)",
  back: "rgba(34, 211, 238, 0.22)",
  "near-x": "rgba(167, 139, 250, 0.3)",
  "far-x": "rgba(167, 139, 250, 0.3)",
  top: "rgba(34, 211, 238, 0.45)",
  bottom: "rgba(34, 211, 238, 0.45)",
};

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  particles: Particle[],
  stars: Star[],
  now: number
): void {
  const { canvasWidth: w, canvasHeight: h, drone } = state;
  ctx.clearRect(0, 0, w, h);

  const shake =
    state.shakeMs > 0
      ? {
          x: (Math.random() - 0.5) * 6,
          y: (Math.random() - 0.5) * 6,
        }
      : { x: 0, y: 0 };

  ctx.save();
  ctx.translate(shake.x, shake.y);

  const cam = createCamera(w, h, drone.x);
  // Far to near, so closer gates paint over farther ones.
  const gates = [...state.gates].sort((a, b) => b.x - a.x);
  const isAhead = (gate: GateState) => gate.x + gate.width / 2 >= drone.x;

  drawBackground(ctx, w, h);
  drawStars(ctx, stars, now);
  drawPlaneGrid(ctx, cam, state, 0, "rgba(34, 211, 238, 0.1)");
  drawPlaneGrid(ctx, cam, state, h, "rgba(34, 211, 238, 0.2)");
  for (const gate of gates.filter(isAhead)) {
    drawGate(ctx, cam, gate, h, 1);
  }
  drawParticles(ctx, cam, particles);
  drawDrone(ctx, cam, state, now);
  // Gates already passed sit between camera and drone; keep them see-through.
  for (const gate of gates.filter((g) => !isAhead(g))) {
    drawGate(ctx, cam, gate, h, 0.45);
  }

  ctx.restore();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, "#050816");
  gradient.addColorStop(0.45, "#0a1228");
  gradient.addColorStop(1, "#12061f");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.7, h * 0.2, 20, w * 0.7, h * 0.2, w * 0.55);
  glow.addColorStop(0, "rgba(124, 58, 237, 0.18)");
  glow.addColorStop(1, "rgba(124, 58, 237, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  const cyanGlow = ctx.createRadialGradient(w * 0.2, h * 0.8, 10, w * 0.2, h * 0.8, w * 0.4);
  cyanGlow.addColorStop(0, "rgba(34, 211, 238, 0.12)");
  cyanGlow.addColorStop(1, "rgba(34, 211, 238, 0)");
  ctx.fillStyle = cyanGlow;
  ctx.fillRect(0, 0, w, h);
}

function tracePath(ctx: CanvasRenderingContext2D, points: Projected[]): void {
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
}

function addLine(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  from: Vec3,
  to: Vec3
): void {
  const a = project(cam, from);
  const b = project(cam, to);
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
}

/** Grid on the floor or ceiling. It scrolls with flight time, so it stops on pause. */
function drawPlaneGrid(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  state: GameState,
  y: number,
  color: string
): void {
  const start = state.drone.x - 300;
  const end = state.drone.x + 2400;
  const nearZ = GRID_DEPTHS[0];
  const farZ = GRID_DEPTHS[GRID_DEPTHS.length - 1];
  const offset = (state.elapsedMs * 0.04) % GRID_SPACING;

  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const z of GRID_DEPTHS) {
    addLine(ctx, cam, { x: start, y, z }, { x: end, y, z });
  }
  for (let x = start - offset; x <= end; x += GRID_SPACING) {
    addLine(ctx, cam, { x, y, z: nearZ }, { x, y, z: farZ });
  }
  ctx.stroke();
}

function drawStars(ctx: CanvasRenderingContext2D, stars: Star[], now: number): void {
  for (const star of stars) {
    const alpha = 0.25 + Math.abs(Math.sin(star.twinkle + now / 700)) * 0.55;
    ctx.fillStyle = `rgba(186, 230, 253, ${alpha})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGate(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  gate: GateState,
  canvasHeight: number,
  opacity: number
): void {
  const gapTop = gate.gapCenterY - gate.gapSize / 2;
  const gapBottom = gate.gapCenterY + gate.gapSize / 2;
  const x0 = gate.x;
  const x1 = gate.x + gate.width;
  const centerX = gate.x + gate.width / 2;
  const { depth } = project(cam, { x: centerX, y: gate.gapCenterY, z: 0 });
  const fade = Math.max(0.35, Math.min(1, 1 - (depth - 1000) / 800));

  ctx.globalAlpha = opacity * fade;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(34, 211, 238, 0.55)";
  for (const [y0, y1] of [
    [0, gapTop],
    [gapBottom, canvasHeight],
  ]) {
    const center = { x: centerX, y: (y0 + y1) / 2, z: 0 };
    for (const face of boxFaces(x0, x1, y0, y1, -GATE_HALF_DEPTH, GATE_HALF_DEPTH)) {
      if (!isFacingCamera(cam, face.vertices, center)) continue;
      tracePath(ctx, face.vertices.map((v) => project(cam, v)));
      ctx.fillStyle = GATE_FILLS[face.side];
      ctx.fill();
      ctx.stroke();
    }
  }

  // The true collision opening, on the plane the drone flies in.
  ctx.shadowColor = "#22d3ee";
  ctx.shadowBlur = 14;
  ctx.strokeStyle = "#a5f3fc";
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (const y of [gapTop, gapBottom]) {
    addLine(ctx, cam, { x: x0, y, z: 0 }, { x: x1, y, z: 0 });
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  particles: Particle[]
): void {
  for (const p of particles) {
    const point = project(cam, { x: p.x, y: p.y, z: 0 });
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(point.x, point.y, p.size * point.scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function drawDrone(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  state: GameState,
  now: number
): void {
  const { drone } = state;
  const angle = (drone.rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hover = Math.sin(now / 180) * 1.5;

  // Drone-local coordinates to world: pitch, then position.
  const world = (x: number, y: number, z: number): Vec3 => ({
    x: drone.x + x * cos - y * sin,
    y: drone.y + x * sin + y * cos + hover,
    z,
  });
  const screen = (v: Vec3) => project(cam, v);

  ctx.globalAlpha = !drone.alive && state.status === "game_over" ? 0.45 : 1;
  ctx.lineJoin = "round";

  // engine glow
  const engine = screen(world(-24, 0, 0));
  const radius = 28 * engine.scale;
  const glow = ctx.createRadialGradient(engine.x, engine.y, 2, engine.x, engine.y, radius);
  glow.addColorStop(0, "rgba(34, 211, 238, 0.7)");
  glow.addColorStop(1, "rgba(34, 211, 238, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(engine.x, engine.y, radius, 0, Math.PI * 2);
  ctx.fill();

  const drawArm = (side: 1 | -1) => {
    ctx.strokeStyle = "rgba(196, 181, 253, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    addLine(ctx, cam, world(-6, 0, side * 8), world(-6, 0, side * 24));
    ctx.stroke();

    const rotor = Array.from({ length: 16 }, (_, i) => {
      const t = (i / 16) * Math.PI * 2;
      return screen(world(-6 + Math.cos(t) * 10, 0, side * 24 + Math.sin(t) * 10));
    });
    tracePath(ctx, rotor);
    ctx.fillStyle = "rgba(167, 139, 250, 0.45)";
    ctx.fill();
    ctx.stroke();
  };

  const nose = world(22, 0, 0);
  const topNear = world(-22, -12, -12);
  const topFar = world(-22, -12, 12);
  const bottomNear = world(-22, 12, -12);
  const bottomFar = world(-22, 12, 12);
  const center = world(-7, 0, 0);
  const faces = [
    { name: "top", color: "#67e8f9", vertices: [nose, topNear, topFar] },
    { name: "bottom", color: "#6d28d9", vertices: [nose, bottomFar, bottomNear] },
    { name: "near", color: "#0ea5e9", vertices: [nose, bottomNear, topNear] },
    { name: "far", color: "#0369a1", vertices: [nose, topFar, bottomFar] },
    { name: "rear", color: "#a78bfa", vertices: [topNear, bottomNear, bottomFar, topFar] },
  ]
    .filter((face) => isFacingCamera(cam, face.vertices, center))
    .map((face) => {
      const points = face.vertices.map(screen);
      const depth = points.reduce((sum, p) => sum + p.depth, 0) / points.length;
      return { ...face, points, depth };
    })
    .sort((a, b) => b.depth - a.depth);

  drawArm(1);

  for (const face of faces) {
    tracePath(ctx, face.points);
    ctx.fillStyle = face.color;
    ctx.fill();
    ctx.strokeStyle = "#a5f3fc";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  if (faces.some((face) => face.name === "top")) {
    // Points on the sloped top face: y = -12 * (22 - x) / 44.
    const onTop = (x: number, z: number) =>
      screen(world(x, (-12 * (22 - x)) / 44, z));
    tracePath(ctx, [onTop(6, 0), onTop(-4, -5), onTop(-14, 0), onTop(-4, 5)]);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fill();
  }

  drawArm(-1);
  ctx.globalAlpha = 1;
}
