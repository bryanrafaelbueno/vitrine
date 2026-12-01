/*
 * Ranking rules for product cards.
 *
 * Priority is the order of the user's store list. Marketplaces are kept in a
 * separate tier by default so a marketplace listing (where the seller is not
 * visible) never jumps ahead of a direct store the user also selected.
 * Sponsored cards are never moved: they keep their original slots.
 */
var VitrineRanking = (function () {
  "use strict";

  function buildOrderMap(settings) {
    var map = Object.create(null);
    (settings && settings.stores ? settings.stores : []).forEach(function (store, index) {
      map[store.id] = index;
    });
    return map;
  }

  function entryRank(entry, orderMap, marketplaceLast) {
    var classification = entry.classification || {};
    var matched = classification.status === "matched";
    var storeOrder =
      matched && orderMap[classification.storeId] != null
        ? orderMap[classification.storeId]
        : Number.MAX_SAFE_INTEGER;
    return {
      matched: matched,
      kind: classification.kind || "unknown",
      storeOrder: storeOrder,
      originalIndex: entry.originalIndex
    };
  }

  function compareEntries(left, right, orderMap, marketplaceLast) {
    var a = entryRank(left, orderMap, marketplaceLast);
    var b = entryRank(right, orderMap, marketplaceLast);

    if (a.matched !== b.matched) {
      return a.matched ? -1 : 1;
    }
    if (!a.matched && !b.matched) {
      return a.originalIndex - b.originalIndex;
    }
    if (marketplaceLast && a.kind !== b.kind) {
      if (a.kind === "direct") {
        return -1;
      }
      if (b.kind === "direct") {
        return 1;
      }
    }
    if (a.storeOrder !== b.storeOrder) {
      return a.storeOrder - b.storeOrder;
    }
    return a.originalIndex - b.originalIndex;
  }

  function orderEntries(entries, settings) {
    var orderMap = buildOrderMap(settings || {});
    var marketplaceLast = !settings || settings.marketplaceLast !== false;
    var result = entries.slice();
    var movable = entries
      .filter(function (entry) {
        return !entry.isSponsored;
      })
      .slice()
      .sort(function (left, right) {
        return compareEntries(left, right, orderMap, marketplaceLast);
      });

    var cursor = 0;
    for (var index = 0; index < result.length; index += 1) {
      if (!result[index].isSponsored) {
        result[index] = movable[cursor];
        cursor += 1;
      }
    }
    return result;
  }

  function sameOrder(left, right) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
      return false;
    }
    for (var index = 0; index < left.length; index += 1) {
      if (left[index] !== right[index]) {
        return false;
      }
    }
    return true;
  }

  var api = {
    buildOrderMap: buildOrderMap,
    compareEntries: compareEntries,
    orderEntries: orderEntries,
    sameOrder: sameOrder
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  return api;
})();
