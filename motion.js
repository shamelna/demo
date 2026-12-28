/* Kaizen Academy — motion layer (vanilla, no libraries)
   In the spirit of altaasisalqurani.waei.qa: a canvas-painted opening motif,
   scroll-driven stroke calligraphy, and reveal fades.

   KA translation:
   - the arch becomes THE ASCENT: nested upward arrows (the kaizen mark is an
     arrow over rising bars) painted dark → gold → cream on a 2D canvas;
     it opens on load and you scroll-walk through it.
   - the calligraphy reveal becomes 改善 (kaizen) drawn stroke by stroke in
     brush order — stroke data: KanjiVG (CC BY-SA 3.0, kanjivg.tagaini.net).
*/
(function () {
  'use strict';
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ════════ 1. THE ASCENT — canvas arrow-gate hero ════════ */
  const LAYERS = 7;
  // outermost → innermost: charcoal into gold into cream
  const TONES = [
    [13, 13, 13],
    [24, 21, 14],
    [40, 33, 16],
    [66, 52, 20],
    [107, 82, 28],
    [176, 136, 48],
    [255, 213, 89],
  ];
  const WIDTHS = [0.86, 0.74, 0.63, 0.52, 0.42, 0.33, 0.25];
  const STAGGER = 0.09;

  function createGate(canvas, host) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;

    // one arrow layer: apex-centred upward arrow, gradient-lit from its base
    function arrow(half, cx, cy, toneIdx, grow) {
      const apexY = cy - half * 1.15;
      const shoulderY = cy - half * 0.15;
      const neck = half * 0.5;
      const baseY = cy + half * 1.05;
      const t = TONES[toneIdx];

      // radial light from inside the arrow head — same trick as the arch
      const g = ctx.createRadialGradient(cx, apexY + half * 0.4, half * 0.05, cx, cy, half * 2.4);
      const light = t.map((c) => Math.min(255, Math.round(c * 1.16 + 8)));
      g.addColorStop(0, `rgb(${light.join(',')})`);
      g.addColorStop(0.55, `rgb(${t.join(',')})`);
      g.addColorStop(1, `rgb(${t.map((c) => Math.round(c * 0.8)).join(',')})`);
      ctx.fillStyle = g;

      ctx.beginPath();
      ctx.moveTo(cx, apexY);
      ctx.lineTo(cx + half, shoulderY);
      ctx.lineTo(cx + neck, shoulderY);
      ctx.lineTo(cx + neck, baseY);
      ctx.lineTo(cx - neck, baseY);
      ctx.lineTo(cx - neck, shoulderY);
      ctx.lineTo(cx - half, shoulderY);
      ctx.closePath();
      ctx.fill();
    }

    function draw(opened, walk, hand) {
      const w = canvas.width, h = canvas.height;
      ctx.fillStyle = '#0d0d0d';
      ctx.fillRect(0, 0, w, h);

      const m = Math.min(w, h);
      const cx = w / 2 + hand.x * m * 0.03;
      const cy = h * 0.56 + hand.y * m * 0.03;

      for (let i = 0; i < LAYERS; i++) {
        // per-layer open stagger, same shape as the reference's ease
        const p = clamp((opened - i * STAGGER) / (1 - STAGGER * (LAYERS - 1)));
        const ease = 1 - Math.pow(1 - p, 3);
        // walking through: inner layers grow faster (you pass through them)
        const grow = Math.pow(5.2, walk * (1 + 0.075 * (LAYERS - 1 - i)));
        
        const half = WIDTHS[i] * ease * grow * m * 0.62;
        if (half <= 0.5) continue;
        // once a layer fills the frame, skip it (we're inside it)
        const reach = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 2;
        if (half * 2.4 > reach && i < LAYERS - 1) {
          // being inside layer i means standing on layer i+1's surface —
          // fill toward the next tone first, then pull toward the final gold
          // the deeper we go, so the walk always reads as walking into light
          const over = clamp(((half * 2.4 - reach) / reach) * 2.2);
          const a = TONES[i], b = TONES[i + 1], g = TONES[LAYERS - 1];
          const m = a.map((c, k) => {
            const n = c + (b[k] - c) * Math.min(1, over * 2);
            return Math.round(n + (g[k] - n) * over * 0.55);
          });
          ctx.fillStyle = `rgb(${m.join(',')})`;
          ctx.fillRect(0, 0, w, h);
          continue;
        }
        arrow(half, cx, cy, i, grow);
      }
    }
    return { draw };
  }

  function mountGate(root) {
    const canvas = root.querySelector('canvas[data-ascent]');
    const words = root.querySelector('[data-ascent-words]');
    const hint = root.querySelector('.ascent-hint');
    if (!canvas) return;
    const gate = createGate(canvas, root);
    if (!gate) return;

    // backdrop mode: canvas lives inside a normal-height section and scrolls
    // away with it — walk is measured over the section's own height instead
    // of a pinned runway.
    const backdrop = root.hasAttribute('data-ascent-backdrop');

    let opened = 0, walk = 0, walkTo = 0;
    let hand = { x: 0, y: 0, tx: 0, ty: 0 };
    let start = 0, raf = 0, last = 0, active = false;
    let range = 1;

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      range = backdrop
        ? Math.max(1, root.offsetHeight)
        : Math.max(1, root.offsetHeight - window.innerHeight);
    };

    function frame(t) {
      raf = 0;
      const dt = last ? t - last : 100;
      last = t;
      if (!start) start = t;
      // opening animation on first view
      const openTo = REDUCED ? 1 : clamp((t - start) / 1600);
      opened += (openTo - opened) * (1 - Math.exp(-dt / 60));
      // walk toward scroll target (critically damped-ish, like the reference)
      walkTo = clamp(window.scrollY / range);
      walk += (walkTo - walk) * (1 - Math.exp(-Math.min(64, dt) / 48));
      hand.x += (hand.tx - hand.x) * 0.09;
      hand.y += (hand.ty - hand.y) * 0.09;
      gate.draw(opened, walk, hand);
      // overlay words fade + zoom as you walk in
      if (words) {
        const o = clamp(1 - walk * 3.1);
        words.style.opacity = o === 1 ? '' : o.toFixed(3);
        words.style.transform = walk === 0 ? '' : `scale(${(1 + walk * 0.85).toFixed(4)})`;
        words.style.visibility = o === 0 ? 'hidden' : '';
      }
      if (hint) hint.style.opacity = clamp(1 - walk * 5).toFixed(3);
      if (active) raf = requestAnimationFrame(frame);
      else last = 0;
    }
    const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); };

    new IntersectionObserver((e) => {
      active = e[e.length - 1].isIntersecting;
      if (active) kick();
    }).observe(root);
    new ResizeObserver(() => { fit(); kick(); }).observe(canvas);
    window.addEventListener('scroll', () => { if (active) kick(); }, { passive: true });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !active) return;
      hand.tx = e.clientX / window.innerWidth - 0.5;
      hand.ty = 0.5 - e.clientY / window.innerHeight;
    }, { passive: true });
    fit(); kick();
  }

  /* ════════ 2. 改善 — stroke-by-stroke kanji reveal ════════ */
  function mountKanji(fig) {
    const strokes = [...fig.querySelectorAll('path[data-stroke]')];
    if (!strokes.length) return;
    strokes.forEach((p) => {
      const len = p.getTotalLength();
      p.style.strokeDasharray = String(len);
      p.style.strokeDashoffset = String(len);
      p.dataset.len = String(len);
    });
    if (REDUCED) {
      strokes.forEach((p) => (p.style.strokeDashoffset = '0'));
      fig.dataset.done = '';
      return;
    }
    let top = 0, span = 1, raf = 0, visible = false, cur = -1;
    const BRUSH = 0.88; // fraction of span used for drawing
    const seq = strokes.map((p, i) => ({
      p, len: +p.dataset.len,
      from: i / strokes.length * BRUSH,
      span: BRUSH / strokes.length,
    }));

    function step() {
      raf = 0;
      const p = clamp((window.scrollY - top) / span);
      if (Math.abs(p - cur) < 0.0008) return;
      cur = p;
      let drawn = 0;
      for (const s of seq) {
        const local = clamp((p - s.from) / s.span);
        s.p.style.strokeDashoffset = (s.len * (1 - local)).toFixed(2);
        drawn += local;
      }
      // once every stroke lands, the mark "inks" — deeper stroke + glow
      fig.classList.toggle('is-inked', drawn >= seq.length - 0.02);
    }
    const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(step); };
    const measure = () => {
      const r = fig.getBoundingClientRect();
      top = r.top + window.scrollY - window.innerHeight * 0.72;
      span = Math.max(1, fig.offsetHeight + window.innerHeight * 0.45);
      kick();
    };
    new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) kick(); })
      .observe(fig);
    window.addEventListener('scroll', () => { if (visible) kick(); }, { passive: true });
    new ResizeObserver(measure).observe(fig);
    measure();
  }

  /* ════════ 3. Scroll reveals + header tone ════════ */
  function mountReveals(scope) {
    const els = [...scope.querySelectorAll('[data-reveal]')];
    if (REDUCED) { els.forEach((e) => (e.dataset.reveal = 'shown')); return; }
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        if (e.isIntersecting || e.boundingClientRect.bottom < 0) {
          e.target.dataset.reveal = 'shown';
          io.unobserve(e.target);
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    els.forEach((e) => {
      if (e.getBoundingClientRect().top > window.innerHeight * 0.92) {
        e.dataset.reveal = 'hidden';
        io.observe(e);
      } else e.dataset.reveal = 'shown';
    });
  }

  /* ════════ 4. Header hides on scroll down, returns on up ════════ */
  function mountHeaderHide() {
    let prev = window.scrollY, raf = 0;
    const tick = () => {
      raf = 0;
      const bar = document.querySelector('.ka-header');
      if (!bar) return;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const clamped = Math.min(y, max);
      if ((clamped > prev + 6 && y > 120) || clamped <= 0) {
        bar.toggleAttribute('data-away', clamped > prev + 6 && y > 120);
        prev = clamped;
      } else if (clamped < prev - 4) {
        bar.removeAttribute('data-away');
        prev = clamped;
      }
    };
    window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  }

  /* ─── boot ─── */
  function boot() {
    document.querySelectorAll('[data-ascent-root]').forEach(mountGate);
    document.querySelectorAll('[data-kanji]').forEach(mountKanji);
    mountReveals(document);
    mountHeaderHide();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
