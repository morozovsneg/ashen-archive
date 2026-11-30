const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ channel: "msedge", headless: true });
  for (const [w, h] of [
    [1659, 1253],
    [390, 706],
    [1008, 600],
  ]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto("http://127.0.0.1:18820/design/table-lab/index.html?v=4.1");
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${__dirname}/evidence/refinement-${w}.png` });
    const data = await p.evaluate(() => ({
      title: getComputedStyle(document.querySelector(".forge-mark"))
        .writingMode,
      locked: !!document.querySelector(".catalyst-seat.locked .icon"),
      horizontal: document.documentElement.scrollWidth <= innerWidth,
      header: document
        .querySelector("#progress-open")
        .getBoundingClientRect()
        .toJSON(),
    }));
    if (
      data.header.top < 0 ||
      data.header.right > w ||
      data.title !== "horizontal-tb" ||
      !data.locked ||
      !data.horizontal
    )
      throw Error(JSON.stringify(data));
    console.log(w, data);
    await p.close();
  }
  await b.close();
})();
