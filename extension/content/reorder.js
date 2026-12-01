/*
 * Reordering layer. It sorts the cards inside each result group and keeps the
 * original order in memory so the user can switch back to Google's ordering
 * without reloading the page.
 */
var VitrineReorder = (function () {
  "use strict";

  var originals = new WeakMap();
  var tracked = new Set();

  function cardElement(item) {
    return item.querySelector ? item.querySelector("g-inner-card") || item : item;
  }

  function setBadge(item, classification) {
    var card = cardElement(item);
    if (!card || !card.setAttribute) {
      return;
    }
    var kind = classification && classification.kind;
    if (kind === "direct") {
      if (card.getAttribute("data-vitrine-kind") !== "direct") {
        card.setAttribute("data-vitrine-kind", "direct");
      }
      if (card.getAttribute("data-vitrine-label") !== "Priorizada") {
        card.setAttribute("data-vitrine-label", "Priorizada");
      }
      if (card.getAttribute("data-vitrine-store") !== classification.storeName) {
        card.setAttribute("data-vitrine-store", classification.storeName || "");
      }
    } else if (kind === "marketplace") {
      if (card.getAttribute("data-vitrine-kind") !== "marketplace") {
        card.setAttribute("data-vitrine-kind", "marketplace");
      }
      if (card.getAttribute("data-vitrine-label") !== "Marketplace") {
        card.setAttribute("data-vitrine-label", "Marketplace");
      }
      if (card.getAttribute("data-vitrine-store") !== classification.storeName) {
        card.setAttribute("data-vitrine-store", classification.storeName || "");
      }
    } else {
      if (card.hasAttribute("data-vitrine-kind")) {
        card.removeAttribute("data-vitrine-kind");
      }
      if (card.hasAttribute("data-vitrine-label")) {
        card.removeAttribute("data-vitrine-label");
      }
      if (card.hasAttribute("data-vitrine-store")) {
        card.removeAttribute("data-vitrine-store");
      }
    }
  }

  function clearBadges(root) {
    var scope = root || document;
    var nodes = scope.querySelectorAll("[data-vitrine-kind], [data-vitrine-label], [data-vitrine-store]");
    for (var index = 0; index < nodes.length; index += 1) {
      nodes[index].removeAttribute("data-vitrine-kind");
      nodes[index].removeAttribute("data-vitrine-label");
      nodes[index].removeAttribute("data-vitrine-store");
    }
  }

  function replaceChildrenInOrder(container, currentItems, desiredItems) {
    var itemSet = new Set(currentItems);
    var desired = desiredItems.slice();
    var cursor = 0;
    var fragment = document.createDocumentFragment();
    var nodes = Array.prototype.slice.call(container.childNodes);
    nodes.forEach(function (node) {
      if (itemSet.has(node)) {
        if (cursor < desired.length) {
          fragment.appendChild(desired[cursor]);
          cursor += 1;
        }
      } else {
        fragment.appendChild(node);
      }
    });
    while (cursor < desired.length) {
      fragment.appendChild(desired[cursor]);
      cursor += 1;
    }
    container.replaceChildren(fragment);
  }

  function remember(container, items) {
    var original = originals.get(container);
    if (!original) {
      original = items.slice();
      originals.set(container, original);
      return original;
    }
    var extras = items.filter(function (item) {
      return original.indexOf(item) < 0;
    });
    if (extras.length) {
      original = original.concat(extras);
      originals.set(container, original);
    }
    return original;
  }

  function classifyItem(item, settings) {
    var merchant = VitrineExtract.extractMerchant(item);
    return VitrineClassify.classify(merchant ? merchant.name : "", settings.stores || []);
  }

  function applyContainer(container, items, settings) {
    if (!container || !container.isConnected || items.length < 2) {
      return false;
    }
    tracked.add(container);
    remember(container, items);

    var entries = items.map(function (item, index) {
      var classification = classifyItem(item, settings);
      setBadge(item, classification);
      return {
        element: item,
        classification: classification,
        isSponsored: VitrineExtract.isSponsored(item),
        originalIndex: index
      };
    });

    var desired = VitrineRanking.orderEntries(entries, settings).map(function (entry) {
      return entry.element;
    });
    if (!VitrineRanking.sameOrder(items, desired)) {
      replaceChildrenInOrder(container, items, desired);
      return true;
    }
    return false;
  }

  function applyAll(settings) {
    if (!settings || !settings.enabled || settings.mode === "original") {
      restoreAll();
      return { containers: 0, changed: 0 };
    }
    var cards = VitrineExtract.findProductCards(document);
    var groups = VitrineExtract.findContainers(cards);
    var changed = 0;
    groups.forEach(function (group) {
      if (applyContainer(group.container, group.items, settings)) {
        changed += 1;
      }
    });

    tracked.forEach(function (container) {
      if (!container.isConnected) {
        tracked.delete(container);
      }
    });
    return { containers: groups.length, changed: changed, cards: cards.length };
  }

  function isCardItem(child) {
    if (!child || !child.querySelector) {
      return false;
    }
    return (
      child.tagName === "G-INNER-CARD" ||
      child.classList.contains("pla-unit") ||
      !!child.querySelector("g-inner-card, .pla-unit")
    );
  }

  function restoreContainer(container) {
    if (!container || !container.isConnected) {
      originals.delete(container);
      tracked.delete(container);
      return;
    }
    var original = originals.get(container);
    if (!original) {
      return;
    }
    var currentItems = Array.prototype.slice.call(container.children).filter(function (child) {
      return child.isConnected && isCardItem(child);
    });
    var originalItems = original.filter(function (item) {
      return item.isConnected && item.parentElement === container;
    });
    var extras = currentItems.filter(function (item) {
      return originalItems.indexOf(item) < 0;
    });
    var desired = originalItems.concat(extras);
    if (desired.length) {
      replaceChildrenInOrder(container, currentItems, desired);
    }
    clearBadges(container);
    originals.delete(container);
    tracked.delete(container);
  }

  function restoreAll() {
    tracked.forEach(function (container) {
      restoreContainer(container);
    });
    clearBadges(document);
    tracked.clear();
  }

  var api = {
    applyAll: applyAll,
    restoreAll: restoreAll,
    restoreContainer: restoreContainer,
    clearBadges: clearBadges,
    setBadge: setBadge
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  return api;
})();
