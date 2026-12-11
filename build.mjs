import { build } from "esbuild";
import {readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";

const worker = await build({
  entryPoints: ["src/phase-worker.mjs"],
  bundle: true, minify: true, write: false, external: ["node:module"],
  loader: { ".wasm": "binary" },
});
await build({
  entryPoints: ["src/grain-3d.js"],
  bundle: true, minify: true, format: "iife", globalName: "Grain3D", outfile: "grain-3d.bundle.js",
  plugins: [{
    name: "embed-phase-worker",
    setup(plugin) {
      plugin.onResolve({ filter: /^phase-worker-source$/ }, () => ({ path: "phase-worker", namespace: "embedded" }));
      plugin.onLoad({ filter: /.*/, namespace: "embedded" }, () => ({ contents: worker.outputFiles[0].text, loader: "text" }));
    },
  }],
});

// A new deployment must not load a previously cached geometry engine.
const revision=createHash("sha256").update(await readFile("grain-3d.bundle.js")).digest("hex").slice(0,12);
const html=await readFile("index.html","utf8");
await writeFile("index.html",html.replace(/src="\.\/grain-3d\.bundle\.js(?:\?v=[^"]*)?"/,
  `src="./grain-3d.bundle.js?v=${revision}"`));

