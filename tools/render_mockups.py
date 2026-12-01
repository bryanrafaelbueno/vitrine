#!/usr/bin/env python3
"""Render the AMO marketing panels from the local HTML/CSS sources.

The output is 2400x1800 (the size recommended by addons.mozilla.org). The
HTML uses the real Vitrine popup and a clean crop of the real Google Shopping
page; no CAPTCHA, IP address or account data is included.

Requirements: Python + Selenium and geckodriver at tools/bin/geckodriver.exe.
"""
from __future__ import annotations

import argparse
import time
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_FIREFOX = Path(r"C:\Program Files\Mozilla Firefox\firefox.exe")
DEFAULT_GECKO = ROOT / "tools" / "bin" / "geckodriver.exe"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--firefox", default=str(DEFAULT_FIREFOX))
    parser.add_argument("--geckodriver", default=str(DEFAULT_GECKO))
    args = parser.parse_args()

    opts = Options()
    opts.binary_location = args.firefox
    opts.add_argument("-headless")
    driver = webdriver.Firefox(service=Service(args.geckodriver), options=opts)
    try:
        # 1885 is the outer window height that yields a 2400x1800 viewport.
        driver.set_window_size(2400, 1885)
        for index in (1, 2, 3):
            source = (ROOT / "docs" / "mockups" / f"panel-{index}.html").as_uri()
            driver.get(source)
            time.sleep(1.5)
            viewport = driver.execute_script(
                "return [window.innerWidth, window.innerHeight];"
            )
            if viewport != [2400, 1800]:
                raise RuntimeError(f"unexpected viewport {viewport}; expected [2400, 1800]")
            driver.save_screenshot(str(ROOT / "docs" / f"amo-page-{index}.png"))
            print(f"rendered docs/amo-page-{index}.png")
    finally:
        driver.quit()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
