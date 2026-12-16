(() => {
  if (document.getElementById("page-lens-host")) {
    return;
  }

  const host = document.createElement("div");
  host.id = "page-lens-host";
  document.documentElement.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = `
    :host {
      all: initial;
    }

    .panel {
      position: fixed;
      right: 20px;
      bottom: 20px;
      width: 290px;
      max-height: 80vh;
      overflow-y: auto;
      z-index: 2147483647;
      background: #ffffff;
      color: #172033;
      border: 1px solid #dce2ed;
      border-radius: 14px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
      font: 14px/1.5 Arial, sans-serif;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 14px;
      background: #253b80;
      color: white;
      border-radius: 13px 13px 0 0;
      font-weight: bold;
    }

    button {
      border: 0;
      border-radius: 7px;
      padding: 7px 10px;
      background: #e8edff;
      color: #253b80;
      cursor: pointer;
      font: inherit;
    }

    button:hover {
      background: #d6e0ff;
    }

    .header button {
      background: transparent;
      color: white;
      font-size: 18px;
      padding: 0 5px;
    }

    .body {
      padding: 13px;
    }

    .stat {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      padding: 5px 0;
      border-bottom: 1px solid #edf0f5;
    }

    .stat span:last-child {
      font-weight: bold;
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-top: 12px;
    }

    textarea {
      box-sizing: border-box;
      width: 100%;
      min-height: 75px;
      margin-top: 8px;
      padding: 9px;
      resize: vertical;
      border: 1px solid #cbd3e1;
      border-radius: 7px;
      font: inherit;
    }

    .note-title {
      display: block;
      margin-top: 14px;
      font-weight: bold;
    }

    .status {
      min-height: 20px;
      margin-top: 7px;
      color: #247044;
      font-size: 12px;
    }

    .collapsed .body {
      display: none;
    }
  `;

  const panel = document.createElement("div");
  panel.className = "panel";

  const header = document.createElement("div");
  header.className = "header";

  const title = document.createElement("span");
  title.textContent = "Page Lens";

  const collapseButton = document.createElement("button");
  collapseButton.textContent = "−";
  collapseButton.setAttribute("aria-label", "Свернуть виджет");

  header.append(title, collapseButton);

  const body = document.createElement("div");
  body.className = "body";

  const statsContainer = document.createElement("div");

  const actions = document.createElement("div");
  actions.className = "actions";

  const refreshButton = document.createElement("button");
  refreshButton.textContent = "Обновить";

  const headingsButton = document.createElement("button");
  headingsButton.textContent = "Заголовки";

  const imagesButton = document.createElement("button");
  imagesButton.textContent = "Изображения";

  actions.append(refreshButton, headingsButton, imagesButton);

  const noteTitle = document.createElement("label");
  noteTitle.className = "note-title";
  noteTitle.textContent = "Заметка для домена";

  const noteInput = document.createElement("textarea");
  noteInput.placeholder = "Введите заметку об этом сайте...";

  const saveButton = document.createElement("button");
  saveButton.textContent = "Сохранить заметку";

  const status = document.createElement("div");
  status.className = "status";

  body.append(
    statsContainer,
    actions,
    noteTitle,
    noteInput,
    saveButton,
    status
  );

  panel.append(header, body);
  shadow.append(style, panel);

  let headingsHighlighted = false;
  let imagesHighlighted = false;
  let widgetCollapsed = false;

  function collectPageStats() {
    const pageText = document.body?.innerText || "";
    const widgetText = host.shadowRoot?.textContent || "";
    const cleanText = pageText.replace(widgetText, " ");
    const words = cleanText.match(/\S+/g) || [];

    const links = Array.from(document.querySelectorAll("a[href]"));
    const images = Array.from(document.images);

    return {
      title: document.title,
      hostname: location.hostname,
      wordCount: words.length,
      readingTimeMin: Math.max(1, Math.ceil(words.length / 200)),
      headingsCount: document.querySelectorAll("h1, h2, h3").length,
      linksCount: links.length,
      externalLinksCount: links.filter((link) => {
        try {
          return new URL(link.href).hostname !== location.hostname;
        } catch {
          return false;
        }
      }).length,
      imagesWithoutAlt: images.filter((image) => {
        return !image.hasAttribute("alt") || !image.getAttribute("alt").trim();
      }).length
    };
  }

  function renderStats(stats) {
    statsContainer.replaceChildren();

    const rows = [
      ["Страница", stats.title],
      ["Домен", stats.hostname],
      ["Слов", stats.wordCount],
      ["Чтение, мин", stats.readingTimeMin],
      ["Заголовков", stats.headingsCount],
      ["Ссылок", stats.linksCount],
      ["Внешних ссылок", stats.externalLinksCount],
      ["Изображений без alt", stats.imagesWithoutAlt]
    ];

    rows.forEach(([label, value]) => {
      const row = document.createElement("div");
      row.className = "stat";

      const name = document.createElement("span");
      name.textContent = label;

      const result = document.createElement("span");
      result.textContent = String(value);

      row.append(name, result);
      statsContainer.appendChild(row);
    });
  }

  function setStatus(message) {
    status.textContent = message;
  }

  function sendMessage(message) {
    return chrome.runtime.sendMessage(message).catch(() => null);
  }

  async function loadNote() {
    const result = await sendMessage({
      type: "GET_DOMAIN_NOTE",
      hostname: location.hostname
    });

    noteInput.value = result?.note?.text || "";
  }

  async function saveNote() {
    const result = await sendMessage({
      type: "SAVE_DOMAIN_NOTE",
      hostname: location.hostname,
      note: noteInput.value
    });

    setStatus(result?.success ? "Заметка сохранена" : "Не удалось сохранить заметку");
  }

  function toggleHeadings(enabled) {
    headingsHighlighted = enabled;

    document.querySelectorAll("h1, h2, h3").forEach((heading) => {
      heading.style.outline = enabled ? "2px solid #2583ff" : "";
      heading.style.outlineOffset = enabled ? "2px" : "";
    });
  }

  function toggleImages(enabled) {
    imagesHighlighted = enabled;

    document.querySelectorAll("img").forEach((image) => {
      const missingAlt = !image.hasAttribute("alt") || !image.getAttribute("alt").trim();

      image.style.outline = enabled && missingAlt ? "3px solid #e53935" : "";
      image.style.outlineOffset = enabled && missingAlt ? "2px" : "";
    });
  }

  function toggleWidget() {
    widgetCollapsed = !widgetCollapsed;
    panel.classList.toggle("collapsed", widgetCollapsed);
    collapseButton.textContent = widgetCollapsed ? "+" : "−";
  }

  function refresh() {
    renderStats(collectPageStats());
  }

  refreshButton.addEventListener("click", refresh);
  collapseButton.addEventListener("click", toggleWidget);
  headingsButton.addEventListener("click", () => {
    toggleHeadings(!headingsHighlighted);
  });
  imagesButton.addEventListener("click", () => {
    toggleImages(!imagesHighlighted);
  });
  saveButton.addEventListener("click", saveNote);

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "GET_STATS") {
      sendResponse({
        success: true,
        stats: collectPageStats(),
        widgetCollapsed,
        headingsHighlighted,
        imagesHighlighted
      });
    }

    if (message.type === "TOGGLE_WIDGET") {
      toggleWidget();
      sendResponse({ success: true, widgetCollapsed });
    }

    if (message.type === "SET_HIGHLIGHT") {
      if (message.target === "headings") {
        toggleHeadings(Boolean(message.enabled));
      }

      if (message.target === "images") {
        toggleImages(Boolean(message.enabled));
      }

      sendResponse({
        success: true,
        headingsHighlighted,
        imagesHighlighted
      });
    }

    if (message.type === "SYNC_NOTE") {
      noteInput.value = message.note || "";
      setStatus("Заметка обновлена");
      sendResponse({ success: true });
    }

    return true;
  });

  refresh();
  loadNote();
})();
