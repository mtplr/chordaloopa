// In-app guide: it is the README, so it stays in step with the GitHub page.
import { renderMarkdown } from "./markdown.js";

export function initGuide() {
  const dialog = document.getElementById("guide");
  const content = document.getElementById("guideContent");
  let loaded = false;

  document.getElementById("guideBtn").addEventListener("click", async () => {
    dialog.showModal();
    if (loaded) return;
    content.textContent = "Loading…";
    try {
      const response = await fetch(new URL("../../README.md", import.meta.url));
      if (!response.ok) throw new Error(String(response.status));
      content.innerHTML = renderMarkdown(await response.text());
      loaded = true;
    } catch (error) {
      console.error(error);
      content.textContent = "The guide could not be loaded. Check your connection and open it again.";
    }
  });
  document.getElementById("guideClose").addEventListener("click", () => dialog.close());
}
