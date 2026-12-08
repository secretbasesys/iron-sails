#!/usr/bin/env python3
"""v1.1.0 배치·초상화·도감·오늘의 항해 6해상도 프로브."""
import os, json
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace:.cache/sysroot/lib/x86_64-linux-gnu")
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/chrome/chrome-linux64/chrome"
URL="file:///workspace/downloads/iron-sails.html#qa"
SHOTS="/workspace/work/iron-sails/shots"
RES=[]
def check(n, ok, d=""):
    RES.append((n,bool(ok),str(d)))
    print(("PASS " if ok else "FAIL ")+n+(("  "+str(d)) if d else ""), flush=True)
PORTRAIT="""()=>{const im=document.getElementById('capFace');
 if(!im||!im.getAttribute('src')||!im.naturalWidth) return {ok:false};
 const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
 const g=c.getContext('2d');g.drawImage(im,0,0);const d=g.getImageData(0,0,c.width,c.height).data;
 let lit=0;for(let i=0;i<d.length;i+=4){if(d[i+3]>0&&d[i]+d[i+1]+d[i+2]>40)lit++;}
 return {ok:lit>400,lit:lit,cap:im.dataset.cap||'',nw:im.naturalWidth};}"""
BOX="""(sel)=>{const e=document.querySelector(sel);if(!e)return null;const r=e.getBoundingClientRect();
 return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,vis:r.width>0&&r.height>0};}"""
def overflow(pg,w):
    ov=pg.evaluate("()=>({sw:document.documentElement.scrollWidth,iw:window.innerWidth,sh:document.documentElement.scrollHeight,ih:window.innerHeight})")
    return ov["sw"] <= ov["iw"]+1
def run(pg,w,h,tag):
    print(f"--- {tag} {w}x{h}",flush=True)
    pg.set_viewport_size({"width":w,"height":h})
    pg.goto(URL); pg.wait_for_timeout(700)
    # 타이틀 버튼 전부 보임
    vis = pg.evaluate("""()=>['btnStart','btnYard','btnEndless','btnDaily','btnCodex','btnHow'].map(id=>{const e=document.getElementById(id);const r=e.getBoundingClientRect();return {id:id,vis:r.width>0&&r.height>0&&r.top>=0&&r.bottom<=window.innerHeight+1&&r.left>=0&&r.right<=window.innerWidth+1};})""")
    check(f"{tag} 타이틀 버튼 6개 화면 안", all(v["vis"] for v in vis), [v["id"] for v in vis if not v["vis"]])
    check(f"{tag} 타이틀 오늘의 항해 한 줄", pg.eval_on_selector("#dailyLine","e=>e.textContent.length>8"))
    check(f"{tag} 타이틀 넘침 없음", overflow(pg,w))
    pg.screenshot(path=f"{SHOTS}/v11_{tag}_title.png")
    # 함장 3명 초상화
    for i,cap in enumerate(["jack","lina","bram"]):
        pg.evaluate("(c)=>IS.debug.start('campaign',c)",cap)
        pg.wait_for_timeout(350)
        ps=pg.evaluate(PORTRAIT)
        check(f"{tag} {cap} 초상화 픽셀", ps.get("ok") and ps.get("cap")==cap, ps)
    # 레벨업 리스트 배치
    pg.evaluate("IS.debug.start('campaign','jack'); IS.debug.wep('broadside',5); IS.debug.pas('powder',2); IS.debug.wep('swivel',3)")
    pg.evaluate("IS.debug.forceCards(['wep:broadside','pas:powder','evo:broadside'])")
    pg.wait_for_timeout(300)
    cards=pg.evaluate("IS.debug.cards()")
    box=pg.evaluate(BOX.replace("(sel)=>","(sel)=>"), arg="#cardList") if False else pg.evaluate("IS.debug.cardBox()")
    rr=pg.evaluate(BOX,"#btnReroll") if False else None
    reroll=pg.evaluate("()=>{const r=document.getElementById('btnReroll').getBoundingClientRect();return {y:r.y,h:r.height};}")
    inside=all(c["x"]>=0 and c["x"]+c["w"]<=w+1 and c["y"]>=0 and c["y"]+c["h"]<=h+1 for c in cards)
    noreover=all(c["y"]+c["h"] <= reroll["y"]+1 for c in cards)
    check(f"{tag} 레벨 카드 화면 안", len(cards)==3 and inside, cards)
    check(f"{tag} 레벨 카드·버튼 겹침 없음", noreover, {"cards":cards,"reroll":reroll})
    check(f"{tag} 레벨 넘침 없음", overflow(pg,w))
    pg.screenshot(path=f"{SHOTS}/v11_{tag}_level.png")
    pg.evaluate("IS.debug.skipLevels()")
    # 도감 탭
    pg.evaluate("IS.debug.codex('ach')"); pg.wait_for_timeout(350)
    tabs=pg.eval_on_selector_all("#codexTabs .tab","e=>e.map(x=>{const r=x.getBoundingClientRect();return {t:x.textContent,w:r.width,right:r.right};})")
    check(f"{tag} 도감 업적 20행", pg.eval_on_selector_all("#codexBody .crow","e=>e.length")==20)
    check(f"{tag} 도감 탭 화면 안", all(t["right"]<=w+1 for t in tabs), [t["t"] for t in tabs if t["right"]>w+1])
    check(f"{tag} 도감 넘침 없음", overflow(pg,w))
    pg.screenshot(path=f"{SHOTS}/v11_{tag}_codex_ach.png")
    pg.click("#screenCodex .x"); pg.wait_for_timeout(250)
    # 오늘의 항해
    pg.evaluate("IS.debug.skipLevels()")
    pg.evaluate("IS.debug.start('campaign','jack')")
    pg.reload(); pg.wait_for_timeout(800)
    pg.evaluate("IS.debug.meta(2000); IS.debug.unlock()")
    pg.click("#btnDaily"); pg.wait_for_timeout(300)
    chips=pg.eval_on_selector_all("#capMode .mchip","e=>e.map(x=>{const r=x.getBoundingClientRect();return {w:r.width,right:r.right};})")
    check(f"{tag} 오늘의 항해 변형 칩", len(chips)>=3 and all(c["right"]<=w+1 for c in chips), chips)
    pg.screenshot(path=f"{SHOTS}/v11_{tag}_daily_caps.png")
    pg.click("#capList .capcard:nth-child(2)"); pg.wait_for_timeout(400)
    ml=pg.eval_on_selector("#modLine","e=>e.textContent")
    check(f"{tag} HUD 변형 문구", "오늘의 항해" in ml and "·" in ml, ml)
    check(f"{tag} 오늘의 항해 넘침 없음", overflow(pg,w))
    ps=pg.evaluate(PORTRAIT)
    check(f"{tag} 오늘의 항해 초상화(lina)", ps.get("ok") and ps.get("cap")=="lina", ps)
    pg.screenshot(path=f"{SHOTS}/v11_{tag}_daily.png")
    # 새로고침 이어하기 후 초상화
    pg.evaluate("IS.debug.save()")
    pg.reload(); pg.wait_for_timeout(800)
    check(f"{tag} 이어서 항해 버튼", pg.is_visible("#btnResumeRun"), pg.inner_text("#btnResumeRun"))
    pg.click("#btnResumeRun"); pg.wait_for_timeout(500)
    ps=pg.evaluate(PORTRAIT)
    check(f"{tag} 이어하기 후 초상화", ps.get("ok") and ps.get("cap")=="lina", ps)
    check(f"{tag} 이어하기 변형 표시", pg.eval_on_selector("#modLine","e=>!e.classList.contains('hidden') && e.textContent.indexOf('오늘의 항해')>=0"))
    pg.screenshot(path=f"{SHOTS}/v11_{tag}_resume.png")
    pg.close()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=CHROME,args=["--no-sandbox","--mute-audio"])
    for tag,w,h,dpr in [("320",320,568,2),("360",360,640,2),("390",390,844,3),("412",412,915,2),("1280",1280,800,1),("844x390",844,390,2)]:
        pg=b.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr,has_touch=True)
        errs=[]
        pg.on("pageerror",lambda e:errs.append(str(e)))
        try:
            run(pg,w,h,tag)
            check(f"{tag} pageerror 0", len(errs)==0, errs[:3])
        except Exception as e:
            check(f"{tag} 실행", False, str(e)[:200])
            pg.close()
    b.close()
ok=sum(1 for r in RES if r[1])
print(f"\n=== {ok}/{len(RES)} PASS ===")
json.dump([{"name":n,"ok":o,"detail":d} for n,o,d in RES],open("/workspace/work/iron-sails/probe_v11.json","w"),ensure_ascii=False,indent=1)
