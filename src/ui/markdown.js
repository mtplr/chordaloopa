// Markdown → HTML, quanto basta per il README (puro). Il testo è sempre escapato.
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const isRemote = (url) => /^[a-z][a-z0-9+.-]*:/i.test(url);

// si mostrano solo le immagini del progetto: i badge remoti offline non si vedrebbero
const image = (src, alt, width) =>
  (isRemote(src) ? "" : `<img src="${src}" alt="${alt}"${width ? ` width="${width}"` : ""} loading="lazy" />`);

function inline(text) {
  const code = [];
  return escape(text)
    .replace(/`([^`]+)`/g, (_, content) => `\u0000${code.push(content) - 1}\u0000`)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => image(src, alt))
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) =>
      (/^https?:/i.test(url) ? `<a href="${url}" target="_blank" rel="noopener">${label}</a>` : label))
    .replace(/&lt;(https?:[^\s]+?)&gt;/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${code[i]}</code>`);
}

/** Dal blocco HTML del README si tengono solo immagini e testo. */
function htmlBlock(lines) {
  const source = lines.join(" ");
  const images = [...source.matchAll(/<img\b[^>]*>/g)].map(([tag]) => {
    const attribute = (name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? "";
    return image(escape(attribute("src")), escape(attribute("alt")), escape(attribute("width")));
  }).join("");
  const text = source.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const content = `${images}${text ? inline(text) : ""}`;
  return content ? `<p>${content}</p>` : "";
}

// `\|` dentro una cella è una barra verticale, come su GitHub
const cells = (line) => line.trim().replace(/^\||(?<!\\)\|$/g, "").split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, "|"));

export function renderMarkdown(markdown) {
  const lines = markdown.replace(/\r/g, "").split("\n");
  const out = [];
  let i = 0;
  const take = (test) => {
    const taken = [];
    while (i < lines.length && test(lines[i])) taken.push(lines[i++]);
    return taken;
  };
  const startsBlock = (line) => /^(#{1,4}\s|```|\||\s*[-*]\s|<)/.test(line);

  while (i < lines.length) {
    const line = lines[i];
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (!line.trim()) i += 1;
    else if (heading) {
      out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
      i += 1;
    } else if (line.startsWith("```")) {
      i += 1;
      const code = take((l) => !l.startsWith("```"));
      i += 1;
      out.push(`<pre><code>${escape(code.join("\n"))}</code></pre>`);
    } else if (line.startsWith("|")) {
      const [head, , ...rows] = take((l) => l.startsWith("|"));
      const row = (tag, source) => `<tr>${cells(source).map((cell) => `<${tag}>${inline(cell)}</${tag}>`).join("")}</tr>`;
      out.push(`<table>${row("th", head)}${rows.map((r) => row("td", r)).join("")}</table>`);
    } else if (/^\s*[-*]\s/.test(line)) {
      const items = take((l) => /^\s*[-*]\s/.test(l));
      out.push(`<ul>${items.map((item) => `<li>${inline(item.replace(/^\s*[-*]\s+/, ""))}</li>`).join("")}</ul>`);
    } else if (line.startsWith("<") && !/^<https?:/.test(line)) {
      out.push(htmlBlock(take((l) => l.trim())));
    } else {
      i += 1;
      const rest = take((l) => l.trim() && !startsBlock(l));
      out.push(`<p>${inline([line, ...rest].join(" "))}</p>`);
    }
  }
  return out.filter(Boolean).join("\n");
}
