/* A decoded image is the condition for revealing a view, including subsequent dialogs. */
(() => {
  const cache = new Map();
  let ticket = 0;
  const overlay = () => document.getElementById("asset-loader");
  function image(url) {
    if (cache.has(url)) return cache.get(url);
    const p = new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => i.decode().then(resolve, reject);
      i.onerror = () => reject(Error(url));
      i.src = url;
    });
    cache.set(url, p);
    p.catch(() => cache.delete(url));
    return p;
  }
  async function check() {
    const urls = [
      ...document.querySelectorAll(
        ".workbench img,#overlay img,#overlay image,.workbench image",
      ),
    ]
      .filter((n) => !n.closest("[hidden]"))
      .map(
        (n) => n.currentSrc || n.getAttribute("src") || n.getAttribute("href"),
      )
      .filter(Boolean)
      .map((u) => new URL(u, location.href).href);
    const font = document.fonts.status !== "loaded",
      unknown = urls.some((u) => !cache.has(u));
    if (!unknown && !font) {
      if (overlay()?.hidden !== false)
        document.body.classList.remove("assets-pending");
      return;
    }
    const id = ++ticket,
      l = overlay();
    document.body.classList.add("assets-pending");
    l.hidden = false;
    l.querySelector("p").textContent = "Возвращаем образы…";
    l.querySelector("button").hidden = true;
    try {
      await Promise.all([...urls.map(image), document.fonts.ready]);
      if (id !== ticket) return;
      l.hidden = true;
      document.body.classList.remove("assets-pending");
      window.dispatchEvent(new Event("archive-assets-ready"));
    } catch {
      if (id !== ticket) return;
      l.querySelector("p").textContent =
        "Не удалось загрузить образы. Проверь соединение и повтори.";
      l.querySelector("button").hidden = false;
    }
  }
  window.ArchiveAssets = { check };
  document.addEventListener("DOMContentLoaded", () => {
    overlay().querySelector("button").onclick = check;
    check();
  });
})();
