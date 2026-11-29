// Tumbleworks input: mouse placement, dragging and deleting, plus the
// keyboard shortcuts. The game owns no input library; this is plain DOM.

import { bodyAt, removeBody } from './physics.js';
import { buildPart, boltBeam, partById, PART_BUDGET } from './parts.js';

export function makeInput(canvas, game) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    dragBody: null,
    dragOffset: { x: 0, y: 0 },
    beamFrom: null,
    angle: 0,
  };

  function toGame(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function ghostSpec() {
    const part = partById(game.selectedPart);
    const size = {
      wood: { kind: 'rect', w: 76, h: 26 },
      steel: { kind: 'rect', w: 64, h: 64 },
      wheel: { kind: 'circle', r: 24 },
      ball: { kind: 'circle', r: 17 },
      thruster: { kind: 'rect', w: 36, h: 36 },
      beam: { kind: 'rect', w: 40, h: 10 },
    }[part.id] || { kind: 'rect', w: 76, h: 26 };
    return { ...size, x: input.mouse.x, y: input.mouse.y, angle: input.angle, color: part.color };
  }

  function placeAt(p) {
    const part = partById(game.selectedPart);
    if (game.mode !== 'build') return;
    if (game.partCount >= PART_BUDGET) {
      game.flash('Part budget reached: ' + PART_BUDGET + ' parts');
      return;
    }
    if (part.id === 'beam') {
      const hit = bodyAt(game.world, p.x, p.y);
      if (!hit) {
        input.beamFrom = null;
        return;
      }
      if (!input.beamFrom) {
        input.beamFrom = hit;
        game.flash('Beam: now click a second part');
        return;
      }
      if (boltBeam(game.world, input.beamFrom, hit)) {
        game.partCount += 1;
        game.sound.place();
        game.flash('Bolted together');
      }
      input.beamFrom = null;
      return;
    }
    const body = buildPart(game.world, part.id, p.x, p.y, input.angle);
    body.fixed = true; // Parts hang still while building; Play releases them.
    game.partCount += 1;
    game.sound.place();
  }

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('mousedown', (e) => {
    const p = toGame(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    if (game.mode !== 'build') return;
    if (e.button === 2 || game.selectedPart === 'erase') {
      const hit = bodyAt(game.world, p.x, p.y);
      if (hit) {
        removeBody(game.world, hit);
        game.partCount = Math.max(0, game.partCount - 1);
        game.sound.erase();
      }
      return;
    }
    if (game.selectedPart === 'beam') {
      placeAt(p);
      return;
    }
    const hit = bodyAt(game.world, p.x, p.y);
    if (hit && hit.fixed) {
      // Drag an already-placed part to reposition it.
      input.dragBody = hit;
      input.dragOffset.x = p.x - hit.x;
      input.dragOffset.y = p.y - hit.y;
      return;
    }
    if (!hit) placeAt(p);
  });

  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    if (input.dragBody) {
      input.dragBody.x = p.x - input.dragOffset.x;
      input.dragBody.y = p.y - input.dragOffset.y;
      input.dragBody.vx = 0;
      input.dragBody.vy = 0;
    }
    game.ghost = game.mode === 'build' ? ghostSpec() : null;
  });

  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
    input.dragBody = null;
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const part = ['1', '2', '3', '4', '5', '6'].includes(e.key)
      ? partById(['wood', 'steel', 'wheel', 'ball', 'beam', 'thruster'][Number(e.key) - 1])
      : null;
    if (part) {
      game.selectPart(part.id);
      return;
    }
    switch (e.key.toLowerCase()) {
      case ' ':
        e.preventDefault();
        game.togglePlay();
        break;
      case 'l':
        game.launch();
        break;
      case 'r':
        input.angle += Math.PI / 12;
        game.ghost = ghostSpec();
        break;
      case 'e':
        game.selectPart('erase');
        break;
      case 'c':
        game.clearParts();
        break;
      case 'm':
        game.toggleSound();
        break;
      default:
        break;
    }
  });

  return input;
}
