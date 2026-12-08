#!/usr/bin/env python3
"""아이언 세일즈 밸런스 봇: 무강화/중간강화로 3해역 클리어 가능한지 시뮬."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/iron-sails.html#qa"


def run(pg, secs, cap, up, mode="campaign"):
    pg.evaluate("IS.debug.resetMeta()")
    return pg.evaluate("([s,c,m,u])=>{const r=IS.debug.autoplay(s,c,m,u);return r}", [secs, cap, mode, up])


def main():
    out = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        pg = b.new_page(viewport={"width": 390, "height": 844})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(URL)
        pg.wait_for_timeout(400)
        print("version", pg.evaluate("IS.version()"))
        caps = ["jack", "lina", "bram"]
        for up in (0, 3, 5):
            for cap in caps:
                r = run(pg, 1200, cap, up)
                out.append((up, cap, r))
                print(f"up{up} {cap:5s}", json.dumps(r, ensure_ascii=False))
        print("errors", errs)
        b.close()
    json.dump(out, open("/workspace/work/iron-sails/balance_report.json", "w"), ensure_ascii=False, indent=1)


main()
