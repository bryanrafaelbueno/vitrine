/*
 * Content script entry point.
 *
 * Runs only on Google Shopping search pages. It watches for Google's dynamic
 * re-renders, applies the user's ranking, and restores Google's original order
 * immediately when the extension is disabled or switched to "original" mode.
 */
(function () {
  "use strict";

  var state = {
    settings: null,
    observer: null,
    timer: null,
    urlTimer: null,
    lastUrl: "",
    activePage: false,
    scheduled: false,
    stopped: false
  };

  function isShoppingPage(url) {
    var parsed;
    try {
      parsed = new URL(url);
    } catch (error) {
      return false;
    }
    var host = parsed.hostname.toLowerCase();
    if (host === "shopping.google.com") {
      return !parsed.pathname.startsWith("/product/");
    }
    if (host !== "www.google.com" && host !== "www.google.com.br") {
      return false;
    }
    if (parsed.pathname === "/shopping" || parsed.pathname.indexOf("/shopping/") === 0) {
      return parsed.pathname.indexOf("/shopping/product/") !== 0;
    }
    if (parsed.pathname === "/search") {
      return parsed.searchParams.get("udm") === "28" || parsed.searchParams.get("tbm") === "shop";
    }
    return false;
  }

  function setPageAttributes(active) {
    var root = document.documentElement;
    if (!root) {
      return;
    }
    if (active) {
      root.setAttribute("data-vitrine-active", "1");
      root.setAttribute("data-vitrine-mode", state.settings ? state.settings.mode : "auto");
    } else {
      root.removeAttribute("data-vitrine-active");
      root.removeAttribute("data-vitrine-mode");
      root.removeAttribute("data-vitrine-cards");
      root.removeAttribute("data-vitrine-containers");
      root.removeAttribute("data-vitrine-changed");
      root.removeAttribute("data-vitrine-badges");
      root.removeAttribute("data-vitrine-error");
    }
  }

  function startObserver() {
    if (state.observer || !document.documentElement) {
      return;
    }
    state.observer = new MutationObserver(function () {
      if (state.stopped) {
        return;
      }
      schedule(220);
    });
    state.observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  function stopObserver() {
    if (state.observer) {
      state.observer.disconnect();
      state.observer = null;
    }
  }

  function shouldRun() {
    return !!(
      state.settings &&
      state.settings.enabled &&
      state.settings.mode !== "original" &&
      isShoppingPage(location.href)
    );
  }

  function run() {
    state.scheduled = false;
    state.timer = null;
    if (state.stopped) {
      return;
    }
    var shopping = isShoppingPage(location.href);
    if (!shopping) {
      if (state.activePage) {
        VitrineReorder.restoreAll();
        state.activePage = false;
        setPageAttributes(false);
      }
      stopObserver();
      return;
    }
    state.activePage = true;
    state.lastUrl = location.href;

    if (!state.settings || !state.settings.enabled || state.settings.mode === "original") {
      VitrineReorder.restoreAll();
      setPageAttributes(false);
      stopObserver();
      return;
    }

    try {
      var stats = VitrineReorder.applyAll(state.settings);
      var root = document.documentElement;
      root.setAttribute("data-vitrine-cards", String(stats.cards || 0));
      root.setAttribute("data-vitrine-containers", String(stats.containers || 0));
      root.setAttribute("data-vitrine-changed", String(stats.changed || 0));
      root.setAttribute("data-vitrine-badges", String(document.querySelectorAll("[data-vitrine-kind]").length));
      root.removeAttribute("data-vitrine-error");
      setPageAttributes(true);
      startObserver();
    } catch (error) {
      // A DOM change between extraction and reordering must never break the
      // page or create a retry storm.
      document.documentElement.setAttribute("data-vitrine-error", String(error && error.message ? error.message : error));
      console.warn("[Vitrine] não foi possível reordenar esta visualização:", error);
    }
  }

  function schedule(delay) {
    if (state.stopped) {
      return;
    }
    if (state.timer) {
      clearTimeout(state.timer);
    }
    state.timer = setTimeout(run, typeof delay === "number" ? delay : 250);
  }

  function checkUrl() {
    if (location.href !== state.lastUrl) {
      state.lastUrl = location.href;
      schedule(40);
    }
  }

  function handleSettings(next) {
    state.settings = next;
    if (!next.enabled || next.mode === "original") {
      stopObserver();
      VitrineReorder.restoreAll();
      setPageAttributes(false);
      return;
    }
    schedule(40);
  }

  function boot() {
    if (state.stopped) {
      return;
    }
    VitrineSettings.load().then(function (settings) {
      state.settings = settings;
      state.lastUrl = location.href;
      run();

      VitrineSettings.subscribe(handleSettings);

      window.addEventListener("popstate", function () {
        schedule(60);
      });
      window.addEventListener("hashchange", function () {
        schedule(60);
      });
      window.addEventListener("pageshow", function () {
        schedule(60);
      });
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "visible") {
          schedule(80);
        }
      });
      state.urlTimer = setInterval(checkUrl, 1200);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
