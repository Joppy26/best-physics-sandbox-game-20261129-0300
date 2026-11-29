// Tumbleworks main: boots the game, runs the fixed-step loop, wires the
// toolbar and HUD, scores runs and stages screenshot scenes.

import { createWorld, worldStep, removeBody } from './physics.js';
import { buildYard, flagPosition, distanceMeters, YARD } from './levels.js';
import { PARTS, partById, PART_BUDGET } from './parts.js';
import { drawScene, makeParticles, spawnDust, spawnFlame } from './render.js';
import { makeInput } from './input.js';
import { makeSound } from './audio.js';
import { stageShot } from './shots.js';

const W = 1280;
const H = 720;
const STEP = 1 / 60;

export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const world = createWorld(1500);
  const ground = buildYard(world);
  const flag = flagPosition();
  const particles = makeParticles();
  const sound = makeSound();

  const game = {
    world,
    ground,
    flag,
    particles,
    sound,
    canvas,
    mode: 'build',
    selectedPart: 'wood',
    partCount: 0,
    launched: false,
    driving: false,
    thrustOn: false,
    simTime: 0,
    time: 0,
    script: [],
    result: null,
    best: 0,
    ghost: null,
    camera: { x: 0 },
    flash(msg) {
      const el = document.getElementById('toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
    },
    selectPart(id) {
      this.selectedPart = id;
      document.querySelectorAll('#toolbar .tool').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.part === id);
      });
      const part = partById(id);
      const hint = document.getElementById('hint');
      if (hint) hint.textContent = part ? part.hint : 'Click a part to erase it';
      this.ghost = null;
    },
    togglePlay() {
      if (this.mode === 'build') {
        this.releaseParts();
        this.mode = 'play';
        this.flash('Simulation running — build again to freeze parts');
      } else {
        this.freezeParts();
        this.mode = 'build';
        this.launched = false;
        this.driving = false;
        this.thrustOn = false;
        this.flash('Build mode — parts hang still');
      }
      this.syncButtons();
    },
    launch() {
      this.releaseParts();
      this.mode = 'play';
      this.launched = true;
      this.driving = true;
      this.thrustOn = true;
      this.result = null;
      hideResult();
      this.sound.launch();
      this.flash('LAUNCH! Wheels driving, thrusters lit');
      this.syncButtons();
    },
    releaseParts() {
      for (const b of this.world.bodies) {
        if (b.material !== 'ground') b.fixed = false;
      }
    },
    freezeParts() {
      for (const b of this.world.bodies) {
        if (b.material !== 'ground') {
          b.fixed = true;
          b.vx = 0; b.vy = 0; b.av = 0;
        }
      }
    },
    clearParts(silent) {
      const doomed = this.world.bodies.filter((b) => b.material !== 'ground');
      for (const b of doomed) removeBody(this.world, b);
      this.partCount = 0;
      this.result = null;
      this.launched = false;
      this.driving = false;
      this.thrustOn = false;
      hideResult();
      if (!silent) this.flash('Yard cleared');
      this.syncHud();
    },
    removePart(body) {
      removeBody(this.world, body);
      this.partCount = Math.max(0, this.partCount - 1);
    },
    toggleSound() {
      const on = this.sound.toggle();
      const btn = document.getElementById('sound-btn');
      if (btn) btn.textContent = on ? 'Sound: on' : 'Sound: off';
    },
    syncButtons() {
      const play = document.getElementById('play-btn');
      if (play) play.textContent = this.mode === 'build' ? '▶ Play' : '❚❚ Pause';
      const launch = document.getElementById('launch-btn');
      if (launch) launch.disabled = this.mode === 'play' && this.launched;
    },
    syncHud() {
      const set = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
      };
      set('hud-parts', `Parts ${this.partCount}/${PART_BUDGET}`);
      set('hud-best', `Best ${this.best.toFixed(1)} m`);
      set('hud-mode', this.mode === 'build' ? 'BUILD' : 'PLAY');
    },
  };

  buildToolbar(game);
  wireButtons(game);
  makeInput(canvas, game);

  // Screenshot staging from the URL, e.g. ?shot=collapse&seed=3.
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    stageShot(game, shot, Number(params.get('seed') || 7));
  }
  game.syncHud();
  game.syncButtons();

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    game.time += dt;
    if (game.mode === 'play') {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        game.simTime += STEP;
        for (const ev of game.script) {
          if (!ev.done && game.simTime >= ev.at) {
            ev.done = true;
            ev.run();
          }
        }
        worldStep(world, STEP, { driving: game.driving, thrustOn: game.thrustOn });
        for (const hit of world.impacts) {
          spawnDust(particles, hit.x, hit.y, hit.power);
          if (hit.power > 350) sound.thud(hit.power);
        }
        if (game.thrustOn) {
          for (const b of world.bodies) {
            if (b.thruster) {
              const nx = b.x + b.sin * (b.h / 2 + 6);
              const ny = b.y + b.cos * (b.h / 2 + 6);
              spawnFlame(particles, nx, ny, b.angle);
            }
          }
        }
        scoreRun(game);
      }
    }
    // Particles always age, even while paused.
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    drawScene(ctx, W, H, game);
    drawHudDistance(ctx, game);
    if (game.result) showResult(game.result);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__gameReady = true;
  return game;
}

function scoreRun(game) {
  if (game.result) return;
  let maxX = YARD.startX;
  let bestPart = null;
  for (const b of game.world.bodies) {
    if (b.material === 'ground') continue;
    if (b.x > maxX) { maxX = b.x; bestPart = b; }
  }
  const d = distanceMeters(maxX);
  if (d > game.best) {
    game.best = d;
    const bestEl = document.getElementById('hud-best');
    if (bestEl) bestEl.textContent = `Best ${game.best.toFixed(1)} m`;
  }
  const distEl = document.getElementById('hud-distance');
  if (distEl) distEl.textContent = `Distance ${d.toFixed(1)} m`;
  if (!bestPart) return;
  const dx = bestPart.x - game.flag.x;
  const dy = bestPart.y - game.flag.y;
  if (Math.hypot(dx, dy) < 90 && game.launched) {
    game.result = {
      title: 'GOAL REACHED',
      distance: d,
      parts: game.partCount,
      best: game.best,
    };
    game.sound.goal();
  }
}

function drawHudDistance(ctx, game) {
  // A small distance marker above the yard, drawn in-canvas so screenshots show it.
  if (game.mode !== 'play' && !game.launched) return;
  let maxX = YARD.startX;
  for (const b of game.world.bodies) {
    if (b.material === 'ground') continue;
    if (b.x > maxX) maxX = b.x;
  }
  const d = distanceMeters(maxX);
  ctx.save();
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = 'rgba(20,40,20,0.85)';
  ctx.fillText(`${d.toFixed(1)} m`, 24, 46);
  ctx.restore();
}

function showResult(result) {
  const panel = document.getElementById('result');
  if (!panel) return;
  panel.classList.add('show');
  const title = document.getElementById('result-title');
  const body = document.getElementById('result-body');
  if (title) title.textContent = result.title;
  if (body) {
    body.textContent = `Distance ${result.distance.toFixed(1)} m  ·  Parts ${result.parts}  ·  Best ${result.best.toFixed(1)} m`;
  }
}

function hideResult() {
  const panel = document.getElementById('result');
  if (panel) panel.classList.remove('show');
}

function buildToolbar(game) {
  const bar = document.getElementById('toolbar');
  if (!bar) return;
  bar.innerHTML = '';
  for (const part of PARTS) {
    const btn = document.createElement('button');
    btn.className = 'tool';
    btn.dataset.part = part.id;
    btn.title = `${part.name} — ${part.hint} (key ${part.key})`;
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.background = part.color;
    btn.appendChild(swatch);
    const label = document.createElement('span');
    label.textContent = `${part.name} [${part.key}]`;
    btn.appendChild(label);
    btn.addEventListener('click', () => game.selectPart(part.id));
    bar.appendChild(btn);
  }
  const erase = document.createElement('button');
  erase.className = 'tool';
  erase.dataset.part = 'erase';
  erase.title = 'Erase a part (key E, or right-click)';
  erase.textContent = 'Erase [E]';
  erase.addEventListener('click', () => game.selectPart('erase'));
  bar.appendChild(erase);
  game.selectPart('wood');
}

function wireButtons(game) {
  const bind = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  };
  bind('play-btn', () => game.togglePlay());
  bind('launch-btn', () => game.launch());
  bind('reset-btn', () => {
    game.clearParts();
    game.mode = 'build';
    game.syncButtons();
  });
  bind('sound-btn', () => game.toggleSound());
}
