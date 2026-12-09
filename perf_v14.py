#!/usr/bin/env python3
"""v1.4.0 성능: 60fps 유지 (해류·기뢰·장비 스프라이트·보물 8종 포함)."""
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
        out={}
        pg.evaluate("IS.debug.start('campaign','jack'); IS.debug.skipLevels()")
        pg.wait_for_timeout(400)
        out["idle"]=pg.evaluate(FPS)
        pg.evaluate("""()=>{
          IS.debug.god(); IS.debug.relics();
          const S=IS.S; S.wep={broadside:5,swivel:5,harpoon:5,mortar:5,flame:5,escort:5};
          S.pas={powder:3,gunner:3,sail:5,ramplate:5}; S.level=9; G.recalc(); G.spawnEscorts();
          const p=S.player;
          for(let i=0;i<3;i++){ const a=i/3*Math.PI*2; G.spawnCurrent(p.x+Math.cos(a)*180,p.y+Math.sin(a)*180,a); }
          for(let i=0;i<6;i++) G.spawnMine(p.x+Math.cos(i)*250,p.y+Math.sin(i)*250);
          for(let i=0;i<3;i++) G.spawnDrift(p.x+Math.cos(i*2)*300,p.y+Math.sin(i*2)*300,'gold');
          for(let i=0;i<26;i++){ const a=i/26*Math.PI*2, d=220+(i%5)*70; const e=IS.debug.spawnRef(i%4===0?'iron':'sloop', p.x+Math.cos(a)*d, p.y+Math.sin(a)*d); e.spawnT=0; e.hp=99999; e.maxHp=99999; e.cd=999; e.def=Object.assign({},e.def,{spd:0}); }
          IS.debug.step(10);
        }""")
        pg.wait_for_timeout(400)
        out["full_gimmick_swarm"]=pg.evaluate(FPS)
        st=pg.evaluate("({cur:IS.state().currents,mines:IS.state().mines,en:IS.state().enemies,fx:IS.state().fx})")
        out["counts"]=st
        pg.evaluate("IS.S.currents.length=0; IS.S.mines.length=0; IS.debug.boss(0)"); pg.wait_for_timeout(700)
        out["boss_rage"]=pg.evaluate(FPS)
        out["boss"]=pg.evaluate("()=>IS.state().boss?IS.state().boss.name:null")
        res[tag]=out
        print(tag,out,flush=True)
        pg.close()
    b.close()
json.dump(res,open("/workspace/work/iron-sails/perf_report.json","w"),ensure_ascii=False,indent=1)
