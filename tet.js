{
const slot = document.getElementById("tet-slot"), bio = slot.parentElement, cv = document.getElementById("tet"), ctx = cv.getContext("2d");
const items = [...document.querySelectorAll("li[data-w]")];
const AX = [
    { name: "Neural graphics", c: [191, 97, 106] },
    { name: "Real-time rendering", c: [163, 190, 140] },
    { name: "Programming systems", c: [94, 129, 172] },
    { name: "Appearance modeling", c: [208, 135, 112] },
];
const PAPER = "rgb(236,239,244)", EDGE = [76, 86, 106];
const r = Math.sqrt(8) / 3;
const V = [[0, 1, 0], ...[90, 210, 330].map((d) => [r * Math.cos(d * Math.PI / 180), -1 / 3, r * Math.sin(d * Math.PI / 180)])];
const add = (a, b) => a.map((x, k) => x + b[k]), mul = (a, s) => a.map((x) => x * s);
const unit = (a) => mul(a, 1 / Math.hypot(...a));
const F = [[0, 1, 2], [0, 2, 3], [0, 3, 1], [1, 3, 2]].map((v) => ({ v, n: unit([0, 1, 2].map((k) => V[v[0]][k] + V[v[1]][k] + V[v[2]][k])) }));
const E = [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [3, 1]];
const P = items.map((li) => {
    const raw = li.dataset.w.split(" ").map(Number), t = raw.reduce((a, b) => a + b, 0), w = raw.map((x) => x / t);
    const used = new Set(w.map((x, i) => x > 0 ? i : -1).filter((i) => i >= 0));
    const a = li.querySelector("a");
    return {
        li, used, w, thumb: li.querySelector("img").src, title: a.textContent, href: a.href,
        face: F.findIndex((f) => [...used].every((i) => f.v.includes(i))),
        p: [0, 1, 2].map((k) => w.reduce((s, x, i) => s + x * V[i][k], 0)),
        c: [0, 1, 2].map((k) => Math.round(w.reduce((s, x, i) => s + x * AX[i].c[k], 0))),
    };
});
const still = matchMedia("(prefers-reduced-motion: reduce)");
let hp = 0, last = -1, axis = -1, th = 0.5, ph = 0.35, W = 0, H = 0, S = 0, dpr = 1, drag = null, hover = -1, outside = false, turn = null, spin = 0, ex = 0, exTo = 0, shown = [];
const dimP = P.map(() => 1), dimA = AX.map(() => 1), grow = P.map(() => 0), growA = AX.map(() => 0);
let fr = 1, prev = 0;
const ease = (v, to, k) => v + (to - v) * (still.matches ? 1 : 1 - (1 - k) ** fr);
const off = (fi) => fi >= 0 ? mul(F[fi].n, ex) : [0, 0, 0];
const rot = (p) => { const c = Math.cos(th), s = Math.sin(th), cp = Math.cos(ph), sp = Math.sin(ph); const x = p[0] * c + p[2] * s, z = -p[0] * s + p[2] * c; return [x, p[1] * cp - z * sp, p[1] * sp + z * cp]; };
const PH = 1.2, EX = 0.2, SH = 1.7, M = 28;
const BOX = (() => {
    const b = { x: 0, top: 0, bot: 0 };
    for (let i = 0; i <= 72; i++) for (let j = 0; j <= 24; j++) for (const e of [0, EX / 2, EX]) {
        const t = i / 72 * 2 * Math.PI, p = -PH + j / 24 * 2 * PH, c = Math.cos(t), sn = Math.sin(t), cp = Math.cos(p), sp = Math.sin(p);
        for (const f of F) for (const k of f.v) {
            const v = add(V[k], mul(f.n, e)), x = v[0] * c + v[2] * sn, z = -v[0] * sn + v[2] * c, y = v[1] * cp - z * sp, k2 = 1 / (1 + e * SH);
            b.x = Math.max(b.x, Math.abs(x) * k2); b.top = Math.max(b.top, y * k2); b.bot = Math.max(b.bot, -y * k2);
        }
    }
    return b;
})();
let CX = 0, CY = 0;
function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; S = Math.min(Math.min(W, 640) * 0.4, (W / 2 - M) / BOX.x); H = Math.round(S * (BOX.top + BOX.bot) + 2 * M); CY = M + S * BOX.top; CX = cv.classList.contains("docked") ? W / 2 : W - 12 - S * BOX.x;
    cv.style.height = H + "px"; cv.width = W * dpr; cv.height = H * dpr;
    wrap();
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const hullOf = (pts) => {
    pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
    return [...half(pts), ...half(pts.reverse())];
};
let cone = [];
const edge = (y) => { let x = Infinity; cone.forEach((a, i) => { const b = cone[(i + 1) % cone.length]; if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) x = Math.min(x, a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); }); return x; };
let spots = [], spotW = 0, spotH = 0;
function ring(q, w, h) {
    const C = [CX, CY], ax = w / 2 + 16, ay = h / 2 + 16;
    const c = Math.abs(C[0] - q[0]) >= ax || Math.abs(C[1] - q[1]) >= ay ? [clamp(C[0], q[0] - ax, q[0] + ax), clamp(C[1], q[1] - ay, q[1] + ay)] : Math.abs(ax - Math.abs(C[0] - q[0])) <= Math.abs(ay - Math.abs(C[1] - q[1])) ? [q[0] + (C[0] >= q[0] ? ax : -ax), C[1]] : [C[0], q[1] + (C[1] >= q[1] ? ay : -ay)];
    return [clamp(c[0] - w / 2, 4, W - w - 4), clamp(c[1] - h / 2, 4, H - h - 4)];
}
function spot(q, w, h) {
    let best = null, bd = Infinity;
    for (const c of spots) {
        if (Math.abs(c[0] - q[0]) < w / 2 + 16 && Math.abs(c[1] - q[1]) < h / 2 + 16) continue;
        const d = Math.hypot(c[0] - q[0], c[1] - q[1]);
        if (d < bd) { bd = d; best = c; }
    }
    return best && [best[0] - w / 2, best[1] - h / 2];
}
const tipAt = (q, w, h) => (Math.abs(w - spotW) < 1 && spot(q, w, h)) || ring(q, w, h);
function wrap() {
    const cp = Math.cos(ph), sp = Math.sin(ph), shell = [], dots = [];
    const img = P[0].li.querySelector("img"), tw = img.offsetWidth * 0.7, thh = tw * img.getAttribute("height") / img.getAttribute("width");
    for (let i = 0; i < 120; i++) for (const e of [0, EX]) {
        const t = i / 120 * 2 * Math.PI, c = Math.cos(t), sn = Math.sin(t), k2 = S / (1 + e * SH);
        const at = (v) => { const x = v[0] * c + v[2] * sn, z = -v[0] * sn + v[2] * c; return [CX + x * k2, CY - (v[1] * cp - z * sp) * k2]; };
        for (const f of F) for (const k of f.v) shell.push(at(add(V[k], mul(f.n, e))));
        for (const p of P) dots.push(at(add(p.p, p.face >= 0 ? mul(F[p.face].n, e) : [0, 0, 0])));
    }
    cone = hullOf(shell);
    spots = []; spotW = tw; spotH = thh;
    for (let x = tw / 2; x <= W - tw / 2; x += 6) for (let y = thh / 2; y <= H - thh / 2; y += 6)
        if (x - tw / 2 >= edge(y - thh / 2) && x - tw / 2 >= edge(y + thh / 2) && x + tw / 2 <= W - 4) spots.push([x, y]);
    const pts = [...cone];
    for (const q of dots) if (!spot(q, tw, thh)) { const [x, y] = ring(q, tw, thh); pts.push([x, y], [x + tw, y], [x, y + thh], [x + tw, y + thh]); }
    const hull = hullOf(pts);
    slot.style.shapeOutside = `polygon(${hull.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ")}) content-box`;
    span = [Math.min(...hull.map((p) => p[1])), Math.max(...hull.map((p) => p[1]))];
    fit();
}
let span = [0, 0];
function fit() {
    if (getComputedStyle(slot).float === "none") { slot.style.marginTop = slot.style.marginBottom = ""; return; }
    for (let i = 0; i < 4; i++) {
        const top = Math.round((bio.clientHeight - (span[1] - span[0])) / 2 - span[0]), bottom = Math.round(span[1] - H);
        if (slot.style.marginTop === top + "px" && slot.style.marginBottom === bottom + "px") return;
        slot.style.marginTop = top + "px"; slot.style.marginBottom = bottom + "px";
    }
}
function draw() {
    const s = S / (1 + ex * SH), split = ex > 0.002;
    const cy = CY;
    const proj = (p) => { const q = rot(p); return [CX + q[0] * s, cy - q[1] * s, q[2]]; };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const faces = F.map((f, i) => ({ f, q: f.v.map((k) => proj(add(V[k], off(i)))), front: rot(f.n)[2] > 0 }));
    const fill = ({ f, q, front }) => {
        ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[1][0], q[1][1]); ctx.lineTo(q[2][0], q[2][1]); ctx.closePath();
        const avg = [0, 1, 2].map((k) => Math.round((AX[f.v[0]].c[k] + AX[f.v[1]].c[k] + AX[f.v[2]].c[k]) / 3));
        const g = ctx.createLinearGradient(q[0][0], q[0][1], (q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2);
        g.addColorStop(0, `rgba(${AX[f.v[0]].c},${front ? 0.28 : 0.12})`);
        g.addColorStop(1, `rgba(${avg},${front ? 0.18 : 0.08})`);
        ctx.fillStyle = g; ctx.fill();
    };
    const edges = (front) => {
        const list = split ? F.flatMap((f, fi) => [[f.v[0], f.v[1], fi], [f.v[1], f.v[2], fi], [f.v[2], f.v[0], fi]]) : E.map(([a, b]) => [a, b, -1]);
        for (const [a, b, fi] of list) {
            const vis = fi >= 0 ? rot(F[fi].n)[2] > 0 : F.some((f) => rot(f.n)[2] > 0 && f.v.includes(a) && f.v.includes(b));
            if (vis !== front) continue;
            const pa = proj(add(V[a], off(fi))), pb = proj(add(V[b], off(fi)));
            ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]);
            ctx.strokeStyle = `rgba(${EDGE},${vis ? 0.85 : 0.35})`; ctx.lineWidth = 1.2;
            ctx.setLineDash(vis ? [] : [3, 4]); ctx.stroke(); ctx.setLineDash([]);
        }
    };
    shown = P.map((p, i) => ({ i, q: proj(add(p.p, off(p.face))) })).sort((a, b) => a.q[2] - b.q[2]);
    faces.filter((x) => !x.front).forEach(fill);
    edges(false);
    faces.filter((x) => x.front).forEach(fill);
    edges(true);
    const lq = last >= 0 ? shown.find((x) => x.i === last).q : null;
    if (lq && hp > 0.01) {
        const t = (performance.now() % 1400) / 1400;
        ctx.globalAlpha = hp * (1 - t); ctx.lineWidth = 2; ctx.strokeStyle = `rgb(${P[last].c})`;
        ctx.beginPath(); ctx.arc(lq[0], lq[1], 9 + 16 * t, 0, 7); ctx.stroke();
        ctx.globalAlpha = 1;
    }
    for (const { i, q } of shown) {
        const R = 6.5 + grow[i] * (outside ? 3.5 : 1.5);
        ctx.globalAlpha = (0.6 + 0.4 * Math.min(1, Math.max(0, (q[2] + 1) / 2))) * dimP[i];
        ctx.beginPath(); ctx.arc(q[0], q[1], R, 0, 7); ctx.fillStyle = `rgb(${P[i].c})`; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = PAPER; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    AX.forEach((a, i) => {
        const pts = split ? F.map((f, fi) => f.v.includes(i) ? proj(add(V[i], off(fi))) : null).filter(Boolean) : [proj(V[i])];
        ctx.globalAlpha = dimA[i];
        ctx.fillStyle = `rgb(${a.c})`;
        for (const q of pts) { ctx.beginPath(); ctx.arc(q[0], q[1], 3.5 + 2.5 * growA[i], 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
    });
}
function tick(now) {
    fr = prev ? Math.min(4, (now - prev) / (1000 / 60)) : 1; prev = now;
    requestAnimationFrame(tick);
    if ((!seen && !docked) || document.body.classList.contains("sheet-open")) return;
    if (turn !== null && still.matches) { th = turn; spin = 0; }
    else if (turn !== null) { spin += (Math.atan2(Math.sin(turn - th), Math.cos(turn - th)) * 0.0025 - spin * 0.1) * fr; th += spin * fr; }
    else if (!drag) { spin = ease(spin, hover < 0 && !still.matches ? 0.004 : 0, 0.03); th += spin * fr; }
    ex = ease(ex, exTo, 0.06);
    if (hover >= 0) { if (last !== hover) hp = 0; last = hover; }
    hp = ease(hp, hover >= 0 ? 1 : 0, 0.08);
    const sel = hover >= 0 && outside ? P[hover] : axis >= 0 ? { used: new Set([axis]), w: AX.map((_, k) => k === axis ? 1 : 0) } : null;
    P.forEach((p, i) => { dimP[i] = ease(dimP[i], sel && sel !== p && !(axis >= 0 && p.w[axis] > 0) ? 0.18 : 1, 0.07); grow[i] = ease(grow[i], hover === i ? 1 : 0, 0.1); });
    AX.forEach((a, i) => { dimA[i] = ease(dimA[i], sel && !sel.used.has(i) ? 0.3 : 1, 0.07); growA[i] = ease(growA[i], sel && sel.used.has(i) ? 1 : 0, 0.1); });
    draw();
    place();
}
const tip = new Image();
tip.className = "tet-tip"; tip.alt = ""; tip.setAttribute("aria-hidden", "true"); document.body.append(tip);
let tipFor = -1, tipW = 0, tx = 0, ty = 0;
function place() {
    if (hp < 0.01 || last < 0) { if (tipFor >= 0) { tipFor = -1; tip.style.visibility = "hidden"; } return; }
    const fresh = tipFor !== last;
    if (fresh) { tipFor = last; tip.src = P[last].thumb; tip.style.visibility = "visible"; }
    const w = Math.round(spotW);
    if (w !== tipW) { tipW = w; tip.style.width = w + "px"; }
    const b = cv.getBoundingClientRect(), [x, y] = tipAt(shown.find((s) => s.i === last).q, w, spotH);
    const k = fresh || still.matches ? 1 : 1 - 0.78 ** fr;
    tx += (x - tx) * k; ty += (y - ty) * k;
    tip.style.opacity = 0.8 * hp;
    tip.style.transform = `translate(${b.left + tx}px, ${b.top + ty + (1 - hp) * 6}px)`;
}
const mark = (i) => P.forEach((p, k) => p.li.classList.toggle("lit", k === i));
const hit = (e) => { const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; for (let k = shown.length - 1; k >= 0; k--) if (Math.hypot(shown[k].q[0] - x, shown[k].q[1] - y) < 11) return shown[k].i; return -1; };
cv.addEventListener("contextmenu", (e) => e.preventDefault());
cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); if (e.button === 2) exTo = EX; else drag = { x: e.clientX, y: e.clientY, th, ph, moved: false }; });
cv.addEventListener("pointermove", (e) => {
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 3) drag.moved = true; th = drag.th + dx * 0.012; ph = Math.max(-PH, Math.min(PH, drag.ph + dy * 0.012)); return; }
    hover = hit(e); outside = false; mark(hover); cv.style.cursor = hover < 0 ? "grab" : "pointer";
});
cv.addEventListener("pointerup", (e) => { if (e.button === 2) { exTo = 0; return; } const moved = drag && drag.moved; drag = null; if (moved) wrap(); if (!moved) { const h = hit(e); if (h >= 0) P[h].li.querySelector("a").click(); } });
cv.addEventListener("pointerleave", () => { if (!outside) { hover = -1; mark(-1); } exTo = 0; });
let seen = true, docked = false, undock = 0;
function dock(on) {
    clearTimeout(undock);
    if (on === docked) return;
    if (on) {
        slot.style.height = slot.offsetHeight + "px";
        docked = true;
        cv.classList.remove("leaving");
        cv.classList.add("docked");
        size();
    } else {
        cv.classList.add("leaving");
        undock = setTimeout(() => { docked = false; cv.classList.remove("docked", "leaving"); slot.style.height = ""; size(); }, still.matches ? 0 : 300);
    }
}
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) dock(false); }).observe(slot);
const areas = [...document.querySelectorAll(".area[data-axis]")];
const link = (i) => { for (const el of areas) { const k = +el.dataset.axis; el.classList.toggle("lit", i >= 0 && P[i].w[k] > 0); el.classList.toggle("dim", i >= 0 && !(P[i].w[k] > 0)); } };
P.forEach((p, i) => {
    p.li.addEventListener("mouseenter", () => { link(i); });
    p.li.addEventListener("mouseleave", () => { link(-1); });
    p.li.addEventListener("mouseenter", () => { hover = i; outside = true; turn = Math.atan2(-p.p[0], p.p[2]); if (!seen) dock(true); else clearTimeout(undock); });
    p.li.addEventListener("mouseleave", () => { hover = -1; outside = false; turn = null; if (docked) undock = setTimeout(() => dock(false), 700); });
});
for (const el of document.querySelectorAll(".area[data-axis]")) {
    const k = +el.dataset.axis;
    el.style.setProperty("--c", `rgb(${AX[k].c})`);
    el.addEventListener("mouseenter", () => { axis = k; });
    el.addEventListener("mouseleave", () => { axis = -1; });
}
new ResizeObserver(size).observe(cv); new ResizeObserver(wrap).observe(P[0].li.querySelector("img")); new ResizeObserver(fit).observe(bio); size();
document.fonts.ready.then(() => requestAnimationFrame(tick));
}
