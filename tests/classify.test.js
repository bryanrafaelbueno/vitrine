"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const defaults = require("../extension/shared/defaults.js");
const classify = require("../extension/shared/classify.js");
const normalize = require("../extension/shared/normalize.js");

const stores = defaults.defaultSettings().stores;

function result(merchant) {
  return classify.classify(merchant, stores);
}

test("normalises accents, punctuation and ampersands", () => {
  assert.equal(normalize.text("  Magazine Você  "), "magazine voce");
  assert.equal(normalize.text("KaBuM!"), "kabum");
  assert.equal(normalize.text("Casa & Vídeo"), "casa e video");
  assert.equal(normalize.domain("https://www.Loja.com.br/produto?x=1"), "loja.com.br");
});

test("matches the default direct retailers", () => {
  const cases = [
    ["Magalu", "magalu", "direct"],
    ["KaBuM!", "kabum", "direct"],
    ["Amazon.com.br - Retail", "amazon-brasil", "direct"],
    ["Dell", "dell", "direct"],
    ["Loja Positivo Empresas", "positivo", "direct"],
    ["vaio.com", "vaio", "direct"]
  ];
  for (const [merchant, id, kind] of cases) {
    const value = result(merchant);
    assert.equal(value.status, "matched", merchant);
    assert.equal(value.storeId, id, merchant);
    assert.equal(value.kind, kind, merchant);
  }
});

test("keeps marketplaces in the marketplace tier", () => {
  for (const [merchant, id] of [
    ["Mercado Livre", "mercado-livre"],
    ["Shopee", "shopee"],
    ["Amazon.com.br - Seller", "amazon-marketplace"]
  ]) {
    const value = result(merchant);
    assert.equal(value.status, "matched", merchant);
    assert.equal(value.storeId, id, merchant);
    assert.equal(value.kind, "marketplace", merchant);
  }
});

test("does not treat bare Amazon as Amazon Brasil", () => {
  assert.equal(result("Amazon").status, "unknown");
  assert.equal(result("Amazon.com").status, "unknown");
});

test("does not invent a trusted seller inside a marketplace", () => {
  const value = result("Mercado Livre - Loja do Zé");
  assert.equal(value.status, "matched");
  assert.equal(value.storeId, "mercado-livre");
  assert.equal(value.kind, "marketplace");
  assert.equal(value.seller, "Loja do Zé");
});

test("an explicitly trusted seller wins over the marketplace", () => {
  const value = result("Mercado Livre - Magalu");
  assert.equal(value.status, "matched");
  assert.equal(value.storeId, "magalu");
  assert.equal(value.kind, "direct");
  assert.equal(value.platform, "Mercado Livre");
  assert.equal(value.seller, "Magalu");
});

test("unknown merchant labels stay unknown", () => {
  for (const merchant of ["Gazin", "eBay - goldspotpens", "Crystal Informática", ""]) {
    const value = result(merchant);
    assert.equal(value.status, "unknown", merchant);
    assert.equal(value.kind, "unknown", merchant);
  }
});
