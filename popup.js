document.addEventListener("DOMContentLoaded", () => {
  const keyScreen = document.getElementById("keyScreen");
  const chatScreen = document.getElementById("chatScreen");
  const apiKeyInput = document.getElementById("apiKeyInput");
  const saveKeyBtn = document.getElementById("saveKey");
  const input = document.getElementById("text");
  const sendBtn = document.getElementById("send");
  const chat = document.getElementById("chat");
  const clearBtn = document.getElementById("clearChat");

  let chatHistory = [];

  function showKeyScreen() {
    keyScreen.style.display = "block";
    chatScreen.style.display = "none";
    apiKeyInput.focus();
  }

  function showChat() {
    keyScreen.style.display = "none";
    chatScreen.style.display = "flex";
    setTimeout(() => input.focus(), 0);
  }

  function scrollToBottom() {
    setTimeout(() => {
      chat.scrollTop = chat.scrollHeight;
    }, 10);
  }

  function normalizeMarkdown(text) {
    if (!text) return "";
    return text
      .replace(/:\s*(\d+\.)/g, ":\n\n$1")
      .replace(/(\*\*[^*]+\*\*)\s*(\d+\.)/g, "$1\n\n$2")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function renderMessage(role, text) {
    const div = document.createElement("div");
    div.className = `msg ${role}`;

    if (role === "bot" && window.marked) {
      div.innerHTML = marked.parse(normalizeMarkdown(text));
    } else {
      div.textContent = text;
    }

    chat.appendChild(div);
    scrollToBottom();
  }

  function add(role, text) {
    chatHistory.push({ role, text });
    chrome.storage.session.set({ chatHistory });
    renderMessage(role, text);
  }

  function restoreChat() {
    const spacer = document.getElementById("spacer");
    chat.innerHTML = "";
    chat.appendChild(spacer);
    
    chatHistory.forEach(m => renderMessage(m.role, m.text));
    scrollToBottom();
  }

  chrome.storage.local.get("geminiApiKey", ({ geminiApiKey }) => {
    if (!geminiApiKey) {
      showKeyScreen();
    } else {
      chrome.storage.session.get("chatHistory", ({ chatHistory: saved }) => {
        chatHistory = saved || [];
        showChat();
        restoreChat();
      });
    }
  });

  saveKeyBtn.addEventListener("click", () => {
    const key = apiKeyInput.value.trim();
    if (!key) return;
    chrome.storage.local.set({ geminiApiKey: key }, () => {
      apiKeyInput.value = "";
      chatHistory = [];
      chrome.storage.session.remove("chatHistory");
      showChat();
    });
  });

  clearBtn.addEventListener("click", () => {
    chatHistory = [];
    chrome.storage.session.remove("chatHistory", () => {
      const spacer = document.getElementById("spacer");
      chat.innerHTML = "";
      chat.appendChild(spacer);
    });
  });

  function extractLatLngFromMapsUrl(url) {
    const match = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    return match ? { lat: Number(match[1]), lng: Number(match[2]) } : null;
  }

  function getCurrentMapsLocation(callback) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (!tab?.url?.includes("google.com/maps")) {
        callback(null);
        return;
      }
      callback(extractLatLngFromMapsUrl(tab.url));
    });
  }

  function send() {
    const text = input.value.trim();
    if (!text) return;

    input.value = "";
    add("user", text);

    getCurrentMapsLocation((location) => {
      const prompt = `You are a local travel assistant. Respond using proper Markdown. Keep your responses short and concise. Do not give unnecessary information without user asking. User location: ${location ? `lat=${location.lat}, lng=${location.lng}` : "unknown"}. Question: ${text}`;

      chrome.runtime.sendMessage({ type: "GEMINI_QUERY", prompt }, (response) => {
        if (chrome.runtime.lastError) {
          add("bot", "Error connecting to background script.");
          return;
        }
        add("bot", response || "No response.");
      });
    });
  }

  sendBtn.addEventListener("click", send);
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      send();
    }
  });
});