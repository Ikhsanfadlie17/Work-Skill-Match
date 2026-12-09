import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const python = fileURLToPath(new URL(
  process.platform === "win32" ? ".venv/Scripts/python.exe" : ".venv/bin/python",
  root,
));
const apiPort = process.env.WORK_SKILL_API_PORT ?? "8010";

if (!existsSync(python)) {
  console.error("Siapkan virtual environment Python sesuai README sebelum menjalankan npm run dev.");
  process.exit(1);
}

const config = { cwd: root, stdio: "inherit" };
const api = spawn(python, ["-m", "uvicorn", "api:app", "--host", "127.0.0.1", "--port", apiPort], config);
const web = spawn(process.execPath, [
  fileURLToPath(new URL("node_modules/next/dist/bin/next", root)),
  "dev", "--webpack", "--hostname", "127.0.0.1", ...process.argv.slice(2),
], config);

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  api.kill();
  web.kill();
}

for (const child of [api, web]) {
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code) => stop(code ?? 1));
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
