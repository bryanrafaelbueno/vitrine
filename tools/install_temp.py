#!/usr/bin/env python3
"""Open Firefox with Vitrine loaded as a temporary add-on.

Firefox Release does not allow permanent installation of unsigned extensions.
This helper loads the built XPI through the same temporary-add-on mechanism
used by about:debugging and leaves the Firefox window open.

Usage:
    python tools/install_temp.py
    pythonw tools/install_temp.py    # detached, no console

The add-on remains installed until Firefox is closed. Settings written to
browser.storage.local remain in the profile and are reused on the next load.
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
import time
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service

ROOT = Path(__file__).resolve().parents[1]
XPI = ROOT / "dist" / "vitrine-1.0.0.xpi"
GECKO = ROOT / "tools" / "bin" / "geckodriver.exe"
SHOPPING = "https://www.google.com/search?q=notebook&tbm=shop&hl=pt-BR&gl=br"
DEFAULT_PROFILE = Path(os.environ["APPDATA"]) / "Mozilla" / "Firefox" / "Profiles" / "0i1xbl89.default-release"
LOG = ROOT / "dist" / "vitrine-session.log"


def log(message: str) -> None:
    stamp = time.strftime("%Y-%m-%d %H:%M:%S")
    line = f"[{stamp}] {message}"
    try:
        print(line, flush=True)
    except Exception:
        pass
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        with LOG.open("a", encoding="utf-8") as handle:
            handle.write(line + "\n")
    except OSError:
        pass


def firefox_running() -> bool:
    try:
        output = subprocess.check_output(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                "(Get-Process firefox -ErrorAction SilentlyContinue | Measure-Object).Count",
            ],
            text=True,
            stderr=subprocess.DEVNULL,
        )
        return int(output.strip() or "0") > 0
    except Exception:
        return False


def build_if_needed() -> None:
    if XPI.exists():
        return
    log("XPI ausente; executando npm run build...")
    result = subprocess.run(
        ["npm.cmd" if os.name == "nt" else "npm", "run", "build"],
        cwd=ROOT,
        check=False,
    )
    if result.returncode != 0 or not XPI.exists():
        raise RuntimeError("Não foi possível gerar dist/vitrine-1.0.0.xpi")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--profile", default=str(DEFAULT_PROFILE))
    parser.add_argument("--url", default=SHOPPING)
    parser.add_argument("--timeout", type=float, default=0, help="0 keeps the browser open")
    args = parser.parse_args()

    build_if_needed()
    if not GECKO.exists():
        log(f"geckodriver não encontrado: {GECKO}")
        return 2
    if not Path(args.profile).exists():
        log(f"perfil do Firefox não encontrado: {args.profile}")
        return 2
    if firefox_running():
        log("O Firefox já está aberto. Feche-o antes de usar este instalador temporário.")
        return 3

    opts = Options()
    opts.binary_location = r"C:\Program Files\Mozilla Firefox\firefox.exe"
    opts.add_argument("-profile")
    opts.add_argument(args.profile)
    service = Service(str(GECKO))

    driver = None
    try:
        driver = webdriver.Firefox(service=service, options=opts)
        driver.set_page_load_timeout(90)
        if hasattr(driver, "install_web_extension"):
            addon = driver.install_web_extension(str(XPI), permanent=False)
            addon_id = addon.id
        else:
            addon_id = driver.install_addon(str(XPI), temporary=True)
        log(f"extensão carregada temporariamente: {addon_id}")

        driver.get(args.url)
        badges = 0
        if "google." in args.url:
            deadline = time.time() + 35
            while time.time() < deadline:
                try:
                    badges = int(
                        driver.execute_script(
                            "return document.querySelectorAll('[data-vitrine-kind]').length;"
                        )
                        or 0
                    )
                except Exception:
                    badges = 0
                if badges:
                    break
                time.sleep(1)

            if badges:
                log(f"Google Shopping detectado; {badges} cartões priorizados visíveis.")
            else:
                log("Google Shopping abriu, mas nenhum selo apareceu ainda. Verifique a página.")
        else:
            log("Firefox aberto; a extensão está carregada temporariamente.")
        log("Firefox deixado aberto. Feche a janela para encerrar esta sessão temporária.")

        started = time.time()
        while True:
            if args.timeout and time.time() - started > args.timeout:
                break
            try:
                if not driver.window_handles:
                    break
            except Exception:
                break
            time.sleep(5)
        return 0
    except KeyboardInterrupt:
        return 0
    except Exception as error:
        log(f"erro: {error}")
        return 1
    finally:
        if driver is not None and os.environ.get("VITRINE_KEEP_OPEN") != "1":
            try:
                driver.quit()
            except Exception:
                pass
            log("sessão encerrada")


if __name__ == "__main__":
    sys.exit(main())
