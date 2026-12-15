import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderMarkdown } from "../src/ui/markdown.js";

test("titoli, liste, tabelle, codice", () => {
  const html = renderMarkdown("## Uso\n\n- **Space** play\n\n| A | B |\n|---|---|\n| `x_y` | 2 |\n\n```text\n<b> **no**\n```");
  assert.match(html, /<h2>Uso<\/h2>/);
  assert.match(html, /<li><strong>Space<\/strong> play<\/li>/);
  assert.match(html, /<th>A<\/th>.*<td><code>x_y<\/code><\/td>/);
  assert.match(html, /<pre><code>&lt;b&gt; \*\*no\*\*<\/code><\/pre>/);
});

test("niente HTML arbitrario, niente link relativi o immagini remote", () => {
  const html = renderMarkdown('testo <script>x</script>\n\n<p onclick="x()"><img src="icons/a.svg" onerror="y()" alt="a" /></p>\n\n[arch](architecture.md) ![b](https://img.shields.io/x)');
  assert.doesNotMatch(html, /<script|onclick|onerror|shields|href="architecture/);
  assert.match(html, /<img src="icons\/a.svg" alt="a"/);
});

test("il README del progetto si converte", () => {
  const html = renderMarkdown(readFileSync(new URL("../README.md", import.meta.url), "utf8"));
  assert.match(html, /<h2>How to use<\/h2>/);
  assert.doesNotMatch(html, /\u0000|&lt;p align/);
});

test("una barra verticale con il backslash resta nella cella", () => {
  const html = renderMarkdown("| a | b |\n|---|---|\n| `\\| C \\|` | two |");
  assert.match(html, /<td><code>\| C \|<\/code><\/td><td>two<\/td>/);
});
