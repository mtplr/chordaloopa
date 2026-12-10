// Messaggio di conferma per ogni azione che cambia qualcosa.
let container = null;

export function toast(message, { error = false, duration = 2600, action } = {}) {
  if (!container) {
    container = document.createElement("div");
    container.className = "toasts";
    container.setAttribute("role", "status");
    container.setAttribute("aria-live", "polite");
    document.body.appendChild(container);
  }
  const item = document.createElement("div");
  item.className = error ? "toast error" : "toast";
  item.textContent = message;
  if (action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    button.addEventListener("click", () => {
      action.onClick();
      item.remove();
    });
    item.appendChild(button);
  }
  container.appendChild(item);
  if (duration) setTimeout(() => item.remove(), duration);
}
