const { spawn } = require("child_process");

let shuttingDown = false;
let restartDelayMs = 1000;
let stableResetTimer;

const allowShutdown = process.env.ALLOW_SHUTDOWN === "true";

const scheduleRestart = (reason) => {
  console.warn(`[SERVER] Backend stopped (${reason}). Restarting in ${restartDelayMs}ms...`);
  setTimeout(start, restartDelayMs).unref();
  restartDelayMs = Math.min(restartDelayMs * 2, 10000);
};

const start = () => {
  const child = spawn(process.execPath, ["index.js"], {
    stdio: "inherit",
    cwd: __dirname,
    env: {
      ...process.env,
      KEEP_ALIVE: process.env.KEEP_ALIVE ?? "1",
    },
  });

  clearTimeout(stableResetTimer);
  stableResetTimer = setTimeout(() => {
    restartDelayMs = 1000;
  }, 30000).unref();

  child.on("error", (error) => {
    if (shuttingDown) return;
    clearTimeout(stableResetTimer);
    scheduleRestart(`spawn error ${error.message}`);
  });

  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    clearTimeout(stableResetTimer);
    const reason = signal ? `signal ${signal}` : `exit code ${code}`;
    scheduleRestart(reason);
  });
};

const shutdown = (signal) => {
  if (!allowShutdown) {
    console.warn(`[SERVER] Ignoring ${signal} (ALLOW_SHUTDOWN=false).`);
    return;
  }
  shuttingDown = true;
  console.warn(`[SERVER] Received ${signal}. Shutting down runner...`);
  process.exit(0);
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

start();
