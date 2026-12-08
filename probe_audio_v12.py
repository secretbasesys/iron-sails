#!/usr/bin/env python3
"""v1.2.0 사운드 실측: BGM 3무드·SFX 16종 출력 피크(dBFS), 무드 크로스페이드, 리미터."""

import json, os, sys, time
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
HTML = sys.argv[1] if len(sys.argv) > 1 else "/workspace/work/iron-sails/test_build.html"
URL = "file://" + HTML + "#qa"
OUT = "/workspace/work/iron-sails/audio_report.json"

TARGET = {  # 목표 피크 dBFS
    "cannon": -20.0, "volley": -12.0, "ram": -14.0, "evo": -10.5, "coin": -20.0, "hurt": -11.5,
    "level": -14.0, "boom": -9.0, "boss": -11.0, "rage": -9.0, "splash": -24.0, "hit": -18.0,
    "ui": -24.0, "warn": -17.0, "win": -12.0, "salute": -11.0,
}
LEN = {"cannon": 450, "volley": 600, "ram": 500, "evo": 800, "coin": 300, "hurt": 400,
       "level": 600, "boom": 700, "boss": 1400, "rage": 1700, "splash": 400, "hit": 300,
       "ui": 250, "warn": 400, "win": 900, "salute": 900}
BGM_TARGET = {"sail": -28.0, "boss": -26.0, "port": -29.0}

REPORT = {"sfx": {}, "bgm": {}, "xfade": {}, "clipping": {}, "checks": []}


def chk(name, ok, detail=""):
    REPORT["checks"].append({"name": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (("  " + str(detail)) if detail else ""), flush=True)


def main():
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path=CHROME, headless=True,
                               args=["--autoplay-policy=no-user-gesture-required", "--mute-audio",
                                     "--disable-dev-shm-usage"])
        pg = br.new_page(viewport={"width": 390, "height": 844})
        pg.goto(URL)
        pg.wait_for_timeout(800)
        pg.mouse.click(195, 400)     # 사용자 제스처 → AudioContext resume
        pg.evaluate("A.resume(); A.music(false); A.sfx(true);")
        pg.wait_for_timeout(500)
        st = pg.evaluate("A.qa.read()")
        print("audio state", st)
        if st["state"] != "running":
            print("WARN: audio context not running:", st)

        # ---- SFX (BGM 꺼짐) ----
        rows = []
        for name in TARGET:
            pg.evaluate("A.qa.reset()")
            pg.evaluate("(n)=>A.qa.play(n)", name)
            pg.wait_for_timeout(LEN[name] + 120)
            r = pg.evaluate("A.qa.read()")
            r["target"] = TARGET[name]
            r["delta"] = round(r["peakDb"] - TARGET[name], 2)
            REPORT["sfx"][name] = r
            rows.append((name, r["peakDb"], TARGET[name]))
            print("SFX %-7s peak %7.2f dBFS  target %6.1f  Δ %+5.1f" %
                  (name, r["peakDb"], TARGET[name], r["delta"]), flush=True)

        # ---- BGM 무드 (BGM 켜고) ----
        pg.evaluate("A.music(true); A.startMusic();")
        pg.wait_for_timeout(300)
        for mood in ("sail", "boss", "port"):
            pg.evaluate("(m)=>A.setMood(m)", mood)
            pg.wait_for_timeout(1200)   # 크로스페이드 끝 + 스케줄 안정
            pg.evaluate("A.qa.reset()")
            pg.wait_for_timeout(3000)
            r = pg.evaluate("A.qa.read()")
            r["target"] = BGM_TARGET[mood]
            r["delta"] = round(r["peakDb"] - BGM_TARGET[mood], 2)
            REPORT["bgm"][mood] = r
            print("BGM %-4s peak %7.2f rms %7.2f dBFS  target %6.1f  Δ %+5.1f" %
                  (mood, r["peakDb"], r["rmsDb"], BGM_TARGET[mood], r["delta"]), flush=True)

        # ---- 크로스페이드: 항해 → 보스 ----
        pg.evaluate("A.setMood('sail')")
        pg.wait_for_timeout(1400)
        before = pg.evaluate("A.qa.channels()")
        pg.evaluate("A.qa.reset()")
        pg.evaluate("A.setMood('boss')")
        pg.wait_for_timeout(300)
        mid = pg.evaluate("A.qa.channels()")
        mid_pk = pg.evaluate("A.qa.read()")
        pg.wait_for_timeout(500)
        after = pg.evaluate("A.qa.channels()")
        after_pk = pg.evaluate("A.qa.read()")
        pg.wait_for_timeout(900)
        settled = pg.evaluate("A.qa.channels()")
        live_mid = [c for c in mid if c["live"] and c["gain"] > 0.01]
        REPORT["xfade"] = {"before": before, "mid": mid, "after": after, "settled": settled,
                           "midPeakDb": mid_pk["peakDb"], "afterPeakDb": after_pk["peakDb"]}
        chk("크로스페이드 중 두 채널 동시 재생", len(live_mid) == 2,
            [{"mood": c["mood"], "gain": round(c["gain"], 3)} for c in mid])
        chk("크로스페이드 중 소리 끊김 없음(피크 > -34 dBFS)", mid_pk["peakDb"] > -34.0,
            round(mid_pk["peakDb"], 2))
        chk("크로스페이드 후 한 채널만 남음", len([c for c in settled if c["live"] and c["gain"] > 0.01]) == 1,
            [{"mood": c["mood"], "gain": round(c["gain"], 3), "live": c["live"]} for c in settled])

        # ---- 리미터: 전 SFX 동시 폭주에도 0 dBFS 미만 ----
        pg.evaluate("A.qa.reset()")
        for n in ("volley", "boom", "rage", "cannon", "evo", "salute"):
            pg.evaluate("(x)=>A.qa.play(x)", n)
            pg.wait_for_timeout(120)
        pg.wait_for_timeout(900)
        rush = pg.evaluate("A.qa.read()")
        REPORT["clipping"] = rush
        chk("SFX 6종 폭주 피크 0 dBFS 미만", rush["peak"] < 1.0, round(rush["peakDb"], 2))

        # ---- 전 SFX 최대 피크 < 0 dBFS ----
        mx = max(v["peakDb"] for v in REPORT["sfx"].values())
        chk("측정 SFX 전부 0 dBFS 미만", mx < 0.0, round(mx, 2))

        br.close()

    # 자동 트림 제안
    print("\n--- 트림 제안 (측정 → 목표) ---")
    trims = {}
    for name, r in REPORT["sfx"].items():
        d = TARGET[name] - r["peakDb"]
        cur = None
        trims[name] = round(10 ** (d / 20), 3)
        print('  %-7s x%.3f' % (name, trims[name]))
    REPORT["suggest_trims"] = trims
    j = json.load(open(OUT)) if os.path.exists(OUT) else {}
    j["v12_probe"] = REPORT
    json.dump(REPORT, open(OUT, "w"), ensure_ascii=False, indent=1)
    print("\nsaved", OUT)


if __name__ == "__main__":
    main()
