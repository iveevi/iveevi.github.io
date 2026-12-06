const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
function wireCopy(root) {
    for (const b of root.querySelectorAll("[data-copy]")) {
        const idle = b.innerHTML;
        let timer = 0;
        b.addEventListener("click", async () => {
            await navigator.clipboard.writeText(root.getElementById(b.dataset.copy).content.textContent.trim());
            b.innerHTML = CHECK + "<span>Copied</span>";
            b.classList.add("done");
            clearTimeout(timer);
            timer = setTimeout(() => { b.innerHTML = idle; b.classList.remove("done"); }, 1500);
        });
    }
}
wireCopy(document);
