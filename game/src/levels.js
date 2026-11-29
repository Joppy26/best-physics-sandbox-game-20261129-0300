// Tumbleworks yard: the ground, the gap, the goal plateau and the start ramp.
// Ground is two fixed bodies with a pit between them; the flag waits on the
// high plateau to the right, so the player must build across or fly over.

import { makeRect, worldAdd } from './physics.js';

export const YARD = {
  width: 1280,
  height: 720,
  groundY: 640,
  gapStart: 800,
  gapEnd: 980,
  plateauY: 560,
  flagX: 1150,
  startX: 170,
};

export function buildYard(world) {
  const ground = [];
  // Left field, where the player builds.
  ground.push({ x: 0, y: YARD.groundY, w: YARD.gapStart, h: 80 });
  // Right plateau, higher up, holding the flag.
  ground.push({ x: YARD.gapEnd, y: YARD.plateauY, w: YARD.width - YARD.gapEnd, h: 160 });
  for (const g of ground) {
    worldAdd(world, makeRect(g.x + g.w / 2, g.y + g.h / 2, g.w, g.h, {
      fixed: true, material: 'ground', friction: 0.8, color: '#6b4a26',
    }));
  }
  // A small launch ramp on the left field.
  worldAdd(world, makeRect(300, YARD.groundY - 14, 150, 28, {
    fixed: true, angle: -0.22, material: 'ground', friction: 0.7, color: '#8a6a42',
  }));
  return ground;
}

export function flagPosition() {
  return { x: YARD.flagX, y: YARD.plateauY };
}

// How far a part has travelled from the start line, in meters (40 px = 1 m).
export function distanceMeters(x) {
  return Math.max(0, (x - YARD.startX) / 40);
}
