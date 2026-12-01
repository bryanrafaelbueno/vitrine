"use strict";

const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");

const defaults = require("../extension/shared/defaults.js");

const EXTENSION = path.join(__dirname, "..", "extension");
const SCRIPTS = [
  "shared/normalize.js",
  "shared/classify.js",
  "shared/ranking.js",
  "content/extract.js",
  "content/reorder.js"
];

function boot() {
  const dom = new JSDOM("<!doctype html><html><body><ul id=grid></ul></body></html>", {
    url: "https://www.google.com/search?q=notebook&udm=28",
    pretendToBeVisual: true
  });
  const { window } = dom;
  const api = window.globalThis;
  api.window = window;
  api.document = window.document;
  const names = {
    "shared/defaults.js": "VitrineDefaults",
    "shared/normalize.js": "VitrineNormalize",
    "shared/classify.js": "VitrineClassify",
    "shared/ranking.js": "VitrineRanking",
    "content/extract.js": "VitrineExtract",
    "content/reorder.js": "VitrineReorder"
  };
  for (const script of ["shared/defaults.js", ...SCRIPTS]) {
    const source = fs.readFileSync(path.join(EXTENSION, script), "utf8");
    window.eval(source + "\n;globalThis." + names[script] + " = " + names[script] + ";");
  }
  Object.defineProperty(window.Element.prototype, "getClientRects", {
    configurable: true,
    value() {
      return [{ width: 140, height: 360 }];
    }
  });
  return { dom, window, api };
}

function cardMarkup({ id, merchant, title = "Notebook de teste", price = "R$ 1.000,00", extra = "" }) {
  return `
    <li data-id="${id}">
      <g-inner-card>
        <div role="img" title="${title}"><img alt="${title}. "></div>
        <span>${price}</span>
        <div class="mhqZ2c">
          <div class="n7emVc">
            <span class="Z9qvte"><span class="WJMUdc">${merchant}</span></span>
            <span class="Ludoze">e mais</span>
          </div>
        </div>
        ${extra}
      </g-inner-card>
    </li>`;
}

function addCards(window, cards) {
  window.document.getElementById("grid").innerHTML = cards.map(cardMarkup).join("");
}

test("extracts merchant labels from the modern card structure", () => {
  const dom = boot();
  const { window, api } = dom;
  addCards(window, [
    { id: "a", merchant: "KaBuM!" },
    { id: "b", merchant: "Mercado Livre" },
    { id: "c", merchant: "vaio.com" },
    { id: "d", merchant: "Loja Positivo Empresas" }
  ]);
  const cards = api.VitrineExtract.findProductCards(window.document);
  assert.equal(cards.length, 4);
  assert.deepEqual(
    cards.map((card) => api.VitrineExtract.extractMerchant(card).name),
    ["KaBuM!", "Mercado Livre", "vaio.com", "Loja Positivo Empresas"]
  );
});

test("finds result groups and reorders direct, marketplace, unknown", () => {
  const dom = boot();
  const { window, api } = dom;
  addCards(window, [
    { id: "unknown", merchant: "Gazin" },
    { id: "market", merchant: "Mercado Livre" },
    { id: "direct", merchant: "KaBuM!" }
  ]);
  const groups = api.VitrineExtract.findContainers(
    api.VitrineExtract.findProductCards(window.document)
  );
  assert.equal(groups.length, 1);
  assert.equal(groups[0].items.length, 3);

  api.VitrineReorder.applyAll(defaults.defaultSettings());
  const order = Array.from(window.document.querySelectorAll("#grid > li")).map(
    (item) => item.dataset.id
  );
  assert.deepEqual(order, ["direct", "market", "unknown"]);

  const card = window.document.querySelector('[data-id="direct"] g-inner-card');
  assert.equal(card.getAttribute("data-vitrine-kind"), "direct");
  assert.equal(card.getAttribute("data-vitrine-label"), "Priorizada");

  const marketCard = window.document.querySelector('[data-id="market"] g-inner-card');
  assert.equal(marketCard.getAttribute("data-vitrine-kind"), "marketplace");

  api.VitrineReorder.restoreAll();
  const restored = Array.from(window.document.querySelectorAll("#grid > li")).map(
    (item) => item.dataset.id
  );
  assert.deepEqual(restored, ["unknown", "market", "direct"]);
  assert.equal(window.document.querySelectorAll("[data-vitrine-kind]").length, 0);
});

test("keeps sponsored cards in their original slot", () => {
  const dom = boot();
  const { window, api } = dom;
  addCards(window, [
    { id: "ad", merchant: "Gazin", extra: "<span>Patrocinado</span>" },
    { id: "unknown", merchant: "Crystal InformÃ¡tica" },
    { id: "direct", merchant: "Amazon.com.br - Retail" }
  ]);
  api.VitrineReorder.applyAll(defaults.defaultSettings());
  const order = Array.from(window.document.querySelectorAll("#grid > li")).map(
    (item) => item.dataset.id
  );
  assert.deepEqual(order, ["ad", "direct", "unknown"]);
});

test("supports the legacy pla-unit card shape and its data-dtld", () => {
  const dom = boot();
  const { window, api } = dom;
  window.document.getElementById("grid").innerHTML = `
    <div id="legacy">
      <div class="pla-unit" data-merchant-id="1" data-dtld="kabum.com.br">
        <img alt="Notebook Lenovo. ">
        <span>R$ 2.499,00</span>
        <div class="UsGWMe coR0P">KaBuM!</div>
      </div>
      <div class="pla-unit" data-merchant-id="2" data-dtld="gazin.com.br">
        <img alt="Notebook Acer. ">
        <span>R$ 2.999,00</span>
        <div class="UsGWMe coR0P">Gazin</div>
      </div>
    </div>`;
  const cards = api.VitrineExtract.findProductCards(window.document);
  assert.equal(cards.length, 2);
  const merchant = api.VitrineExtract.extractMerchant(cards[0]);
  assert.equal(merchant.name, "KaBuM!");
  assert.equal(merchant.domain, "kabum.com.br");
  assert.equal(api.VitrineClassify.classify(merchant.name, defaults.defaultSettings().stores).storeId, "kabum");
});

