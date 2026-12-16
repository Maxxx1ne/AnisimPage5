let activeTab = null;
let currentHostname = "";
let headingsHighlighted = false;
let imagesHighlighted = false;

const pageTitle = document.getElementById("page-title");
const pageDomain = document.getElementById("page-domain");
const statsContainer = document.getElementById("stats");
const errorContainer = document.getElementById("error");
const notesList = document.getElementById("notes-list");

const toggleWidgetButton = document.getElementById("toggle-widget");
const headingsButton = document.getElementById("highlight-headings");
const imagesButton = document.getElementById("highlight-images");

async function getActiveTab() {
  const tabs = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  activeTab = tabs[0] || null;
  return activeTab;
}

async function sendToPage(message) {
  if (!activeTab?.id) {
    throw new Error("Не удалось определить активную вкладку");
  }

  return chrome.tabs.sendMessage(activeTab.id, message);
}

function showError(message) {
  errorContainer.textContent = message;
  pageTitle.textContent = "Статистика недоступна";
  pageDomain.textContent = "";
  statsContainer.replaceChildren();
}

function renderStats(stats) {
  pageTitle.textContent = stats.title || "Без названия";
  pageDomain.textContent = stats.hostname || "";
  currentHostname = stats.hostname || "";

  const items = [
    ["Слов", stats.wordCount],
    ["Время чтения", `${stats.readingTimeMin} мин`],
    ["Заголовков", stats.headingsCount],
    ["Всего ссылок", stats.linksCount],
    ["Внешних ссылок", stats.externalLinksCount],
    ["Изображений без alt", stats.imagesWithoutAlt]
  ];

  statsContainer.replaceChildren();

  items.forEach(([label, value]) => {
    const card = document.createElement("div");
    card.className = "stat-card";

    const name = document.createElement("span");
    name.className = "stat-label";
    name.textContent = label;

    const result = document.createElement("span");
    result.className = "stat-value";
    result.textContent = String(value);

    card.append(name, result);
    statsContainer.appendChild(card);
  });
}

function updateHighlightButtons() {
  headingsButton.textContent = headingsHighlighted
    ? "Убрать подсветку заголовков"
    : "Подсветить заголовки";

  imagesButton.textContent = imagesHighlighted
    ? "Убрать подсветку изображений"
    : "Подсветить изображения без alt";
}

async function loadPageStats() {
  try {
    await getActiveTab();

    if (!activeTab?.url || !/^https?:\/\//i.test(activeTab.url)) {
      showError("На этой странице инспектор недоступен. Откройте обычный сайт с адресом http:// или https://.");
      return;
    }

    const response = await sendToPage({
      type: "GET_STATS"
    });

    if (!response?.success) {
      showError("Не удалось получить статистику страницы. Обновите вкладку и попробуйте снова.");
      return;
    }

    errorContainer.textContent = "";
    renderStats(response.stats);

    headingsHighlighted = response.headingsHighlighted;
    imagesHighlighted = response.imagesHighlighted;

    updateHighlightButtons();

    toggleWidgetButton.textContent = response.widgetCollapsed
      ? "Развернуть виджет"
      : "Свернуть виджет";
  } catch (error) {
    showError("На этой странице инспектор недоступен. Обновите страницу или откройте обычный сайт.");
  }
}

async function toggleHighlight(target) {
  const enabled = target === "headings"
    ? !headingsHighlighted
    : !imagesHighlighted;

  try {
    await sendToPage({
      type: "SET_HIGHLIGHT",
      target,
      enabled
    });

    if (target === "headings") {
      headingsHighlighted = enabled;
    } else {
      imagesHighlighted = enabled;
    }

    updateHighlightButtons();
  } catch (error) {
    showError("Не удалось изменить подсветку. Обновите страницу.");
  }
}

toggleWidgetButton.addEventListener("click", async () => {
  try {
    const response = await sendToPage({
      type: "TOGGLE_WIDGET"
    });

    if (response?.success) {
      toggleWidgetButton.textContent = response.widgetCollapsed
        ? "Развернуть виджет"
        : "Свернуть виджет";
    }
  } catch (error) {
    showError("Виджет недоступен на этой странице.");
  }
});

headingsButton.addEventListener("click", () => {
  toggleHighlight("headings");
});

imagesButton.addEventListener("click", () => {
  toggleHighlight("images");
});

async function loadNotes() {
  try {
    const response = await chrome.runtime.sendMessage({
      type: "GET_ALL_NOTES"
    });

    if (!response?.success) {
      notesList.textContent = "Не удалось загрузить заметки.";
      return;
    }

    renderNotes(response.notes || {});
  } catch (error) {
    notesList.textContent = "Ошибка при загрузке заметок.";
  }
}

function renderNotes(notes) {
  notesList.replaceChildren();

  const entries = Object.entries(notes);

  if (entries.length === 0) {
    notesList.textContent = "Пока нет сохранённых заметок.";
    return;
  }

  entries.forEach(([hostname, note]) => {
    const item = document.createElement("div");
    item.className = "note-item";

    const domain = document.createElement("div");
    domain.className = "note-domain";
    domain.textContent = hostname;

    const text = document.createElement("div");
    text.className = "note-text";
    text.textContent = note.text;

    const actions = document.createElement("div");
    actions.className = "note-actions";

    const openButton = document.createElement("button");
    openButton.textContent = "Открыть сайт";

    openButton.addEventListener("click", async () => {
      await chrome.tabs.create({
        url: `https://${hostname}`
      });
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete";
    deleteButton.textContent = "Удалить";

    deleteButton.addEventListener("click", async () => {
      await deleteNote(hostname);
    });

    actions.append(openButton, deleteButton);
    item.append(domain, text, actions);
    notesList.appendChild(item);
  });
}

async function deleteNote(hostname) {
  try {
    const response = await chrome.runtime.sendMessage({
      type: "SAVE_DOMAIN_NOTE",
      hostname,
      note: ""
    });

    if (!response?.success) {
      return;
    }

    if (hostname === currentHostname && activeTab?.id) {
      try {
        await sendToPage({
          type: "SYNC_NOTE",
          note: ""
        });
      } catch (error) {
      }
    }

    await loadNotes();
  } catch (error) {
    notesList.textContent = "Не удалось удалить заметку.";
  }
}

async function initialize() {
  await loadPageStats();
  await loadNotes();
}

initialize();
