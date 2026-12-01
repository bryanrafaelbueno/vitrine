/*
 * Store classification.
 *
 * The classifier only uses the merchant label Google exposes on the card and
 * the user's configured list. It never asserts that a marketplace seller is
 * trustworthy: a marketplace result stays marked as `marketplace` unless the
 * card explicitly names a seller that is itself in the trusted list.
 */
var VitrineClassify = (function () {
  "use strict";

  var N =
    typeof VitrineNormalize !== "undefined"
      ? VitrineNormalize
      : typeof require === "function"
        ? require("./normalize.js")
        : null;

  function storeCandidates(store) {
    var candidates = [store.name].concat(store.aliases || []);
    var seen = Object.create(null);
    return candidates.filter(function (candidate) {
      var key = String(candidate || "").toLowerCase();
      if (!key || seen[key]) {
        return false;
      }
      seen[key] = true;
      return true;
    });
  }

  function matchStore(merchant, stores) {
    if (!N || !merchant || !Array.isArray(stores)) {
      return null;
    }
    var normalized = N.text(merchant);
    var merchantDomain = N.domain(merchant);
    if (!normalized) {
      return null;
    }

    for (var index = 0; index < stores.length; index += 1) {
      var store = stores[index];
      if (!store || !store.name) {
        continue;
      }

      if (Array.isArray(store.exclude)) {
        var excluded = store.exclude.some(function (term) {
          return N.containsToken(normalized, term);
        });
        if (excluded) {
          continue;
        }
      }

      if (merchantDomain) {
        var domainHit = (store.domains || []).some(function (domain) {
          return N.domainMatches(merchantDomain, domain);
        });
        if (domainHit) {
          return { store: store, reason: "domain", confidence: "high" };
        }
      }

      var candidates = storeCandidates(store);
      for (var c = 0; c < candidates.length; c += 1) {
        if (N.text(candidates[c]) === normalized) {
          return { store: store, reason: "exact", confidence: "high" };
        }
      }
      for (var a = 0; a < candidates.length; a += 1) {
        var alias = N.text(candidates[a]);
        if (alias.length < 4 && alias.indexOf(".") < 0) {
          continue;
        }
        if (N.containsToken(normalized, alias)) {
          return { store: store, reason: "alias", confidence: "medium" };
        }
      }
    }
    return null;
  }

  function unknownClassification(merchant) {
    return {
      status: "unknown",
      kind: "unknown",
      storeId: null,
      storeName: "",
      type: "unknown",
      merchant: merchant || "",
      domain: N ? N.domain(merchant) : "",
      seller: "",
      platform: "",
      reason: "unknown",
      confidence: "low"
    };
  }

  function resultFromStore(store, merchant, options) {
    var opts = options || {};
    return {
      status: "matched",
      kind: opts.kind || (store.type === "marketplace" ? "marketplace" : "direct"),
      storeId: store.id,
      storeName: store.name,
      type: store.type,
      merchant: merchant,
      domain: N.domain(merchant),
      seller: opts.seller || "",
      platform: opts.platform || "",
      reason: opts.reason || "exact",
      confidence: opts.confidence || "high"
    };
  }

  function classify(merchant, stores) {
    var cleaned = N ? N.cleanMerchant(merchant) : String(merchant || "").trim();
    if (!cleaned) {
      return unknownClassification("");
    }

    var list = stores || [];
    var parts = N.splitMerchant(cleaned);
    var fullMatch = matchStore(cleaned, list);

    // "Mercado Livre - Magalu" means "platform - seller". Match the platform
    // first so the seller can be evaluated on its own, instead of letting the
    // seller name alone make the whole marketplace listing look direct.
    if (parts.seller && !N.isChannelTag(parts.seller)) {
      var platformMatch = matchStore(parts.platform, list);
      if (platformMatch && platformMatch.store.type === "marketplace") {
        var sellerMatch = matchStore(
          parts.seller,
          list.filter(function (store) {
            return store.id !== platformMatch.store.id;
          })
        );
        if (sellerMatch && sellerMatch.store.type !== "marketplace") {
          return resultFromStore(sellerMatch.store, cleaned, {
            kind: "direct",
            seller: parts.seller,
            platform: platformMatch.store.name,
            reason: "seller",
            confidence: "high"
          });
        }
        return resultFromStore(platformMatch.store, cleaned, {
          kind: "marketplace",
          seller: parts.seller,
          platform: platformMatch.store.name,
          reason: "platform",
          confidence: "low"
        });
      }
    }

    if (fullMatch) {
      var kind = fullMatch.store.type === "marketplace" ? "marketplace" : "direct";
      var seller = "";
      var platform = "";
      var reason = fullMatch.reason;
      var confidence = fullMatch.confidence;
      if (kind === "marketplace" && parts.seller && !N.isChannelTag(parts.seller)) {
        seller = parts.seller;
        platform = parts.platform;
        reason = "platform";
        confidence = "low";
      }
      return resultFromStore(fullMatch.store, cleaned, {
        kind: kind,
        seller: seller,
        platform: platform,
        reason: reason,
        confidence: confidence
      });
    }

    return unknownClassification(cleaned);
  }

  var api = {
    matchStore: matchStore,
    classify: classify,
    unknownClassification: unknownClassification
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  return api;
})();
