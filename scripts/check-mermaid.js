// Parses every ```mermaid block in the repo's Markdown files with Mermaid's own parser.
// Usage: node scripts/check-mermaid.js [file.md ...]   (default: every non-ignored .md file)
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

// Mermaid needs a DOM, and reads these globals when it is imported.
const { window } = new JSDOM("");
globalThis.window = window;
globalThis.document = window.document;
const { default: mermaid } = await import("mermaid");

function markdownFiles() {
  const args = ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "*.md"];
  return execFileSync("git", args, { encoding: "utf8" }).split("\0").filter(Boolean).filter(existsSync);
}

function mermaidBlocks(text) {
  const blocks = [];
  let fence = null;
  text.split(/\r?\n/).forEach((line, i) => {
    if (fence) {
      const close = line.match(/^\s*(`{3,}|~{3,})\s*$/);
      if (close && close[1][0] === fence.mark[0] && close[1].length >= fence.mark.length) {
        if (fence.mermaid) blocks.push(fence);
        fence = null;
      } else {
        fence.lines.push(line.slice(Math.min(fence.indent, line.search(/\S|$/))));
      }
      return;
    }
    const open = line.match(/^(\s*)(`{3,}|~{3,})\s*([^\s`]*)/);
    if (open) {
      fence = { indent: open[1].length, mark: open[2], mermaid: open[3].toLowerCase() === "mermaid", line: i + 1, lines: [] };
    }
  });
  if (fence?.mermaid) blocks.push({ ...fence, unclosed: true });
  return blocks;
}

const files = process.argv.length > 2 ? process.argv.slice(2) : markdownFiles();
let checked = 0;
let failed = 0;
for (const file of files) {
  for (const block of mermaidBlocks(readFileSync(file, "utf8"))) {
    checked++;
    try {
      if (block.unclosed) throw new Error("the mermaid code fence is never closed");
      await mermaid.parse(block.lines.join("\n"));
    } catch (error) {
      failed++;
      console.error(`${file}:${block.line}: invalid Mermaid diagram\n${error.message}\n`);
    }
  }
}
console.log(`Checked ${checked} Mermaid diagram(s): ${failed} invalid.`);
process.exitCode = failed ? 1 : 0;
