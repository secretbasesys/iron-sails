import os, json
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/chrome/chrome-linux64/chrome"
URL="file:///workspace/downloads/iron-sails.html#qa"
FPS="""()=>new Promise(r=>{let n=0,t0=performance.now();function f(){n++;if(performance.now()-t0<2500)requestAnimationFrame(f);else r(+(n/((performance.now()-t0)/1000)).toFixed(1));}requestAnimationFrame(f);})"""
res={}
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=CHROME,args=["--no-sandbox","--mute-audio"])
    for tag,w,h,dpr in [("390",390,844,3),("1280",1280,800,1),("844x390",844,390,2)]:
        pg=b.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr)
        pg.goto(URL); pg.wait_for_timeout(900)
        pg.evaluate("IS.debug.start('campaign','jack'); IS.debug.stress(); IS.debug.god()")
        pg.wait_for_timeout(300)
        out={}
        out['idle']=pg.evaluate(FPS)
        for i in range(38): pg.evaluate("(d)=>IS.debug.spawn('sloop',d)", 200+(i%5)*70)
        pg.wait_for_timeout(300)
        out['swarm38']=pg.evaluate(FPS)
        # 보스 + 격노 + 랜드마크 근처
        pg.evaluate("(z)=>{IS.debug.skipLevels(); IS.debug.setZone(z); IS.debug.boss(z);}", 1)
        pg.wait_for_timeout(300)
        pg.evaluate("IS.debug.skipLevels(); IS.debug.rage(); IS.debug.step(240); IS.debug.skipLevels()")
        st0=pg.evaluate("IS.state()")
        out['rage_state']={'screen':st0['screen'],'boss':st0['boss']}
        pg.wait_for_timeout(800)
        out['boss_rage']=pg.evaluate(FPS)
        pos=pg.evaluate("IS.state().landmarkPos")[0]
        pg.evaluate("([x,y])=>{IS.debug.move(x-120,y+60);}", pos)
        pg.wait_for_timeout(400)
        out['rage_landmark']=pg.evaluate(FPS)
        st=pg.evaluate("IS.state()")
        out['counts']={k:st[k] for k in ('enemies','bullets','ebullets','fx','warns')}
        out['boss']=st['boss']; out['screen']=st['screen']
        print(tag,out,flush=True)
        res[tag]=out
        pg.close()
    b.close()
json.dump(res,open("/workspace/work/iron-sails/perf_report.json","w"),indent=1,ensure_ascii=False)
