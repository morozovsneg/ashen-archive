/* Block only the initial launch. Later views and scrolling always remain interactive. */
(() => {
  const cache = new Map(),
    nodePromises = new WeakMap(),
    loadedNodes = new WeakSet(),
    observed = new Set(),
    failedNodes = new Set();
  let ticket = 0,
    scheduled = false,
    bootFinished = false;
  const overlay = () => document.getElementById("asset-loader");
  const scene = () =>
    document.querySelector("#overlay:not([hidden])") ||
    document.querySelector(".workbench");
  const host = (node) =>
    node.closest(".inspect-visual") || node.closest(".card,.face") || node;
  function visible(node) {
    if (node.closest("[hidden]")) return false;
    // The rotor is fitted on the next animation frame. Its temporary 3D bounds
    // must not exclude the inspection artwork from the loading gate.
    if (node.closest(".inspector")) return true;
    const r = host(node).getBoundingClientRect();
    if (
      !r.width ||
      !r.height ||
      r.right <= 0 ||
      r.left >= innerWidth ||
      r.bottom <= 0 ||
      r.top >= innerHeight
    )
      return false;
    const rail = node.closest(".hand-rail,.atlas-cards");
    if (rail) {
      const clip = rail.getBoundingClientRect();
      if (
        r.right <= clip.left ||
        r.left >= clip.right ||
        r.bottom <= clip.top ||
        r.top >= clip.bottom
      )
        return false;
    }
    return true;
  }
  function image(node) {
    if (nodePromises.has(node)) return nodePromises.get(node);
    const url =
      node.dataset.archiveSrc ||
      node.currentSrc ||
      node.getAttribute("src") ||
      node.getAttribute("href");
    if (!url) return Promise.resolve();
    const key = new URL(url, location.href).href,
      deferred = !!node.dataset.archiveSrc;
    let promise;
    if (node instanceof HTMLImageElement) {
      if (deferred || (node.complete && !node.naturalWidth)) node.src = key;
      // A decoded URL does not imply a newly inserted img is decoded as well.
      promise = node.decode();
    } else {
      let decoded = cache.get(key);
      if (!decoded) {
        const bitmap = new Image();
        bitmap.src = key;
        decoded = bitmap.decode();
        cache.set(key, decoded);
        decoded.catch(() => cache.delete(key));
      }
      const nativeLoad = new Promise((resolve, reject) => {
        node.addEventListener("load", resolve, { once: true });
        node.addEventListener("error", () => reject(Error(key)), {
          once: true,
        });
        node.setAttribute("href", key);
      });
      promise = Promise.all([nativeLoad, decoded]);
    }
    delete node.dataset.archiveSrc;
    nodePromises.set(node, promise);
    promise.then(
      () => {
        loadedNodes.add(node);
        failedNodes.delete(node);
        updateWarning();
      },
      () => {
        loadedNodes.delete(node);
        failedNodes.add(node);
        updateWarning();
      },
    );
    return promise;
  }
  function activate(element) {
    const nodes = element.matches("[data-archive-src]")
      ? [element]
      : [...element.querySelectorAll("[data-archive-src]")];
    nodes.forEach((node) => image(node).catch(() => {}));
  }
  const nearby = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          activate(entry.target);
          nearby.unobserve(entry.target);
        }
      if (!bootFinished) schedule();
    },
    { rootMargin: "300px" },
  );
  async function check() {
    const active = scene();
    if (!active) return;
    for (const node of failedNodes)
      if (!node.isConnected) {
        failedNodes.delete(node);
        nodePromises.delete(node);
      }
    for (const element of observed)
      if (!element.isConnected || !active.contains(element)) {
        nearby.unobserve(element);
        observed.delete(element);
      }
    for (const node of active.querySelectorAll("[data-archive-src]")) {
      const element = host(node);
      if (!observed.has(element)) {
        observed.add(element);
        nearby.observe(element);
      }
    }
    const nodes = [...active.querySelectorAll("img,image")].filter(visible);
    const promises = nodes.map(image);
    if (bootFinished) {
      // Scrolling, rerendering and opening dialogs may decode in the background,
      // but can never hide the workbench, steal focus or reset a gesture.
      Promise.allSettled(promises).then(updateWarning);
      updateWarning();
      return;
    }
    const id = ++ticket,
      loader = overlay();
    document.body.classList.add("assets-pending");
    loader.hidden = false;
    loader.querySelector("p").textContent = "Возвращаем образы…";
    loader.querySelector("button").hidden = true;
    try {
      await Promise.all([...promises, document.fonts.ready]);
      if (bootFinished || id !== ticket) return;
      bootFinished = true;
      loader.hidden = true;
      document.body.classList.remove("assets-pending");
      window.dispatchEvent(new Event("archive-assets-ready"));
      updateWarning();
    } catch {
      if (bootFinished || id !== ticket) return;
      loader.querySelector("p").textContent =
        "Не удалось загрузить образы. Проверь соединение и повтори.";
      loader.querySelector("button").hidden = false;
    }
  }
  function updateWarning() {
    if (!bootFinished) return;
    const active = scene();
    const failed = [...failedNodes].some(
      (node) => node.isConnected && active?.contains(node),
    );
    let warning = document.getElementById("asset-warning");
    if (!failed) {
      if (warning) warning.hidden = true;
      return;
    }
    if (!warning) {
      warning = document.createElement("aside");
      warning.id = "asset-warning";
      warning.className = "asset-warning";
      warning.setAttribute("role", "status");
      warning.innerHTML =
        '<span>Не загрузилась часть изображений.</span><button type="button">Повторить</button>';
      warning.querySelector("button").addEventListener("click", retry);
      document.body.append(warning);
    }
    warning.hidden = false;
  }
  function retry() {
    const retryNodes = [...failedNodes].filter((node) => node.isConnected);
    for (const node of failedNodes) nodePromises.delete(node);
    failedNodes.clear();
    if (bootFinished) {
      updateWarning();
      retryNodes.forEach((node) => image(node).catch(() => {}));
    }
    check();
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      check();
    });
  }
  window.ArchiveAssets = { check };
  window.addEventListener("resize", schedule, { passive: true });
  document.addEventListener("DOMContentLoaded", () => {
    overlay().querySelector("button").onclick = retry;
    check();
  });
})();
