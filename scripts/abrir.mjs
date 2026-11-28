import { spawn } from "node:child_process";
import { request } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = 43124;
const url = `http://127.0.0.1:${port}/`;

function ping() {
  return new Promise((resolve) => {
    const req = request(url, { method: "GET", timeout: 1500 }, (res) => {
      res.resume();
      resolve(Boolean(res.statusCode && res.statusCode < 500));
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.end();
  });
}

function openBrowser(target) {
  const child =
    process.platform === "win32"
      ? spawn("cmd", ["/c", "start", "", target], { detached: true, stdio: "ignore" })
      : spawn(process.platform === "darwin" ? "open" : "xdg-open", [target], { detached: true, stdio: "ignore" });
  child.unref();
}

if (!(await ping())) {
  const child = spawn("npm", ["run", "dev"], {
    cwd: root,
    detached: true,
    stdio: "ignore",
    shell: process.platform === "win32",
  });
  child.unref();
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (await ping()) {
      ready = true;
      break;
    }
  }
  if (!ready) {
    console.error("Suscroll no ha arrancado. En esta carpeta ejecuta: npm install && npm run dev");
    process.exit(1);
  }
}

openBrowser(url);
console.log(`Suscroll está en ${url}`);
