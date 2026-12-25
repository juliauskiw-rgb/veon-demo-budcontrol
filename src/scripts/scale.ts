// Date scale on the first screen: six aligned frames of one building.
// Without JS the latest frame and all dates stay readable.
interface Frame { at: number; full: string; alt: string; avif?: string; webp?: string; src?: string; }

const root = document.querySelector<HTMLElement>("[data-scale]");
const stage = root?.querySelector<HTMLElement>("[data-stage]");
const zone = root?.querySelector<HTMLElement>("[data-zone]");
const input = zone?.querySelector<HTMLInputElement>("input");
const rail = zone?.querySelector<HTMLElement>(".ruler__rail");
const dateText = root?.querySelector<HTMLElement>("[data-date]");

if (root && stage && zone && input && rail && dateText) {
  const frames: Frame[] = JSON.parse(root.dataset.frames ?? "[]");
  const marks = [...zone.querySelectorAll<HTMLElement>("[data-mark]")];
  const last = frames.length - 1;
  const pictures: HTMLElement[] = [];
  const ready: Promise<unknown>[] = [];
  let current = last;
  pictures[last] = stage.querySelector<HTMLElement>("picture")!;
  ready[last] = Promise.resolve();

  // The other five frames are requested after the first screen has loaded, or at the first touch of the scale.
  const load = () => {
    if (pictures[0]) return;
    const folder = new URL(".", pictures[last].querySelector("img")!.src).href;
    const full = (set = "") => set.split(", ").map((c) => folder + c).join(", ");
    for (let i = 0; i < last; i++) {
      const f = frames[i];
      const picture = document.createElement("picture");
      picture.className = "frame";
      const source = document.createElement("source");
      source.type = "image/avif";
      source.sizes = "100vw";
      source.srcset = full(f.avif);
      const img = new Image(1700, 1022);
      img.alt = f.alt;
      img.sizes = "100vw";
      picture.append(source, img);
      picture.setAttribute("aria-hidden", "true");
      stage.insertBefore(picture, pictures[last]);
      img.srcset = full(f.webp);
      img.src = full(f.src);
      pictures[i] = picture;
      ready[i] = img.decode().catch(() => undefined);
    }
  };

  // Frames are stacked by date: showing frame i means hiding every later one, so the building never blinks.
  const show = (i: number) => {
    load();
    ready[i].then(() => {
      if (i !== current) return;
      pictures.forEach((p, n) => {
        p.classList.toggle("is-off", n > i);
        if (n === i) p.removeAttribute("aria-hidden");
        else p.setAttribute("aria-hidden", "true");
      });
    });
  };

  const select = (i: number, moveThumb = true) => {
    if (moveThumb) root.style.setProperty("--p", String(frames[i].at));
    if (i === current) return;
    current = i;
    input.value = String(i);
    input.setAttribute("aria-valuetext", frames[i].full);
    dateText.textContent = frames[i].full;
    marks.forEach((m, n) => m.classList.toggle("is-on", n === i));
    show(i);
  };

  const percent = (x: number) => {
    const r = rail.getBoundingClientRect();
    return Math.min(100, Math.max(0, ((x - r.left) / r.width) * 100));
  };
  const nearest = (p: number) =>
    frames.reduce((best, f, i) => (Math.abs(f.at - p) < Math.abs(frames[best].at - p) ? i : best), 0);

  let startX = 0;
  let dragging = false;
  zone.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    load();
    startX = e.clientX;
    dragging = false;
    zone.setPointerCapture(e.pointerId);
  });
  zone.addEventListener("pointermove", (e) => {
    if (!zone.hasPointerCapture(e.pointerId)) return;
    if (!dragging && Math.abs(e.clientX - startX) < 4) return;
    dragging = true;
    root.classList.add("is-drag");
    const p = percent(e.clientX);
    root.style.setProperty("--p", p.toFixed(2));
    select(nearest(p), false);
  });
  zone.addEventListener("pointerup", (e) => {
    root.classList.remove("is-drag");
    if (dragging) select(current);
    else {
      const hit = document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest<HTMLElement>("[data-mark]")).find(Boolean);
      select(hit ? Number(hit.dataset.mark) : nearest(percent(e.clientX)));
    }
    input.focus({ preventScroll: true });
  });
  zone.addEventListener("pointercancel", () => {
    root.classList.remove("is-drag");
    select(current);
  });
  input.addEventListener("input", () => select(Number(input.value)));

  input.value = String(last);
  input.disabled = false;
  const later = () => setTimeout(load, 600);
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later, { once: true });
}
