import os, json, sys
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/chrome/chrome-linux64/chrome"
FPS="""()=>new Promise(r=>{let n=0,t0=performance.now();function f(){n++;if(performance.now()-t0<2500)requestAnimationFrame(f);else r(+(n/((performance.now()-t0)/1000)).toFixed(1));}requestAnimationFrame(f);})"""
def bench(pg, label):
    out={}
    pg.evaluate("IS.debug.start('campaign','jack')"); pg.wait_for_timeout(400)
    pg.evaluate("IS.debug.skipLevels&&IS.debug.skipLevels()")
    out['idle']=pg.evaluate(FPS)
    for i in range(38): pg.evaluate(f"IS.debug.spawn('sloop',{200+ (i%5)*70})")
    pg.wait_for_timeout(300)
    out['swarm38']=pg.evaluate(FPS)
    pg.evaluate("IS.debug.god(); IS.debug.boss(0)"); pg.wait_for_timeout(600)
    out['boss']=pg.evaluate(FPS)
    out['counts']={k:pg.evaluate("IS.state()")[k] for k in ('enemies','bullets','fx','warns')}
    print(label, out, flush=True)
    return out
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=CHROME,args=["--no-sandbox","--mute-audio"])
    res={}
    for label,url in [("v11","file:///workspace/downloads/iron-sails.html#qa"),("v10","file:///workspace/work/iron-sails/perf_v10.html#qa")]:
        for tag,w,h,dpr in [("390",390,844,3),("1280",1280,800,1)]:
            pg=b.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr)
            pg.goto(url); pg.wait_for_timeout(900)
            res[label+"_"+tag]=bench(pg,label+"_"+tag)
            pg.close()
    pg=b.new_page(viewport={"width":390,"height":844},device_scale_factor=3)
    pg.goto("about:blank")
    res['blank']=pg.evaluate(FPS)
    print("blank",res['blank'])
    b.close()
    json.dump(res,open("/workspace/work/iron-sails/perf_report.json","w"),indent=1)
