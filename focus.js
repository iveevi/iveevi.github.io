{
const OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
const SHUT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
const main = document.querySelector("main");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const timing = () => ({ duration: still.matches ? 0 : 450, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)" });
const px = (r) => ({ left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
let open = null, ghost = null, button = null, muted = [], busy = false;

function target(sec) {
    const em = parseFloat(getComputedStyle(sec).fontSize);
    const width = Math.min(innerWidth * 0.92, 64 * em), height = innerHeight * 0.88;
    return { left: (innerWidth - width) / 2, top: (innerHeight - height) / 2, width, height };
}

function mute(sec) {
    for (let el = sec; el !== main; el = el.parentElement)
        for (const sib of el.parentElement.children)
            if (sib !== el && !sib.inert) { sib.inert = true; muted.push(sib); }
}

function show(sec, b) {
    if (busy) return;
    busy = true;
    const from = sec.getBoundingClientRect();
    ghost = document.createElement("div");
    ghost.className = "ghost";
    ghost.style.gridArea = getComputedStyle(sec).gridArea;
    ghost.style.width = from.width + "px";
    ghost.style.height = from.height + "px";
    sec.before(ghost);
    sec.popover = "manual";
    sec.classList.add("focused");
    sec.showPopover();
    const to = target(sec);
    Object.assign(sec.style, px(to));
    open = sec; button = b;
    b.innerHTML = SHUT; b.setAttribute("aria-expanded", "true"); b.setAttribute("aria-label", "Collapse " + b.dataset.name);
    mute(sec);
    sec.animate({ opacity: [0, 1] }, { ...timing(), pseudoElement: "::backdrop" });
    sec.animate([px(from), px(to)], timing()).finished.then(() => { busy = false; });
}

function close() {
    if (busy || !open) return;
    busy = true;
    const sec = open, to = ghost.getBoundingClientRect();
    sec.animate({ opacity: [1, 0] }, { ...timing(), pseudoElement: "::backdrop", fill: "forwards" });
    sec.animate([px(sec.getBoundingClientRect()), px(to)], timing()).finished.then(() => {
        sec.hidePopover();
        sec.removeAttribute("popover");
        sec.classList.remove("focused");
        for (const k of ["left", "top", "width", "height"]) sec.style.removeProperty(k);
        for (const a of sec.getAnimations()) a.cancel();
        ghost.remove();
        for (const el of muted) el.inert = false;
        muted = []; open = null; ghost = null; busy = false;
        button.innerHTML = OPEN; button.setAttribute("aria-expanded", "false"); button.setAttribute("aria-label", "Expand " + button.dataset.name);
        button.focus();
    });
}

for (const sec of main.querySelectorAll("section")) {
    const h = sec.querySelector(":scope > h2");
    if (!h) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "focus";
    b.dataset.name = h.textContent.trim();
    b.setAttribute("aria-label", "Expand " + b.dataset.name);
    b.setAttribute("aria-expanded", "false");
    b.innerHTML = OPEN;
    b.addEventListener("click", () => (open === sec ? close() : show(sec, b)));
    h.append(b);
}

addEventListener("keydown", (e) => { if (e.key === "Escape" && open) close(); });
addEventListener("pointerdown", (e) => {
    if (!open || busy) return;
    const r = open.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
});
addEventListener("resize", () => { if (open && !busy) Object.assign(open.style, px(target(open))); });
}
