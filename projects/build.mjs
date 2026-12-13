import { build } from "esbuild";
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { projects } from "./directory/registry.ts";
const apps = ["directory", ...projects.map((p) => p.id)];
if (
  new Set(apps).size !== apps.length ||
  projects.some(
    (p) =>
      !/^[a-z][a-z0-9-]*$/.test(p.id) ||
      p.uri !== "/" + p.id + "/" ||
      p.id === "assets",
  )
)
  throw Error("Invalid registry");
for (let app of process.argv.length === 3 ? [process.argv[2]] : apps) {
  if (!apps.includes(app)) throw Error("Unknown application");
  const out = "dist/" + app,
    dir = app === "directory";
  await rm(out, { recursive: true, force: true });
  await mkdir(out + "/assets", { recursive: true });
  async function asset(file) {
    const data = await readFile(file),
      name =
        "assets/" +
        createHash("sha256").update(data).digest("hex").slice(0, 16) +
        "." +
        file.split(".").pop();
    await writeFile(out + "/" + name, data);
    return "./" + name;
  }
  const { metafile } = await build({
    entryPoints: [app + "/main.ts", app + "/style.css"],
    outdir: out,
    entryNames: "assets/[name]-[hash]",
    chunkNames: "assets/[name]-[hash]",
    format: "esm",
    splitting: true,
    bundle: true,
    loader: { ".glb": "binary" },
    minify: true,
    metafile: true,
    target: "es2022",
    legalComments: "none",
  });
  let html = await readFile(app + "/index.html", "utf8");
  for (const [name, info] of Object.entries(metafile.outputs))
    if (
      info.entryPoint === app + "/main.ts" ||
      info.entryPoint === app + "/style.css"
    )
      html = html.replace(
        "@" + name.split(".").pop(),
        "./" + name.slice(out.length + 1),
      );
  if (dir) {
    let cards = "";
    for (const p of projects)
      cards += `<article><img src="${await asset("directory/" + p.thumbnail)}" alt=""><section><small>${p.categories.join(" &nbsp; / &nbsp; ")}</small><h2>${p.name}</h2><p>${p.description}</p><p class="meta">${p.status} · v${p.version} · ${p.updated}<br>${p.stack.join(" · ")}</p><a class="launch" href="${p.uri}">Launch project &nbsp; ↗</a> ${p.source ? '<a href="' + p.source + '">Source</a>' : ""} ${p.docs ? '<a href="' + p.docs + '">Guide</a>' : ""}</section></article>`;
    html = html.replace("@cards", cards);
  } else if (app === "nullforge")
    await writeFile(
      out + "/license.txt",
      await readFile("node_modules/@babylonjs/core/license.md"),
    );
  else if (app === "gibson")
    await writeFile(out + "/license.txt", await readFile("node_modules/three/LICENSE"));
  await writeFile(out + "/index.html", html);
}
