<p align="center">
  <img src="./assets/logo.svg" alt="Vitrine" width="120" />
</p>

<h1 align="center">Vitrine</h1>

<p align="center">
  <b>The Google Shopping stores you prioritize, first.</b><br />
  A small Firefox extension for Brazil. No account, no server, no tracking.
</p>

<p align="center">
  <img alt="Status" src="https://img.shields.io/badge/status-1.0.0-green" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-green" />
  <img alt="Firefox" src="https://img.shields.io/badge/Firefox-140%2B-FF7139" />
  <img alt="Manifest" src="https://img.shields.io/badge/Manifest-V3-blue" />
</p>

---

## Download

Vitrine was submitted to the official Firefox Add-ons store (AMO) as a
**listed** extension on 01/12/2026. Mozilla review status:
**Awaiting Review**. The public page will be:

https://addons.mozilla.org/firefox/addon/vitrine/

After approval, installation from that page is permanent and updates are
handled by Firefox/AMO.

Until then, the ready-to-install package is on
[GitHub Releases](https://github.com/bryanrafaelbueno/vitrine/releases):

- `vitrine-1.0.0.xpi` — unsigned build for temporary installation and for signing;
- `vitrine-1.0.0.zip` — the same extension source package;
- SHA-256 checksums are published with each release.

> **Firefox release builds require a Mozilla signature for permanent
> installation.** The XPI in this repository is intentionally unsigned and is
> installed through `about:debugging` while Firefox is open. See
> [Install](#install) for the signing path.

---

## What is Vitrine?

**Vitrine** is a Firefox extension that reorders Google Shopping search
results so the stores in your personal priority list appear first. It does not
hide offers, does not block stores and does not claim that a store is safe.

It was built for the Brazilian Google Shopping (`pt-BR`, `gl=br`) and reads the
store label that Google itself displays on each product card. The list of
stores is entirely local and editable.

The extension is intentionally small: vanilla JavaScript, HTML and CSS, no
frameworks, no build step for the runtime, and no external requests.

---

## Features

- **Automatic reordering** on Google Shopping search pages and the Shopping
  home page.
- **Configurable store list** with add, remove, edit, drag/up-down reordering
  and numeric priority.
- **Separate marketplace tier** so a Mercado Livre / Shopee / Amazon Marketplace
  listing does not silently jump ahead of a direct store you also selected.
- **Evidence-aware classification**: direct retailer, marketplace, or unknown.
- **Unknown stores remain available**, below the prioritized results. Nothing
  is hidden.
- **Sponsored cards are left in their original slots.** The extension only
  sorts organic results.
- **Automatic updates** after a new search, filter change, pagination or
  dynamic Google re-render.
- **Original-order mode** restores Google's order without reloading the page.
- **Local storage** through `browser.storage.local`, with defaults persisted
  across browser restarts.
- **No account, no analytics, no remote API, no server.**

---

## How it works

```text
Google Shopping page
        │
        ▼
Detect a Shopping search / home page by URL
        │
        ▼
Find product cards (g-inner-card + legacy pla-unit fallbacks)
        │
        ▼
Read the merchant label shown by Google
        │
        ▼
Match against your local store list
  direct retailer / manufacturer / marketplace / unknown
        │
        ▼
Sort each result group: direct → marketplace → unknown
        │
        ▼
MutationObserver watches Google's dynamic re-renders
```

The extension never assumes fixed Google class names. It combines:

- stable custom elements such as `g-inner-card`;
- the legacy Google Shopping product-listing card (`data-merchant-id`,
  `data-dtld`);
- structural fallbacks for the merchant row and the product grid;
- URL-based page detection (`udm=28`, `tbm=shop`, `/shopping`).

The ordering pass is idempotent: if a result group is already in the desired
order, Vitrine does not touch the DOM again. Original Google order is kept in
memory for the "Ordem original" switch.

---

## Classification rules

| Result | Badge | Position | Meaning |
|---|---|---|---|
| Direct retailer or manufacturer from your list | green **Priorizada** | first, in your list order | You put this store in the list. Vitrine does not verify reputation. |
| Marketplace from your list | amber **Marketplace** | after direct stores by default | The platform is in your list, but the seller may be a third party. |
| Unknown merchant | no badge | after prioritized results | The label did not match any configured store. |
| Sponsored result | no change | original slot | Vitrine never moves paid placements. |

### Amazon is intentionally conservative

- `Amazon.com.br - Retail` → **Amazon Brasil**, direct.
- `Amazon.com.br - Seller` → **Amazon Marketplace**, marketplace.
- Bare `Amazon` / `Amazon.com` → **unknown**, because it is not evidence of
  the Brazilian operation.

### Marketplace vs seller

Google Shopping shows the marketplace label on the card, not necessarily the
seller inside that marketplace. The extension therefore marks marketplaces in a
separate tier and never says the seller is trusted. If a card explicitly shows
`Marketplace - Seller Name` and that seller is itself configured as a direct
store, the seller wins. Otherwise the result stays in the marketplace tier.

Examples:

- `Mercado Livre` → marketplace, seller not visible.
- `Mercado Livre - Loja do Zé` → marketplace, seller `Loja do Zé` unknown.
- `Mercado Livre - Magalu` → direct seller `Magalu` (if Magalu is in the list).

---

## Screenshots

| Store page | Settings |
|---|---|
| ![Vitrine store artwork](./docs/amo-page-1.png) | ![Vitrine settings artwork](./docs/amo-page-2.png) |

| Priority rules |
|---|
| ![Vitrine direct, marketplace and unknown stores](./docs/amo-page-3.png) |

These are the 2400×1800 marketing panels submitted to the Firefox Add-ons
listing. They combine the real Google Shopping page and the real Vitrine popup
with original artwork and typography. A clean, chromeless capture of the
Shopping page is kept at `docs/screenshot-shopping.png`.

---

## Install

### Temporary install (used during development and validation)

This is the method that works without an AMO account and without changing
Firefox security settings.

1. Build the package:

   ```bash
   npm install
   npm run build
   ```

2. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…**.
4. Select `dist/vitrine-1.0.0.xpi` (or `extension/manifest.json`).
5. Open the Google Shopping search:

   ```text
   https://www.google.com/search?q=notebook&tbm=shop&hl=pt-BR&gl=br
   ```

The extension stays installed until Firefox is closed. Its **settings are
stored in the profile** and remain after a restart/reinstall. To load it again
after a restart, repeat the temporary installation, or run:

```bash
python tools/install_temp.py
```

`tools/install_temp.py` opens Firefox with the existing profile, loads the
extension temporarily and leaves the browser open. It requires Python and
Selenium (`python -m pip install selenium`). Place
[geckodriver](https://github.com/mozilla/geckodriver/releases) at
`tools/bin/geckodriver.exe` (this local development folder has one; it is not
committed because it is a platform binary).

### Persistent install (Mozilla-signed)

Firefox Release does not allow permanently installing an unsigned extension.
The official persistent path is Mozilla signing:

1. Create API credentials at
   [addons.mozilla.org/developers/addon/api/key](https://addons.mozilla.org/en-US/developers/addon/api/key/).
2. Sign the extension as an **unlisted** add-on:

   ```bash
   npx web-ext sign \
     --source-dir extension \
     --artifacts-dir dist \
     --channel unlisted \
     --api-key "$WEB_EXT_API_KEY" \
     --api-secret "$WEB_EXT_API_SECRET"
   ```

3. Install the resulting signed `.xpi`:
   - open `about:addons`;
   - click the gear icon → **Install Add-on From File…**;
   - choose the signed XPI.

Signing requires a Mozilla account and is therefore a manual step for the
owner of the Firefox profile. No Mozilla account was created automatically by
this project. See [docs/INSTALL.md](docs/INSTALL.md) for the full checklist.

> Do not disable `xpinstall.signatures.required`, use enterprise policies to
> bypass signing, or install an unsigned add-on through another workaround.
> Those approaches weaken Firefox security and are not supported by Vitrine.

---

## Configuration

Click the Vitrine icon in the Firefox toolbar:

- **Master switch** — enable/disable immediately.
- **Priorizar / Ordem original** — apply the list or restore Google's order.
- **Marketplaces after direct stores** — the default. Turn it off if you want
  the list order to be absolute across both types.
- **Store list** — drag the handle, use ↑/↓, type a priority number, edit name,
  aliases, domains and type.
- **Restaurar padrões** — return to the 15 default stores.
- **Abrir Google Shopping** — opens a sample Shopping search.

Changes are saved to `browser.storage.local` as soon as you make them. The
content script listens for storage changes and re-sorts open Shopping tabs
without a reload.

### Default list

| # | Store | Type |
|---:|---|---|
| 1 | Magalu | Retailer |
| 2 | Mercado Livre | Marketplace |
| 3 | Shopee | Marketplace |
| 4 | Amazon Brasil | Retailer (`Amazon.com.br - Retail` only) |
| 5 | KaBuM! | Retailer |
| 6 | Amazon Marketplace | Marketplace (`Amazon.com.br - Seller`) |
| 7 | Samsung | Manufacturer |
| 8 | Dell | Manufacturer |
| 9 | Lenovo | Manufacturer |
| 10 | Acer | Manufacturer |
| 11 | ASUS | Manufacturer |
| 12 | Positivo | Manufacturer |
| 13 | VAIO | Manufacturer |
| 14 | HP | Manufacturer |
| 15 | LG | Manufacturer |

Because **Marketplaces after direct stores** is enabled by default, the actual
top tier follows the direct entries: Magalu, Amazon Brasil, KaBuM!, then the
manufacturers. Mercado Livre, Shopee and Amazon Marketplace follow in the
marketplace tier. All positions are editable.

---

## Project structure

```text
vitrine/
├── extension/                 # Everything that ships in the XPI
│   ├── manifest.json          # Manifest V3 for Firefox
│   ├── assets/                # Icons and logo
│   ├── shared/
│   │   ├── defaults.js        # Default stores and settings schema
│   │   ├── normalize.js       # Accent/punctuation/domain normalisation
│   │   ├── classify.js        # Merchant → store classification
│   │   ├── ranking.js         # Direct / marketplace / unknown ordering
│   │   └── settings.js        # browser.storage.local wrapper
│   ├── content/
│   │   ├── extract.js         # Robust Google Shopping DOM extraction
│   │   ├── reorder.js         # Idempotent reordering + restore
│   │   ├── content.js         # Page detection, observer and lifecycle
│   │   └── badge.css          # Small priority/marketplace badges
│   └── popup/
│       ├── popup.html
│       ├── popup.css
│       └── popup.js
├── tests/                     # Node unit + jsdom DOM tests
├── tools/
│   ├── build.mjs              # Builds ZIP and XPI
│   ├── install_temp.py        # Temporary Firefox install
│   ├── e2e.py                 # Firefox end-to-end validation
│   └── make_icons.py
├── docs/
│   ├── INSTALL.md
│   ├── TEST-REPORT.md
│   └── screenshots
├── assets/                    # Repository logo assets
├── package.json
└── README.md
```

---

## Development

```bash
npm install
npm test                 # 16 unit + jsdom tests
npm run lint             # web-ext lint, warnings as errors
npm run build            # dist/vitrine-1.0.0.zip + .xpi
python -m pip install selenium
npm run e2e              # real Firefox / Google Shopping checks
```

Manual development loop:

```bash
npx web-ext run --source-dir extension --firefox "C:\Program Files\Mozilla Firefox\firefox.exe"
```

The extension only runs on Google Shopping URLs. On other Google searches it
exits without touching the DOM; on other websites the content script is not
injected.

### Firefox version

- Desktop: Firefox 140+ (Manifest V3 and built-in data collection consent).
- The validation environment used Firefox 161.0 on Windows 11.
- Android is declared at 142+ but the interface is desktop-focused.

---

## Tests

The repository includes three layers of checks:

1. **Unit tests** for normalisation, store matching, Amazon retail/seller
   separation, marketplace/seller handling and ranking.
2. **jsdom DOM tests** for modern cards, legacy `pla-unit` cards, sponsored
   slots, badges and original-order restoration.
3. **Firefox end-to-end tests** against the real Google Shopping page, using
   the existing profile because Google blocks a fresh automation profile with
   an anti-bot challenge. The test never reads private pages or sends data
   anywhere.

Validation results for version 1.0.0:

- `npm test` — **16/16 passed**;
- `npm run lint` — **0 errors, 0 warnings**;
- `python tools/e2e.py` — **41/41 checks passed**.

See [docs/TEST-REPORT.md](docs/TEST-REPORT.md) for the detailed list.

The E2E suite covers: extension load, default list, disabled state, automatic
sorting, original-order restore, add/duplicate/remove validation, priority
buttons, reset, the "Novo" filter, continuous loading, regular Google search,
an unrelated site and reopening the popup.

---

## Privacy and permissions

Vitrine collects **no data** and transmits **no data**.

- `storage` — save the local store list and preferences.
- `activeTab` — show whether the current tab is a Shopping page in the popup.
- Content-script host matches: Google Shopping pages only.

There is no analytics, no telemetry, no remote configuration, no external
font and no network request from the extension. The manifest declares:

```json
"data_collection_permissions": {
  "required": ["none"]
}
```

The only outbound links are the user-clicked "Código e limitações" link in the
popup and the optional "Abrir Google Shopping" button.

---

## Limitations

- **Google can change its DOM at any time.** The extension uses multiple
  fallbacks, but a major Google redesign may require an update.
- **The marketplace seller is usually not exposed on the Shopping result
  card.** Vitrine never claims that a marketplace seller is trustworthy; the
  marketplace tier is an explicit warning, not a verification.
- **Bare `Amazon` is treated as unknown** unless the label explicitly indicates
  the Brazilian operation or a configured seller.
- **Reputation is user-defined.** There is no reputation database and no
  external review lookup. You decide which stores belong in the list.
- **Sponsored cards are not reordered.** They stay in Google's paid slots.
- **Product detail pages** (`/shopping/product/...`) are not reordered. The
  extension targets the search results, where the store comparison happens.
- **Permanent installation requires Mozilla signing.** The unsigned package is
  only installable temporarily without weakening Firefox security.
- **Automated test runs can be challenged by Google** if they use a brand-new
  profile. The E2E script uses the existing profile for that reason.

---

## License

[MIT](LICENSE) © 2026 Bryan Rafael Bueno Ribeiro

---

## Português (BR)

**Vitrine** reordena os resultados do Google Shopping para colocar primeiro as
lojas que você escolheu. Ela não esconde ofertas, não bloqueia lojas e não
afirma que uma loja é segura: a lista e a prioridade são suas.

- 15 lojas priorizadas por padrão: Magalu, Mercado Livre, Shopee, Amazon
  Brasil, KaBuM!, Amazon Marketplace, Samsung, Dell, Lenovo, Acer, ASUS,
  Positivo, VAIO, HP e LG.
- Adicione, remova, edite e reordene lojas no popup da extensão.
- Lojas desconhecidas continuam disponíveis, abaixo das priorizadas.
- Marketplaces recebem o selo **Marketplace** e ficam depois das lojas diretas
  por padrão, porque o vendedor pode ser terceiro.
- Configurações ficam salvas localmente no Firefox.

Instalação temporária (sem assinatura):

1. `npm install && npm run build`
2. Abra `about:debugging#/runtime/this-firefox`.
3. **Carregar add-on temporário…** → `dist/vitrine-1.0.0.xpi`.
4. Abra o Google Shopping e pesquise um produto.

A instalação permanente exige assinatura da Mozilla (AMO), pois o Firefox
Release não permite add-ons não assinados. Veja
[docs/INSTALL.md](docs/INSTALL.md). Não desative a verificação de assinatura do
Firefox.

