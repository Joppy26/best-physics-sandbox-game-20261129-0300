// Tumbleworks parts: what the player can place from the toolbar, and the
// factories that turn a palette choice into a physics body.

import { makeRect, makeCircle, worldAdd, makeJoint, worldAddJoint } from './physics.js';

export const PARTS = [
  {
    id: 'wood',
    name: 'Wood plank',
    key: '1',
    hint: 'Light beam, stacks well',
    color: '#b07a3e',
    cost: 1,
  },
  {
    id: 'steel',
    name: 'Steel block',
    key: '2',
    hint: 'Heavy anchor, hard to move',
    color: '#7d838d',
    cost: 2,
  },
  {
    id: 'wheel',
    name: 'Wheel',
    key: '3',
    hint: 'Rolls, and drives when launched',
    color: '#33363d',
    cost: 2,
  },
  {
    id: 'ball',
    name: 'Bouncy ball',
    key: '4',
    hint: 'Very springy, chaos guaranteed',
    color: '#d64545',
    cost: 1,
  },
  {
    id: 'beam',
    name: 'Beam joint',
    key: '5',
    hint: 'Click two parts to bolt them together',
    color: '#8a5a24',
    cost: 1,
  },
  {
    id: 'thruster',
    name: 'Thruster',
    key: '6',
    hint: 'Fires upward when launched',
    color: '#e8862e',
    cost: 3,
  },
];

export const PART_BUDGET = 40;

export function partById(id) {
  return PARTS.find((p) => p.id === id) ?? PARTS[0];
}

export function buildPart(world, partId, x, y, angle = 0) {
  switch (partId) {
    case 'steel':
      return worldAdd(world, makeRect(x, y, 64, 64, {
        angle, material: 'steel', density: 0.0042, friction: 0.45, color: '#7d838d',
      }));
    case 'wheel':
      return worldAdd(world, makeCircle(x, y, 24, {
        material: 'wheel', restitution: 0.25, friction: 0.9, color: '#33363d', motor: true,
      }));
    case 'ball':
      return worldAdd(world, makeCircle(x, y, 17, {
        material: 'ball', restitution: 0.72, friction: 0.35, color: '#d64545',
      }));
    case 'thruster':
      return worldAdd(world, makeRect(x, y, 36, 36, {
        angle, material: 'thruster', density: 0.0012, friction: 0.5,
        color: '#e8862e', thruster: true, thrust: 260000,
      }));
    case 'wood':
    default:
      return worldAdd(world, makeRect(x, y, 76, 26, {
        angle, material: 'wood', density: 0.0016, friction: 0.6, color: '#b07a3e',
      }));
  }
}

export function boltBeam(world, a, b) {
  if (!a || !b || a === b) return null;
  // Anchor at each body's center: a short stiff link between the two parts.
  const joint = makeJoint(a, b, 0, 0, 0, 0);
  worldAddJoint(world, joint);
  return joint;
}

// A ready-to-drive cart: chassis, two motor wheels and a thruster on top.
export function buildCart(world, x, y) {
  const chassis = worldAdd(world, makeRect(x, y - 26, 110, 22, {
    material: 'wood', density: 0.0016, friction: 0.5, color: '#b07a3e', label: 'cart',
  }));
  const wheelA = worldAdd(world, makeCircle(x - 38, y, 24, {
    material: 'wheel', restitution: 0.25, friction: 0.9, color: '#33363d', motor: true,
  }));
  const wheelB = worldAdd(world, makeCircle(x + 38, y, 24, {
    material: 'wheel', restitution: 0.25, friction: 0.9, color: '#33363d', motor: true,
  }));
  const thruster = worldAdd(world, makeRect(x, y - 56, 36, 36, {
    material: 'thruster', density: 0.0012, friction: 0.5,
    color: '#e8862e', thruster: true, thrust: 260000,
  }));
  worldAddJoint(world, makeJoint(chassis, wheelA, -38, 6, 0, 0));
  worldAddJoint(world, makeJoint(chassis, wheelB, 38, 6, 0, 0));
  worldAddJoint(world, makeJoint(chassis, thruster, 0, -11, 0, 14));
  return { chassis, wheelA, wheelB, thruster };
}

// A tall tower of alternating planks and steel blocks, for collapse shots.
export function buildTower(world, x, baseY) {
  const placed = [];
  let y = baseY;
  for (let row = 0; row < 7; row++) {
    const wide = row % 2 === 0;
    if (wide) {
      placed.push(worldAdd(world, makeRect(x - 42, y - 13, 76, 26, {
        material: 'wood', density: 0.0016, friction: 0.6, color: '#b07a3e',
      })));
      placed.push(worldAdd(world, makeRect(x + 42, y - 13, 76, 26, {
        material: 'wood', density: 0.0016, friction: 0.6, color: '#b07a3e',
      })));
      y -= 26;
    } else {
      placed.push(worldAdd(world, makeRect(x, y - 32, 64, 64, {
        material: 'steel', density: 0.0042, friction: 0.45, color: '#7d838d',
      })));
      y -= 64;
    }
  }
  placed.push(worldAdd(world, makeCircle(x, y - 17, 17, {
    material: 'ball', restitution: 0.72, friction: 0.35, color: '#d64545',
  })));
  return placed;
}

// A plank bridge across the gap, bolted at both ends.
export function buildBridge(world, x0, x1, y) {
  const planks = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
    planks.push(worldAdd(world, makeRect(x, y, 58, 20, {
      material: 'wood', density: 0.0016, friction: 0.6, color: '#b07a3e',
    })));
  }
  for (let i = 0; i < n - 1; i++) {
    worldAddJoint(world, makeJoint(planks[i], planks[i + 1], 26, 0, -26, 0));
  }
  return planks;
}
