const stack = document.querySelector(".stack"), drawer = document.getElementById("games-drawer"), egg = document.querySelector(".egg");
const near = (e) => {
    if (e.pointerType !== "mouse") return;
    const r = egg.getBoundingClientRect(), d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    const v = Math.max(0, Math.min(1, (150 - d) / 110)).toFixed(2);
    if (v !== egg.style.getPropertyValue("--near")) egg.style.setProperty("--near", v);
};
addEventListener("pointermove", near, { passive: true });
egg.addEventListener("click", () => {
    removeEventListener("pointermove", near);
    stack.classList.add("open");
    drawer.inert = false;
    egg.classList.add("gone");
    setTimeout(() => egg.remove(), 300);
}, { once: true });
