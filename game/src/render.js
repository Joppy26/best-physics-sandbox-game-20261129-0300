// Tumbleworks rendering: everything drawn on one canvas, no images.
// Materials get grain, rivets and spokes so parts read as built, not dumped.

export function makeParticles() {
  return [];
}

export function spawnDust(particles, x, y, power) {
  const n = Math.min(10, 2 + Math.floor(power / 120));
  for (let i = 0; i < n; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 260,
      vy: -Math.random() * 220 - 40,
      life: 0.5 + Math.random() * 0.4,
      max: 0.9,
      size: 2 + Math.random() * 4,
      color: '#cbb98f',
    });
  }
}

export function spawnFlame(particles, x, y, angle) {
  for (let i = 0; i < 3; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 6,
      vx: Math.sin(angle) * 60 + (Math.random() - 0.5) * 60,
      vy: Math.cos(angle) * 160 + Math.random() * 80,
      life: 0.28 + Math.random() * 0.2,
      max: 0.48,
      size: 4 + Math.random() * 6,
      color: Math.random() < 0.5 ? '#ff9a2e' : '#ff5a1f',
    });
  }
}

export function drawScene(ctx, W, H, state) {
  const { world, ground, flag, ghost, particles, mode, time, camera } = state;
  ctx.save();
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#7ec3ee');
  sky.addColorStop(0.6, '#bfe3f7');
  sky.addColorStop(1, '#eef7e2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Sun and clouds.
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(1080, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[220, 110, 1], [520, 70, 0.7], [860, 150, 0.85]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34 * s, cy + 6 * s, 44 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#8fbf7f';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.quadraticCurveTo(220, 470, 460, 545);
  ctx.quadraticCurveTo(700, 480, 940, 545);
  ctx.quadraticCurveTo(1120, 500, 1280, 540);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#79a86b';
  ctx.beginPath();
  ctx.moveTo(0, 600);
  ctx.quadraticCurveTo(320, 530, 640, 585);
  ctx.quadraticCurveTo(960, 540, 1280, 590);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();

  ctx.translate(-(camera?.x ?? 0), 0);
  drawGround(ctx, ground);
  drawFlag(ctx, flag, time);
  drawJoints(ctx, world.joints);
  for (const b of world.bodies) drawBody(ctx, b, time);
  drawParticles(ctx, particles);
  if (ghost && mode === 'build') drawGhost(ctx, ghost);
  if (mode === 'build') drawGrid(ctx, W, H);
  ctx.restore();
}

function drawGround(ctx, ground) {
  for (const g of ground) {
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.fillStyle = '#5da244';
    ctx.fillRect(g.x, g.y, g.w, 14);
    ctx.fillStyle = '#4c8a38';
    for (let x = g.x + 12; x < g.x + g.w; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, g.y + 14);
      ctx.lineTo(x + 6, g.y + 4);
      ctx.lineTo(x + 12, g.y + 14);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = g.x + 30; x < g.x + g.w; x += 90) {
      ctx.beginPath();
      ctx.ellipse(x, g.y + 46, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFlag(ctx, flag, time) {
  if (!flag) return;
  const wave = Math.sin(time * 5) * 6;
  ctx.strokeStyle = '#5a3d1e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(flag.x, flag.y);
  ctx.lineTo(flag.x, flag.y - 74);
  ctx.stroke();
  ctx.fillStyle = '#2fae5f';
  ctx.beginPath();
  ctx.moveTo(flag.x, flag.y - 74);
  ctx.quadraticCurveTo(flag.x + 26, flag.y - 70 + wave, flag.x + 52, flag.y - 62);
  ctx.lineTo(flag.x, flag.y - 50);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('GOAL', flag.x + 6, flag.y - 56);
}

function drawJoints(ctx, joints) {
  ctx.lineCap = 'round';
  for (const j of joints) {
    const ax = j.a.x + j.ax * j.a.cos - j.ay * j.a.sin;
    const ay = j.a.y + j.ax * j.a.sin + j.ay * j.a.cos;
    const bx = j.b ? j.b.x + j.bx * j.b.cos - j.by * j.b.sin : j.bx;
    const by = j.b ? j.b.y + j.bx * j.b.sin + j.by * j.b.cos : j.by;
    ctx.strokeStyle = '#8a5a24';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = '#a9743a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = '#3d2c14';
    ctx.beginPath();
    ctx.arc(ax, ay, 4, 0, Math.PI * 2);
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBody(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.kind === 'circle') {
    drawWheel(ctx, b);
  } else if (b.material === 'steel') {
    drawSteel(ctx, b);
  } else if (b.material === 'thruster') {
    drawThruster(ctx, b, time);
  } else {
    drawWood(ctx, b);
  }
  ctx.restore();
}

function drawWood(ctx, b) {
  ctx.fillStyle = b.color;
  ctx.strokeStyle = '#7c5220';
  ctx.lineWidth = 2;
  roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 4);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(124,82,32,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-b.w / 2 + 6, -b.h / 4);
  ctx.lineTo(b.w / 2 - 6, -b.h / 4);
  ctx.moveTo(-b.w / 2 + 6, b.h / 4);
  ctx.lineTo(b.w / 2 - 6, b.h / 4);
  ctx.stroke();
  ctx.fillStyle = '#7c5220';
  ctx.beginPath();
  ctx.arc(-b.w / 2 + 8, 0, 2.5, 0, Math.PI * 2);
  ctx.arc(b.w / 2 - 8, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawSteel(ctx, b) {
  ctx.fillStyle = b.color;
  ctx.strokeStyle = '#565b64';
  ctx.lineWidth = 2;
  roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-b.w / 2 + 4, -b.h / 2 + 4, b.w - 8, 8);
  ctx.fillStyle = '#3f434b';
  for (const [rx, ry] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath();
    ctx.arc((rx * b.w) / 2 - rx * 9, (ry * b.h) / 2 - ry * 9, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWheel(ctx, b) {
  ctx.fillStyle = b.color;
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#191b1f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#8f959e';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (b.r - 3), Math.sin(a) * (b.r - 3));
    ctx.stroke();
  }
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawThruster(ctx, b, time) {
  ctx.fillStyle = b.color;
  ctx.strokeStyle = '#9a4d12';
  ctx.lineWidth = 2;
  roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#33363d';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  // Nozzle at the bottom.
  ctx.fillStyle = '#565b64';
  ctx.fillRect(-10, b.h / 2 - 2, 20, 8);
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, ghost) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(ghost.x, ghost.y);
  ctx.rotate(ghost.angle);
  ctx.fillStyle = ghost.color;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (ghost.kind === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, ghost.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    roundRect(ctx, -ghost.w / 2, -ghost.h / 2, ghost.w, ghost.h, 4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawGrid(ctx, W, H) {
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let x = 20; x < W; x += 40) {
    for (let y = 60; y < 620; y += 40) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
