/* Arkidec · reconocimiento de cifras escritas a mano (sin conexión)
   Reconocedor de nubes de puntos ($P, Vatavu, Anthony y Wobbrock, 2012)
   con plantillas de las cifras 0-9 y aprendizaje de la letra de cada técnico. */
(function (root) {
  'use strict';
  const N = 32;
  const LS_INK = 'arkidec-tdo-ink-v1';
  const MAX_PROPIAS = 6; // plantillas aprendidas por cifra

  // ---------- geometría ----------
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function pathLen(pts) { let d = 0; for (let k = 1; k < pts.length; k++) if (pts[k][2] === pts[k - 1][2]) d += dist(pts[k - 1], pts[k]); return d; }
  function resample(pts, n) {
    const I = pathLen(pts) / (n - 1); let D = 0; const out = [pts[0].slice()];
    const p = pts.map((q) => q.slice());
    for (let k = 1; k < p.length; k++) {
      if (p[k][2] !== p[k - 1][2]) continue;
      const d = dist(p[k - 1], p[k]);
      if (I > 0 && D + d >= I) {
        const t = (I - D) / d;
        const q = [p[k - 1][0] + t * (p[k][0] - p[k - 1][0]), p[k - 1][1] + t * (p[k][1] - p[k - 1][1]), p[k][2]];
        out.push(q); p.splice(k, 0, q); D = 0;
      } else D += d;
    }
    while (out.length < n) out.push(p[p.length - 1].slice());
    return out.slice(0, n);
  }
  function normalize(strokes) {
    const pts = [];
    strokes.forEach((s, id) => s.forEach((q) => pts.push([q[0], q[1], id])));
    if (pts.length === 1) pts.push([pts[0][0] + 0.01, pts[0][1], 0]);
    let r = resample(pts, N);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    r.forEach((q) => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
    const s = Math.max(x1 - x0, y1 - y0) || 1;
    r = r.map((q) => [(q[0] - x0) / s, (q[1] - y0) / s]);
    const cx = r.reduce((a, q) => a + q[0], 0) / N, cy = r.reduce((a, q) => a + q[1], 0) / N;
    return r.map((q) => [q[0] - cx, q[1] - cy]);
  }
  function cloudDist(a, b, start) {
    const matched = new Array(N).fill(false); let sum = 0, i = start;
    do {
      let min = Infinity, idx = -1;
      for (let j = 0; j < N; j++) if (!matched[j]) { const d = dist(a[i], b[j]); if (d < min) { min = d; idx = j; } }
      matched[idx] = true;
      sum += (1 - ((i - start + N) % N) / N) * min;
      i = (i + 1) % N;
    } while (i !== start);
    return sum;
  }
  function greedy(a, b) {
    const step = Math.floor(Math.sqrt(N)); let min = Infinity;
    for (let i = 0; i < N; i += step) min = Math.min(min, cloudDist(a, b, i), cloudDist(b, a, i));
    return min;
  }

  // ---------- plantillas base (x a la derecha, y hacia abajo, alto 1) ----------
  const L = (a, b, n = 8) => Array.from({ length: n + 1 }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  const A = (cx, cy, rx, ry, a0, a1, n = 16) => Array.from({ length: n + 1 }, (_, k) => { const t = (a0 + (a1 - a0) * k / n) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
  const P = (...parts) => parts.reduce((acc, p) => acc.concat(acc.length ? p.slice(1) : p), []);
  const pl = (...pts) => P(...pts.slice(1).map((q, k) => L(pts[k], q, 6)));
  const BASE = {
    0: [[A(0.3, 0.5, 0.28, 0.5, -90, 270, 24)], [A(0.3, 0.5, 0.28, 0.5, -90, -450, 24)], [A(0.3, 0.5, 0.3, 0.5, -110, 260, 24)]],
    1: [[L([0.3, 0], [0.3, 1])], [pl([0.08, 0.28], [0.36, 0], [0.36, 1])], [pl([0.08, 0.28], [0.36, 0], [0.36, 1]), L([0.08, 1], [0.62, 1])], [L([0.4, 0], [0.25, 1])]],
    2: [[P(A(0.3, 0.27, 0.27, 0.27, 200, 380), L([0.57, 0.36], [0.02, 1]), L([0.02, 1], [0.62, 1]))],
        [P(A(0.3, 0.3, 0.28, 0.3, 190, 360), pl([0.58, 0.3], [0.3, 0.65], [0.02, 1], [0.62, 1]))]],
    3: [[P(A(0.28, 0.25, 0.27, 0.25, 210, 450), A(0.28, 0.75, 0.3, 0.25, 270, 510))],
        [P(pl([0.05, 0], [0.55, 0], [0.22, 0.42]), A(0.28, 0.72, 0.3, 0.28, 250, 510))],
        [P(A(0.28, 0.25, 0.25, 0.25, 200, 440), L([0.28, 0.5], [0.15, 0.5], 3).reverse(), A(0.28, 0.75, 0.3, 0.25, 270, 520))]],
    4: [[pl([0.45, 0], [0, 0.66], [0.62, 0.66]), L([0.46, 0.3], [0.46, 1])],
        [pl([0.08, 0], [0.04, 0.6], [0.62, 0.6]), L([0.46, 0], [0.46, 1])],
        [pl([0.45, 0], [0, 0.66], [0.62, 0.66]), L([0.46, 0], [0.46, 1])],
        [pl([0.08, 0], [0.04, 0.6], [0.6, 0.6], [0.5, 0], [0.5, 1])]],
    5: [[P(pl([0.58, 0], [0.1, 0], [0.07, 0.46]), A(0.3, 0.7, 0.28, 0.3, 225, 515))],
        [P(L([0.1, 0], [0.07, 0.46]), A(0.3, 0.7, 0.28, 0.3, 225, 515)), L([0.1, 0], [0.6, 0])],
        [P(L([0.12, 0], [0.08, 0.5], 4), A(0.3, 0.72, 0.28, 0.28, 230, 510)), L([0.12, 0.01], [0.58, 0])]],
    6: [[P(pl([0.52, 0], [0.22, 0.22], [0.06, 0.52], [0.05, 0.75]), A(0.3, 0.75, 0.25, 0.25, 180, -180))],
        [P(A(0.62, 0.62, 0.57, 0.62, 250, 180), A(0.3, 0.74, 0.25, 0.26, 180, -180))]],
    7: [[pl([0.02, 0], [0.6, 0], [0.2, 1])], [pl([0.02, 0], [0.6, 0], [0.22, 1]), L([0.12, 0.5], [0.55, 0.5])], [pl([0.02, 0.15], [0.02, 0], [0.6, 0], [0.3, 1])]],
    8: [[P(A(0.3, 0.25, 0.22, 0.25, -20, -270), A(0.3, 0.75, 0.28, 0.25, 270, 630), L([0.3, 0.5], [0.5, 0.17]))],
        [A(0.3, 0.25, 0.22, 0.25, 0, 360), A(0.3, 0.75, 0.28, 0.25, 0, 360)],
        [P(A(0.3, 0.25, 0.22, 0.25, 200, -90), A(0.3, 0.75, 0.28, 0.25, 270, -90), L([0.3, 0.5], [0.1, 0.17]))]],
    9: [[P(A(0.3, 0.27, 0.27, 0.27, 0, -360), L([0.57, 0.27], [0.5, 1]))],
        [P(A(0.3, 0.27, 0.27, 0.27, 0, 360), L([0.57, 0.27], [0.52, 1]))],
        [P(A(0.3, 0.27, 0.27, 0.27, 10, -350), A(0.1, 0.27, 0.47, 0.73, 0, 70))]]
  };
  const tpl = [];
  Object.keys(BASE).forEach((ch) => BASE[ch].forEach((strokes) => tpl.push({ ch, pts: normalize(strokes), base: true })));
  function loadPropias() {
    try { const d = JSON.parse(localStorage.getItem(LS_INK) || '{}'); Object.keys(d).forEach((ch) => (d[ch] || []).forEach((pts) => tpl.push({ ch, pts }))); } catch (e) { /* sin almacenamiento */ }
  }
  function savePropias() {
    const d = {}; tpl.filter((t) => !t.base).forEach((t) => { (d[t.ch] = d[t.ch] || []).push(t.pts.map((q) => [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000])); });
    try { localStorage.setItem(LS_INK, JSON.stringify(d)); } catch (e) { /* sin almacenamiento */ }
  }
  try { if (typeof localStorage !== 'undefined') loadPropias(); } catch (e) { /* sin almacenamiento */ }

  // ---------- segmentación en caracteres ----------
  function bbox(pts) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    pts.forEach((q) => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
  }
  function segment(strokes) {
    const ss = strokes.filter((s) => s.length).map((s) => ({ s, b: bbox(s) })).sort((a, b) => a.b.x0 - b.b.x0);
    if (!ss.length) return [];
    const Hc = Math.max(...ss.map((o) => o.b.h), 1);
    const top = Math.min(...ss.map((o) => o.b.y0)), bottom = Math.max(...ss.map((o) => o.b.y1));
    const coma = (b) => b.h < Hc * 0.4 && b.w < Hc * 0.35 && (b.y0 + b.y1) / 2 > top + (bottom - top) * 0.6;
    const groups = [];
    ss.forEach((o) => {
      const g = groups[groups.length - 1];
      if (coma(o.b)) { groups.push({ strokes: [o.s], b: o.b, coma: true }); return; }
      if (g && !g.coma) {
        const minW = Math.max(Math.min(g.b.w, o.b.w), Hc * 0.18);
        const m = Hc * 0.1, ov = Math.min(g.b.x1, o.b.x1 + m) - Math.max(g.b.x0, o.b.x0 - m);
        if (ov > minW * 0.3) {
          g.strokes.push(o.s); g.b = bbox([].concat(...g.strokes)); return;
        }
      }
      groups.push({ strokes: [o.s], b: o.b });
    });
    return groups;
  }

  // ---------- reconocimiento ----------
  function classify(strokes) {
    const c = normalize(strokes); const best = {};
    tpl.forEach((t) => { const d = greedy(c, t.pts); if (best[t.ch] == null || d < best[t.ch]) best[t.ch] = d; });
    return Object.keys(best).map((ch) => ({ ch, d: best[ch] })).sort((a, b) => a.d - b.d);
  }
  function recognize(strokes) {
    const groups = segment(strokes);
    if (!groups.length) return { text: '', chars: [] };
    const altos = groups.map((g) => g.b.h).sort((a, b) => b - a);
    const Href = altos[0] || 1;
    const top = Math.min(...groups.map((g) => g.b.y0)), bottom = Math.max(...groups.map((g) => g.b.y1));
    const chars = groups.map((g) => {
      if (g.coma) return { ch: ',', alts: [','], strokes: g.strokes, sep: true };
      const small = g.b.h < Href * 0.38 && g.b.w < Href * 0.38;
      const low = (g.b.y0 + g.b.y1) / 2 > top + (bottom - top) * 0.55;
      if (small && low) return { ch: ',', alts: [','], strokes: g.strokes, sep: true };
      if (small) return { ch: '', alts: [], strokes: g.strokes, ruido: true };
      const r = classify(g.strokes);
      return { ch: r[0].ch, alts: r.slice(0, 3).map((x) => x.ch), d: r[0].d, strokes: g.strokes };
    }).filter((c) => !c.ruido);
    // solo una coma decimal
    let vista = false;
    chars.forEach((c) => { if (c.sep) { if (vista) c.ch = ''; vista = true; } });
    const text = chars.map((c) => c.ch).join('').replace(/^,/, '0,').replace(/,$/, '');
    return { text, chars };
  }
  // Aprende la letra del técnico cuando corrige el resultado
  function learn(result, texto) {
    const digs = (texto || '').replace(/[^0-9]/g, '').split('');
    const grupos = result.chars.filter((c) => !c.sep);
    if (!digs.length || digs.length !== grupos.length) return false;
    let cambios = 0;
    grupos.forEach((g, k) => {
      if (g.ch === digs[k]) return;
      tpl.push({ ch: digs[k], pts: normalize(g.strokes) }); cambios++;
      const propias = tpl.filter((t) => !t.base && t.ch === digs[k]);
      if (propias.length > MAX_PROPIAS) tpl.splice(tpl.indexOf(propias[0]), 1);
    });
    if (cambios) savePropias();
    return cambios > 0;
  }
  function olvidar() { for (let k = tpl.length - 1; k >= 0; k--) if (!tpl[k].base) tpl.splice(k, 1); try { localStorage.removeItem(LS_INK); } catch (e) { /* nada */ } }
  root.InkNum = { recognize, learn, olvidar, _classify: classify, _BASE: BASE, _segment: segment };
})(typeof window !== 'undefined' ? window : globalThis);
