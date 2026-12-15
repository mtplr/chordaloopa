// Copia un testo negli appunti, anche dove l'API asincrona non c'è.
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
