for (const el of document.querySelectorAll(".scroll")) {
    const update = () => {
        el.classList.toggle("more-above", el.scrollTop > 1);
        el.classList.toggle("more-below", el.scrollTop + el.clientHeight < el.scrollHeight - 1);
    };
    el.addEventListener("scroll", update, { passive: true });
    new ResizeObserver(update).observe(el);
}
