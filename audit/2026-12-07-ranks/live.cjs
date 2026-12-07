const fs = require("fs"),
  crypto = require("crypto"),
  { execFileSync } = require("child_process");
const root = require("path").resolve(__dirname, "../.."),
  commit = process.env.ASHEN_COMMIT || execFileSync("git", ["rev-parse", "HEAD"], { cwd: root }).toString().trim(),
  origin = "https://morozovsneg.github.io/ashen-archive/";
const names = execFileSync(
  "git",
  ["diff-tree", "--no-commit-id", "--name-only", "-r", commit],
  { cwd: root },
)
  .toString()
  .trim()
  .split(/\r?\n/);
const files = names.filter(
  (f) =>
    f.startsWith("assets/runtime/") ||
    /^(game.html|index.html|website\.(css|js)|(ui\/(kit|assets)|next\/engine)\.js|design\/table-lab\/.*\.(js|css|html))$/.test(
      f,
    ),
);
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
const expected = Object.fromEntries(
  files.map((f) => [
    f,
    hash(execFileSync("git", ["show", commit + ":" + f], { cwd: root })),
  ]),
);
async function get(f) {
  const r = await fetch(origin + f + "?release=5.4.6&probe=" + Date.now(), {
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw Error(f + ":" + r.status);
  return Buffer.from(await r.arrayBuffer());
}
(async () => {
  let deployed = false;
  for (let i = 0; i < 18; i++) {
    try {
      if (hash(await get("game.html")) === expected["game.html"]) {
        deployed = true;
        break;
      }
    } catch {}
    if (i < 17) await new Promise((r) => setTimeout(r, 10000));
  }
  if (!deployed) throw Error("Pages is not updated yet");
  const checked = [];
  for (let i = 0; i < files.length; i += 4) {
    const batch = await Promise.allSettled(
      files.slice(i, i + 4).map(async (f) => {
        const actual = hash(await get(f));
        if (actual !== expected[f]) throw Error("Mismatch:" + f);
        return { file: f, sha256: actual };
      }),
    );
    for (const r of batch) {
      if (r.status === "rejected") throw r.reason;
      checked.push(r.value);
    }
  }
  fs.writeFileSync(
    __dirname + "/LIVE.json",
    JSON.stringify(
      {
        commit,
        url: origin + "game.html?v=5.4.6",
        checkedAt: new Date().toISOString(),
        files: checked,
      },
      null,
      2,
    ),
  );
  console.log("Public Git blobs matched: " + checked.length);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
