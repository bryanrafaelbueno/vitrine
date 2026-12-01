"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const defaults = require("../extension/shared/defaults.js");
const ranking = require("../extension/shared/ranking.js");

function entry(id, kind, storeId, originalIndex, isSponsored = false) {
  return {
    element: { id },
    isSponsored,
    originalIndex,
    classification: {
      status: kind === "unknown" ? "unknown" : "matched",
      kind,
      storeId
    }
  };
}

const settings = defaults.defaultSettings();
const byId = Object.fromEntries(settings.stores.map((store) => [store.id, store]));

test("direct stores come before marketplaces by default", () => {
  const entries = [
    entry("market", "marketplace", byId["mercado-livre"].id, 0),
    entry("direct", "direct", byId["kabum"].id, 1)
  ];
  const ordered = ranking.orderEntries(entries, settings);
  assert.deepEqual(ordered.map((item) => item.element.id), ["direct", "market"]);
});

test("marketplace ordering can be disabled", () => {
  const entries = [
    entry("market", "marketplace", byId["mercado-livre"].id, 0),
    entry("direct", "direct", byId["kabum"].id, 1)
  ];
  const ordered = ranking.orderEntries(entries, { ...settings, marketplaceLast: false });
  assert.deepEqual(ordered.map((item) => item.element.id), ["market", "direct"]);
});

test("unknown cards stay after every configured store", () => {
  const entries = [
    entry("unknown", "unknown", null, 0),
    entry("direct", "direct", byId["magalu"].id, 1)
  ];
  const ordered = ranking.orderEntries(entries, settings);
  assert.deepEqual(ordered.map((item) => item.element.id), ["direct", "unknown"]);
});

test("sponsored cards keep their original slots", () => {
  const entries = [
    entry("sponsored", "unknown", null, 0, true),
    entry("unknown", "unknown", null, 1),
    entry("direct", "direct", byId["amazon-brasil"].id, 2)
  ];
  const ordered = ranking.orderEntries(entries, settings);
  assert.deepEqual(ordered.map((item) => item.element.id), ["sponsored", "direct", "unknown"]);
});

test("sameOrder compares node identity, not labels", () => {
  const a = entry("a", "unknown", null, 0);
  const b = entry("b", "unknown", null, 1);
  assert.equal(ranking.sameOrder([a, b], [a, b]), true);
  assert.equal(ranking.sameOrder([a, b], [b, a]), false);
});
