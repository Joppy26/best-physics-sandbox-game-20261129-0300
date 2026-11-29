// Tumbleworks shot staging: ?shot=start|collapse|flight|result builds a
// deterministic demo scene so screenshots show the game at its best.
// A fixed seed keeps the scene the same on every run.

import { buildCart, buildTower, buildBridge } from './parts.js';
import { YARD } from './levels.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function stageShot(game, shot, seed) {
  const rand = mulberry32(seed || 7);
  const world = game.world;
  const release = (body) => { body.fixed = false; };
  game.clearParts(true);
  game.mode = 'play';
  game.launched = false;
  game.driving = false;
  game.result = null;

  if (shot === 'collapse') {
    // A tall tower with one load-bearing beam pulled out mid-fall.
    const parts = buildTower(world, 430, YARD.groundY);
    parts.forEach(release);
    game.partCount = parts.length;
    game.script = [
      { at: 0.9, run: () => { if (parts[3]) game.removePart(parts[3]); } },
    ];
    game.simTime = 0;
    return;
  }

  if (shot === 'flight') {
    // A cart with its thruster lit, flying over the gap.
    const cart = buildCart(world, 620, YARD.groundY - 60);
    [cart.chassis, cart.wheelA, cart.wheelB, cart.thruster].forEach(release);
    cart.chassis.x = 700;
    cart.chassis.y = 470;
    cart.chassis.vx = 520;
    cart.chassis.vy = -260;
    cart.wheelA.vx = 520; cart.wheelA.vy = -260;
    cart.wheelB.vx = 520; cart.wheelB.vy = -260;
    cart.thruster.vx = 520; cart.thruster.vy = -260;
    game.partCount = 4;
    game.launched = true;
    game.driving = true;
    game.thrustOn = true;
    game.simTime = 0;
    return;
  }

  if (shot === 'result') {
    // A finished run: bridge across the gap, cart parked by the flag, score shown.
    const planks = buildBridge(world, YARD.gapStart - 10, YARD.gapEnd + 10, YARD.groundY - 30);
    planks.forEach((p) => { p.fixed = true; });
    const cart = buildCart(world, YARD.flagX - 60, YARD.plateauY - 60);
    [cart.chassis, cart.wheelA, cart.wheelB, cart.thruster].forEach(release);
    game.partCount = planks.length + 4;
    game.launched = true;
    game.result = {
      title: 'GOAL REACHED',
      distance: 24.5,
      parts: 9,
      best: 24.5,
    };
    game.simTime = 0;
    return;
  }

  // Default: 'start' — a tower, a cart on the ramp, build mode on.
  const tower = buildTower(world, 520, YARD.groundY);
  tower.forEach((b) => { b.fixed = true; });
  const cart = buildCart(world, 170, YARD.groundY - 60);
  [cart.chassis, cart.wheelA, cart.wheelB, cart.thruster].forEach((b) => { b.fixed = true; });
  game.partCount = tower.length + 4;
  game.mode = 'build';
  game.simTime = 0;
  void rand;
}
