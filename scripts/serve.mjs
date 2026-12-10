// Member 6: Serve the simulator locally and open it in the default browser.
// Personal tests: src/starters/member-6-gui.ts
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";

const root = new URL("../", import.meta.url);
const formats = new Map([["html","text/html"],["js","text/javascript"],["css","text/css"],["asm","text/plain"]]);
const files = new Map([["/","web/index.html"],["/app.js","web/app.js"],["/app.css","web/app.css"],
  ["/fixtures/project-loop.asm","fixtures/project-loop.asm"]]);
const server = createServer(async (request, response) => {
  const path = new URL(request.url, "http://127.0.0.1").pathname;
  const file = files.get(path) ?? (/^\/dist\/[a-z-]+\.js$/.test(path) ? path.slice(1) : null);
  if (!file) {
    response.writeHead(404).end("Not found");
    return;
  }
  try {
    const body = await readFile(new URL(file, root));
    const type = formats.get(file.split(".").at(-1));
    response.writeHead(200, {"Content-Type": type + "; charset=utf-8", "X-Content-Type-Options": "nosniff"}).end(body);
  } catch (error) {
    response.writeHead(error.code === "ENOENT" ? 404 : 500).end("Could not load file");
  }
});
server.listen(Number(process.env.PORT ?? 0), "127.0.0.1", () => {
  const url = "http://127.0.0.1:" + server.address().port + "/";
  console.log("Simulator: " + url);
  if (process.argv.includes("--no-open")) return;
  const [command, args] = process.platform === "win32" ? ["rundll32.exe", ["url.dll,FileProtocolHandler", url]] :
    process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  const browser = spawn(command, args, {stdio:"ignore", windowsHide:true});
  browser.on("error", () => console.log("Open the simulator URL manually."));
  browser.unref();
});
