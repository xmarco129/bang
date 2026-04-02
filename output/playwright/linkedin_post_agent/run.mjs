import { spawn } from "node:child_process";

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      shell: false
    });

    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${command} exited with code ${code}`));
      }
    });

    child.on("error", reject);
  });
}

async function main() {
  const forwarded = process.argv.slice(2);
  await run("node", ["collect.mjs", ...forwarded]);
  await run("node", ["analyze.mjs"]);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
