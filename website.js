(() => {
  "use strict";
  const names = {
      fire: "Огонь",
      earth: "Земля",
      water: "Вода",
      air: "Воздух",
      lava: "Лава",
      mist: "Туман",
      steam: "Пар",
    },
    lore = {
      fire: "Ты не вспомнил тепло. Ты создал его.",
      earth: "Первое место, на которое можно опереться.",
      water: "Даже неподвижное может отправиться в путь.",
      air: "Пустота впервые сделала вдох.",
      lava: "Под остывшей коркой рождается новый берег.",
      mist: "Граница мира ещё не решила, где ей быть.",
      steam: "Тепло научилось подниматься к небу.",
    },
    recipes = [
      ["fire", "earth", "lava"],
      ["water", "air", "mist"],
      ["fire", "water", "steam"],
    ],
    ui = ArchiveUI.create({
      assets: "assets/",
      cards: names,
      frame: "runtime/neutral.webp",
    }),
    $ = (s) => document.querySelector(s);
  let current = 0,
    revealed = false,
    timer,
    angle = -12,
    pitch = -4,
    point = null;
  const reduce = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.body.classList.contains("still");
  function card(id) {
    return ui
      .card(id, 0, `data-inspect="${id}"`)
      .replace(
        `aria-label="${names[id]}, ранг I"`,
        `aria-label="${names[id]} I"`,
      )
      .replace(
        '</svg><span class="rank-mark">',
        '</svg> <span class="rank-mark">',
      );
  }
  function reset(index) {
    clearTimeout(timer);
    current = index;
    revealed = false;
    $("#card-scene").classList.remove("revealed");
    $("#result-card").hidden = true;
    const [a, b] = recipes[index];
    $("#left-card").innerHTML = card(a);
    $("#right-card").innerHTML = card(b);
    $("#formula-label").textContent = names[a] + " + " + names[b];
    $("#experiment-label").textContent = "ТВОЁ ПЕРВОЕ СОЧЕТАНИЕ";
    $("#combine").disabled = false;
    $("#combine span").textContent = "Соединить";
    document
      .querySelectorAll("[data-recipe]")
      .forEach((x) =>
        x.setAttribute("aria-pressed", String(+x.dataset.recipe === index)),
      );
  }
  $("#combine").addEventListener("click", () => {
    if (revealed) {
      reset((current + 1) % recipes.length);
      return;
    }
    const id = recipes[current][2];
    $("#combine").disabled = true;
    $("#card-scene").classList.add("revealed");
    timer = setTimeout(
      () => {
        $("#result-card").innerHTML = card(id);
        $("#result-card").hidden = false;
        $("#formula-label").textContent = names[id];
        $("#experiment-label").textContent = "ОТКРЫТА КАРТА";
        $("#experiment-message").textContent =
          "Открыта карта " + names[id] + ". Нажми на неё, чтобы осмотреть.";
        $("#combine").disabled = false;
        $("#combine span").textContent = "Ещё сочетание";
        revealed = true;
      },
      reduce() ? 0 : 420,
    );
  });
  document
    .querySelectorAll("[data-recipe]")
    .forEach((b) =>
      b.addEventListener("click", () => reset(+b.dataset.recipe)),
    );
  document.addEventListener("pointermove", (e) => {
    if (point) {
      angle += (e.clientX - point.x) * 0.7;
      pitch = Math.max(-28, Math.min(28, pitch - (e.clientY - point.y) * 0.25));
      point = { x: e.clientX, y: e.clientY };
      draw();
      return;
    }
    const c = e.target.closest(".specimen .card");
    if (!c || reduce()) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty(
      "--rx",
      (0.5 - (e.clientY - r.y) / r.height) * 12 + "deg",
    );
    c.style.setProperty(
      "--ry",
      ((e.clientX - r.x) / r.width - 0.5) * 18 + "deg",
    );
  });
  document.addEventListener("pointerout", (e) => {
    const c = e.target.closest(".specimen .card");
    if (c && !c.contains(e.relatedTarget)) {
      c.style.setProperty("--rx", "0deg");
      c.style.setProperty("--ry", "0deg");
    }
  });
  function draw() {
    const stage = $("#inspect-stage");
    stage.querySelector(".rotor").style.transform =
      `rotateX(${pitch}deg) rotateY(${angle}deg)`;
    stage.style.setProperty(
      "--sx",
      Math.sin((angle * Math.PI) / 180) * 18 + "px",
    );
    stage.style.setProperty(
      "--ss",
      String(0.18 + 0.82 * Math.abs(Math.cos((angle * Math.PI) / 180))),
    );
  }
  function inspect(id) {
    angle = -12;
    pitch = -4;
    $("#inspect-front").innerHTML = card(id)
      .replace("<button", "<span")
      .replace("</button>", "</span>");
    $("#inspect-title").textContent = names[id];
    $("#inspect-stage").setAttribute(
      "aria-label",
      `${names[id]} I, вращать карту`,
    );
    $("#card-lore").textContent = lore[id];
    draw();
    $("#inspect-dialog").showModal();
  }
  document.addEventListener("click", (e) => {
    const c = e.target.closest("[data-inspect]");
    if (c && !c.closest("#inspect-dialog")) inspect(c.dataset.inspect);
    if (e.target.closest("[data-about]")) $("#about-dialog").showModal();
    if (e.target.closest("[data-close]")) e.target.closest("dialog").close();
    if (e.target.matches("dialog")) {
      const r = e.target.getBoundingClientRect();
      if (
        e.clientX < r.x ||
        e.clientX > r.right ||
        e.clientY < r.y ||
        e.clientY > r.bottom
      )
        e.target.close();
    }
  });
  $("#inspect-stage").addEventListener("pointerdown", (e) => {
    point = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) =>
    $("#inspect-stage").addEventListener(type, () => (point = null)),
  );
  $("#inspect-dialog").addEventListener("close", () => (point = null));
  $("#inspect-stage").addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
      return;
    e.preventDefault();
    if (e.key === "ArrowLeft") angle -= 18;
    if (e.key === "ArrowRight") angle += 18;
    if (e.key === "ArrowUp") pitch = Math.max(-28, pitch - 5);
    if (e.key === "ArrowDown") pitch = Math.min(28, pitch + 5);
    draw();
  });
  $("#motion").addEventListener("click", (e) => {
    const still = document.body.classList.toggle("still");
    e.currentTarget.setAttribute("aria-pressed", String(still));
    e.currentTarget.setAttribute(
      "aria-label",
      still ? "Включить мерцание" : "Приостановить мерцание",
    );
    e.currentTarget
      .querySelector("path")
      .setAttribute("d", still ? "M9 6l9 6-9 6Z" : "M9 6v12M15 6v12");
  });
  try {
    if (
      localStorage.getItem("ashen-archive.next.v1") ||
      localStorage.getItem("ash-archive.main.e1") ||
      localStorage.getItem("ash-archive.early-access.v4")
    )
      $("#main-play span").textContent = "Продолжить историю";
  } catch {}
  reset(0);
})();
