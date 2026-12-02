import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { bumpNextVersion, bumpPatch, WINDOWS_CARGO_LOCK } from "./version-bump.mjs";

test("bumps only a complete three-part numeric version", () => {
  assert.equal(bumpPatch("1.0.55"), "1.0.56");
  assert.throws(() => bumpPatch("1.0.55beta"), /Unsupported version format/u);
  assert.throws(() => bumpPatch("1.0"), /Unsupported version format/u);
  assert.throws(() => bumpPatch("1.0.5.5"), /Unsupported version format/u);
});

test("keeps the Windows crate lock entry in sync on a version bump", (t) => {
  const root = mkdtempSync(join(tmpdir(), "cxapp-version-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const changelog = join(root, "assist", "documentation", "CHANGELOG.md");
  const lock = join(root, WINDOWS_CARGO_LOCK);
  mkdirSync(dirname(changelog), { recursive: true });
  mkdirSync(dirname(lock), { recursive: true });
  writeFileSync(join(root, "package.json"), '{"version":"1.0.82"}\n');
  writeFileSync(changelog, "Current version: 1.0.82\n");
  const otherPackage = '[[package]]\nname = "other"\nversion = "1.0.82"\n';
  writeFileSync(lock, '[[package]]\nname = "cxapp-windows"\nversion = "1.0.63"\n\n' + otherPackage);

  bumpNextVersion(root, "test version bump", { databaseUpdate: false });

  assert.equal(
    readFileSync(lock, "utf8"),
    '[[package]]\nname = "cxapp-windows"\nversion = "1.0.83"\n\n' + otherPackage
  );
});
