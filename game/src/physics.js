// Tumbleworks physics: a small 2D rigid-body engine written for this game.
// Bodies are rectangles or circles. Collisions use SAT for rectangles,
// closest-point tests for circles, and impulse resolution with friction.
// Beams are distance joints between anchor points on two bodies.

export function makeRect(x, y, w, h, opts = {}) {
  const density = opts.density ?? 0.0016;
  const mass = opts.fixed ? 0 : w * h * density;
  return {
    kind: 'rect',
    id: opts.id ?? 0,
    x, y, angle: opts.angle ?? 0,
    vx: 0, vy: 0, av: 0,
    w, h,
    mass,
    invMass: mass > 0 ? 1 / mass : 0,
    inertia: mass > 0 ? (mass * (w * w + h * h)) / 12 : 0,
    invInertia: 0,
    restitution: opts.restitution ?? 0.15,
    friction: opts.friction ?? 0.55,
    material: opts.material ?? 'wood',
    fixed: !!opts.fixed,
    color: opts.color ?? '#b07a3e',
    label: opts.label ?? '',
    thruster: !!opts.thruster,
    thrust: opts.thrust ?? 0,
    motor: !!opts.motor,
  };
}

export function makeCircle(x, y, r, opts = {}) {
  const density = opts.density ?? 0.0022;
  const mass = opts.fixed ? 0 : Math.PI * r * r * density;
  return {
    kind: 'circle',
    id: opts.id ?? 0,
    x, y, angle: opts.angle ?? 0,
    vx: 0, vy: 0, av: 0,
    r,
    mass,
    invMass: mass > 0 ? 1 / mass : 0,
    inertia: mass > 0 ? (mass * r * r) / 2 : 0,
    invInertia: 0,
    restitution: opts.restitution ?? 0.3,
    friction: opts.friction ?? 0.85,
    material: opts.material ?? 'wheel',
    fixed: !!opts.fixed,
    color: opts.color ?? '#33363d',
    label: opts.label ?? '',
    thruster: !!opts.thruster,
    thrust: opts.thrust ?? 0,
    motor: !!opts.motor,
  };
}

export function finishBody(b) {
  b.invInertia = b.inertia > 0 ? 1 / b.inertia : 0;
  b.cos = Math.cos(b.angle);
  b.sin = Math.sin(b.angle);
  return b;
}

export function rectCorners(b) {
  const hw = b.w / 2;
  const hh = b.h / 2;
  const c = b.cos;
  const s = b.sin;
  return [
    { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
    { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
    { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
    { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
  ];
}

function pointInRect(px, py, b) {
  const dx = px - b.x;
  const dy = py - b.y;
  const lx = dx * b.cos + dy * b.sin;
  const ly = -dx * b.sin + dy * b.cos;
  return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
}

function projectCorners(corners, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const v = p.x * ax + p.y * ay;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

function rectRect(a, b) {
  const ca = rectCorners(a);
  const cb = rectCorners(b);
  const axes = [
    { x: a.cos, y: a.sin },
    { x: -a.sin, y: a.cos },
    { x: b.cos, y: b.sin },
    { x: -b.sin, y: b.cos },
  ];
  let bestOverlap = Infinity;
  let bestAxis = null;
  for (const ax of axes) {
    const pa = projectCorners(ca, ax.x, ax.y);
    const pb = projectCorners(cb, ax.x, ax.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestAxis = ax;
    }
  }
  // Normal must point from a toward b.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (bestAxis.x * dx + bestAxis.y * dy < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  }
  // Contact point: the deepest vertex of either rect inside the other.
  let contact = null;
  let deepest = -Infinity;
  for (const p of ca) {
    if (pointInRect(p.x, p.y, b)) {
      const d = (p.x - a.x) * bestAxis.x + (p.y - a.y) * bestAxis.y;
      if (d > deepest) { deepest = d; contact = p; }
    }
  }
  for (const p of cb) {
    if (pointInRect(p.x, p.y, a)) {
      const d = (p.x - b.x) * -bestAxis.x + (p.y - b.y) * -bestAxis.y;
      if (d > deepest) { deepest = d; contact = p; }
    }
  }
  if (!contact) {
    contact = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  return { nx: bestAxis.x, ny: bestAxis.y, depth: bestOverlap, px: contact.x, py: contact.y };
}

function circleRect(c, r) {
  // Closest point on rect r to circle center, in rect-local space.
  const dx = c.x - r.x;
  const dy = c.y - r.y;
  const lx = dx * r.cos + dy * r.sin;
  const ly = -dx * r.sin + dy * r.cos;
  const cx = Math.max(-r.w / 2, Math.min(r.w / 2, lx));
  const cy = Math.max(-r.h / 2, Math.min(r.h / 2, ly));
  const wx = r.x + cx * r.cos - cy * r.sin;
  const wy = r.y + cx * r.sin + cy * r.cos;
  let nx = c.x - wx;
  let ny = c.y - wy;
  let dist = Math.hypot(nx, ny);
  if (dist > c.r) return null;
  if (dist < 0.0001) {
    // Center inside the rect: push out along the smallest local axis.
    const px = r.w / 2 - Math.abs(lx);
    const py = r.h / 2 - Math.abs(ly);
    if (px < py) {
      nx = lx >= 0 ? 1 : -1; ny = 0;
    } else {
      nx = 0; ny = ly >= 0 ? 1 : -1;
    }
    const wnx = nx * r.cos - ny * r.sin;
    const wny = nx * r.sin + ny * r.cos;
    return { nx: wnx, ny: wny, depth: c.r + Math.min(px, py), px: wx, py: wy };
  }
  nx /= dist;
  ny /= dist;
  return { nx, ny, depth: c.r - dist, px: wx, py: wy };
}

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist < 0.0001) return null;
  return { nx: dx / dist, ny: dy / dist, depth: minDist - dist, px: (a.x + b.x) / 2, py: (a.y + b.y) / 2 };
}

function collide(a, b) {
  if (a.kind === 'rect' && b.kind === 'rect') return rectRect(a, b);
  if (a.kind === 'circle' && b.kind === 'circle') return circleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'rect') {
    const hit = circleRect(a, b);
    if (!hit) return null;
    return { nx: -hit.nx, ny: -hit.ny, depth: hit.depth, px: hit.px, py: hit.py };
  }
  const hit = circleRect(b, a);
  if (!hit) return null;
  return hit;
}

function applyImpulse(a, b, hit) {
  const { nx, ny, px, py } = hit;
  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  const vax = a.vx - a.av * ray;
  const vay = a.vy + a.av * rax;
  const vbx = b.vx - b.av * rby;
  const vby = b.vy + b.av * rbx;
  const rvx = vbx - vax;
  const rvy = vby - vay;
  const vn = rvx * nx + rvy * ny;
  const invMassSum = a.invMass + b.invMass;
  const rnA = rax * ny - ray * nx;
  const rnB = rbx * ny - rby * nx;
  const kn = invMassSum + rnA * rnA * a.invInertia + rnB * rnB * b.invInertia;
  if (kn <= 0) return 0;
  let jn = 0;
  if (vn < 0) {
    const e = Math.min(a.restitution, b.restitution);
    jn = (-(1 + e) * vn) / kn;
    const ix = jn * nx;
    const iy = jn * ny;
    a.vx -= ix * a.invMass;
    a.vy -= iy * a.invMass;
    a.av -= (rax * iy - ray * ix) * a.invInertia;
    b.vx += ix * b.invMass;
    b.vy += iy * b.invMass;
    b.av += (rbx * iy - rby * ix) * b.invInertia;
  }
  // Friction, recomputed after the normal impulse.
  const vax2 = a.vx - a.av * ray;
  const vay2 = a.vy + a.av * rax;
  const vbx2 = b.vx - b.av * rby;
  const vby2 = b.vy + b.av * rbx;
  const rvx2 = vbx2 - vax2;
  const rvy2 = vby2 - vay2;
  const tx = -ny;
  const ty = nx;
  const vt = rvx2 * tx + rvy2 * ty;
  const rtA = rax * ty - ray * tx;
  const rtB = rbx * ty - rby * tx;
  const kt = invMassSum + rtA * rtA * a.invInertia + rtB * rtB * b.invInertia;
  if (kt > 0) {
    const mu = Math.sqrt(a.friction * b.friction);
    let jt = (-vt / kt);
    const maxFriction = Math.abs(jn) * mu;
    jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
    const ix = jt * tx;
    const iy = jt * ty;
    a.vx -= ix * a.invMass;
    a.vy -= iy * a.invMass;
    a.av -= (rax * iy - ray * ix) * a.invInertia;
    b.vx += ix * b.invMass;
    b.vy += iy * b.invMass;
    b.av += (rbx * iy - rby * ix) * b.invInertia;
  }
  // Positional correction, split by inverse mass.
  const percent = 0.8;
  const slop = 0.5;
  const correction = (Math.max(hit.depth - slop, 0) / invMassSum) * percent;
  a.x -= nx * correction * a.invMass;
  a.y -= ny * correction * a.invMass;
  b.x += nx * correction * b.invMass;
  b.y += ny * correction * b.invMass;
  return Math.abs(vn);
}

export function makeJoint(a, b, ax, ay, bx, by) {
  // Anchors are local offsets from each body's center. b may be null (world anchor).
  const wax = a.x + ax * a.cos - ay * a.sin;
  const way = a.y + ax * a.sin + ay * a.cos;
  const wbx = b ? b.x + bx * b.cos - by * b.sin : bx;
  const wby = b ? b.y + bx * b.sin + by * b.cos : by;
  return {
    a, b, ax, ay, bx, by,
    rest: Math.hypot(wbx - wax, wby - way),
  };
}

function solveJoint(j, dt) {
  const { a, b } = j;
  const wax = a.x + j.ax * a.cos - j.ay * a.sin;
  const way = a.y + j.ax * a.sin + j.ay * a.cos;
  const wbx = b ? b.x + j.bx * b.cos - j.by * b.sin : j.bx;
  const wby = b ? b.y + j.bx * b.sin + j.by * b.cos : j.by;
  let dx = wbx - wax;
  let dy = wby - way;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.0001) return;
  dx /= dist;
  dy /= dist;
  const error = dist - j.rest;
  const invSum = a.invMass + (b ? b.invMass : 0);
  if (invSum <= 0) return;
  const correction = error / invSum;
  const k = 0.6;
  a.x += dx * correction * k * a.invMass;
  a.y += dy * correction * k * a.invMass;
  if (b) {
    b.x -= dx * correction * k * b.invMass;
    b.y -= dy * correction * k * b.invMass;
  }
  // Damp the relative velocity along the joint so beams do not jitter.
  const rax = wax - a.x;
  const ray = way - a.y;
  const rbx = b ? wbx - b.x : 0;
  const rby = b ? wby - b.y : 0;
  const vax = a.vx - a.av * ray;
  const vay = a.vy + a.av * rax;
  const vbx = b ? b.vx - b.av * rby : 0;
  const vby = b ? b.vy + b.av * rbx : 0;
  const vn = (vbx - vax) * dx + (vby - vay) * dy;
  const rnA = rax * dy - ray * dx;
  const rnB = b ? rbx * dy - rby * dx : 0;
  const kn = invSum + rnA * rnA * a.invInertia + (b ? rnB * rnB * b.invInertia : 0);
  if (kn <= 0) return;
  const jimp = (-vn / kn) * 0.4;
  a.vx -= dx * jimp * a.invMass;
  a.vy -= dy * jimp * a.invMass;
  a.av -= (rax * dy * jimp - ray * dx * jimp) * a.invInertia;
  if (b) {
    b.vx += dx * jimp * b.invMass;
    b.vy += dy * jimp * b.invMass;
    b.av += (rbx * dy * jimp - rby * dx * jimp) * b.invInertia;
  }
}

export function createWorld(gravity = 1500) {
  return {
    gravity,
    bodies: [],
    joints: [],
    time: 0,
    impacts: [],
  };
}

export function worldAdd(world, body) {
  finishBody(body);
  world.bodies.push(body);
  return body;
}

export function worldAddJoint(world, joint) {
  world.joints.push(joint);
  return joint;
}

export function worldStep(world, dt, opts = {}) {
  const driving = !!opts.driving;
  const thrustOn = !!opts.thrustOn;
  world.time += dt;
  world.impacts.length = 0;
  for (const b of world.bodies) {
    if (b.fixed) continue;
    b.vy += world.gravity * dt;
    // Thrusters push along the body's local up while the launch is live.
    if (b.thruster && thrustOn) {
      const fx = -b.sin * b.thrust;
      const fy = -b.cos * b.thrust;
      b.vx += fx * b.invMass * dt;
      b.vy += fy * b.invMass * dt;
    }
    // Motors spin their wheels toward a target roll speed.
    if (b.motor && driving && b.kind === 'circle') {
      const target = 9;
      const torque = (target - b.av) * b.inertia * 4 * dt;
      b.av += (torque / b.inertia) * dt * 60;
      b.av = Math.max(-14, Math.min(14, b.av));
    }
    b.vx *= 0.999;
    b.vy *= 0.999;
    b.av *= 0.995;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 2400) {
      b.vx = (b.vx / speed) * 2400;
      b.vy = (b.vy / speed) * 2400;
    }
  }
  for (let iter = 0; iter < 3; iter++) {
    for (const j of world.joints) solveJoint(j, dt);
  }
  const bodies = world.bodies;
  for (let i = 0; i < bodies.length; i++) {
    for (let k = i + 1; k < bodies.length; k++) {
      const a = bodies[i];
      const b = bodies[k];
      if (a.fixed && b.fixed) continue;
      if (a.invMass === 0 && b.invMass === 0) continue;
      const hit = collide(a, b);
      if (!hit) continue;
      const impact = applyImpulse(a, b, hit);
      if (impact > 220) {
        world.impacts.push({ x: hit.px, y: hit.py, power: impact });
      }
    }
  }
  for (const b of world.bodies) {
    if (b.fixed) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.av * dt;
    b.cos = Math.cos(b.angle);
    b.sin = Math.sin(b.angle);
    // Soft side walls keep parts inside the yard.
    if (b.x < -120) { b.x = -120; b.vx = Math.abs(b.vx) * 0.4; }
    if (b.x > 1400) { b.x = 1400; b.vx = -Math.abs(b.vx) * 0.4; }
    if (b.y > 900) { b.y = 900; b.vy = -Math.abs(b.vy) * 0.3; }
  }
}

export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.fixed) continue;
    if (b.kind === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
    } else if (pointInRect(x, y, b)) {
      return b;
    }
  }
  return null;
}

export function removeBody(world, body) {
  const i = world.bodies.indexOf(body);
  if (i >= 0) world.bodies.splice(i, 1);
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
}
