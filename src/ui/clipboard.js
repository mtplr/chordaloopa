// Copies a text to the clipboard, even where the async API is missing.
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (_error) {
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    document.execCommand("copy");
    helper.remove();
  }
}
