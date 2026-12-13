// Claude Code hook: exit code 2 sends the checker's errors back to Claude to fix.
// PostToolUse checks the Markdown file just edited. Stop checks every Markdown file,
// which also catches edits made through shell commands.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const input = JSON.parse(readFileSync(0, "utf8"));
const args = [];
if (input.hook_event_name === "PostToolUse") {
  const file = input.tool_input?.file_path;
  if (!file?.endsWith(".md") || !existsSync(file)) process.exit(0);
  args.push(file);
} else if (input.stop_hook_active) {
  process.exit(0); // Claude was already sent back once; don't loop forever.
}

const root = fileURLToPath(new URL("..", import.meta.url));
if (!existsSync(new URL("../node_modules/mermaid", import.meta.url))) {
  console.error("The Mermaid check can't run: dependencies are missing. Run `npm ci` in the repo root.");
  process.exit(2);
}
const result = spawnSync(process.execPath, ["scripts/check-mermaid.js", ...args], { cwd: root, encoding: "utf8" });
if (result.status !== 0) {
  console.error(`Mermaid check failed. Fix it, then confirm with \`npm run check:mermaid\`.\n\n${result.stderr}`);
  process.exit(2);
}
