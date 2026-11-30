// Emberfall Vale — everything the player sees: the vale itself (grass, pond,
// trees, rocks, berry bushes), the player and the ashwolves, campfire light
// cutting through the night, and the HUD with health, hunger, the day dial
// and the six-slot inventory.
import { WORLD, PLAYER, WOLF, DAY_FRACTION, COSTS } from './config.js';
import { daylight, isNight, SCREEN_TITLE, SCREEN_OVER } from './world.js';
import { SLOTS } from './crafting.js';

/** Deterministic 0..1 hash of tile coords, for grass tufts that never move. */
function hash(tx, ty, seed) {
  let h = (tx * 374761393 + ty * 668265263 + seed * 974634) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) % 1000) / 1000;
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

/** Camera: keep the player centred, clamped inside the world. */
export function cameraFor(state, vw, vh) {
  const p = state.player;
  return {
    x: Math.max(0, Math.min(WORLD.width - vw, p.x - vw / 2)),
    y: Math.max(0, Math.min(WORLD.height - vh, p.y - vh / 2)),
  };
}

export function drawWorld(ctx, state, vw, vh, mouseWorld) {
  const cam = cameraFor(state, vw, vh);
  const light = daylight(state.clock);
  const night = isNight(state.clock);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  drawGround(ctx, state, cam, vw, vh, light);
  drawPond(ctx, state, light);
  for (const f of state.flowers) drawFlower(ctx, f, cam, vw, vh);
  for (const t of state.tufts) drawTuft(ctx, t, cam, vw, vh);
  for (const m of state.mushrooms) drawMushroom(ctx, m, cam, vw, vh);
  for (const b of state.bushes) drawBush(ctx, b, cam, vw, vh);
  for (const r of state.rocks) drawRock(ctx, r, cam, vw, vh);

  // Depth-sorted draw: trees, buildings, wolves and the player by their feet.
  const actors = [];
  for (const t of state.trees) actors.push({ y: t.y + 10, draw: () => drawTree(ctx, t, state.time, light) });
  for (const b of state.builds) actors.push({ y: b.y + 8, draw: () => drawBuild(ctx, b, state.time, light) });
  for (const w of state.wolves) actors.push({ y: w.y + 10, draw: () => drawWolf(ctx, w, state.time, night) });
  actors.push({ y: state.player.y + 12, draw: () => drawPlayer(ctx, state) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();

  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  if (state.selected && mouseWorld) drawGhost(ctx, state, mouseWorld);

  ctx.restore();
  if (night || light < 0.75) drawNight(ctx, state, cam, vw, vh, light);
}

function inView(cam, vw, vh, x, y, margin = 120) {
  return x > cam.x - margin && x < cam.x + vw + margin && y > cam.y - margin && y < cam.y + vh + margin;
}

function drawGround(ctx, state, cam, vw, vh, light) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  g.addColorStop(0, '#5d8a43');
  g.addColorStop(1, '#4c7439');
  ctx.fillStyle = g;
  ctx.fillRect(cam.x, cam.y, vw, vh);
  const tile = 64;
  const x0 = Math.max(0, Math.floor(cam.x / tile) * tile);
  const y0 = Math.max(0, Math.floor(cam.y / tile) * tile);
  for (let ty = y0; ty < cam.y + vh + tile; ty += tile) {
    for (let tx = x0; tx < cam.x + vw + tile; tx += tile) {
      const h1 = hash(tx / tile, ty / tile, state.seed);
      const h2 = hash(tx / tile + 31, ty / tile + 17, state.seed);
      if (h1 < 0.55) {
        ctx.strokeStyle = h1 < 0.28 ? '#6b9a4e' : '#527d3c';
        ctx.lineWidth = 2;
        const bx = tx + 8 + h2 * 44;
        const by = ty + 10 + h1 * 40;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - 3, by - 9);
        ctx.moveTo(bx + 5, by + 2);
        ctx.lineTo(bx + 8, by - 7);
        ctx.stroke();
      }
      if (h2 < 0.08) {
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        ctx.beginPath();
        ctx.ellipse(tx + 32, ty + 32, 26, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // World edge: a dark treeline frame so the vale reads as a place.
  ctx.strokeStyle = '#3c5a2e';
  ctx.lineWidth = 26;
  ctx.strokeRect(4, 4, WORLD.width - 8, WORLD.height - 8);
}

function drawPond(ctx, state, light) {
  const p = state.pond;
  ctx.fillStyle = '#3f7d9e';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(p.x - 40, p.y - 30, p.rx * 0.55, p.ry * 0.4, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9b078';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx + 4, p.ry + 4, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFlower(ctx, f, cam, vw, vh) {
  if (!inView(cam, vw, vh, f.x, f.y, 20)) return;
  ctx.strokeStyle = '#3f6b2f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(f.x, f.y);
  ctx.lineTo(f.x, f.y - 8);
  ctx.stroke();
  ctx.fillStyle = f.color;
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 4, f.y - 9 + Math.sin(a) * 4, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.arc(f.x, f.y - 9, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawTuft(ctx, t, cam, vw, vh) {
  if (!inView(cam, vw, vh, t.x, t.y, 20)) return;
  ctx.strokeStyle = '#a8d86a';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(t.x + i * 4, t.y);
    ctx.quadraticCurveTo(t.x + i * 5, t.y - 12, t.x + i * 7, t.y - 16);
    ctx.stroke();
  }
}

function drawMushroom(ctx, m, cam, vw, vh) {
  if (!inView(cam, vw, vh, m.x, m.y, 20)) return;
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(m.x - 2, m.y - 6, 4, 8);
  ctx.fillStyle = '#d95f4b';
  ctx.beginPath();
  ctx.arc(m.x, m.y - 6, 8, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(m.x - 3, m.y - 9, 1.6, 0, Math.PI * 2);
  ctx.arc(m.x + 3, m.y - 11, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, b, cam, vw, vh) {
  if (!inView(cam, vw, vh, b.x, b.y, 40)) return;
  ctx.fillStyle = '#3f6b2f';
  ctx.beginPath();
  ctx.arc(b.x - 12, b.y, 14, 0, Math.PI * 2);
  ctx.arc(b.x + 12, b.y, 14, 0, Math.PI * 2);
  ctx.arc(b.x, b.y - 8, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e86a8a';
  for (let i = 0; i < b.berries; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 10, b.y - 4 + Math.sin(a) * 7, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, r, cam, vw, vh) {
  if (!inView(cam, vw, vh, r.x, r.y, 40)) return;
  ctx.fillStyle = r.kind === 'moss' ? '#8a9a7a' : '#9aa0a8';
  ctx.beginPath();
  ctx.ellipse(r.x, r.y, 20, 14, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(r.x - 6, r.y - 5, 9, 5, 0.2, 0, Math.PI * 2);
  ctx.fill();
  if (r.hp < 3) {
    ctx.strokeStyle = 'rgba(60,50,40,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r.x - 6, r.y - 8);
    ctx.lineTo(r.x + 2, r.y + 2);
    ctx.lineTo(r.x + 8, r.y - 4);
    ctx.stroke();
  }
}

function drawTree(ctx, t, time, light) {
  const sway = Math.sin(time * 0.9 + t.sway) * 0.05;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(sway);
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(-4, -8, 8, 16);
  if (t.kind === 'pine') {
    ctx.fillStyle = '#2f6b34';
    for (let i = 0; i < 3; i += 1) {
      const w = 34 - i * 9;
      const y = -14 - i * 16;
      ctx.beginPath();
      ctx.moveTo(-w / 2, y + 14);
      ctx.lineTo(0, y - 8);
      ctx.lineTo(w / 2, y + 14);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#3f7d36';
    ctx.beginPath();
    ctx.arc(-12, -22, 16, 0, Math.PI * 2);
    ctx.arc(12, -22, 16, 0, Math.PI * 2);
    ctx.arc(0, -34, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d9a43';
    ctx.beginPath();
    ctx.arc(-6, -28, 10, 0, Math.PI * 2);
    ctx.arc(8, -26, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  if (t.hp < 3) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(2, 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBuild(ctx, b, time, light) {
  if (b.kind === 'fire') {
    ctx.fillStyle = '#7a7d84';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 6, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(b.x - 14, b.y + 4);
    ctx.lineTo(b.x + 14, b.y - 2);
    ctx.moveTo(b.x - 14, b.y - 2);
    ctx.lineTo(b.x + 14, b.y + 4);
    ctx.stroke();
    const flick = 1 + Math.sin(time * 9 + b.x) * 0.12;
    const g = ctx.createRadialGradient(b.x, b.y - 8, 2, b.x, b.y - 8, 34 * flick);
    g.addColorStop(0, 'rgba(255,220,120,0.95)');
    g.addColorStop(0.5, 'rgba(255,140,50,0.75)');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y - 8, 34 * flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 26 * flick);
    ctx.quadraticCurveTo(b.x + 9, b.y - 10, b.x, b.y);
    ctx.quadraticCurveTo(b.x - 9, b.y - 10, b.x, b.y - 26 * flick);
    ctx.fill();
  } else if (b.kind === 'fence') {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 26, b.y);
    ctx.lineTo(b.x + 26, b.y);
    ctx.moveTo(b.x - 26, b.y - 12);
    ctx.lineTo(b.x + 26, b.y - 12);
    ctx.stroke();
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(b.x - 28, b.y - 20, 5, 26);
    ctx.fillRect(b.x - 2, b.y - 20, 5, 26);
    ctx.fillRect(b.x + 23, b.y - 20, 5, 26);
  } else {
    // lean-to shelter: two posts, a slanted thatch roof, a bedroll beneath
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(b.x - 30, b.y - 26, 5, 30);
    ctx.fillRect(b.x + 25, b.y - 26, 5, 30);
    ctx.fillStyle = '#c9a25e';
    ctx.beginPath();
    ctx.moveTo(b.x - 38, b.y - 24);
    ctx.lineTo(b.x + 38, b.y - 34);
    ctx.lineTo(b.x + 38, b.y - 22);
    ctx.lineTo(b.x - 38, b.y - 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(b.x - 30 + i * 18, b.y - 25 - i * 2);
      ctx.lineTo(b.x - 30 + i * 18, b.y - 14 - i * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a5a8a';
    roundRect(ctx, b.x - 22, b.y - 4, 44, 8, 4);
    ctx.fill();
  }
}

function drawWolf(ctx, w, time, night) {
  const bob = Math.sin(time * 8 + w.x) * 2;
  ctx.save();
  ctx.translate(w.x, w.y + bob);
  ctx.fillStyle = w.flash > 0 ? '#f5f0e6' : '#5a5560';
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // head, ears, tail
  ctx.beginPath();
  ctx.arc(16, -4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10, -11);
  ctx.lineTo(12, -19);
  ctx.lineTo(16, -11);
  ctx.moveTo(18, -12);
  ctx.lineTo(21, -19);
  ctx.lineTo(24, -11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a5560';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.quadraticCurveTo(-30, -8, -32, -16 + bob);
  ctx.stroke();
  // legs
  ctx.strokeStyle = '#4a4550';
  ctx.lineWidth = 4;
  for (const lx of [-10, -2, 6, 14]) {
    ctx.beginPath();
    ctx.moveTo(lx, 6);
    ctx.lineTo(lx + Math.sin(time * 8 + lx) * 3, 14);
    ctx.stroke();
  }
  // glowing eyes — the threat reads even in the dark
  ctx.fillStyle = night ? '#ff5a3c' : '#ffb13c';
  ctx.beginPath();
  ctx.arc(18, -6, 2.4, 0, Math.PI * 2);
  ctx.arc(13, -6, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (w.hp < WOLF.hp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(w.x - 16, w.y - 32, 32, 5);
    ctx.fillStyle = '#e85a4a';
    ctx.fillRect(w.x - 16, w.y - 32, 32 * (w.hp / WOLF.hp), 5);
  }
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const walking = p.moving ? Math.sin(state.time * 11) * 3 : 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.hurtFlash > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(state.time * 40);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // legs
  ctx.strokeStyle = '#4a3a28';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-5, 2);
  ctx.lineTo(-5 + walking, 12);
  ctx.moveTo(5, 2);
  ctx.lineTo(5 - walking, 12);
  ctx.stroke();
  // body: green tunic
  ctx.fillStyle = '#3f7d4a';
  roundRect(ctx, -11, -12, 22, 18, 7);
  ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(-11, -2, 22, 4); // belt
  // head + hair + hat
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(0, -20, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a22';
  ctx.beginPath();
  ctx.arc(0, -22, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#c9a25e';
  ctx.beginPath();
  ctx.moveTo(-12, -24);
  ctx.lineTo(12, -24);
  ctx.lineTo(8, -30);
  ctx.lineTo(-8, -30);
  ctx.closePath();
  ctx.fill();
  // axe, swinging when the player works
  const swing = p.swing > 0 ? Math.sin((1 - p.swing / PLAYER.swingSeconds) * Math.PI) * 1.1 : 0.25;
  ctx.save();
  ctx.translate(12, -4);
  ctx.rotate(p.dirX >= 0 ? swing : -swing);
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(10, -12);
  ctx.stroke();
  ctx.fillStyle = '#c7ccd6';
  ctx.beginPath();
  ctx.moveTo(10, -12);
  ctx.lineTo(18, -8);
  ctx.lineTo(14, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life * 2);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, state, mouseWorld) {
  const kind = state.selected;
  const ok = (() => {
    const cost = COSTS[kind];
    return Object.entries(cost).every(([k, v]) => (state.inv[k] ?? 0) >= v);
  })();
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(mouseWorld.x, mouseWorld.y);
  ctx.strokeStyle = ok ? '#ffffff' : '#ff5a3c';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (kind === 'fire') {
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'fence') {
    ctx.strokeRect(-26, -20, 52, 26);
  } else {
    ctx.strokeRect(-38, -36, 76, 40);
  }
  ctx.restore();
}

/** Night darkness with warm holes punched around the player and every fire. */
function drawNight(ctx, state, cam, vw, vh, light) {
  const darkness = Math.max(0, Math.min(1, (0.75 - light) / 0.65));
  if (darkness <= 0.02) return;
  const off = document.createElement('canvas');
  off.width = vw;
  off.height = vh;
  const o = off.getContext('2d');
  o.fillStyle = `rgba(8, 12, 34, ${0.82 * darkness})`;
  o.fillRect(0, 0, vw, vh);
  o.globalCompositeOperation = 'destination-out';
  const hole = (sx, sy, r) => {
    const g = o.createRadialGradient(sx, sy, 10, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = g;
    o.beginPath();
    o.arc(sx, sy, r, 0, Math.PI * 2);
    o.fill();
  };
  hole(state.player.x - cam.x, state.player.y - cam.y, 190);
  for (const b of state.builds) {
    if (b.kind === 'fire') hole(b.x - cam.x, b.y - cam.y, 260);
  }
  ctx.drawImage(off, 0, 0);
  // moon glow, kept clear of the top-right message log
  const mx = Math.floor(vw * 0.45);
  ctx.fillStyle = 'rgba(240, 240, 220, 0.9)';
  ctx.beginPath();
  ctx.arc(mx, 66, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(200, 200, 180, 0.5)';
  ctx.beginPath();
  ctx.arc(mx - 8, 60, 5, 0, Math.PI * 2);
  ctx.arc(mx + 6, 72, 4, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- HUD ----

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#2a2118';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(6, w * frac), h, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff7e6';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
}

export function drawHUD(ctx, state, vw, vh) {
  const p = state.player;
  ctx.save();
  // top-left: health + hunger
  bar(ctx, 16, 16, 220, 18, p.hp / PLAYER.maxHp, p.hp < 30 ? '#e83c2e' : '#d95f4b', `❤ ${Math.ceil(p.hp)}`);
  bar(ctx, 16, 42, 220, 18, p.hunger / PLAYER.maxHunger, '#f2a35e', `🍖 ${Math.ceil(p.hunger)}`);
  // day dial: sun arc by day, moon by night
  const night = isNight(state.clock);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 16, 70, 220, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#fff7e6';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${state.day} — ${night ? '☾ Night' : '☀ Day'}`, 26, 90);
  const dialX = 196;
  const dialY = 85;
  ctx.strokeStyle = '#fff7e6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dialX, dialY, 10, Math.PI, 0);
  ctx.stroke();
  const prog = night
    ? (state.clock - DAY_FRACTION) / (1 - DAY_FRACTION)
    : state.clock / DAY_FRACTION;
  const ox = dialX - 10 + 20 * prog;
  const oy = dialY - Math.sin(prog * Math.PI) * 9;
  ctx.fillStyle = night ? '#e8e4c8' : '#f2c14e';
  ctx.beginPath();
  ctx.arc(ox, oy, 5, 0, Math.PI * 2);
  ctx.fill();

  // top-right: objective + message log
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const obj = state.day === 1 && !night
    ? 'Gather wood & stone before dark — build a campfire (1)'
    : night
      ? 'Survive the night — wolves fear campfire light'
      : 'Gather, build, eat — the next night is coming';
  const ow = ctx.measureText(obj).width + 20;
  roundRect(ctx, vw - 16 - ow, 16, ow, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#fff7e6';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText(obj, vw - 26, 34);
  ctx.font = '13px Georgia, serif';
  state.log.forEach((line, i) => {
    ctx.globalAlpha = 1 - i * 0.22;
    ctx.fillText(line, vw - 26, 62 + i * 18);
  });
  ctx.globalAlpha = 1;
  const near = state.wolves.filter((w) => Math.hypot(w.x - p.x, w.y - p.y) < WOLF.chaseRange).length;
  if (near > 0) {
    ctx.fillStyle = '#e83c2e';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(`⚠ ${near} ashwolf${near > 1 ? 'es' : ''} closing in!`, vw - 26, 62 + state.log.length * 18);
  }

  // bottom-centre: six-slot inventory hotbar
  const slot = 54;
  const gap = 8;
  const total = SLOTS.length * slot + (SLOTS.length - 1) * gap;
  const x0 = (vw - total) / 2;
  const y0 = vh - slot - 14;
  SLOTS.forEach((s, i) => {
    const x = x0 + i * (slot + gap);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, x, y0, slot, slot, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,247,230,0.5)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y0, slot, slot, 8);
    ctx.stroke();
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(x + 14, y0 + 14, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7e6';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(state.inv[s.key] ?? 0), x + slot - 8, y0 + slot - 8);
    ctx.font = '10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8dcc0';
    ctx.fillText(s.label, x + slot / 2, y0 + 32);
  });

  // bottom-left: build palette
  const builds = [
    { key: '1', kind: 'fire', label: 'Campfire', cost: '5 wood + 3 stone' },
    { key: '2', kind: 'fence', label: 'Fence', cost: '4 wood' },
    { key: '3', kind: 'shelter', label: 'Lean-to', cost: '8 wood + 4 fiber' },
  ];
  ctx.textAlign = 'left';
  builds.forEach((b, i) => {
    const y = vh - 96 + i * 26;
    const sel = state.selected === b.kind;
    ctx.fillStyle = sel ? 'rgba(242,193,78,0.85)' : 'rgba(0,0,0,0.55)';
    roundRect(ctx, 16, y, 208, 22, 6);
    ctx.fill();
    ctx.fillStyle = sel ? '#2a2118' : '#fff7e6';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(`[${b.key}] ${b.label} — ${b.cost}`, 24, y + 15);
  });

  // bottom-right: controls hint
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, vw - 268, vh - 40, 252, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.font = '12px Georgia, serif';
  ctx.fillText('WASD move · Click gather / build · Q eat · C cook · M mute', vw - 26, vh - 22);
  ctx.restore();
}

export function drawTitle(ctx, state, vw, vh) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 8, 0.62)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL VALE', vw / 2, vh / 2 - 90);
  ctx.fillStyle = '#fff7e6';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('A survival game — gather by day, fear the dark by night.', vw / 2, vh / 2 - 52);
  ctx.font = '17px Georgia, serif';
  const lines = [
    'WASD / arrows — walk      Mouse click — walk, chop, mine, pick, build',
    'Space — swing your axe      1 / 2 / 3 — campfire, fence, lean-to      Q — eat      C — cook at the fire',
    'Chop trees, mine stone, pick emberberries. Raise a campfire before dusk —',
    'ashwolves hunt at night and only firelight holds them back. Eat, or starve.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, vw / 2, vh / 2 + 4 + i * 26));
  ctx.fillStyle = '#ffd27e';
  ctx.font = 'bold 24px Georgia, serif';
  const blink = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('— Press Enter to survive —', vw / 2, vh / 2 + 132);
  ctx.restore();
}

export function drawGameOver(ctx, state, vw, vh) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 4, 4, 0.72)';
  ctx.fillRect(0, 0, vw, vh);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a6a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(state.overReason || 'The vale claims another', vw / 2, vh / 2 - 60);
  ctx.fillStyle = '#fff7e6';
  ctx.font = '22px Georgia, serif';
  ctx.fillText(
    `You survived ${state.stats.daysSurvived} day${state.stats.daysSurvived === 1 ? '' : 's'} — ` +
    `${state.stats.gathered} harvests, ${state.stats.built} buildings, ${state.stats.kills} wolves driven off.`,
    vw / 2, vh / 2 - 16,
  );
  ctx.fillStyle = '#ffd27e';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Press R to try again', vw / 2, vh / 2 + 30);
  ctx.restore();
}
