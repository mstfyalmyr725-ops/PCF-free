/* =====================================================================
   PCF Motion — محرك قوالب الموشن جرافيك
   كل قالب عبارة عن دالة ترسم "لقطة" واحدة عند الوقت t (بالثواني).
   نرسم ٣٠ لقطة بالثانية = فيديو متحرك. كل شي يصير على جهاز المستخدم.
   ===================================================================== */
(function () {
  'use strict';

  // للمتصفحات القديمة اللي ما فيها roundRect
  if (window.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
  }

  // ---------- أدوات صغيرة للحركة ----------
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const prog = (t, a, b) => clamp((t - a) / (b - a)); // من 0 إلى 1 بين وقتين
  const eOut = (x) => 1 - Math.pow(1 - x, 3);
  const eInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const eBack = (x) => { const c = 1.70158, c3 = c + 1; return x <= 0 ? 0 : 1 + c3 * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const FONT = '"Readex Pro", system-ui, sans-serif';
  const LATIN = '"Space Grotesk", "Readex Pro", sans-serif';
  const F = (w, px, fam = FONT) => `${w} ${Math.max(1, px)}px ${fam}`;

  function rgb(hex) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
  const lum = (hex) => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
  const ink = (bg) => (lum(bg) > 0.6 ? '#0a0a12' : '#ffffff'); // لون نص واضح فوق أي خلفية

  function fit(c, text, maxW, px, w = 700, fam = FONT) {
    c.font = F(w, px, fam);
    const m = c.measureText(text).width;
    if (m > maxW) { px = (px * maxW) / m; c.font = F(w, px, fam); }
    return px;
  }
  function wrap(c, text, maxW) {
    const words = String(text).split(/\s+/).filter(Boolean), lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (c.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }
  function cover(c, img, x, y, w, h, zoom = 1) {
    const r = Math.max(w / img.width, h / img.height) * zoom;
    const iw = img.width * r, ih = img.height * r;
    c.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  }
  function contain(c, img, cx, cy, w, h) {
    const r = Math.min(w / img.width, h / img.height);
    const iw = img.width * r, ih = img.height * r;
    c.drawImage(img, cx - iw / 2, cy - ih / 2, iw, ih);
  }

  // ---------- شعار PCF (نفس رسمة logo.svg) ----------
  const MARK = {
    box: new Path2D('M20 2h24a18 18 0 0 1 18 18v24a18 18 0 0 1-18 18H20A18 18 0 0 1 2 44V20A18 18 0 0 1 20 2z'),
    stem: new Path2D('M21.5 13a4.5 4.5 0 0 1 4.5 4.5v29a4.5 4.5 0 0 1-9 0v-29a4.5 4.5 0 0 1 4.5-4.5z'),
    play: new Path2D('M26 15.6c0-2.7 2.9-4.4 5.3-3l15.9 9.4c2.3 1.4 2.3 4.7 0 6.1l-15.9 9.4c-2.4 1.4-5.3-.3-5.3-3z'),
    spark: new Path2D('M46 40.5l1.6 4.3 4.3 1.6-4.3 1.6L46 52.3l-1.6-4.3-4.3-1.6 4.3-1.6z'),
  };
  function drawMark(c, x, y, size, c1, c2) {
    c.save();
    c.translate(x - size / 2, y - size / 2);
    c.scale(size / 64, size / 64);
    const g = c.createLinearGradient(6, 4, 58, 60);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    c.fillStyle = g; c.fill(MARK.box);
    c.fillStyle = '#0a0a12'; c.fill(MARK.stem); c.fill(MARK.play); c.fill(MARK.spark);
    c.restore();
  }

  function confetti(c, ft, cx, cy, s, cols, n = 70) {
    if (ft <= 0) return;
    for (let i = 0; i < n; i++) {
      const a = rnd(i) * Math.PI * 2, v = (260 + rnd(i + 1) * 520) * s;
      const x = cx + Math.cos(a) * v * ft;
      const y = cy + Math.sin(a) * v * ft * 0.8 + 700 * s * ft * ft;
      c.save();
      c.translate(x, y);
      c.rotate(ft * (4 + rnd(i + 2) * 8));
      c.globalAlpha = clamp(1.6 - ft * 0.5);
      c.fillStyle = cols[i % cols.length];
      c.fillRect(-7 * s, -3.5 * s, 14 * s, 7 * s);
      c.restore();
    }
  }

  // ---------- القوالب ----------
  const T = [];

  // ١) كشف الشعار
  T.push({
    id: 'logo', name: 'كشف الشعار', cat: 'intro', desc: 'مقدمة لقناتك أو مشروعك',
    title: 'PCF استوديو', sub: 'اصنع. حرّك. شارك.', pal: ['#d4ff3a', '#8b6cff', '#07070c'], img: true, imgLabel: 'شعارك',
    music: { bpm: 100, minor: true, hit: 0.45 },
    draw(c, t, W, H, o, s) {
      const cx = W / 2, cy = H / 2 - 50 * s, M = Math.max(W, H);
      c.fillStyle = o.bg; c.fillRect(0, 0, W, H);
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, M * 0.7);
      g.addColorStop(0, rgba(o.c2, 0.35 * prog(t, 0, 1))); g.addColorStop(1, rgba(o.bg, 0));
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 4; i++) {
        const p = prog(t, 0.3 + i * 0.22, 1.9 + i * 0.22);
        if (p <= 0 || p >= 1) continue;
        c.beginPath(); c.arc(cx, cy, eOut(p) * M * 0.65, 0, Math.PI * 2);
        c.strokeStyle = rgba(i % 2 ? o.c2 : o.c1, 1 - p); c.lineWidth = (12 * (1 - p) + 1.5) * s; c.stroke();
      }
      const pa = prog(t, 0.9, 1.8);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + t * 0.5 * (i % 2 ? 1 : -1), r = (170 + rnd(i) * 160) * s;
        c.globalAlpha = pa * (0.4 + rnd(i + 5) * 0.6);
        c.fillStyle = i % 2 ? o.c1 : o.c2;
        c.beginPath(); c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, (2 + rnd(i + 9) * 4) * s, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
      const sc = eBack(prog(t, 0.35, 1.15)), size = 200 * s * sc;
      if (size > 1) {
        c.save(); c.translate(cx, cy); c.rotate((1 - prog(t, 0.35, 1.15)) * -0.7); c.translate(-cx, -cy);
        c.shadowColor = rgba(o.c2, 0.7); c.shadowBlur = 50 * s;
        if (o.img) {
          c.beginPath(); c.arc(cx, cy, size / 2, 0, Math.PI * 2); c.fillStyle = o.c1; c.fill(); c.shadowBlur = 0;
          c.save(); c.beginPath(); c.arc(cx, cy, size / 2 - 5 * s, 0, Math.PI * 2); c.clip(); cover(c, o.img, cx - size / 2, cy - size / 2, size, size); c.restore();
        } else drawMark(c, cx, cy, size, o.c1, o.c2);
        c.restore();
        const sw = prog(t, 1.3, 2.1);
        if (sw > 0 && sw < 1) {
          c.save(); c.beginPath(); c.arc(cx, cy, size / 2, 0, Math.PI * 2); c.clip();
          const x = cx - size + sw * size * 2, lg = c.createLinearGradient(x - 40 * s, 0, x + 40 * s, 0);
          lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,.55)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = lg; c.fillRect(cx - size, cy - size, size * 2, size * 2); c.restore();
        }
      }
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const pt = prog(t, 1.1, 1.9);
      c.globalAlpha = pt; c.fillStyle = ink(o.bg);
      fit(c, o.title, W * 0.86, 70 * s);
      c.fillText(o.title, cx, cy + 170 * s + (1 - eOut(pt)) * 40 * s);
      const bw = eOut(prog(t, 1.5, 2.3)) * 180 * s;
      const bg = c.createLinearGradient(cx - bw, 0, cx + bw, 0); bg.addColorStop(0, o.c1); bg.addColorStop(1, o.c2);
      c.globalAlpha = 1; c.fillStyle = bg; c.fillRect(cx - bw / 2, cy + 218 * s, bw, 5 * s);
      const ps = prog(t, 1.8, 2.6);
      c.globalAlpha = ps; c.fillStyle = o.c1;
      fit(c, o.sub, W * 0.8, 30 * s, 400);
      c.fillText(o.sub, cx, cy + 262 * s + (1 - eOut(ps)) * 20 * s);
      c.globalAlpha = 1;
    },
  });

  // ٢) كلمات متحركة
  T.push({
    id: 'kinetic', name: 'كلمات متحركة', cat: 'text', desc: 'كل كلمة تطلع بضربة',
    title: 'فكرتك تستاهل', sub: 'تنشاف بطريقة مختلفة', pal: ['#d4ff3a', '#ff5ca8', '#0b0b14'],
    music: { bpm: 124, minor: false },
    draw(c, t, W, H, o, s, D) {
      const words = (o.title + ' ' + o.sub).split(/\s+/).filter(Boolean).slice(0, 10);
      const n = Math.max(1, words.length), fin = 1.8, slot = Math.max(0.35, (D - fin) / n);
      const cols = [o.c1, o.c2, o.bg], cx = W / 2, cy = H / 2;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (t < n * slot) {
        const i = Math.floor(t / slot), lt = (t - i * slot) / slot;
        const now = cols[i % 3], prev = cols[(i + 2) % 3];
        c.fillStyle = prev; c.fillRect(0, 0, W, H);
        const wp = eInOut(prog(lt, 0, 0.3));
        c.fillStyle = now; c.fillRect(W - W * wp, 0, W * wp, H);
        c.save(); c.translate(cx, cy); c.rotate(t * 0.4);
        c.strokeStyle = rgba(ink(now), 0.12); c.lineWidth = 3 * s;
        c.strokeRect(-220 * s, -220 * s, 440 * s, 440 * s); c.restore();
        const sc = 1.7 - 0.7 * eBack(prog(lt, 0.15, 0.5));
        c.save(); c.translate(cx, cy); c.scale(sc, sc);
        c.globalAlpha = prog(lt, 0.15, 0.28); c.fillStyle = ink(now);
        fit(c, words[i], W * 0.8, 170 * s);
        c.fillText(words[i], 0, 0); c.restore(); c.globalAlpha = 1;
        c.font = F(700, 22 * s, LATIN); c.fillStyle = rgba(ink(now), 0.6); c.textAlign = 'left'; c.direction = 'ltr';
        c.fillText(String(i + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0'), 34 * s, H - 40 * s); c.direction = 'rtl';
      } else {
        const ft = t - n * slot;
        c.fillStyle = o.bg; c.fillRect(0, 0, W, H);
        const bh = eOut(prog(ft, 0, 0.5)) * H;
        c.fillStyle = o.c1; c.fillRect(0, 0, 14 * s, bh);
        c.fillStyle = o.c2; c.fillRect(W - 14 * s, H - bh, 14 * s, bh);
        c.font = F(700, 96 * s); const lines = wrap(c, o.title, W * 0.8);
        const lh = 110 * s, y0 = cy - ((lines.length - 1) * lh) / 2 - 30 * s;
        lines.forEach((l, k) => {
          const p = eOut(prog(ft, 0.1 + k * 0.15, 0.6 + k * 0.15));
          c.globalAlpha = p; c.fillStyle = ink(o.bg);
          fit(c, l, W * 0.84, 96 * s); c.fillText(l, cx, y0 + k * lh + (1 - p) * 50 * s);
        });
        const p2 = prog(ft, 0.5, 1); c.globalAlpha = p2; c.fillStyle = o.c1;
        fit(c, o.sub, W * 0.8, 36 * s, 500); c.fillText(o.sub, cx, y0 + lines.length * lh + 10 * s);
        c.globalAlpha = 1;
      }
    },
  });

  // ٣) عنوان نيون
  T.push({
    id: 'neon', name: 'عنوان نيون', cat: 'intro', desc: 'شمس وشبكة بأسلوب الثمانينات',
    title: 'ليلة الإبداع', sub: 'حلقة جديدة كل جمعة', pal: ['#ffd23f', '#ff3fa4', '#12002b'],
    music: { bpm: 96, minor: true },
    draw(c, t, W, H, o, s) {
      const cx = W / 2, hz = H * 0.6;
      const sky = c.createLinearGradient(0, 0, 0, hz);
      sky.addColorStop(0, '#000'); sky.addColorStop(1, o.bg);
      c.fillStyle = sky; c.fillRect(0, 0, W, hz);
      for (let i = 0; i < 40; i++) {
        c.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * 2 + i));
        c.fillStyle = '#fff'; c.fillRect(rnd(i) * W, rnd(i + 40) * hz * 0.8, 2 * s, 2 * s);
      }
      c.globalAlpha = 1;
      const R = Math.min(W, H) * 0.3, sy = hz - R * 0.35 + (1 - eOut(prog(t, 0, 1.6))) * R * 1.3;
      c.save(); c.beginPath(); c.rect(0, 0, W, hz); c.clip();
      const sg = c.createLinearGradient(0, sy - R, 0, sy + R);
      sg.addColorStop(0, o.c1); sg.addColorStop(1, o.c2);
      c.shadowColor = o.c2; c.shadowBlur = 60 * s;
      c.beginPath(); c.arc(cx, sy, R, 0, Math.PI * 2); c.fillStyle = sg; c.fill(); c.shadowBlur = 0;
      c.fillStyle = o.bg;
      for (let k = 0; k < 7; k++) {
        const y = sy + ((k + (t * 0.5) % 1) / 7) * R, h = (2 + k * 2.2) * s;
        if (y > sy) c.fillRect(cx - R, y, R * 2, h);
      }
      c.restore();
      const fl = c.createLinearGradient(0, hz, 0, H);
      fl.addColorStop(0, '#05000f'); fl.addColorStop(1, '#000');
      c.fillStyle = fl; c.fillRect(0, hz, W, H - hz);
      c.strokeStyle = o.c2; c.lineWidth = 2 * s; c.shadowColor = o.c2; c.shadowBlur = 12 * s;
      c.beginPath();
      for (let i = -12; i <= 12; i++) { c.moveTo(cx + i * 20 * s, hz); c.lineTo(cx + i * 160 * s, H); }
      for (let k = 0; k < 12; k++) { const z = (k + (t * 1.4) % 1) / 12, y = hz + (H - hz) * z * z; c.moveTo(0, y); c.lineTo(W, y); }
      c.stroke(); c.shadowBlur = 0;
      const on = t > 0.7 && !(t > 0.95 && t < 1.08) && !(t > 1.25 && t < 1.32) && !(t > 1.5 && t < 1.55);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const ty = H * 0.2;
      fit(c, o.title, W * 0.86, 92 * s);
      if (on) {
        c.shadowColor = o.c2; c.shadowBlur = 34 * s; c.strokeStyle = o.c2; c.lineWidth = 7 * s;
        c.strokeText(o.title, cx, ty); c.shadowBlur = 14 * s; c.fillStyle = '#fff'; c.fillText(o.title, cx, ty);
        c.shadowBlur = 0;
      } else if (t > 0.7) { c.strokeStyle = rgba(o.c2, 0.25); c.lineWidth = 3 * s; c.strokeText(o.title, cx, ty); }
      const ps = prog(t, 1.7, 2.4);
      c.globalAlpha = ps; c.fillStyle = o.c1; c.shadowColor = o.c1; c.shadowBlur = 16 * s;
      fit(c, o.sub, W * 0.8, 34 * s, 500); c.fillText(o.sub, cx, ty + 84 * s);
      c.shadowBlur = 0; c.globalAlpha = 1;
    },
  });

  // ٤) قلتش
  T.push({
    id: 'glitch', name: 'قلتش', cat: 'intro', desc: 'تشويش رقمي سريع للألعاب',
    title: 'جاهز للعب؟', sub: 'بث مباشر الليلة ٩ مساءً', pal: ['#00f0ff', '#ff2d55', '#050508'],
    music: { bpm: 140, minor: true, hit: 0.3 },
    draw(c, t, W, H, o, s) {
      const cx = W / 2, cy = H / 2 - 30 * s, f = Math.floor(t * 15);
      c.fillStyle = o.bg; c.fillRect(0, 0, W, H);
      c.strokeStyle = rgba(o.c1, 0.07); c.lineWidth = 1 * s; c.beginPath();
      for (let x = 0; x < W; x += 48 * s) { c.moveTo(x, 0); c.lineTo(x, H); }
      for (let y = 0; y < H; y += 48 * s) { c.moveTo(0, y); c.lineTo(W, y); }
      c.stroke();
      const strong = t < 1.6 || rnd(f * 3.1) > 0.86;
      const g = t < 0.3 ? 0 : strong ? 0.6 + rnd(f) * 0.8 : 0.08;
      if (t > 0.3) {
        c.textAlign = 'center'; c.textBaseline = 'middle';
        fit(c, o.title, W * 0.84, 110 * s);
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = o.c1; c.fillText(o.title, cx - g * 14 * s, cy);
        c.fillStyle = o.c2; c.fillText(o.title, cx + g * 14 * s, cy + g * 4 * s);
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = '#fff'; c.globalAlpha = strong ? 0.8 : 1; c.fillText(o.title, cx, cy); c.globalAlpha = 1;
        if (strong) {
          for (let k = 0; k < 6; k++) {
            if (rnd(f * 7 + k) < 0.45) continue;
            const y = cy - 90 * s + rnd(f + k * 3) * 180 * s, h = (6 + rnd(f * 2 + k) * 26) * s, dx = (rnd(f + k) - 0.5) * 80 * s;
            c.drawImage(c.canvas, 0, y, W, h, dx, y, W, h);
          }
          c.fillStyle = rgba(rnd(f) > 0.5 ? o.c1 : o.c2, 0.5);
          c.fillRect(rnd(f + 1) * W, rnd(f + 2) * H, (40 + rnd(f + 3) * 160) * s, (3 + rnd(f + 4) * 10) * s);
        }
      }
      const ps = prog(t, 1.7, 2.3);
      if (ps > 0) {
        c.font = F(600, 32 * s); const tw = Math.min(W * 0.85, c.measureText(o.sub).width + 50 * s);
        const bw = tw * eOut(ps);
        c.fillStyle = o.c1; c.fillRect(cx - bw / 2, cy + 100 * s, bw, 60 * s);
        c.save(); c.beginPath(); c.rect(cx - bw / 2, cy + 100 * s, bw, 60 * s); c.clip();
        c.fillStyle = '#050508'; fit(c, o.sub, tw - 40 * s, 32 * s, 600); c.textAlign = 'center';
        c.fillText(o.sub, cx, cy + 131 * s); c.restore();
      }
      c.fillStyle = 'rgba(0,0,0,.22)';
      for (let y = 0; y < H; y += 4 * s) c.fillRect(0, y, W, 1.5 * s);
      c.textAlign = 'left'; c.direction = 'ltr'; c.font = F(700, 20 * s, LATIN);
      if (Math.floor(t * 2) % 2 === 0) { c.fillStyle = o.c2; c.beginPath(); c.arc(42 * s, 44 * s, 8 * s, 0, 7); c.fill(); }
      c.fillStyle = '#fff'; c.fillText('REC', 58 * s, 45 * s);
      c.textAlign = 'right'; c.fillStyle = rgba('#ffffff', 0.7);
      c.fillText('00:' + String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor((t % 1) * 30)).padStart(2, '0'), W - 34 * s, 45 * s);
    },
  });

  // ٥) عد تنازلي
  T.push({
    id: 'countdown', name: 'عد تنازلي', cat: 'event', desc: '٣، ٢، ١ ثم مفاجأة',
    title: 'الإطلاق الكبير', sub: 'شي جديد ينتظرك', pal: ['#7cf0b4', '#8b6cff', '#0a0a18'],
    music: { bpm: 100, minor: false, hit: 2.7 },
    draw(c, t, W, H, o, s) {
      const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.3;
      c.fillStyle = o.bg; c.fillRect(0, 0, W, H);
      c.save(); c.translate(cx, cy); c.rotate(t * 0.25);
      c.fillStyle = rgba(o.c2, 0.08);
      for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(-70 * s, -Math.max(W, H)); c.lineTo(70 * s, -Math.max(W, H)); c.fill(); }
      c.restore();
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (t < 2.7) {
        const i = Math.floor(t / 0.9), lt = (t - i * 0.9) / 0.9, n = ['٣', '٢', '١'][i];
        c.lineWidth = 14 * s; c.strokeStyle = rgba(o.c1, 0.15);
        c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = o.c1; c.lineCap = 'round';
        c.beginPath(); c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + lt * Math.PI * 2); c.stroke(); c.lineCap = 'butt';
        const sc = 1.5 - 0.5 * eBack(prog(lt, 0, 0.4));
        c.save(); c.translate(cx, cy); c.scale(sc, sc); c.globalAlpha = 1 - prog(lt, 0.75, 1);
        c.fillStyle = ink(o.bg); c.font = F(700, R * 1.1); c.fillText(n, 0, R * 0.08); c.restore(); c.globalAlpha = 1;
      } else {
        const ft = t - 2.7;
        const fl = 1 - prog(ft, 0, 0.35);
        if (fl > 0) { c.fillStyle = rgba('#ffffff', fl * 0.8); c.fillRect(0, 0, W, H); }
        confetti(c, ft, cx, cy, s, [o.c1, o.c2, '#ffffff', '#ff5ca8']);
        const sc = eBack(prog(ft, 0.1, 0.7));
        c.save(); c.translate(cx, cy - 30 * s); c.scale(sc, sc);
        c.fillStyle = ink(o.bg); c.shadowColor = rgba(o.c2, 0.8); c.shadowBlur = 30 * s;
        fit(c, o.title, W * 0.86, 92 * s); c.fillText(o.title, 0, 0); c.restore(); c.shadowBlur = 0;
        const ps = prog(ft, 0.6, 1.1); c.globalAlpha = ps; c.fillStyle = o.c1;
        fit(c, o.sub, W * 0.8, 36 * s, 500); c.fillText(o.sub, cx, cy + 60 * s + (1 - eOut(ps)) * 20 * s); c.globalAlpha = 1;
      }
    },
  });

  // ٦) إعلان منتج
  T.push({
    id: 'promo', name: 'إعلان منتج', cat: 'ads', desc: 'حط صورة منتجك وسعره',
    title: 'حذاء السرعة', sub: 'خصم ٥٠٪ — اطلب الحين', pal: ['#d4ff3a', '#8b6cff', '#101018'], img: true, imgLabel: 'صورة المنتج',
    defImg: '/img/sneaker.png', music: { bpm: 118, minor: false },
    draw(c, t, W, H, o, s) {
      const cx = W / 2, cy = H * 0.5;
      c.fillStyle = o.bg; c.fillRect(0, 0, W, H);
      const bs = eBack(prog(t, 0, 0.8));
      c.fillStyle = rgba(o.c1, 0.9); c.beginPath(); c.arc(cx, cy, 250 * s * bs, 0, Math.PI * 2); c.fill();
      c.save(); c.translate(cx, cy); c.rotate(t * 0.4); c.setLineDash([14 * s, 16 * s]);
      c.strokeStyle = o.c2; c.lineWidth = 4 * s; c.beginPath(); c.arc(0, 0, 300 * s * bs, 0, Math.PI * 2); c.stroke(); c.restore();
      c.setLineDash([]);
      const ip = eOut(prog(t, 0.3, 1.1));
      for (let i = 0; i < 6; i++) {
        const y = cy - 120 * s + i * 48 * s, len = (1 - ip) * W * 0.8 * (0.5 + rnd(i));
        if (len > 2) { c.fillStyle = rgba(i % 2 ? o.c2 : '#ffffff', 0.6); c.fillRect(W - len - (1 - ip) * 60 * s, y, len, 4 * s); }
      }
      const ix = cx + (1 - ip) * W, iy = cy + Math.sin(t * 2.2) * 12 * s;
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath();
      c.ellipse(cx, cy + 230 * s, 170 * s * ip, 18 * s, 0, 0, Math.PI * 2); c.fill();
      c.save(); c.translate(ix, iy); c.rotate(-0.12 + Math.sin(t * 1.5) * 0.03); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 40 * s;
      if (o.img) contain(c, o.img, 0, 0, 440 * s, 440 * s);
      else { c.fillStyle = o.c2; c.fillRect(-150 * s, -150 * s, 300 * s, 300 * s); }
      c.restore(); c.shadowBlur = 0;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const pt = eOut(prog(t, 0.8, 1.4));
      c.globalAlpha = pt; c.fillStyle = ink(o.bg);
      fit(c, o.title, W * 0.86, 84 * s); c.fillText(o.title, cx - (1 - pt) * 80 * s, H * 0.14);
      c.globalAlpha = 1;
      const pb = eBack(prog(t, 1.4, 2));
      if (pb > 0) {
        c.save(); c.translate(cx, H * 0.84); c.scale(pb, pb);
        c.font = F(700, 34 * s); const tw = Math.min(W * 0.86, c.measureText(o.sub).width + 60 * s);
        c.fillStyle = o.c2; c.beginPath(); c.roundRect(-tw / 2, -36 * s, tw, 72 * s, 36 * s); c.fill();
        c.fillStyle = ink(o.c2); fit(c, o.sub, tw - 50 * s, 34 * s); c.fillText(o.sub, 0, 2 * s); c.restore();
      }
      const ps = eBack(prog(t, 1.9, 2.4));
      if (ps > 0) {
        const bx = W - 110 * s, by = H * 0.28;
        c.save(); c.translate(bx, by); c.rotate(t * 0.6); c.scale(ps, ps); c.fillStyle = '#ff5ca8'; c.beginPath();
        for (let i = 0; i < 24; i++) { const r = i % 2 ? 62 * s : 76 * s, a = (i / 24) * Math.PI * 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        c.fill(); c.rotate(-t * 0.6 - 0.2); c.fillStyle = '#fff'; c.font = F(700, 30 * s); c.fillText('جديد', 0, 2 * s); c.restore();
      }
    },
  });

  // ٧) اقتباس
  T.push({
    id: 'quote', name: 'اقتباس', cat: 'social', desc: 'خلفية متدرجة ونص يطلع سطر سطر',
    title: 'كل مشروع كبير بدأ بفكرة صغيرة', sub: 'PCF', pal: ['#8b6cff', '#ff5ca8', '#0d0618'],
    music: { bpm: 84, minor: false },
    draw(c, t, W, H, o, s) {
      const cx = W / 2, cy = H / 2;
      c.fillStyle = o.bg; c.fillRect(0, 0, W, H);
      const b1x = cx + Math.cos(t * 0.6) * W * 0.3, b1y = cy + Math.sin(t * 0.5) * H * 0.25;
      const b2x = cx - Math.cos(t * 0.4) * W * 0.3, b2y = cy - Math.sin(t * 0.7) * H * 0.25, M = Math.max(W, H);
      for (const [x, y, col] of [[b1x, b1y, o.c1], [b2x, b2y, o.c2]]) {
        const g = c.createRadialGradient(x, y, 0, x, y, M * 0.55);
        g.addColorStop(0, rgba(col, 0.75)); g.addColorStop(1, rgba(col, 0));
        c.fillStyle = g; c.fillRect(0, 0, W, H);
      }
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 0, W, H);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      const qs = eBack(prog(t, 0.1, 0.7));
      c.save(); c.translate(cx, cy - 230 * s); c.scale(qs, qs); c.fillStyle = 'rgba(255,255,255,.9)';
      c.font = F(700, 220 * s, LATIN); c.fillText('”', 0, 60 * s); c.restore();
      c.font = F(600, 64 * s); const lines = wrap(c, o.title, W * 0.8).slice(0, 5);
      const lh = 86 * s, y0 = cy - ((lines.length - 1) * lh) / 2;
      lines.forEach((l, k) => {
        const p = eOut(prog(t, 0.6 + k * 0.35, 1.2 + k * 0.35));
        c.globalAlpha = p; c.fillStyle = '#fff'; fit(c, l, W * 0.84, 64 * s, 600);
        c.fillText(l, cx, y0 + k * lh + (1 - p) * 30 * s);
      });
      const pa = prog(t, 0.9 + lines.length * 0.35, 1.5 + lines.length * 0.35);
      c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,.85)';
      const lw = eOut(pa) * 60 * s, ay = y0 + lines.length * lh + 30 * s;
      c.fillRect(cx - lw / 2, ay, lw, 3 * s);
      c.globalAlpha = pa; fit(c, o.sub, W * 0.7, 30 * s, 400); c.fillText(o.sub, cx, ay + 44 * s); c.globalAlpha = 1;
    },
  });

  // ٨) شريط اسم
  T.push({
    id: 'lower', name: 'شريط اسم', cat: 'youtube', desc: 'اسمك ولقبك فوق الفيديو',
    title: 'مصمم PCF', sub: 'صانع محتوى · موشن جرافيك', pal: ['#d4ff3a', '#8b6cff', '#0b0b12'], img: true, imgLabel: 'الخلفية',
    defImg: '/img/neon-city.png', music: { bpm: 110, minor: true },
    draw(c, t, W, H, o, s, D) {
      if (o.img) cover(c, o.img, 0, 0, W, H, 1.04 + t * 0.012);
      else { const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, o.bg); g.addColorStop(1, o.c2); c.fillStyle = g; c.fillRect(0, 0, W, H); }
      const sh = c.createLinearGradient(0, H * 0.45, 0, H); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.75)');
      c.fillStyle = sh; c.fillRect(0, 0, W, H);
      const out = eInOut(prog(t, D - 1.4, D - 0.7)), k = (x) => x * (1 - out);
      const xr = W - 40 * s, y = H * (W > H ? 0.7 : 0.74);
      c.font = F(700, 46 * s); const tw = Math.min(W - 120 * s, c.measureText(o.title).width + 60 * s);
      c.font = F(500, 26 * s); const sw = Math.min(W - 120 * s, c.measureText(o.sub).width + 44 * s);
      const pa = k(eOut(prog(t, 0.3, 0.7)));
      c.fillStyle = o.c1; c.fillRect(xr - 14 * s, y + 41 * s - 82 * s * pa, 14 * s, 82 * s * pa + 50 * s * k(eOut(prog(t, 0.8, 1.3))));
      const pm = k(eOut(prog(t, 0.5, 1.1))), mw = tw * pm;
      c.fillStyle = '#fff'; c.fillRect(xr - 22 * s - mw, y, mw, 82 * s);
      c.save(); c.beginPath(); c.rect(xr - 22 * s - mw, y, mw, 82 * s); c.clip();
      c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = '#0a0a12';
      fit(c, o.title, tw - 50 * s, 46 * s); c.fillText(o.title, xr - 50 * s + (1 - pm) * 60 * s, y + 43 * s); c.restore();
      const ps = k(eOut(prog(t, 0.8, 1.3))), ssw = sw * ps;
      c.fillStyle = o.c2; c.fillRect(xr - 22 * s - ssw, y + 82 * s, ssw, 50 * s);
      c.save(); c.beginPath(); c.rect(xr - 22 * s - ssw, y + 82 * s, ssw, 50 * s); c.clip();
      c.textAlign = 'right'; c.fillStyle = ink(o.c2); fit(c, o.sub, sw - 34 * s, 26 * s, 500);
      c.fillText(o.sub, xr - 40 * s, y + 108 * s); c.restore();
      const pl = eBack(prog(t, 0.2, 0.7)) * (1 - out);
      if (pl > 0) {
        drawMark(c, 70 * s, 70 * s, 64 * s * pl, o.c1, o.c2);
        c.globalAlpha = pl; c.direction = 'ltr'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = F(700, 20 * s, LATIN);
        c.fillStyle = '#fff'; c.fillText('PCF', 112 * s, 70 * s); c.globalAlpha = 1;
      }
    },
  });

  // ---------- الرسم الأساسي لأي قالب ----------
  function render(ctx, tpl, t, W, H, o) {
    const s = Math.min(W, H) / 720, D = o.D || 8;
    ctx.save();
    ctx.direction = 'rtl';
    ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over';
    tpl.draw(ctx, t, W, H, o, s, D);
    ctx.restore();
    const f = prog(t, D - 0.45, D);
    if (f > 0) { ctx.fillStyle = rgba(o.bg, f); ctx.fillRect(0, 0, W, H); }
  }

  // ---------- الموسيقى (نصنعها بالكود، بدون ملفات) ----------
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  let NOISE = null;
  function noise(actx) {
    if (NOISE && NOISE.sampleRate === actx.sampleRate) return NOISE;
    NOISE = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const d = NOISE.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return NOISE;
  }
  function music(actx, out, D, when, mood = {}) {
    const master = actx.createGain();
    master.connect(out);
    master.gain.setValueAtTime(0.0001, when);
    master.gain.exponentialRampToValueAtTime(0.7, when + 0.25);
    master.gain.setValueAtTime(0.7, when + Math.max(0.3, D - 0.8));
    master.gain.linearRampToValueAtTime(0.0001, when + D);
    const nb = noise(actx), beat = 60 / (mood.bpm || 110);
    const roots = mood.minor ? [45, 41, 48, 43] : [48, 43, 45, 41];
    const arp = mood.minor ? [0, 3, 7, 12] : [0, 4, 7, 12];
    const env = (node, at, peak, dec) => { node.gain.setValueAtTime(0.0001, at); node.gain.exponentialRampToValueAtTime(peak, at + 0.008); node.gain.exponentialRampToValueAtTime(0.0001, at + dec); };
    const tone = (type, f, at, dur, peak, filt) => {
      const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.value = f;
      let n = o; if (filt) { const fl = actx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filt; o.connect(fl); n = fl; }
      n.connect(g); g.connect(master); env(g, at, peak, dur); o.start(at); o.stop(at + dur + 0.05);
    };
    const hiss = (at, dur, peak, type, freq) => {
      const src = actx.createBufferSource(), fl = actx.createBiquadFilter(), g = actx.createGain();
      src.buffer = nb; fl.type = type; fl.frequency.value = freq; src.connect(fl); fl.connect(g); g.connect(master);
      env(g, at, peak, dur); src.start(at, Math.random() * 0.5, dur + 0.05);
      return fl;
    };
    const kick = (at) => {
      const o = actx.createOscillator(), g = actx.createGain(); o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.14);
      o.connect(g); g.connect(master); env(g, at, 0.9, 0.32); o.start(at); o.stop(at + 0.4);
    };
    // صوت "ووش" بالبداية
    const w = hiss(when, 0.9, 0.25, 'bandpass', 500); w.frequency.setValueAtTime(400, when); w.frequency.exponentialRampToValueAtTime(5000, when + 0.8);
    if (mood.hit != null && mood.hit < D) { const at = when + mood.hit; tone('sine', 55, at, 0.9, 0.8); hiss(at, 0.4, 0.35, 'lowpass', 1800); }
    for (let b = 0; b * beat < D - 0.2; b++) {
      const at = when + b * beat, root = roots[Math.floor(b / 4) % 4];
      kick(at);
      if (b % 2 === 1) hiss(at, 0.16, 0.3, 'bandpass', 1600);
      hiss(at + beat / 2, 0.05, 0.12, 'highpass', 7000);
      tone('sawtooth', midi(root), at, beat * 0.45, 0.16, 700);
      tone('sawtooth', midi(root), at + beat / 2, beat * 0.4, 0.12, 700);
      for (let q = 0; q < 2; q++) tone('triangle', midi(root + 24 + arp[(b * 2 + q) % 4]), at + (q * beat) / 2, beat * 0.4, 0.05);
    }
    return master;
  }

  window.PCFMotion = { templates: T, render, music, drawMark, rgba };
})();
