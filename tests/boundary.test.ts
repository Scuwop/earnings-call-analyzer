import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

function filesUnder(dir: string): string[] {
  const absolute = path.join(process.cwd(), dir);
  const found: string[] = [];
  for (const entry of readdirSync(absolute)) {
    const full = path.join(absolute, entry);
    if (statSync(full).isDirectory()) {
      found.push(...filesUnder(path.join(dir, entry)));
      continue;
    }
    if (/\.(tsx|ts)$/.test(entry)) found.push(full);
  }
  return found;
}

describe("page views do not call the model", () => {
  it("keeps generateText out of pages and components", () => {
    const files = [...filesUnder("app"), ...filesUnder("components")].filter(
      (file) => !file.includes(`${path.sep}api${path.sep}cron${path.sep}`),
    );
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      assert.equal(source.includes("generateText"), false, file);
      assert.equal(source.includes("draftWithAi"), false, file);
      assert.equal(source.includes("scoreFiling"), false, file);
    }
  });
});
