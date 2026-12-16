chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GET_DOMAIN_NOTE") {
    chrome.storage.local.get("domainNotes").then((result) => {
      const notes = result.domainNotes || {};
      const note = notes[message.hostname] || null;

      sendResponse({
        success: true,
        note
      });
    }).catch((error) => {
      sendResponse({
        success: false,
        error: error.message
      });
    });

    return true;
  }

  if (message.type === "SAVE_DOMAIN_NOTE") {
    chrome.storage.local.get("domainNotes").then((result) => {
      const notes = result.domainNotes || {};
      const hostname = message.hostname;
      const text = (message.note || "").trim();

      if (text) {
        notes[hostname] = {
          text,
          updatedAt: new Date().toISOString()
        };
      } else {
        delete notes[hostname];
      }

      return chrome.storage.local.set({ domainNotes: notes }).then(() => {
        sendResponse({
          success: true,
          note: notes[hostname] || null
        });
      });
    }).catch((error) => {
      sendResponse({
        success: false,
        error: error.message
      });
    });

    return true;
  }

  if (message.type === "GET_ALL_NOTES") {
    chrome.storage.local.get("domainNotes").then((result) => {
      sendResponse({
        success: true,
        notes: result.domainNotes || {}
      });
    }).catch((error) => {
      sendResponse({
        success: false,
        error: error.message
      });
    });

    return true;
  }
});
