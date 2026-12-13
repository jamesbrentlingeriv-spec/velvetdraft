(() => {
  const providerSelect = document.querySelector("#provider-select");
  const modelSelect = document.querySelector("#model-select");
  const modelFilter = document.querySelector("#model-filter");
  const settingsDialog = document.querySelector("#openrouter-settings");
  const settingsButton = document.querySelector("#openrouter-settings-button");
  const keyInput = document.querySelector("#openrouter-key");
  const settingsForm = document.querySelector("#openrouter-settings-form");
  const keyStatus = document.querySelector("#openrouter-key-status");
  const keyStorageKey = "velvetdraft.openrouterKey.v1";
  let catalog = [];
  let localModelsAvailable = true;
  let runtimeConfigPromise;

  function getApiKey() {
    try {
      return localStorage.getItem(keyStorageKey) || "";
    } catch (error) {
      throw new Error(`Could not read the saved OpenRouter key: ${error.message}`);
    }
  }

  function populateModels() {
    const filter = providerSelect.value === "openrouter" ? modelFilter.value.trim().toLowerCase() : "";
    const filtered = catalog.filter((model) =>
      `${model.id} ${model.name || ""}`.toLowerCase().includes(filter));
    const previousModel = modelSelect.value;
    modelSelect.replaceChildren();
    for (const model of filtered) {
      const label = model.name && model.name !== model.id ? `${model.name} — ${model.id}` : model.id;
      modelSelect.add(new Option(label, model.id));
    }
    if (filtered.length === 0) modelSelect.add(new Option("No matching models", ""));
    modelSelect.disabled = filtered.length === 0;
    if (filtered.some((model) => model.id === previousModel)) modelSelect.value = previousModel;
    return filtered.length;
  }

  async function loadRuntimeConfig() {
    if (!runtimeConfigPromise) {
      runtimeConfigPromise = (async () => {
        const response = await fetch("/api/config");
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Could not read the app configuration.");
        localModelsAvailable = payload.localModelsAvailable === true;
        if (!localModelsAvailable) {
          const localOption = providerSelect.querySelector('option[value="lmstudio"]');
          localOption.disabled = true;
          localOption.hidden = true;
          providerSelect.value = "openrouter";
          document.querySelectorAll(".local-note").forEach((note) => {
            note.textContent = "Hosted on Vercel: use OpenRouter. Requests and chapter memory updates may incur fees. LM Studio is available only in local mode.";
          });
        }
      })();
    }
    try {
      await runtimeConfigPromise;
    } catch (error) {
      runtimeConfigPromise = undefined;
      throw error;
    }
  }

  async function loadModels() {
    await loadRuntimeConfig();
    const provider = providerSelect.value;
    modelSelect.disabled = true;
    modelFilter.hidden = provider !== "openrouter";
    if (provider !== "openrouter") modelFilter.value = "";
    const endpoint = provider === "openrouter" ? "/api/openrouter/models" : "/api/models";
    const response = await fetch(endpoint);
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || `Could not load ${provider} models.`);
    catalog = payload.data.filter((model) => model.id && !model.id.toLowerCase().includes("embedding"));
    const count = populateModels();
    return { provider, count: catalog.length, visibleCount: count };
  }

  modelFilter.addEventListener("input", populateModels);

  settingsButton.addEventListener("click", () => {
    try {
      keyInput.value = getApiKey();
      keyStatus.textContent = keyInput.value ? "A key is saved in this browser." : "No key saved.";
    } catch (error) {
      keyInput.value = "";
      keyStatus.textContent = error.message;
    }
    settingsDialog.showModal();
  });

  settingsForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const key = keyInput.value.trim();
    if (!key) {
      keyStatus.textContent = "Enter a key, or use Forget key to remove the saved key.";
      return;
    }
    try {
      localStorage.setItem(keyStorageKey, key);
      keyStatus.textContent = "Key saved in this browser.";
      settingsDialog.close();
    } catch (error) {
      keyStatus.textContent = `Could not save the key: ${error.message}`;
    }
  });

  document.querySelector("#forget-openrouter-key").addEventListener("click", () => {
    try {
      localStorage.removeItem(keyStorageKey);
      keyInput.value = "";
      keyStatus.textContent = "Saved key removed.";
    } catch (error) {
      keyStatus.textContent = `Could not remove the key: ${error.message}`;
    }
  });

  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelector(`#${button.dataset.closeDialog}`).close();
    });
  });

  window.VelvetProviders = {
    getApiKey,
    getProvider: () => localModelsAvailable ? providerSelect.value : "openrouter",
    loadModels
  };
})();
