/*
 * DOM extraction for Google Shopping result cards.
 *
 * Google uses obfuscated class names that change frequently. The functions
 * below therefore combine stable custom elements (`g-inner-card`), the
 * legacy PLA card shape, and several structural fallbacks for the merchant
 * row instead of depending on one CSS class.
 */
var VitrineExtract = (function () {
  "use strict";

  var N =
    typeof VitrineNormalize !== "undefined"
      ? VitrineNormalize
      : typeof require === "function"
        ? require("../shared/normalize.js")
        : null;

  var PRICE_RE = /(?:R\$|US\$|€|£|₹)\s*\d/;
  var PRICE_START_RE = /^(?:R\$|US\$|€|£|₹)/;
  var RATING_RE = /^\d(?:[,.]\d)?\s*\(/;
  var INSTALLMENT_RE = /(?:\/\s*m[eê]s|x\s*\d+)/i;
  var IGNORE_TEXT = [
    "e mais",
    "and more",
    "about this result",
    "report a violation",
    "preço baixo",
    "preco baixo",
    "também nas proximidades",
    "tambem nas proximidades",
    "preço normal",
    "preco normal",
    "novo",
    "usado",
    "frete grátis",
    "frete gratis",
    "entrega grátis",
    "entrega gratis",
    "patrocinado",
    "sponsored",
    "ver oferta",
    "ver ofertas",
    "ver loja",
    "visitar loja",
    "abrir loja"
  ];
  var CHROME_TEXT_RE =
    /^(?:about this result|report a violation|e mais|and more|ver oferta|ver ofertas|ver loja|visitar loja|patrocinado|sponsored)$/i;

  function visible(element) {
    if (!element || !element.getClientRects) {
      return false;
    }
    if (element.getClientRects().length === 0) {
      return false;
    }
    var style = window.getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  function textOf(element) {
    if (!element) {
      return "";
    }
    return String(element.innerText || element.textContent || "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isLeaf(element) {
    return !!element && element.children.length === 0;
  }

  function looksLikeChromeText(value) {
    var key = String(value || "").toLowerCase().trim();
    return CHROME_TEXT_RE.test(key) || IGNORE_TEXT.indexOf(key) >= 0;
  }

  function looksLikePrice(value) {
    var key = String(value || "").trim();
    return PRICE_START_RE.test(key) || PRICE_RE.test(key);
  }

  function getTitle(card) {
    var image = card.querySelector("img[alt]");
    if (image && image.alt) {
      return image.alt.replace(/\s*\.\s*$/, "").trim();
    }
    var labelled = card.querySelector("[role='img'][title]");
    if (labelled && labelled.getAttribute("title")) {
      return labelled.getAttribute("title").trim();
    }
    var titled = card.querySelector("[title]");
    return titled ? String(titled.getAttribute("title") || "").trim() : "";
  }

  function getDomainFromCard(card, merchant) {
    var withDomain = card.getAttribute("data-dtld")
      ? card
      : card.closest("[data-dtld]") || card.querySelector("[data-dtld]");
    if (withDomain && withDomain.getAttribute("data-dtld")) {
      return String(withDomain.getAttribute("data-dtld")).trim().toLowerCase();
    }
    if (N && N.looksLikeDomain(merchant)) {
      return N.domain(merchant);
    }
    return "";
  }

  function cleanMerchant(value) {
    var merchant = N ? N.cleanMerchant(value) : String(value || "").trim();
    if (!merchant || merchant.length > 100) {
      return "";
    }
    if (looksLikePrice(merchant) || RATING_RE.test(merchant) || looksLikeChromeText(merchant)) {
      return "";
    }
    return merchant;
  }

  function firstVisible(elements) {
    for (var index = 0; index < elements.length; index += 1) {
      if (visible(elements[index])) {
        return elements[index];
      }
    }
    return elements[0] || null;
  }

  function legacyMerchant(card) {
    var unit = card.matches && card.matches(".pla-unit") ? card : card.querySelector(".pla-unit");
    if (!unit) {
      return null;
    }
    var candidates = [];
    var preferred = unit.querySelectorAll(".UsGWMe, .coR0P");
    for (var index = 0; index < preferred.length; index += 1) {
      candidates.push(preferred[index]);
    }
    if (!candidates.length) {
      for (var leaf = 0; leaf < unit.querySelectorAll("div,span").length; leaf += 1) {
        var element = unit.querySelectorAll("div,span")[leaf];
        if (isLeaf(element)) {
          candidates.push(element);
        }
      }
    }
    var element = firstVisible(candidates);
    if (!element) {
      return null;
    }
    var name = cleanMerchant(textOf(element));
    if (!name) {
      return null;
    }
    return { name: name, domain: getDomainFromCard(unit, name) };
  }

  function merchantRowFromMarker(card) {
    var nodes = card.querySelectorAll("span,div");
    for (var index = 0; index < nodes.length; index += 1) {
      var node = nodes[index];
      if (!isLeaf(node)) {
        continue;
      }
      var value = textOf(node).toLowerCase();
      if (value === "e mais" || value === "and more") {
        var container = node.parentElement;
        if (!container) {
          continue;
        }
        var previous = node.previousElementSibling;
        if (previous) {
          var previousText = cleanMerchant(textOf(previous));
          if (previousText) {
            return previousText;
          }
        }
        var rowText = cleanMerchant(
          textOf(container)
            .replace(/\s*(?:e mais|and more)\s*$/i, "")
            .trim()
        );
        if (rowText) {
          return rowText;
        }
      }
    }
    return "";
  }

  function merchantFromRow(card) {
    var rows = card.querySelectorAll(".mhqZ2c, .n7emVc");
    for (var index = 0; index < rows.length; index += 1) {
      var row = rows[index];
      if (!visible(row)) {
        continue;
      }
      var text = cleanMerchant(
        textOf(row)
          .replace(/\s*(?:e mais|and more)\s*$/i, "")
          .trim()
      );
      if (text) {
        return text;
      }
    }
    return "";
  }

  function merchantFromLeaves(card, title) {
    var nodes = card.querySelectorAll("span,div,a");
    var candidates = [];
    for (var index = 0; index < nodes.length; index += 1) {
      var node = nodes[index];
      if (!isLeaf(node) || !visible(node)) {
        continue;
      }
      var value = cleanMerchant(textOf(node));
      if (!value || looksLikeChromeText(value) || looksLikePrice(value) || RATING_RE.test(value)) {
        continue;
      }
      if (INSTALLMENT_RE.test(value)) {
        continue;
      }
      if (title && (value === title || title.indexOf(value) === 0 || value.indexOf(title) === 0)) {
        continue;
      }
      if (value.length < 2 || value.length > 90) {
        continue;
      }
      candidates.push(value);
    }
    return candidates.length ? candidates[candidates.length - 1] : "";
  }

  function extractMerchant(card) {
    if (!card) {
      return null;
    }
    if (card.matches(".pla-unit") || card.querySelector(".pla-unit")) {
      var legacy = legacyMerchant(card);
      if (legacy) {
        return legacy;
      }
    }

    var title = getTitle(card);
    var name = "";
    var preferred = card.querySelectorAll("span.WJMUdc, .WJMUdc");
    if (preferred.length) {
      name = cleanMerchant(textOf(firstVisible(preferred)));
    }
    if (!name) {
      var z9 = firstVisible(card.querySelectorAll("span.Z9qvte, .Z9qvte"));
      if (z9) {
        name = cleanMerchant(textOf(z9));
      }
    }
    if (!name) {
      name = merchantRowFromMarker(card);
    }
    if (!name) {
      name = merchantFromRow(card);
    }
    if (!name) {
      name = merchantFromLeaves(card, title);
    }
    if (!name) {
      return null;
    }
    return { name: name, domain: getDomainFromCard(card, name) };
  }

  function isSponsored(card) {
    var text = textOf(card);
    if (/(?:^|\s)(patrocinado|sponsored)(?:\s|$)/i.test(text)) {
      return true;
    }
    if (card.querySelector("[aria-label*='patrocinado' i], [aria-label*='sponsored' i]")) {
      return true;
    }
    if (card.closest("[data-ad]")) {
      return true;
    }
    return false;
  }

  function isProductCard(card) {
    if (!card || !visible(card)) {
      return false;
    }
    var text = textOf(card);
    if (text.length < 15 || !PRICE_RE.test(text)) {
      return false;
    }
    return !!extractMerchant(card);
  }

  function cardKey(card) {
    var wrapper = card.closest("[data-cid]");
    if (wrapper && wrapper.getAttribute("data-cid")) {
      return "cid:" + wrapper.getAttribute("data-cid");
    }
    var offer = card.closest("[data-offer-id]");
    if (offer && offer.getAttribute("data-offer-id")) {
      return "offer:" + offer.getAttribute("data-offer-id");
    }
    var titleId = card.getAttribute("data-title-id");
    if (titleId) {
      return "title:" + titleId;
    }
    return "";
  }

  function findProductCards(root) {
    var scope = root || document;
    var candidates = [];
    var selectors = ["g-inner-card", ".pla-unit[data-merchant-id]", "[data-cid][data-oid]"];
    selectors.forEach(function (selector) {
      var nodes = scope.querySelectorAll(selector);
      for (var index = 0; index < nodes.length; index += 1) {
        var node = nodes[index];
        if (node.tagName === "G-INNER-CARD" || node.classList.contains("pla-unit")) {
          candidates.push(node);
          continue;
        }
        // A data-cid wrapper is only a fallback when Google is not rendering
        // the usual g-inner-card element.
        if (!node.querySelector("g-inner-card")) {
          candidates.push(node);
        }
      }
    });

    var unique = [];
    candidates.forEach(function (candidate) {
      if (!isProductCard(candidate)) {
        return;
      }
      var duplicate = unique.some(function (existing) {
        return existing === candidate || existing.contains(candidate) || candidate.contains(existing);
      });
      if (!duplicate) {
        unique.push(candidate);
      }
    });
    return unique;
  }

  function itemAndContainerFor(card, cards) {
    var node = card;
    var parent = node.parentElement;
    while (parent && parent !== document.documentElement) {
      var siblings = Array.prototype.slice.call(parent.children).filter(function (child) {
        return cards.some(function (other) {
          return child === other || (child.contains && child.contains(other));
        });
      });
      if (siblings.length >= 2) {
        return { item: node, container: parent, siblings: siblings };
      }
      node = parent;
      parent = parent.parentElement;
    }
    return null;
  }

  function findContainers(cards) {
    var groups = new Map();
    cards.forEach(function (card) {
      var found = itemAndContainerFor(card, cards);
      if (!found) {
        return;
      }
      if (!groups.has(found.container)) {
        groups.set(found.container, { container: found.container, items: [] });
      }
      var group = groups.get(found.container);
      found.siblings.forEach(function (item) {
        if (group.items.indexOf(item) < 0) {
          group.items.push(item);
        }
      });
    });

    var containers = [];
    groups.forEach(function (group) {
      var direct = Array.prototype.slice.call(group.container.children).filter(function (child) {
        return group.items.indexOf(child) >= 0;
      });
      if (direct.length < 2) {
        return;
      }
      containers.push({ container: group.container, items: direct });
    });
    return containers;
  }

  function extractCard(card) {
    var merchant = extractMerchant(card);
    if (!merchant) {
      return null;
    }
    return {
      element: card,
      key: cardKey(card),
      title: getTitle(card),
      merchant: merchant.name,
      domain: merchant.domain,
      isSponsored: isSponsored(card)
    };
  }

  var api = {
    visible: visible,
    textOf: textOf,
    getTitle: getTitle,
    extractMerchant: extractMerchant,
    extractCard: extractCard,
    isSponsored: isSponsored,
    isProductCard: isProductCard,
    findProductCards: findProductCards,
    findContainers: findContainers
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  return api;
})();
