/*
 * Text and domain normalisation shared by the content script and the popup.
 *
 * Matching deliberately stays conservative: no fuzzy scoring, no hidden
 * reputation database. A store matches only when its configured name, alias
 * or domain appears in the merchant label that Google displays.
 */
var VitrineNormalize = (function () {
  "use strict";

  function text(value) {
    return String(value == null ? "" : value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/&/g, " e ")
      .replace(/['’`]/g, "")
      .replace(/[^a-z0-9.]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function domain(value) {
    var raw = String(value == null ? "" : value).trim().toLowerCase();
    if (!raw) {
      return "";
    }
    var candidate = raw
      .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
      .replace(/^www\./, "")
      .split(/[/?#]/)[0]
      .replace(/\.$/, "");
    if (/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(candidate)) {
      return candidate;
    }
    return "";
  }

  function looksLikeDomain(value) {
    return !!domain(value);
  }

  function domainMatches(value, configuredDomain) {
    var left = domain(value);
    var right = domain(configuredDomain);
    if (!left || !right) {
      return false;
    }
    return left === right || left.endsWith("." + right);
  }

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function containsToken(haystack, needle) {
    var source = text(haystack);
    var token = text(needle);
    if (!source || !token) {
      return false;
    }
    if (source === token) {
      return true;
    }
    var pattern = new RegExp("(^|\\s)" + escapeRegExp(token) + "(?=\\s|$)", "i");
    return pattern.test(source);
  }

  function cleanMerchant(value) {
    var out = String(value == null ? "" : value)
      .replace(/\s+/g, " ")
      .trim();
    out = out
      .replace(/\s*(?:e mais|and more)\s*$/i, "")
      .replace(/^(?:vendido por|sold by)\s*:?\s*/i, "")
      .replace(/^loja\s*:\s*/i, "")
      .trim();
    return out;
  }

  function splitMerchant(value) {
    var raw = String(value == null ? "" : value).trim();
    var match = raw.match(/^(.+?)\s+[–—-]\s+(.+)$/);
    if (!match) {
      return { platform: raw, seller: "" };
    }
    return {
      platform: cleanMerchant(match[1]),
      seller: cleanMerchant(match[2])
    };
  }

  function isChannelTag(value) {
    var key = text(value);
    return (
      key === "retail" ||
      key === "seller" ||
      key === "marketplace" ||
      key === "store" ||
      key === "loja" ||
      key === "oficial" ||
      key === "official" ||
      key === "brasil" ||
      key === "brazil"
    );
  }

  function key(value) {
    return text(value).replace(/\s+/g, "-");
  }

  function slug(value) {
    return text(value).replace(/\./g, "-").replace(/\s+/g, "-").replace(/-+/g, "-");
  }

  var api = {
    text: text,
    domain: domain,
    looksLikeDomain: looksLikeDomain,
    domainMatches: domainMatches,
    containsToken: containsToken,
    cleanMerchant: cleanMerchant,
    splitMerchant: splitMerchant,
    isChannelTag: isChannelTag,
    key: key,
    slug: slug
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  return api;
})();
