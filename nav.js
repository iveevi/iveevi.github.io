{
// Paper pages open in a layer over the home page instead of a full navigation,
// so the backdrop (and the home page's state) never has to be rebuilt. The URL
// still changes, Back closes the layer, and direct links load the real page.
const HOME = new URL(".", location.href);
const isPage = (u) => u.origin === HOME.origin && !u.search && u.pathname.startsWith(HOME.pathname) && /^[^/]+\/$/.test(u.pathname.slice(HOME.pathname.length));
const START = location.pathname;
const isHome = (u) => u.origin === HOME.origin && (u.pathname === HOME.pathname || u.pathname === START);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const fade = (dir) => sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: still.matches ? 0 : 220, easing: "ease-out", direction: dir }).finished.catch(() => {});

const sheet = document.createElement("dialog"), host = document.createElement("div");
sheet.id = "sheet";
sheet.append(host);
document.body.append(sheet);
const root = host.attachShadow({ mode: "open" }), page = document.createElement("div");
const styled = Promise.all(["base.css", "paper.css"].map((f) => new Promise((done) => {
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = new URL(f, HOME).href; l.onload = l.onerror = done;
    root.append(l);
})));
root.append(page);

const cache = new Map();
function get(url) {
    if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).catch((e) => { cache.delete(url); throw e; }));
    return cache.get(url);
}

const title = document.title;
let token = 0, from = null;
async function open(url, push) {
    const t = ++token;
    let text;
    try { [text] = await Promise.all([get(url), styled]); } catch { location.href = url; return; }
    if (t !== token) return;
    const doc = new DOMParser().parseFromString(text, "text/html");
    doc.querySelectorAll("script").forEach((s) => s.remove());
    for (const el of doc.body.querySelectorAll("[href], [src], [poster]"))
        for (const a of ["href", "src", "poster"]) if (el.hasAttribute(a)) el.setAttribute(a, new URL(el.getAttribute(a), url).href);
    page.replaceChildren(...[...doc.body.childNodes].map((n) => document.adoptNode(n)));
    wireCopy(root);
    if (push) history.pushState({ sheet: true }, "", url);
    document.title = doc.title;
    sheet.scrollTop = 0;
    sheet.getAnimations().forEach((a) => a.cancel());
    if (!sheet.open) { from = document.activeElement; sheet.showModal(); }
    if (!document.body.classList.contains("sheet-open")) { document.body.classList.add("sheet-open"); fade("normal"); }
}

function close() {
    token++;
    if (!document.body.classList.contains("sheet-open")) return;
    document.title = title;
    document.body.classList.remove("sheet-open");
    from?.focus({ preventScroll: true });
    fade("reverse").then(() => { if (!document.body.classList.contains("sheet-open")) { sheet.close(); page.replaceChildren(); } });
}

function back() {
    if (history.state?.sheet) history.back();
    else { history.pushState(null, "", HOME.href); close(); }
}

document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.composedPath().find((n) => n instanceof HTMLAnchorElement);
    if (!a || a.target || a.hasAttribute("download")) return;
    const u = new URL(a.href);
    if (isPage(u)) { e.preventDefault(); if (u.href !== location.href) open(u.href, true); }
    else if (sheet.open && isHome(u) && !u.hash) { e.preventDefault(); back(); }
});
document.addEventListener("pointerover", (e) => {
    const a = e.target.closest?.("a");
    if (a instanceof HTMLAnchorElement && isPage(new URL(a.href))) get(a.href).catch(() => {});
});
addEventListener("popstate", () => {
    const u = new URL(location.href);
    if (isPage(u)) open(u.href, false);
    else if (isHome(u)) close();
});
addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !document.body.classList.contains("sheet-open")) return;
    e.preventDefault(); e.stopImmediatePropagation(); back();
}, true);
sheet.addEventListener("cancel", (e) => { e.preventDefault(); back(); });
}
