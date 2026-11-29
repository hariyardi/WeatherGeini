/**
 * Developer JSON viewer (FR-07).
 * Two representations of the same successful response:
 *   - formatted: pretty-printed JSON
 *   - raw: the untouched response body exactly as received
 */

const VIEWS = ["formatted", "raw"];

export function initJsonViewer() {
  const tabs = Array.from(document.querySelectorAll(".tab"));
  const panels = {
    formatted: document.getElementById("panel-formatted"),
    raw: document.getElementById("panel-raw"),
  };
  const outputs = {
    formatted: document.getElementById("json-formatted"),
    raw: document.getElementById("json-raw"),
  };
  const copyButton = document.getElementById("copy-json");
  const copyLabel = document.getElementById("copy-json-label");
  const status = document.getElementById("copy-status");

  let activeView = "formatted";
  let statusTimer = null;

  function selectView(view, { focus = false } = {}) {
    if (!VIEWS.includes(view)) return;
    activeView = view;

    for (const tab of tabs) {
      const isActive = tab.dataset.view === view;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
      if (isActive && focus) tab.focus();
    }

    for (const name of VIEWS) {
      const isActive = name === view;
      panels[name].hidden = !isActive;
      panels[name].setAttribute("aria-labelledby", `tab-${name}`);
    }
  }

  for (const tab of tabs) {
    tab.addEventListener("click", () => selectView(tab.dataset.view));

    tab.addEventListener("keydown", (event) => {
      const index = VIEWS.indexOf(activeView);
      let next = null;

      if (event.key === "ArrowRight") next = VIEWS[(index + 1) % VIEWS.length];
      else if (event.key === "ArrowLeft") next = VIEWS[(index - 1 + VIEWS.length) % VIEWS.length];
      else if (event.key === "Home") next = VIEWS[0];
      else if (event.key === "End") next = VIEWS[VIEWS.length - 1];

      if (next) {
        event.preventDefault();
        selectView(next, { focus: true });
      }
    });
  }

  function announce(message, isError = false) {
    status.textContent = message;
    status.style.color = isError ? "var(--bad)" : "";
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      status.textContent = "";
    }, 2400);
  }

  copyButton.addEventListener("click", async () => {
    const text = outputs[activeView].textContent;
    if (!text || text.startsWith("No response yet")) {
      announce("Nothing to copy yet.", true);
      return;
    }

    const ok = await copyToClipboard(text);
    announce(
      ok ? `Copied ${activeView} JSON to clipboard.` : "Copy failed — select the text and copy manually.",
      !ok
    );
  });

  /**
   * @param {object} data Parsed payload.
   * @param {string} raw  Original response body.
   */
  function setData(data, raw) {
    outputs.formatted.textContent = JSON.stringify(data, null, 2);
    outputs.raw.textContent = raw;
    status.textContent = "";
  }

  return { setData, selectView };
}

async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    // writeText can stay pending when permission is denied or the document
    // is not focused, so never let it block the UI.
    const ok = await settlesWithin(navigator.clipboard.writeText(text), 900);
    if (ok) return true;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  textarea.remove();
  return copied;
}

function settlesWithin(promise, ms) {
  return Promise.race([
    promise.then(
      () => true,
      () => false
    ),
    new Promise((resolve) => setTimeout(() => resolve(false), ms)),
  ]);
}
