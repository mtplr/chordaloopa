import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const sw = readFileSync(new URL("sw.js", root), "utf8");
const shell = [...sw.match(/APP_SHELL = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);

test("every file in APP_SHELL exists (otherwise the service worker does not install)", () => {
  shell.forEach((path) => assert.ok(existsSync(new URL(path, root)), path));
});

test("every module in src/ is in APP_SHELL", () => {
  readdirSync(new URL("src/", root), { recursive: true })
    .filter((file) => file.endsWith(".js"))
    .forEach((file) => assert.ok(shell.includes(`src/${file}`), file));
});

test("every sample is in APP_SHELL, for offline use", () => {
  readdirSync(new URL("vendor/samples/", root), { recursive: true })
    .filter((file) => /\.(mp3|wav)$/.test(file))
    .forEach((file) => assert.ok(shell.includes(`vendor/samples/${file}`), file));
});
