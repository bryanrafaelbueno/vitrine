#!/usr/bin/env python3
"""End-to-end checks against the real Google Shopping page in Firefox.

The script uses the user's existing Firefox profile because Google Shopping
blocks a fresh automation profile with an anti-bot challenge. It never reads
page content other than the public Shopping result cards, and it never sends
data anywhere. The extension is installed temporarily; quitting Firefox
removes it.

Requirements:
    python -m pip install selenium
    tools/bin/geckodriver.exe (already present in this repository)
    dist/vitrine-1.0.0.xpi (build with `npm run build` and copy the zip)
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service

ROOT = Path(__file__).resolve().parents[1]
XPI = ROOT / "dist" / "vitrine-1.0.0.xpi"
GECKO = ROOT / "tools" / "bin" / "geckodriver.exe"
SHOPPING = "https://www.google.com/search?q=notebook&tbm=shop&hl=pt-BR&gl=br"
DEFAULT_PROFILE = Path(os.environ["APPDATA"]) / "Mozilla" / "Firefox" / "Profiles" / "0i1xbl89.default-release"
ADDON_ID = "vitrine@bryanrafaelbueno.github.io"

DEFAULT_NAMES = [
    "Magalu",
    "Mercado Livre",
    "Shopee",
    "Amazon Brasil",
    "KaBuM!",
    "Amazon Marketplace",
    "Samsung",
    "Dell",
    "Lenovo",
    "Acer",
    "ASUS",
    "Positivo",
    "VAIO",
    "HP",
    "LG",
]


class Runner:
    def __init__(self, profile: Path) -> None:
        self.profile = profile
        self.driver = None
        self.popup_url = None
        self.shopping_handle = None
        self.popup_handle = None
        self.passed = []
        self.failed = []

    def log(self, message: str) -> None:
        print(message, flush=True)

    def check(self, name: str, condition: bool, detail: str = "") -> None:
        if condition:
            self.passed.append(name)
            self.log(f"  PASS  {name}")
        else:
            self.failed.append(name + (f" ({detail})" if detail else ""))
            self.log(f"  FAIL  {name}  {detail}")

    def start(self) -> None:
        opts = Options()
        opts.binary_location = r"C:\Program Files\Mozilla Firefox\firefox.exe"
        opts.add_argument("-profile")
        opts.add_argument(str(self.profile))
        service = Service(
            str(GECKO),
            service_args=["--allow-system-access"],
        )
        self.driver = webdriver.Firefox(service=service, options=opts)
        self.driver.set_page_load_timeout(90)
        if hasattr(self.driver, "install_web_extension"):
            addon = self.driver.install_web_extension(str(XPI), permanent=False)
            addon_id = addon.id
        else:
            addon_id = self.driver.install_addon(str(XPI), temporary=True)
        self.check("extensão carregada no Firefox", addon_id == ADDON_ID, str(addon_id))
        uuid = self._extension_uuid()
        if not uuid:
            raise RuntimeError("Não foi possível descobrir o UUID interno da extensão no perfil.")
        self.popup_url = f"moz-extension://{uuid}/popup/popup.html"
        self.log(f"  popup: {self.popup_url}")

    def _extension_uuid(self) -> str | None:
        prefs = self.profile / "prefs.js"
        if not prefs.exists():
            return None
        text = prefs.read_text(encoding="utf-8", errors="replace")
        match = re.search(
            r'user_pref\("extensions\.webextensions\.uuids",\s*("(?:[^"\\]|\\.)*")\);',
            text,
        )
        if not match:
            return None
        try:
            mapping = json.loads(match.group(1))
            if isinstance(mapping, str):
                mapping = json.loads(mapping)
            return mapping.get(ADDON_ID)
        except (json.JSONDecodeError, AttributeError):
            return None

    def js(self, script: str, *args):
        return self.driver.execute_script(script, *args)

    def wait_js(self, script: str, timeout: float = 20.0, interval: float = 0.5):
        deadline = time.time() + timeout
        last = None
        while time.time() < deadline:
            try:
                last = self.js(script)
                if last:
                    return last
            except Exception:
                pass
            time.sleep(interval)
        return last

    def open_popup(self) -> None:
        """Open the popup page without replacing the Shopping tab."""
        if self.popup_handle:
            try:
                self.driver.switch_to.window(self.popup_handle)
                self.driver.get(self.popup_url)
                self.wait_js(
                    "return document.getElementById('storeList') !== null && document.querySelectorAll('.store').length > 0",
                    timeout=15,
                )
                time.sleep(0.4)
                return
            except Exception:
                self.popup_handle = None
        if self.shopping_handle and self.driver.current_window_handle == self.shopping_handle:
            self.popup_handle = self.driver.switch_to.new_window("tab")
        else:
            self.popup_handle = self.driver.current_window_handle
        self.driver.get(self.popup_url)
        self.wait_js(
            "return document.getElementById('storeList') !== null && document.querySelectorAll('.store').length > 0",
            timeout=15,
        )
        time.sleep(0.4)

    def return_to_shopping(self) -> None:
        if self.shopping_handle:
            self.driver.switch_to.window(self.shopping_handle)

    def popup_names(self) -> list[str]:
        return self.js(
            "return [...document.querySelectorAll('.store-name')].map(n => n.textContent.trim());"
        )

    def popup_store_count(self) -> int:
        return int(self.js("return document.querySelectorAll('.store').length;"))

    def reset_defaults(self) -> None:
        if not self.driver.current_url.startswith("moz-extension://"):
            self.open_popup()
        self.driver.find_element(By.ID, "reset").click()
        time.sleep(0.4)
        try:
            self.driver.switch_to.alert.accept()
        except Exception:
            pass
        time.sleep(1.0)

    def group_order(self) -> list[dict]:
        return self.js(
            r"""
            const ul = [...document.querySelectorAll('ul')].find(u => u.querySelector('g-inner-card'));
            if (!ul) return [];
            return [...ul.children].map(li => {
              const c = li.querySelector('g-inner-card');
              const name = c && c.querySelector('.WJMUdc');
              return {
                name: name ? name.textContent.trim() : null,
                kind: c ? c.getAttribute('data-vitrine-kind') : null,
                store: c ? c.getAttribute('data-vitrine-store') : null,
                visible: !!(c && (c.offsetWidth || c.offsetHeight || c.getClientRects().length))
              };
            });
            """,
        )

    def all_groups(self) -> list[list[dict]]:
        return self.js(
            r"""
            const groups = [...document.querySelectorAll('ul')].filter(u => u.querySelector('g-inner-card'));
            return groups.map(ul => [...ul.children].map(li => {
              const c = li.querySelector('g-inner-card');
              const name = c && c.querySelector('.WJMUdc');
              return {
                name: name ? name.textContent.trim() : null,
                kind: c ? c.getAttribute('data-vitrine-kind') : null,
                store: c ? c.getAttribute('data-vitrine-store') : null
              };
            }));
            """,
        )

    def state(self) -> dict:
        return self.js(
            """
            return {
              active: document.documentElement.getAttribute('data-vitrine-active'),
              mode: document.documentElement.getAttribute('data-vitrine-mode'),
              badges: document.querySelectorAll('[data-vitrine-kind]').length,
              error: document.documentElement.getAttribute('data-vitrine-error'),
              cards: document.querySelectorAll('g-inner-card').length
            };
            """
        )

    def rank_order_is_sorted(self, order: list[dict]) -> bool:
        rank = {"direct": 0, "marketplace": 1, None: 2}
        values = [rank.get(item["kind"], 2) for item in order]
        return values == sorted(values)

    def open_shopping(self) -> None:
        if self.driver.current_url.startswith("moz-extension://"):
            self.driver.switch_to.new_window("tab")
        self.driver.get(SHOPPING)
        self.wait_js("return document.title.indexOf('Google Shopping') >= 0", timeout=25)
        self.shopping_handle = self.driver.current_window_handle
        time.sleep(7)
        body = self.driver.find_element(By.TAG_NAME, "body").text
        if "/sorry/" in self.driver.current_url or "tráfego incomum" in body or "unusual traffic" in body:
            raise RuntimeError(
                "O Google exibiu a página anti-bot (/sorry/index). "
                "Aguarde o bloqueio temporário passar e rode novamente com uma "
                "sessão normal. O teste não contorna CAPTCHA."
            )


    def test_popup_initial(self) -> None:
        self.log("\n[1] Interface e lista padrão")
        self.open_popup()
        self.reset_defaults()
        names = self.popup_names()
        self.check("popup abre com 15 lojas padrão", self.popup_store_count() == 15, str(len(names)))
        self.check("ordem padrão correta", names == DEFAULT_NAMES, str(names[:3]))
        self.check("modo automático é o padrão", self.js("return document.querySelector(\"input[name=mode]:checked\").value") == "auto")
        self.check("extensão habilitada por padrão", self.js("return document.getElementById('enabled').checked") is True)
        self.check(
            "marketplaces depois das lojas diretas por padrão",
            self.js("return document.getElementById('marketplaceLast').checked") is True,
        )

    def test_disabled_original(self) -> list[dict]:
        self.log("\n[2] Extensão desativada mantém a ordem do Google")
        self.open_popup()
        self.driver.find_element(By.ID, "enabled").click()
        time.sleep(0.8)
        self.check("toggle persiste desativado", self.js("return document.getElementById('enabled').checked") is False)
        self.open_shopping()
        state = self.state()
        self.check("sem reordenação quando desativada", state["active"] is None and state["badges"] == 0, str(state))
        original = self.group_order()
        self.check("cartões continuam presentes", len(original) >= 5 and all(item["visible"] for item in original), str(len(original)))
        return original

    def test_enabled_sorted(self, original: list[dict]) -> list[dict]:
        self.log("\n[3] Extensão ativa reordena as lojas prioritárias")
        self.open_popup()
        self.driver.find_element(By.ID, "enabled").click()
        time.sleep(0.8)
        self.return_to_shopping()
        state = self.wait_js(
            "const s={active:document.documentElement.getAttribute('data-vitrine-active'),badges:document.querySelectorAll('[data-vitrine-kind]').length,error:document.documentElement.getAttribute('data-vitrine-error')}; return (s.active && s.badges>0) ? s : false;",
            timeout=20,
        )
        state = self.state()
        self.check("extensão marca a página ativa", state["active"] == "1", str(state))
        self.check("sem erro de reordenação", state["error"] is None, str(state))
        self.check("selos de prioridade aparecem", state["badges"] > 0, str(state["badges"]))
        order = self.group_order()
        self.check("ordem mudou em relação ao Google", order != original, "")
        self.check("primeiro grupo ordenado por prioridade", self.rank_order_is_sorted(order), str(order))
        self.check("primeiro cartão é de loja priorizada", bool(order and order[0]["kind"] == "direct"), str(order[:1]))
        self.check("ofertas desconhecidas continuam no DOM", any(item["kind"] is None for item in order), str(order))
        self.check("cartões desconhecidos continuam visíveis", all(item["visible"] for item in order), str([item["visible"] for item in order]))
        self.driver.set_window_size(1400, 1000)
        try:
            import ctypes

            ctypes.windll.user32.SetCursorPos(5, 5)
        except Exception:
            pass
        time.sleep(1.0)
        self.driver.save_screenshot(str(ROOT / "docs" / "screenshot-shopping.png"))
        return order

    def test_original_mode_restores(self, original: list[dict], sorted_order: list[dict]) -> None:
        self.log("\n[4] Modo 'ordem original' restaura o Google")
        self.open_popup()
        self.js("document.querySelector(\"input[name=mode][value='original']\").click()")
        time.sleep(1.0)
        self.return_to_shopping()
        time.sleep(2.0)
        state = self.state()
        self.check("modo original remove os selos", state["badges"] == 0, str(state))
        self.check("modo original desativa a marcação", state["active"] is None, str(state))
        restored = self.group_order()
        self.check("ordem original do Google foi restaurada", restored == original, str(restored[:2]))

        self.open_popup()
        self.js("document.querySelector(\"input[name=mode][value='auto']\").click()")
        time.sleep(1.0)
        self.return_to_shopping()
        self.wait_js("return document.querySelectorAll('[data-vitrine-kind]').length > 0", timeout=15)
        self.check("voltar ao modo automático reaplica a ordem", self.group_order() == sorted_order, "")

    def test_add_remove_store(self) -> None:
        self.log("\n[5] Adicionar, validar e remover uma loja")
        self.return_to_shopping()
        unknown = self.js(
            r"""
            const ul = [...document.querySelectorAll('ul')].find(u => u.querySelector('g-inner-card'));
            if (!ul) return null;
            for (const li of ul.children) {
              const c = li.querySelector('g-inner-card');
              const n = c && c.querySelector('.WJMUdc');
              if (n && !c.getAttribute('data-vitrine-kind') && n.textContent.trim() !== 'Amazon') {
                return n.textContent.trim();
              }
            }
            return null;
            """
        )
        merchant = unknown or "Gazin"
        self.open_popup()
        self.driver.find_element(By.ID, "toggleAdd").click()
        self.driver.find_element(By.ID, "newName").send_keys(merchant)
        self.driver.find_element(By.CSS_SELECTOR, "#addForm button[type=submit]").click()
        time.sleep(0.8)
        self.check("loja adicionada à lista", self.popup_store_count() == 16, str(self.popup_store_count()))
        self.check("loja adicionada aparece no fim", self.popup_names()[-1] == merchant, merchant)

        # Duplicate validation.
        self.driver.find_element(By.ID, "toggleAdd").click()
        self.driver.find_element(By.ID, "newName").send_keys(merchant)
        self.driver.find_element(By.CSS_SELECTOR, "#addForm button[type=submit]").click()
        time.sleep(0.4)
        error = self.driver.find_element(By.ID, "addError").text
        self.check("nome duplicado é rejeitado", "já está" in error, error)

        self.return_to_shopping()
        time.sleep(3.0)
        added = self.js(
            "return [...document.querySelectorAll('[data-vitrine-kind]')].filter(c => c.getAttribute('data-vitrine-store') === arguments[0]).length;",
            merchant,
        )
        self.check("loja adicionada recebe selo na página", added >= 1, f"{merchant}: {added}")

        self.open_popup()
        rows = self.driver.find_elements(By.CSS_SELECTOR, ".store")
        for row in rows:
            if row.find_element(By.CSS_SELECTOR, ".store-name").text == merchant:
                row.find_element(By.CSS_SELECTOR, "[data-act=remove]").click()
                break
        time.sleep(0.8)
        self.check("loja removida da lista", self.popup_store_count() == 15, str(self.popup_store_count()))

    def test_reorder_and_reset(self) -> None:
        self.log("\n[6] Reordenar prioridades e restaurar padrões")
        self.open_popup()
        # Move KaBuM! to the top; the list is re-rendered after each click.
        for _ in range(4):
            rows = self.driver.find_elements(By.CSS_SELECTOR, ".store")
            for row in rows:
                if row.find_element(By.CSS_SELECTOR, ".store-name").text == "KaBuM!":
                    row.find_element(By.CSS_SELECTOR, "[data-act=up]").click()
                    break
            time.sleep(0.45)
        names = self.popup_names()
        self.check("botão subir altera a prioridade", names[0] == "KaBuM!", str(names[:2]))
        self.check("lista continua com 15 lojas", len(names) == 15, str(len(names)))

        # Numeric priority is equivalent to moving the row to that position.
        self.js(
            """
            const rows = [...document.querySelectorAll('.store')];
            const row = rows.find(r => r.querySelector('.store-name').textContent.trim() === 'LG');
            const input = row.querySelector('.order-input');
            input.value = '1';
            input.dispatchEvent(new Event('change', { bubbles: true }));
            """
        )
        time.sleep(0.8)
        self.check("prioridade numérica move a loja", self.popup_names()[0] == "LG", str(self.popup_names()[:2]))

        self.reset_defaults()
        self.check("restaurar padrões volta à lista original", self.popup_names() == DEFAULT_NAMES, str(self.popup_names()[:3]))

    def test_filter_and_scroll(self) -> None:
        self.log("\n[7] Filtros e carregamento dinâmico")
        self.return_to_shopping()
        before_groups = len(self.all_groups())
        clicked = self.js(
            r"""
            const labels = [...document.querySelectorAll('label')].filter(
              label => label.textContent.trim() === 'Novo'
            );
            const label = labels.find(item => item.querySelector('input[type="checkbox"]')) || labels[0];
            if (!label) return false;
            label.click();
            return true;
            """
        )
        self.check("filtro 'Novo' encontrado", clicked is True)
        if clicked:
            # The filter may do a full navigation or an in-place update. Wait
            # for Google to render the new result set instead of assuming 6 s.
            self.wait_js("return document.querySelectorAll('g-inner-card').length > 0", timeout=30)
            self.wait_js(
                "return document.querySelectorAll('[data-vitrine-kind]').length > 0",
                timeout=20,
            )
            time.sleep(1)
            state = self.state()
            self.check("filtro não quebra a extensão", state["error"] is None, str(state))
            cards = self.js("return document.querySelectorAll('g-inner-card').length")
            self.check("resultados continuam após o filtro", cards > 0, str(cards))
            self.check("reordenação continua após o filtro", state["badges"] > 0, str(state["badges"]))

        # Trigger the continuous-scroll loader a few times.
        for _ in range(3):
            self.js("window.scrollTo(0, document.documentElement.scrollHeight)")
            time.sleep(2.0)
        groups = self.all_groups()
        self.check("grupo extra carregado ou mantido", len(groups) >= before_groups, f"{before_groups} -> {len(groups)}")
        if groups:
            self.check("todos os grupos carregados estão ordenados", all(self.rank_order_is_sorted(group) for group in groups), "")

    def test_non_shopping_pages(self) -> None:
        self.log("\n[8] Outras páginas não são alteradas")
        self.driver.get("https://www.google.com/search?q=notebook&hl=pt-BR&gl=br")
        time.sleep(5)
        value = self.js(
            "return {active:document.documentElement.getAttribute('data-vitrine-active'), badges:document.querySelectorAll('[data-vitrine-kind]').length};"
        )
        self.check("busca normal do Google não é alterada", value["active"] is None and value["badges"] == 0, str(value))

        self.driver.get("https://example.com/")
        time.sleep(2)
        value = self.js("return document.querySelectorAll('[data-vitrine-kind]').length;")
        self.check("outro site não recebe alterações", value == 0, str(value))

    def test_popup_persistence(self) -> None:
        self.log("\n[9] Persistência da interface")
        self.open_popup()
        self.check("popup reabre com as 15 lojas padrão", self.popup_store_count() == 15, str(self.popup_store_count()))
        self.check("modo automático persistiu", self.js("return document.querySelector(\"input[name=mode]:checked\").value") == "auto")
        self.check("extensão continua ativa", self.js("return document.getElementById('enabled').checked") is True)

    def capture_popup_screenshot(self) -> None:
        self.open_popup()
        self.driver.set_window_size(420, 620)
        time.sleep(0.5)
        self.driver.save_screenshot(str(ROOT / "docs" / "screenshot-popup.png"))

    def close(self) -> None:
        if self.driver:
            self.driver.quit()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--profile", default=str(DEFAULT_PROFILE))
    parser.add_argument("--keep-open", action="store_true")
    args = parser.parse_args()

    if not XPI.exists():
        print(f"XPI não encontrado: {XPI}\nExecute npm run build e copie o zip para {XPI}.")
        return 2
    if not GECKO.exists():
        print(f"geckodriver não encontrado: {GECKO}")
        return 2

    runner = Runner(Path(args.profile))
    try:
        runner.log("Vitrine — testes de ponta a ponta")
        runner.start()
        runner.test_popup_initial()
        original = runner.test_disabled_original()
        sorted_order = runner.test_enabled_sorted(original)
        runner.test_original_mode_restores(original, sorted_order)
        runner.test_add_remove_store()
        runner.test_reorder_and_reset()
        runner.test_filter_and_scroll()
        runner.test_non_shopping_pages()
        runner.test_popup_persistence()
        runner.capture_popup_screenshot()
    except RuntimeError as error:
        print(f"\nLIMITAÇÃO: {error}")
        return 3
    finally:
        if not args.keep_open:
            runner.close()

    print("\nResumo")
    print(f"  passaram: {len(runner.passed)}")
    print(f"  falharam: {len(runner.failed)}")
    for item in runner.failed:
        print(f"    - {item}")
    return 0 if not runner.failed else 1


if __name__ == "__main__":
    sys.exit(main())
