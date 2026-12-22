const games = document.getElementById("games"), egg = document.querySelector(".egg");
const near = (e) => {
    if (e.pointerType !== "mouse") return;
    const r = egg.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    const v = Math.max(0, Math.min(1, (150 - d) / 110)).toFixed(2);
    if (v !== egg.style.getPropertyValue("--near")) egg.style.setProperty("--near", v);
};
addEventListener("pointermove", near, { passive: true });
egg.addEventListener("click", () => {
    removeEventListener("pointermove", near);
    games.hidden = false;
    games.focus({ preventScroll: true });
    games.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    egg.classList.add("gone");
    setTimeout(() => egg.parentElement.remove(), 300);
}, { once: true });
