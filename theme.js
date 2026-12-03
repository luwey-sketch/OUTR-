(function () {
  const storageKey = "outr-theme-mode";
  const root = document.documentElement;
  const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");

  function readSavedTheme() {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved === "light" || saved === "dark" ? saved : null;
    } catch (error) {
      console.error("Could not read the saved OUTR. theme preference.", error);
      return null;
    }
  }

  function systemTheme() {
    return colorScheme.matches ? "dark" : "light";
  }

  function applyTheme(theme) {
    root.dataset.theme = theme;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = theme === "dark" ? "#000000" : "#ffffff";
    window.dispatchEvent(new CustomEvent("outr:theme-change", { detail: { theme } }));
  }

  function setTheme(theme) {
    if (theme !== "light" && theme !== "dark") {
      throw new Error("Theme must be light or dark.");
    }
    applyTheme(theme);
    try {
      localStorage.setItem(storageKey, theme);
      return true;
    } catch (error) {
      console.error("Could not save the OUTR. theme preference.", error);
      return false;
    }
  }

  applyTheme(readSavedTheme() || systemTheme());
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey) applyTheme(event.newValue === "light" || event.newValue === "dark" ? event.newValue : systemTheme());
  });

  if (typeof colorScheme.addEventListener === "function") {
    colorScheme.addEventListener("change", () => {
      if (!readSavedTheme()) applyTheme(systemTheme());
    });
  }

  window.OUTRTheme = {
    getTheme: () => root.dataset.theme,
    setTheme
  };
})();
