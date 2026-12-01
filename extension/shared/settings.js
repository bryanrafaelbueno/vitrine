/*
 * Local settings storage. Everything stays in Firefox's storage.local area;
 * the extension has no server, no analytics and no remote API.
 */
var VitrineSettings = (function () {
  "use strict";

  var KEY = "vitrineSettings";
  var defaultsApi =
    typeof VitrineDefaults !== "undefined"
      ? VitrineDefaults
      : typeof require === "function"
        ? require("./defaults.js")
        : null;

  function extensionApi() {
    if (typeof browser !== "undefined" && browser && browser.storage) {
      return browser;
    }
    if (typeof chrome !== "undefined" && chrome && chrome.storage) {
      return chrome;
    }
    return null;
  }

  function area() {
    var api = extensionApi();
    return api && api.storage && api.storage.local ? api.storage.local : null;
  }

  async function load() {
    var local = area();
    if (!local) {
      return defaultsApi.defaultSettings();
    }
    try {
      var data = await local.get(KEY);
      return defaultsApi.normalizeSettings(data && data[KEY]);
    } catch (error) {
      return defaultsApi.defaultSettings();
    }
  }

  async function save(settings) {
    var local = area();
    if (!local) {
      throw new Error("storage.local is not available");
    }
    await local.set({ [KEY]: defaultsApi.normalizeSettings(settings) });
  }

  function subscribe(callback) {
    var api = extensionApi();
    if (!api || !api.storage || !api.storage.onChanged) {
      return function () {};
    }
    function listener(changes, areaName) {
      if (areaName !== "local" || !changes || !changes[KEY]) {
        return;
      }
      callback(defaultsApi.normalizeSettings(changes[KEY].newValue));
    }
    api.storage.onChanged.addListener(listener);
    return function () {
      api.storage.onChanged.removeListener(listener);
    };
  }

  var api = {
    KEY: KEY,
    load: load,
    save: save,
    subscribe: subscribe,
    extensionApi: extensionApi
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  return api;
})();
