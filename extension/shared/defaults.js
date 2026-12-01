/*
 * Vitrine — default configuration and settings normalisation.
 *
 * The order of `stores` is the priority order. The extension never fetches
 * reputation data: every entry below is a user-editable preference.
 */
var VitrineDefaults = (function () {
  "use strict";

  var SCHEMA_VERSION = 1;
  var STORE_TYPES = ["retailer", "marketplace", "manufacturer", "other"];

  var DEFAULT_STORES = [
    {
      id: "magalu",
      name: "Magalu",
      type: "retailer",
      aliases: ["magalu", "magazine luiza", "magazine voce", "magazine você"],
      domains: ["magazineluiza.com.br", "magazinevoce.com.br"]
    },
    {
      id: "mercado-livre",
      name: "Mercado Livre",
      type: "marketplace",
      aliases: ["mercado livre", "mercadolivre"],
      domains: ["mercadolivre.com.br"]
    },
    {
      id: "shopee",
      name: "Shopee",
      type: "marketplace",
      aliases: ["shopee"],
      domains: ["shopee.com.br"]
    },
    {
      id: "amazon-brasil",
      name: "Amazon Brasil",
      type: "retailer",
      aliases: [
        "amazon.com.br - retail",
        "amazon.com.br",
        "amazon brasil",
        "amazon.com.br retail"
      ],
      domains: ["amazon.com.br"],
      exclude: ["seller", "marketplace"]
    },
    {
      id: "kabum",
      name: "KaBuM!",
      type: "retailer",
      aliases: ["kabum", "kabum!"],
      domains: ["kabum.com.br"]
    },
    {
      id: "amazon-marketplace",
      name: "Amazon Marketplace",
      type: "marketplace",
      aliases: [
        "amazon.com.br - seller",
        "amazon.com.br seller",
        "amazon marketplace",
        "amazon.com.br - marketplace"
      ],
      domains: ["amazon.com.br"]
    },
    {
      id: "samsung",
      name: "Samsung",
      type: "manufacturer",
      aliases: ["samsung", "samsung store"],
      domains: ["samsung.com.br"]
    },
    {
      id: "dell",
      name: "Dell",
      type: "manufacturer",
      aliases: ["dell", "dell store"],
      domains: ["dell.com", "dell.com.br"]
    },
    {
      id: "lenovo",
      name: "Lenovo",
      type: "manufacturer",
      aliases: ["lenovo", "lenovo store"],
      domains: ["lenovo.com", "lenovo.com.br"]
    },
    {
      id: "acer",
      name: "Acer",
      type: "manufacturer",
      aliases: ["acer", "acer store"],
      domains: ["acer.com", "acer.com.br"]
    },
    {
      id: "asus",
      name: "ASUS",
      type: "manufacturer",
      aliases: ["asus", "asus store"],
      domains: ["asus.com", "asus.com.br"]
    },
    {
      id: "positivo",
      name: "Positivo",
      type: "manufacturer",
      aliases: ["positivo", "loja positivo", "loja positivo empresas"],
      domains: ["positivo.com.br"]
    },
    {
      id: "vaio",
      name: "VAIO",
      type: "manufacturer",
      aliases: ["vaio", "vaio store"],
      domains: ["vaio.com", "vaio.com.br"]
    },
    {
      id: "hp",
      name: "HP",
      type: "manufacturer",
      aliases: ["hp", "hp store", "loja hp"],
      domains: ["hp.com", "hp.com.br"]
    },
    {
      id: "lg",
      name: "LG",
      type: "manufacturer",
      aliases: ["lg", "lg store", "loja lg"],
      domains: ["lg.com", "lg.com.br"]
    }
  ];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function generateId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return "store-" + crypto.randomUUID();
    }
    return "store-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function asStringArray(value) {
    if (!Array.isArray(value)) {
      return [];
    }
    var out = [];
    var seen = Object.create(null);
    value.forEach(function (item) {
      var text = String(item == null ? "" : item).trim();
      if (!text) {
        return;
      }
      var key = text.toLowerCase();
      if (!seen[key]) {
        seen[key] = true;
        out.push(text);
      }
    });
    return out;
  }

  function normalizeType(value) {
    return STORE_TYPES.indexOf(value) >= 0 ? value : "other";
  }

  function normalizeStore(raw, index) {
    if (!raw || typeof raw !== "object") {
      return null;
    }
    var name = String(raw.name || "").trim();
    if (!name) {
      return null;
    }
    var store = {
      id: String(raw.id || "store-" + index + "-" + generateId()),
      name: name,
      type: normalizeType(raw.type),
      aliases: asStringArray(raw.aliases),
      domains: asStringArray(raw.domains).map(function (domain) {
        return domain
          .toLowerCase()
          .replace(/^https?:\/\//, "")
          .replace(/^www\./, "")
          .replace(/\/.*$/, "")
          .replace(/\.$/, "");
      })
    };
    if (Array.isArray(raw.exclude)) {
      store.exclude = asStringArray(raw.exclude);
    }
    if (!store.aliases.length) {
      store.aliases = [name];
    }
    return store;
  }

  function defaultSettings() {
    return {
      schemaVersion: SCHEMA_VERSION,
      enabled: true,
      mode: "auto",
      marketplaceLast: true,
      stores: clone(DEFAULT_STORES)
    };
  }

  function normalizeSettings(raw) {
    if (!raw || typeof raw !== "object") {
      return defaultSettings();
    }
    var settings = {
      schemaVersion: SCHEMA_VERSION,
      enabled: raw.enabled !== false,
      mode: raw.mode === "original" ? "original" : "auto",
      marketplaceLast: raw.marketplaceLast !== false,
      stores: []
    };
    if (Array.isArray(raw.stores)) {
      var ids = Object.create(null);
      raw.stores.forEach(function (item, index) {
        var store = normalizeStore(item, index);
        if (!store) {
          return;
        }
        if (ids[store.id]) {
          store.id = store.id + "-" + index;
        }
        ids[store.id] = true;
        settings.stores.push(store);
      });
    } else {
      settings.stores = clone(DEFAULT_STORES);
    }
    return settings;
  }

  function newStore(data) {
    var name = String((data && data.name) || "").trim();
    return normalizeStore(
      {
        id: generateId(),
        name: name,
        type: (data && data.type) || "retailer",
        aliases: (data && data.aliases) || [name],
        domains: (data && data.domains) || []
      },
      0
    );
  }

  var api = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    STORE_TYPES: STORE_TYPES,
    DEFAULT_STORES: DEFAULT_STORES,
    defaultSettings: defaultSettings,
    normalizeSettings: normalizeSettings,
    normalizeStore: normalizeStore,
    newStore: newStore,
    clone: clone,
    generateId: generateId
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  return api;
})();
