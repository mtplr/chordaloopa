import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const sw = readFileSync(new URL("sw.js", root), "utf8");
const shell = [...sw.match(/APP_SHELL = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);

test("ogni file di APP_SHELL esiste (altrimenti il service worker non si installa)", () => {
  shell.forEach((path) => assert.ok(existsSync(new URL(path, root)), path));
});

test("tutti i moduli di src/ sono in APP_SHELL", () => {
  readdirSync(new URL("src/", root), { recursive: true })
    .filter((file) => file.endsWith(".js"))
    .forEach((file) => assert.ok(shell.includes(`src/${file}`), file));
});

test("tutti i campioni sono in APP_SHELL, per l'uso offline", () => {
  readdirSync(new URL("vendor/samples/", root), { recursive: true })
    .filter((file) => /\.(mp3|wav)$/.test(file))
    .forEach((file) => assert.ok(shell.includes(`vendor/samples/${file}`), file));
});
