(() => {
  const themeToggle = document.querySelector("#theme-toggle");
  const installButton = document.querySelector("#install-app-button");
  const storageKey = "velvetdraft.theme.v1";
  let installPrompt = null;
  let currentTheme = "dark";

  function applyTheme(theme, persist = true) {
    currentTheme = theme;
    document.documentElement.dataset.theme = theme;
    const nextTheme = theme === "dark" ? "light" : "dark";
    themeToggle.textContent = theme === "dark" ? "☼" : "☾";
    themeToggle.setAttribute("aria-label", `Switch to ${nextTheme} mode`);
    themeToggle.title = `Switch to ${nextTheme} mode`;
    document.querySelector('meta[name="theme-color"]').content = theme === "dark" ? "#171016" : "#fff8fb";
    if (persist) {
      try {
        localStorage.setItem(storageKey, theme);
      } catch (error) {
        console.error("Could not save the theme preference.", error);
      }
    }
  }

  try {
    applyTheme(localStorage.getItem(storageKey) === "light" ? "light" : "dark", false);
  } catch (error) {
    applyTheme("dark", false);
    console.error("Could not read the saved theme preference.", error);
  }

  themeToggle.addEventListener("click", () => {
    applyTheme(currentTheme === "dark" ? "light" : "dark");
  });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });

  installButton.addEventListener("click", async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    installButton.hidden = true;
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/service-worker.js").catch((error) => {
      console.error("Could not register the app for offline shell access.", error);
    });
  }
})();
