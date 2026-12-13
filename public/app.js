const promptInput = document.querySelector("#prompt");
const modelSelect = document.querySelector("#model-select");
const providerSelect = document.querySelector("#provider-select");
const generateButton = document.querySelector("#generate-button");
const generateLabel = document.querySelector("#generate-label");
const connectionStatus = document.querySelector("#connection-status");
const errorMessage = document.querySelector("#error-message");
const storyWorkspace = document.querySelector("#story-workspace");
const storyTitle = document.querySelector("#story-title");
const storyActions = document.querySelector("#story-actions");
const characterCount = document.querySelector("#char-count");
const historyList = document.querySelector("#story-history");
const memoryDialog = document.querySelector("#memory-dialog");
const memoryInput = document.querySelector("#story-memory");
const novelDialog = document.querySelector("#novel-dialog");
const outlineDialog = document.querySelector("#outline-dialog");
const planNovelButton = document.querySelector("#plan-novel-button");
const sidebar = document.querySelector(".chat-sidebar");
const chatFrame = document.querySelector(".chat-frame");
const sidebarToggle = document.querySelector("#sidebar-toggle");
const sidebarScrim = document.querySelector("#sidebar-scrim");
const storageKey = "velvetdraft.storyHistory.v1";
let stories = [];
let currentId = null;
let latestStory = "";
let generating = false;

function setConnectionStatus(connected, message) {
  connectionStatus.classList.toggle("connected", connected);
  connectionStatus.classList.toggle("disconnected", !connected);
  connectionStatus.lastElementChild.textContent = message;
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function setMobileHistoryOpen(open) {
  sidebar.classList.toggle("mobile-open", open);
  sidebarScrim.hidden = !open;
  const isMobile = window.matchMedia("(max-width: 560px)").matches;
  const expanded = isMobile ? open : !chatFrame.classList.contains("sidebar-collapsed");
  sidebarToggle.setAttribute("aria-expanded", String(expanded));
  sidebarToggle.setAttribute("aria-label", isMobile
    ? (open ? "Close story history" : "Open story history")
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
    sidebarToggle.setAttribute("aria-label", sidebar.classList.contains("mobile-open") ? "Close story history" : "Open story history");
  } else {
    sidebar.classList.remove("mobile-open");
    sidebarScrim.hidden = true;
    sidebarToggle.setAttribute("aria-expanded", String(!chatFrame.classList.contains("sidebar-collapsed")));
    sidebarToggle.setAttribute("aria-label", chatFrame.classList.contains("sidebar-collapsed") ? "Expand sidebar" : "Collapse sidebar");
  }
}

function updateGenerateButton() {
  const story = stories.find((item) => item.id === currentId);
  const novel = story?.novel;
  const nextChapter = novel ? story.scenes.length : 0;
  const isNovel = Boolean(novel);
  planNovelButton.hidden = isNovel;
  document.querySelector("#length-select").hidden = isNovel;
  promptInput.placeholder = isNovel
    ? (novel.draft ? "Optional direction while continuing this chapter…" : "Optional direction for the next chapter…")
    : "Describe the story or scene you want to write…";
  if (isNovel) {
    if (novel.draft) {
      generateLabel.textContent = `Continue chapter ${nextChapter + 1} · ${countWords(novel.draft.text).toLocaleString()} words`;
    } else if (nextChapter >= novel.chapters.length) {
      generateLabel.textContent = "Novel complete";
    } else {
      generateLabel.textContent = `Write chapter ${nextChapter + 1}`;
    }
  } else {
    generateLabel.textContent = "Write";
  }
  generateButton.disabled = generating || !modelSelect.value ||
    (isNovel ? nextChapter >= novel.chapters.length && !novel.draft : !promptInput.value.trim());
}

function countWords(text) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function titleFromPrompt(text) {
  const words = text.trim().split(/\s+/);
  const title = words.slice(0, 7).join(" ");
  return title.length > 48 ? `${title.slice(0, 45)}…` : `${title}${words.length > 7 ? "…" : ""}`;
}

function loadHistory() {
  try {
    const saved = localStorage.getItem(storageKey);
    stories = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(stories)) throw new Error("Saved story history has an unexpected format.");
    stories = stories.map((story) => {
      if (Array.isArray(story.scenes)) return story;
      if (typeof story.prompt === "string" && typeof story.text === "string") {
        return {
          ...story,
          memory: "",
          scenes: [{ prompt: story.prompt, text: story.text }]
        };
      }
      throw new Error("A saved story is missing its scene data.");
    });
    stories.sort((a, b) => b.updatedAt - a.updatedAt);
    if (stories.length > 0) currentId = stories[0].id;
  } catch (error) {
    stories = [];
    currentId = null;
    showError(`Could not read saved stories in this browser: ${error.message}`);
  }
}

function saveHistory() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(stories));
  } catch (error) {
    showError(`Could not save this story in the browser: ${error.message}`);
  }
}

function formatDate(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Saved story";
  const elapsedDays = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (elapsedDays < 1) return "Today";
  if (elapsedDays === 1) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function renderHistory() {
  historyList.replaceChildren();
  if (stories.length === 0) {
    const empty = document.createElement("p");
    empty.className = "recent-empty";
    empty.textContent = "Your saved stories will appear here.";
    historyList.append(empty);
    return;
  }
  for (const story of [...stories].sort((a, b) => b.updatedAt - a.updatedAt)) {
    const button = document.createElement("button");
    button.className = `recent-item${story.id === currentId ? " selected" : ""}`;
    button.type = "button";
    const title = document.createElement("strong");
    title.textContent = story.title;
    const date = document.createElement("span");
    date.textContent = formatDate(story.updatedAt);
    button.append(title, date);
    button.addEventListener("click", () => {
      if (generating) return;
      setMobileHistoryOpen(false);
      currentId = story.id;
      errorMessage.hidden = true;
      if (story.provider && story.provider !== providerSelect.value) {
        providerSelect.value = story.provider;
        void loadModels().then(() => {
          if (story.model && [...modelSelect.options].some((option) => option.value === story.model)) {
            modelSelect.value = story.model;
            updateGenerateButton();
          }
          renderStory();
        });
      } else {
        if (story.model && [...modelSelect.options].some((option) => option.value === story.model)) {
          modelSelect.value = story.model;
        }
        renderStory();
        updateGenerateButton();
      }
    });
    historyList.append(button);
  }
}

function createEmptyState() {
  const empty = document.createElement("div");
  empty.className = "chat-empty story-empty";
  const mark = document.createElement("span");
  mark.className = "chat-empty-mark";
  mark.setAttribute("aria-hidden", "true");
  mark.textContent = "✳";
  const heading = document.createElement("h2");
  heading.textContent = "Your story starts here.";
  const description = document.createElement("p");
  description.textContent = "Set a scene, find a character's voice, or follow a first line. Your local model can help shape it into a draft.";
  empty.append(mark, heading, description);
  return empty;
}

function renderStory() {
  const story = stories.find((item) => item.id === currentId);
  storyWorkspace.replaceChildren();
  if (!story) {
    latestStory = "";
    storyTitle.textContent = "A new story";
    storyActions.hidden = true;
    storyWorkspace.append(createEmptyState());
  } else {
    if (story.novel) {
      const outline = story.novel.chapters.map((chapter, index) =>
        `Chapter ${index + 1}: ${chapter.title}\n${chapter.summary}`).join("\n\n");
      const chapters = story.scenes.map((scene) => `${scene.title || "Chapter"}\n\n${scene.text}`);
      if (story.novel.draft?.text) {
        const draftTitle = story.novel.chapters[story.novel.draft.chapterIndex]?.title || "Chapter in progress";
        chapters.push(`${draftTitle} (Draft)\n\n${story.novel.draft.text}`);
      }
      latestStory = `Synopsis\n\n${story.novel.synopsis}\n\nChapter outline\n\n${outline}${chapters.length ? `\n\n${chapters.join("\n\n")}` : ""}`;
    } else {
      latestStory = story.scenes.map((scene) => scene.text).join("\n\n");
    }
    storyTitle.textContent = story.title;
    storyActions.hidden = false;
    document.querySelector("#memory-button").textContent = story.memory
      ? `Memory · ${story.memory.length.toLocaleString()}`
      : "Memory · empty";
    if (story.novel) renderNovelPlan(story);
    for (const [index, scene] of story.scenes.entries()) {
      const section = document.createElement("section");
      section.className = "story-scene";
      const seed = document.createElement("div");
      seed.className = "story-seed";
      const seedLabel = document.createElement("span");
      seedLabel.className = "message-role";
      seedLabel.textContent = story.novel
        ? `CHAPTER ${String(index + 1).padStart(2, "0")}`
        : `SCENE ${String(index + 1).padStart(2, "0")} · REQUEST`;
      const seedText = document.createElement("p");
      seedText.textContent = story.novel ? (scene.title || scene.prompt) : scene.prompt;
      const output = document.createElement("article");
      output.className = "story-output";
      output.textContent = scene.text;
      seed.append(seedLabel, seedText);
      section.append(seed, output);
      storyWorkspace.append(section);
    }
    if (story.novel?.draft?.text) {
      const index = story.novel.draft.chapterIndex;
      const draftSection = document.createElement("section");
      draftSection.className = "story-scene novel-draft";
      const heading = document.createElement("div");
      heading.className = "story-seed";
      const label = document.createElement("span");
      label.className = "message-role";
      label.textContent = `CHAPTER ${String(index + 1).padStart(2, "0")} · DRAFT`;
      const chapterTitle = document.createElement("p");
      chapterTitle.textContent = `${story.novel.chapters[index]?.title || "Untitled chapter"} · ${countWords(story.novel.draft.text).toLocaleString()} / ${story.novel.wordsPerChapter.toLocaleString()} words`;
      const output = document.createElement("article");
      output.className = "story-output";
      output.textContent = story.novel.draft.text;
      heading.append(label, chapterTitle);
      draftSection.append(heading, output);
      storyWorkspace.append(draftSection);
    }
  }
  renderHistory();
  document.querySelector("#story-scroll").scrollTop = document.querySelector("#story-scroll").scrollHeight;
  updateGenerateButton();
}

function renderNovelPlan(story) {
  const plan = document.createElement("section");
  plan.className = `novel-plan${story.scenes.length || story.novel.draft?.text ? " has-manuscript" : ""}`;
  const heading = document.createElement("div");
  heading.className = "novel-plan-heading";
  const summary = document.createElement("div");
  const kicker = document.createElement("span");
  kicker.className = "section-kicker";
  kicker.textContent = "NOVEL OUTLINE";
  const title = document.createElement("h2");
  title.textContent = `${story.novel.chapters.length} chapters · ${story.scenes.length} drafted`;
  const synopsis = document.createElement("p");
  synopsis.textContent = story.novel.synopsis;
  const edit = document.createElement("button");
  edit.type = "button";
  edit.className = "outline-edit-button";
  edit.textContent = "Edit outline";
  edit.addEventListener("click", openOutlineEditor);
  summary.append(kicker, title);
  heading.append(summary, edit);
  const list = document.createElement("ol");
  list.className = "novel-chapter-list";
  story.novel.chapters.forEach((chapter, index) => {
    const item = document.createElement("li");
    if (index < story.scenes.length) item.classList.add("complete");
    if (story.novel.draft?.chapterIndex === index) item.classList.add("in-progress");
    const chapterTitle = document.createElement("strong");
    chapterTitle.textContent = chapter.title;
    const chapterSummary = document.createElement("p");
    chapterSummary.textContent = chapter.summary;
    item.append(chapterTitle, chapterSummary);
    list.append(item);
  });
  plan.append(heading, synopsis, list);
  storyWorkspace.append(plan);
}

function showLoading(message) {
  const loading = document.createElement("div");
  loading.className = "story-loading";
  const spinner = document.createElement("span");
  spinner.className = "loading-indicator";
  spinner.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.textContent = message;
  loading.append(spinner, label);
  storyWorkspace.append(loading);
}

async function loadModels() {
  modelSelect.disabled = true;
  generateButton.disabled = true;
  setConnectionStatus(false, providerSelect.value === "openrouter" ? "Connecting to OpenRouter" : "Connecting to LM Studio");
  try {
    const { provider, count } = await window.VelvetProviders.loadModels();
    if (provider === "openrouter") {
      setConnectionStatus(true, `OpenRouter catalog · ${count} text models`);
    } else {
      setConnectionStatus(true, count ? `LM Studio connected · ${count} models` : "LM Studio connected · no text models");
    }
  } catch (error) {
    setConnectionStatus(false, `${providerSelect.value === "openrouter" ? "OpenRouter" : "LM Studio"} unavailable`);
    showError(`${error.message} Check the provider connection, then try again.`);
  }
  updateGenerateButton();
}

async function requestStory(prompt, story, provider, apiKey, model) {
  const scenes = story.scenes.slice(-2);
  const headers = { "Content-Type": "application/json" };
  if (provider === "openrouter") headers.Authorization = `Bearer ${apiKey}`;
  const response = await fetch(provider === "openrouter" ? "/api/openrouter/generate" : "/api/generate", {
    method: "POST",
    headers,
    body: JSON.stringify({
      prompt,
      model,
      provider,
      memory: story.memory,
      history: scenes,
      style: document.querySelector("#style-select").value,
      length: document.querySelector("#length-select").value
    })
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The model could not generate a scene.");
  return payload.text;
}

async function updateStoryMemory(story, prompt, scene, provider, apiKey, model) {
  const headers = { "Content-Type": "application/json" };
  if (provider === "openrouter") headers.Authorization = `Bearer ${apiKey}`;
  const response = await fetch("/api/memory", {
    method: "POST",
    headers,
    body: JSON.stringify({
      provider,
      model,
      memory: story.memory,
      prompt,
      scene
    })
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Could not update story memory.");
  return payload.memory;
}

function getProviderHeaders(provider) {
  const headers = { "Content-Type": "application/json" };
  if (provider === "openrouter") headers.Authorization = `Bearer ${window.VelvetProviders.getApiKey()}`;
  return headers;
}

async function requestNovelOutline(premise, provider, model, chapterCount, style) {
  const response = await fetch(provider === "openrouter" ? "/api/openrouter/novel/outline" : "/api/novel/outline", {
    method: "POST",
    headers: getProviderHeaders(provider),
    body: JSON.stringify({ prompt: premise, model, chapterCount, style })
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Could not create the novel outline.");
  return payload.outline;
}

async function requestNovelChapterPart(story, chapterIndex, draft, provider, model, requestedWords) {
  const chapter = story.novel.chapters[chapterIndex];
  const response = await fetch(provider === "openrouter" ? "/api/openrouter/novel/chapter-part" : "/api/novel/chapter-part", {
    method: "POST",
    headers: getProviderHeaders(provider),
    body: JSON.stringify({
      model,
      premise: story.novel.premise.slice(0, 4000),
      synopsis: story.novel.synopsis.slice(0, 3000),
      memory: (story.memory || "").slice(-4000),
      chapterNumber: chapterIndex + 1,
      chapterTitle: chapter.title,
      chapterSummary: chapter.summary,
      style: story.novel.style,
      instruction: draft.instruction || "",
      draftTail: draft.text.slice(-6000),
      segmentNumber: draft.segmentCount + 1,
      requestedWords
    })
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Could not continue the novel chapter.");
  return payload.text;
}

async function writeNovelChapter(story, instruction) {
  if (generating || !story.novel) return;
  const chapterIndex = story.scenes.length;
  if (chapterIndex >= story.novel.chapters.length && !story.novel.draft) return;
  if (!modelSelect.value) {
    showError("Choose an available model.");
    return;
  }
  const provider = window.VelvetProviders.getProvider();
  let apiKey = "";
  if (provider === "openrouter") {
    try {
      apiKey = window.VelvetProviders.getApiKey();
    } catch (error) {
      showError(error.message);
      return;
    }
    if (!apiKey) {
      showError("Add your OpenRouter API key in Settings before writing a chapter.");
      document.querySelector("#openrouter-settings-button").click();
      return;
    }
  }
  const model = modelSelect.value;
  const novel = story.novel;
  const chapter = novel.chapters[chapterIndex];
  const draft = novel.draft || {
    chapterIndex,
    text: "",
    instruction: instruction.trim(),
    segmentCount: 0
  };
  if (instruction.trim()) draft.instruction = instruction.trim();
  novel.draft = draft;
  story.provider = provider;
  story.model = model;
  story.updatedAt = Date.now();
  saveHistory();
  generating = true;
  updateGenerateButton();
  showLoading(`Preparing chapter ${chapterIndex + 1}…`);
  try {
    const targetWords = novel.wordsPerChapter;
    while (countWords(draft.text) < targetWords && draft.segmentCount < 10) {
      const currentWords = countWords(draft.text);
      const requestedWords = Math.max(100, Math.min(900, targetWords - currentWords));
      const segment = await requestNovelChapterPart(story, chapterIndex, draft, provider, model, requestedWords);
      draft.text = `${draft.text.trim()}${draft.text.trim() ? "\n\n" : ""}${segment.trim()}`;
      draft.segmentCount += 1;
      story.updatedAt = Date.now();
      saveHistory();
      renderStory();
      showLoading(`Writing chapter ${chapterIndex + 1} · ${countWords(draft.text).toLocaleString()} / ${targetWords.toLocaleString()} words…`);
    }
    if (countWords(draft.text) < targetWords) {
      throw new Error(`Chapter draft saved at ${countWords(draft.text).toLocaleString()} words. Continue again to finish the ${targetWords.toLocaleString()}-word target.`);
    }
    story.scenes.push({
      title: chapter.title,
      prompt: `Chapter ${chapterIndex + 1}: ${chapter.title}`,
      text: draft.text
    });
    novel.draft = null;
    story.updatedAt = Date.now();
    saveHistory();
    renderStory();
    try {
      story.memory = await updateStoryMemory(story, `Chapter ${chapterIndex + 1}: ${chapter.title}\n${chapter.summary}`, draft.text, provider, apiKey, model);
      saveHistory();
      renderStory();
    } catch (error) {
      showError(`Chapter saved, but long-term memory was not refreshed: ${error.message}`);
    }
  } catch (error) {
    showError(error.message);
    renderStory();
  } finally {
    generating = false;
    updateGenerateButton();
  }
}

function openOutlineEditor() {
  const story = stories.find((item) => item.id === currentId);
  if (!story?.novel) return;
  document.querySelector("#outline-title").value = story.title;
  document.querySelector("#outline-synopsis").value = story.novel.synopsis;
  document.querySelector("#outline-chapters").value = story.novel.chapters
    .map((chapter) => `${chapter.title} | ${chapter.summary}`).join("\n");
  document.querySelector("#outline-error").hidden = true;
  outlineDialog.showModal();
}

document.querySelector("#story-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  errorMessage.hidden = true;
  const prompt = promptInput.value.trim();
  const activeStory = stories.find((item) => item.id === currentId);
  if (activeStory?.novel) {
    await writeNovelChapter(activeStory, prompt);
    return;
  }
  if (!prompt) {
    showError("Add a story idea before writing.");
    promptInput.focus();
    return;
  }
  const provider = window.VelvetProviders.getProvider();
  let apiKey = "";
  if (provider === "openrouter") {
    try {
      apiKey = window.VelvetProviders.getApiKey();
    } catch (error) {
      showError(error.message);
      return;
    }
    if (!apiKey) {
      showError("Add your OpenRouter API key in Settings before generating.");
      document.querySelector("#openrouter-settings-button").click();
      return;
    }
  }
  if (!modelSelect.value) {
    showError("Choose an available model.");
    return;
  }

  generating = true;
  updateGenerateButton();
  const model = modelSelect.value;
  const existingStory = stories.find((item) => item.id === currentId);
  const story = existingStory || {
    id: crypto.randomUUID(),
    title: titleFromPrompt(prompt),
    memory: "",
    scenes: [],
    updatedAt: Date.now()
  };
  showLoading("Your model is writing the next scene…");
  let memoryError = null;
  try {
    const sceneText = await requestStory(prompt, story, provider, apiKey, model);
    showLoading("Updating long-term story memory…");
    try {
      story.memory = await updateStoryMemory(story, prompt, sceneText, provider, apiKey, model);
    } catch (error) {
      memoryError = error;
    }
    story.scenes.push({ prompt, text: sceneText });
    story.provider = provider;
    story.model = model;
    story.updatedAt = Date.now();
    if (!existingStory) stories.unshift(story);
    currentId = story.id;
    saveHistory();
    renderStory();
    promptInput.value = "";
    characterCount.textContent = "0 / 12,000 · Enter to write · Shift + Enter for a new line";
    if (memoryError) {
      showError(`Scene saved, but long-term memory was not refreshed: ${memoryError.message} You can edit the memory before continuing.`);
    }
  } catch (error) {
    showError(error.message);
    renderStory();
  } finally {
    generating = false;
    updateGenerateButton();
  }
});

planNovelButton.addEventListener("click", () => {
  document.querySelector("#novel-premise").value = promptInput.value.trim();
  document.querySelector("#novel-error").hidden = true;
  novelDialog.showModal();
  document.querySelector("#novel-premise").focus();
});

document.querySelector("#novel-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const premise = document.querySelector("#novel-premise").value.trim();
  const novelError = document.querySelector("#novel-error");
  const createButton = document.querySelector("#create-novel-button");
  novelError.hidden = true;
  if (!premise) {
    novelError.textContent = "Add a premise before generating the outline.";
    novelError.hidden = false;
    return;
  }
  if (!modelSelect.value) {
    novelError.textContent = "Choose an available model in the story composer first.";
    novelError.hidden = false;
    return;
  }
  const provider = window.VelvetProviders.getProvider();
  const model = modelSelect.value;
  const chapterCount = Number(document.querySelector("#novel-chapter-count").value);
  const wordsPerChapter = Number(document.querySelector("#novel-words-per-chapter").value);
  generating = true;
  createButton.disabled = true;
  createButton.textContent = "Outlining…";
  updateGenerateButton();
  try {
    const outline = await requestNovelOutline(
      premise,
      provider,
      model,
      chapterCount,
      document.querySelector("#style-select").value
    );
    const story = {
      id: crypto.randomUUID(),
      title: outline.title,
      memory: "",
      scenes: [],
      novel: {
        premise,
        synopsis: outline.synopsis,
        chapters: outline.chapters,
        wordsPerChapter,
        style: document.querySelector("#style-select").value,
        draft: null
      },
      provider,
      model,
      updatedAt: Date.now()
    };
    stories.unshift(story);
    currentId = story.id;
    saveHistory();
    promptInput.value = "";
    characterCount.textContent = "0 / 12,000 · Enter to write · Shift + Enter for a new line";
    errorMessage.hidden = true;
    novelDialog.close();
    renderStory();
  } catch (error) {
    novelError.textContent = error.message;
    novelError.hidden = false;
  } finally {
    generating = false;
    createButton.disabled = false;
    createButton.textContent = "Generate outline";
    updateGenerateButton();
  }
});

document.querySelector("#outline-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const story = stories.find((item) => item.id === currentId);
  if (!story?.novel) return outlineDialog.close();
  const lines = document.querySelector("#outline-chapters").value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const error = document.querySelector("#outline-error");
  const chapters = lines.map((line) => {
    const separator = line.indexOf("|");
    if (separator < 1) return null;
    return {
      title: line.slice(0, separator).trim(),
      summary: line.slice(separator + 1).trim()
    };
  });
  if (chapters.length !== story.novel.chapters.length ||
      chapters.some((chapter) => !chapter || !chapter.title || chapter.title.length > 160 ||
        !chapter.summary || chapter.summary.length > 1200)) {
    error.textContent = `Keep exactly ${story.novel.chapters.length} non-empty lines in “title | chapter summary” format.`;
    error.hidden = false;
    return;
  }
  story.title = document.querySelector("#outline-title").value.trim();
  story.novel.synopsis = document.querySelector("#outline-synopsis").value.trim();
  story.novel.chapters = chapters;
  story.updatedAt = Date.now();
  saveHistory();
  renderStory();
  outlineDialog.close();
});

promptInput.addEventListener("input", () => {
  characterCount.textContent = `${promptInput.value.length.toLocaleString()} / 12,000 · Enter to write · Shift + Enter for a new line`;
  updateGenerateButton();
});

promptInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    if (!generateButton.disabled) document.querySelector("#story-form").requestSubmit();
  }
});

modelSelect.addEventListener("change", updateGenerateButton);
document.querySelector("#model-filter").addEventListener("input", updateGenerateButton);
providerSelect.addEventListener("change", loadModels);

function startNewStory() {
  if (generating) return;
  setMobileHistoryOpen(false);
  currentId = null;
  promptInput.value = "";
  characterCount.textContent = "0 / 12,000 · Enter to write · Shift + Enter for a new line";
  errorMessage.hidden = true;
  renderStory();
  promptInput.focus();
}

document.querySelector("#new-story-button").addEventListener("click", startNewStory);
document.querySelector("#mobile-new-story").addEventListener("click", startNewStory);
sidebarToggle.addEventListener("click", toggleSidebar);
sidebarScrim.addEventListener("click", () => setMobileHistoryOpen(false));
window.addEventListener("resize", syncSidebarButton);
document.querySelector("#clear-history").addEventListener("click", () => {
  if (stories.length === 0) return;
  if (!window.confirm("Clear all saved stories and their continuity memory from this browser?")) return;
  try {
    localStorage.removeItem(storageKey);
    stories = [];
    currentId = null;
    errorMessage.hidden = true;
    renderStory();
  } catch (error) {
    showError(`Could not clear saved stories: ${error.message}`);
  }
});

document.querySelector("#memory-button").addEventListener("click", () => {
  const story = stories.find((item) => item.id === currentId);
  if (!story) return;
  memoryInput.value = story.memory || "";
  document.querySelector("#memory-char-count").textContent = `${memoryInput.value.length} / 8,000`;
  memoryDialog.showModal();
});

memoryInput.addEventListener("input", () => {
  document.querySelector("#memory-char-count").textContent = `${memoryInput.value.length} / 8,000`;
});

document.querySelector("#memory-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const story = stories.find((item) => item.id === currentId);
  if (!story) return memoryDialog.close();
  story.memory = memoryInput.value.trim();
  story.updatedAt = Date.now();
  saveHistory();
  renderStory();
  errorMessage.hidden = true;
  memoryDialog.close();
});

document.querySelector("#copy-button").addEventListener("click", async () => {
  if (!latestStory) return;
  try {
    await navigator.clipboard.writeText(latestStory);
    errorMessage.hidden = true;
  } catch {
    showError("Clipboard access was unavailable. Select and copy the story text instead.");
  }
});

document.querySelector("#download-button").addEventListener("click", () => {
  if (!latestStory) return;
  const blob = new Blob([latestStory], { type: "text/plain;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "velvetdraft-story.txt";
  link.click();
  URL.revokeObjectURL(link.href);
});

function getExportSections(story) {
  if (story.novel) {
    const outlineText = story.novel.chapters.map((chapter, index) =>
      `Chapter ${index + 1}: ${chapter.title}\n${chapter.summary}`).join("\n\n");
    const sections = [{ title: "Chapter Outline", text: outlineText }];
    story.scenes.forEach((chapter, index) => {
      sections.push({ title: `Chapter ${index + 1}: ${chapter.title || "Untitled chapter"}`, text: chapter.text });
    });
    if (story.novel.draft?.text) {
      const index = story.novel.draft.chapterIndex;
      sections.push({
        title: `Chapter ${index + 1}: ${story.novel.chapters[index]?.title || "Untitled chapter"} (Draft)`,
        text: story.novel.draft.text
      });
    }
    return sections;
  }
  return story.scenes.map((scene, index) => ({
    title: `Scene ${index + 1}`,
    text: scene.text
  }));
}

function exportFilename(title, extension) {
  const slug = title.replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "velvetdraft-story";
  return `${slug}.${extension}`;
}

document.querySelector("#export-docx-button").addEventListener("click", async () => {
  const story = stories.find((item) => item.id === currentId);
  if (!story) return;
  const button = document.querySelector("#export-docx-button");
  button.disabled = true;
  try {
    const response = await fetch("/api/export/docx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: story.title,
        synopsis: story.novel?.synopsis || "",
        sections: getExportSections(story)
      })
    });
    if (!response.ok) {
      const payload = await response.json();
      throw new Error(payload.error || "Could not export this story as DOCX.");
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = exportFilename(story.title, "docx");
    link.click();
    URL.revokeObjectURL(url);
    errorMessage.hidden = true;
  } catch (error) {
    showError(error.message);
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#export-pdf-button").addEventListener("click", () => {
  if (!latestStory) return;
  window.print();
});

loadHistory();
renderStory();
loadModels();
syncSidebarButton();
