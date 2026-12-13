const conversationElement = document.querySelector("#conversation");
const conversationTitle = document.querySelector("#conversation-title");
const conversationScroll = document.querySelector("#conversation-scroll");
const recentList = document.querySelector("#recent-list");
const modelSelect = document.querySelector("#model-select");
const providerSelect = document.querySelector("#provider-select");
const input = document.querySelector("#chat-input");
const sendButton = document.querySelector("#send-button");
const errorMessage = document.querySelector("#chat-error");
const connectionStatus = document.querySelector("#connection-status");
const sidebar = document.querySelector(".chat-sidebar");
const chatFrame = document.querySelector(".chat-frame");
const sidebarToggle = document.querySelector("#sidebar-toggle");
const sidebarScrim = document.querySelector("#sidebar-scrim");
const storageKey = "velvetdraft.chatHistory.v1";
let conversations = [];
let currentId = null;
let sending = false;

function setMobileHistoryOpen(open) {
  sidebar.classList.toggle("mobile-open", open);
  sidebarScrim.hidden = !open;
  const isMobile = window.matchMedia("(max-width: 560px)").matches;
  const expanded = isMobile ? open : !chatFrame.classList.contains("sidebar-collapsed");
  sidebarToggle.setAttribute("aria-expanded", String(expanded));
  sidebarToggle.setAttribute("aria-label", isMobile
    ? (open ? "Close chat history" : "Open chat history")
    : (expanded ? "Collapse sidebar" : "Expand sidebar"));
}

function toggleSidebar() {
  if (window.matchMedia("(max-width: 560px)").matches) {
    setMobileHistoryOpen(!sidebar.classList.contains("mobile-open"));
    return;
  }
  const collapsed = chatFrame.classList.toggle("sidebar-collapsed");
  sidebarToggle.setAttribute("aria-expanded", String(!collapsed));
  sidebarToggle.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
}

function syncSidebarButton() {
  if (window.matchMedia("(max-width: 560px)").matches) {
    sidebarToggle.setAttribute("aria-expanded", String(sidebar.classList.contains("mobile-open")));
    sidebarToggle.setAttribute("aria-label", sidebar.classList.contains("mobile-open") ? "Close chat history" : "Open chat history");
  } else {
    sidebar.classList.remove("mobile-open");
    sidebarScrim.hidden = true;
    sidebarToggle.setAttribute("aria-expanded", String(!chatFrame.classList.contains("sidebar-collapsed")));
    sidebarToggle.setAttribute("aria-label", chatFrame.classList.contains("sidebar-collapsed") ? "Expand sidebar" : "Collapse sidebar");
  }
}

function setConnectionStatus(connected, message) {
  connectionStatus.classList.toggle("connected", connected);
  connectionStatus.classList.toggle("disconnected", !connected);
  connectionStatus.lastElementChild.textContent = message;
}

function loadHistory() {
  try {
    const saved = localStorage.getItem(storageKey);
    conversations = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(conversations)) throw new Error("Chat history has an unexpected format.");
  } catch (error) {
    errorMessage.textContent = `Could not read this browser's saved chats: ${error.message}`;
    errorMessage.hidden = false;
    conversations = [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(conversations));
  } catch (error) {
    errorMessage.textContent = `Could not save chat history in this browser: ${error.message}`;
    errorMessage.hidden = false;
  }
}

function formatDate(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Saved conversation";
  const elapsedDays = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (elapsedDays < 1) return "Today";
  if (elapsedDays === 1) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function renderRecentList() {
  recentList.replaceChildren();
  if (conversations.length === 0) {
    const empty = document.createElement("p");
    empty.className = "recent-empty";
    empty.textContent = "Your conversations will appear here.";
    recentList.append(empty);
    return;
  }
  const ordered = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
  for (const chat of ordered) {
    const button = document.createElement("button");
    button.className = `recent-item${chat.id === currentId ? " selected" : ""}`;
    button.type = "button";
    const title = document.createElement("strong");
    title.textContent = chat.title;
    const date = document.createElement("span");
    date.textContent = formatDate(chat.updatedAt);
    button.append(title, date);
    button.addEventListener("click", () => {
      setMobileHistoryOpen(false);
      openConversation(chat.id);
    });
    recentList.append(button);
  }
}

function createEmptyState() {
  const empty = document.createElement("div");
  empty.className = "chat-empty";
  const mark = document.createElement("span");
  mark.className = "chat-empty-mark";
  mark.setAttribute("aria-hidden", "true");
  mark.textContent = "✳";
  const heading = document.createElement("h2");
  heading.textContent = "Where should the story go?";
  const description = document.createElement("p");
  description.textContent = "Talk through a character, untangle a plot point, or ask your local model to help you find the next line.";
  empty.append(mark, heading, description);
  return empty;
}

function appendMessage(message) {
  const wrapper = document.createElement("article");
  wrapper.className = `chat-message ${message.role}`;
  const avatar = document.createElement("span");
  avatar.className = "message-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = message.role === "assistant" ? "v." : "YOU";
  const body = document.createElement("div");
  body.className = "message-body";
  const role = document.createElement("span");
  role.className = "message-role";
  role.textContent = message.role === "assistant" ? "VELVETDRAFT" : "YOU";
  const text = document.createElement("p");
  text.className = "message-text";
  text.textContent = message.content;
  body.append(role, text);
  wrapper.append(avatar, body);
  conversationElement.append(wrapper);
}

function renderConversation() {
  const chat = conversations.find((entry) => entry.id === currentId);
  conversationElement.replaceChildren();
  if (!chat || chat.messages.length === 0) {
    conversationElement.append(createEmptyState());
    conversationTitle.textContent = "A new conversation";
  } else {
    conversationTitle.textContent = chat.title;
    chat.messages.forEach(appendMessage);
  }
  renderRecentList();
  conversationScroll.scrollTop = conversationScroll.scrollHeight;
}

function startNewConversation() {
  setMobileHistoryOpen(false);
  currentId = null;
  input.value = "";
  errorMessage.hidden = true;
  renderConversation();
  input.focus();
}

function openConversation(id) {
  currentId = id;
  errorMessage.hidden = true;
  renderConversation();
}

async function loadModels() {
  modelSelect.disabled = true;
  sendButton.disabled = true;
  setConnectionStatus(false, providerSelect.value === "openrouter" ? "Connecting to OpenRouter" : "Connecting to LM Studio");
  try {
    const { provider, count } = await window.VelvetProviders.loadModels();
    if (provider === "openrouter") {
      setConnectionStatus(true, `OpenRouter catalog · ${count} text models`);
    } else {
      setConnectionStatus(true, count ? `LM Studio connected · ${count} models` : "LM Studio connected · no text models");
    }
  } catch (error) {
    modelSelect.replaceChildren(new Option(`${providerSelect.value === "openrouter" ? "OpenRouter" : "LM Studio"} unavailable`, ""));
    modelSelect.disabled = true;
    setConnectionStatus(false, `${providerSelect.value === "openrouter" ? "OpenRouter" : "LM Studio"} unavailable`);
    errorMessage.textContent = `${error.message} Check the provider connection, then try again.`;
    errorMessage.hidden = false;
  }
  updateSendButton();
}

function updateSendButton() {
  sendButton.disabled = sending || !modelSelect.value || !input.value.trim();
}

function titleFromMessage(text) {
  const words = text.trim().split(/\s+/);
  const title = words.slice(0, 6).join(" ");
  return title.length > 45 ? `${title.slice(0, 42)}…` : `${title}${words.length > 6 ? "…" : ""}`;
}

function persistCurrentChat(chat) {
  chat.updatedAt = Date.now();
  saveHistory();
  renderRecentList();
}

async function sendMessage(text) {
  const content = text.trim();
  if (!content || sending || !modelSelect.value) return;
  errorMessage.hidden = true;
  const provider = window.VelvetProviders.getProvider();
  let apiKey = "";
  if (provider === "openrouter") {
    try {
      apiKey = window.VelvetProviders.getApiKey();
    } catch (error) {
      errorMessage.textContent = error.message;
      errorMessage.hidden = false;
      return;
    }
    if (!apiKey) {
      errorMessage.textContent = "Add your OpenRouter API key in Settings before sending a message.";
      errorMessage.hidden = false;
      document.querySelector("#openrouter-settings-button").click();
      return;
    }
  }
  let chat = conversations.find((entry) => entry.id === currentId);
  if (!chat) {
    chat = { id: crypto.randomUUID(), title: titleFromMessage(content), updatedAt: Date.now(), messages: [] };
    conversations.push(chat);
    currentId = chat.id;
  }
  chat.messages.push({ role: "user", content });
  if (chat.messages.length === 1) chat.title = titleFromMessage(content);
  chat.provider = provider;
  chat.model = modelSelect.value;
  persistCurrentChat(chat);
  input.value = "";
  sending = true;
  updateSendButton();
  renderConversation();

  const thinking = document.createElement("div");
  thinking.className = "assistant-thinking";
  thinking.innerHTML = '<span class="loading-indicator" aria-hidden="true"></span><span>Thinking with your local model…</span>';
  conversationElement.append(thinking);
  conversationScroll.scrollTop = conversationScroll.scrollHeight;
  try {
    const headers = { "Content-Type": "application/json" };
    if (provider === "openrouter") headers.Authorization = `Bearer ${apiKey}`;
    const response = await fetch(provider === "openrouter" ? "/api/openrouter/chat" : "/api/chat", {
      method: "POST",
      headers,
      body: JSON.stringify({ model: modelSelect.value, messages: chat.messages })
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "The model could not reply.");
    chat.messages.push({ role: "assistant", content: payload.text });
    persistCurrentChat(chat);
  } catch (error) {
    errorMessage.textContent = error.message;
    errorMessage.hidden = false;
  } finally {
    sending = false;
    renderConversation();
    updateSendButton();
    input.focus();
  }
}

document.querySelector("#chat-form").addEventListener("submit", (event) => {
  event.preventDefault();
  void sendMessage(input.value);
});

input.addEventListener("input", updateSendButton);
modelSelect.addEventListener("change", updateSendButton);
document.querySelector("#model-filter").addEventListener("input", updateSendButton);
providerSelect.addEventListener("change", loadModels);
input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    if (!sendButton.disabled) void sendMessage(input.value);
  }
});

document.querySelector("#new-chat-button").addEventListener("click", startNewConversation);
document.querySelector("#mobile-new-chat").addEventListener("click", startNewConversation);
sidebarToggle.addEventListener("click", toggleSidebar);
sidebarScrim.addEventListener("click", () => setMobileHistoryOpen(false));
window.addEventListener("resize", syncSidebarButton);
document.querySelector("#clear-history").addEventListener("click", () => {
  if (conversations.length === 0) return;
  if (!window.confirm("Clear all saved conversations from this browser?")) return;
  conversations = [];
  currentId = null;
  saveHistory();
  renderConversation();
});

loadHistory();
renderConversation();
loadModels();
syncSidebarButton();
