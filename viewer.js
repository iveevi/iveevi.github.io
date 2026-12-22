{
const photos = [...document.querySelectorAll(".photo")];
const viewer = document.createElement("dialog"), figure = document.createElement("figure"), img = new Image(), caption = document.createElement("figcaption");
viewer.id = "viewer";
figure.append(img, caption);
viewer.append(figure);
document.body.append(viewer);
let at = 0;
const show = (i) => {
    at = (i + photos.length) % photos.length;
    const from = photos[at].querySelector("img");
    img.src = from.src; img.alt = from.alt; caption.textContent = from.alt;
};
photos.forEach((p, i) => p.addEventListener("click", () => { show(i); viewer.showModal(); }));
viewer.addEventListener("click", () => viewer.close());
viewer.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") show(at + 1);
    if (e.key === "ArrowLeft") show(at - 1);
});
viewer.addEventListener("close", () => photos[at].focus());
}
