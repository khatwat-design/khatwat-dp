async function loadLandingConfig() {
  try {
    let config = window.__STORE_CONFIG__;
    if (!config) {
      let configRes = await fetch("../store-config.json");
      if (!configRes.ok) {
        configRes = await fetch("store-config.json");
      }
      if (configRes.ok) {
        config = await configRes.json();
      }
    }
    if (!config) return;
    document.body.classList.add("kht-theme");
    if (config.themeColor) {
      document.documentElement.style.setProperty("--kht-primary", config.themeColor);
    }
    if (config.storeName) {
      document.title = config.storeName;
      const brand =
        document.querySelector(".navbar-brand span") ||
        document.querySelector(".navbar-brand") ||
        document.querySelector(".brand") ||
        document.querySelector("header .brand");
      if (brand) brand.textContent = config.storeName;
      const footerName = document.querySelector("[data-kht-footer]");
      if (footerName) footerName.textContent = config.storeName;
    }
    if (config.heroTitle) {
      const title = document.querySelector("[data-kht-title]") || document.querySelector("header h1") || document.querySelector("h1");
      if (title) title.textContent = config.heroTitle;
    }
    const subtitleText = config.heroSubtitle || config.tagline;
    if (subtitleText) {
      const subtitle =
        document.querySelector("[data-kht-subtitle]") ||
        document.querySelector("header .lead") ||
        document.querySelector("header h1 + p") ||
        document.querySelector("header p");
      if (subtitle) subtitle.textContent = subtitleText;
    }
    if (config.description) {
      const desc = document.querySelector("[data-kht-description]") || document.querySelector("section p.lead") || document.querySelector("section p");
      if (desc) desc.textContent = config.description;
    }
    if (config.customHtml) {
      const container = document.getElementById("kht-custom-html") || document.body;
      const wrapper = document.createElement("div");
      wrapper.innerHTML = config.customHtml;
      container.appendChild(wrapper);
    }
    if (config.logoUrl) {
      const logo = document.querySelector("img[data-kht-logo]") || document.querySelector(".navbar-brand img") || document.querySelector("header img");
      if (logo) logo.src = config.logoUrl;
    }
  } catch {
    // ignore
  }
}

loadLandingConfig();


