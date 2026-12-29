// Builds the guest disk with Sparrow installed, and fetches the Debian image it lies over.
// usage: node --experimental-wasm-jspi build-image.mjs <output directory>
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { basename, join, resolve } from "node:path";
import { fetchDistro } from "unkernel/node";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = resolve(process.argv[2] ?? join(here, "out"));
mkdirSync(out, { recursive: true });
copyFileSync(await fetchDistro("debian"), join(out, "debian.erofs"));

const server = createServer((req, res) => {
  try { res.end(readFileSync(join(here, "guest", basename(req.url)))); } catch { res.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise(done => server.once("listening", done));

const image = join(out, "sparrow.img"), partial = `${image}.partial`;
rmSync(partial, { force: true });
// 10.0.2.2 is this host as the guest sees it. The CLI's --run never starts with this version, so the console is typed into
const base = `http://10.0.2.2:${server.address().port}`;
const command = `curl -fsS ${base}/setup.sh | sudo sh -s ${base} && echo setup-"ok"; sudo poweroff`;
const vm = spawn(process.execPath, ["--experimental-wasm-jspi", join(here, "node_modules/unkernel/dist/cli.mjs"),
  "--distro", join(out, "debian.erofs"), "--mem", "1024", "--cpus", "4", "--data", partial, "--timeout", "600",
  "--input", `{4}${command}\\n`], { stdio: ["ignore", "pipe", "inherit"] });
let log = "";
vm.stdout.on("data", chunk => { log += chunk; process.stdout.write(chunk); });
const code = await new Promise(done => vm.once("exit", done));
server.close();
if (code !== 0 || !log.includes("setup-ok")) throw new Error(`guest setup failed (exit ${code})`);
renameSync(partial, image);
