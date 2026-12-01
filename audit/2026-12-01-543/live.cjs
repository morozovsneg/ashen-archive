const fs = require("node:fs"),
  crypto = require("node:crypto"),
  { execFileSync } = require("node:child_process");
const root = require("node:path").resolve(__dirname, "../..");
const origin = "https://morozovsneg.github.io/ashen-archive/",
  commit = "c170a95";
const files = [
  "game.html",
  "index.html",
  "design/table-lab/table.js",
  "design/table-lab/atlas54.css",
  "next/storage.js",
];
const expected = Object.fromEntries(
  files.map((path) => [
    path,
    execFileSync("git", ["show", commit + ":" + path], { cwd: root }),
  ]),
);
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
async function get(path) {
  const r = await fetch(origin + path + "?release=5.4.3&check=" + Date.now(), {
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw Error(path + ":" + r.status);
  return Buffer.from(await r.arrayBuffer());
}
(async () => {
  let deployed = false;
  for (let i = 0; i < 15; i++) {
    try {
      const b = await get("game.html");
      if (hash(b) === hash(expected["game.html"])) {
        deployed = true;
        break;
      }
    } catch {}
    if (i < 14) await new Promise((r) => setTimeout(r, 10000));
  }
  if (!deployed) throw Error("Pages has not deployed expected game.html");
  const checked = [];
  for (const path of files) {
    const actual = await get(path),
      want = hash(expected[path]);
    if (hash(actual) !== want) throw Error("Public mismatch: " + path);
    checked.push({ path, sha256: want, matched: true });
  }
  fs.writeFileSync(
    __dirname + "/LIVE.json",
    JSON.stringify(
      {
        commit,
        url: origin + "game.html?v=5.4.3",
        checkedAt: new Date().toISOString(),
        files: checked,
      },
      null,
      2,
    ),
  );
  console.log("Published 5.4.3; five runtime files match Git blobs");
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
