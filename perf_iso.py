import os, json
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
FPS="""()=>new Promise(r=>{let n=0,t0=performance.now();function f(){n++;if(performance.now()-t0<2500)requestAnimationFrame(f);else r(+(n/((performance.now()-t0)/1000)).toFixed(1));}requestAnimationFrame(f);})"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/workspace/.cache/chrome/chrome-linux64/chrome",args=["--no-sandbox","--mute-audio"])
    pg=b.new_page(viewport={"width":390,"height":844},device_scale_factor=3)
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(900)
    def setup(js):
        pg.evaluate(js); pg.wait_for_timeout(300)
    base="""()=>{IS.debug.start('campaign','jack');IS.debug.god();IS.debug.skipLevels();
      const S=IS.S;const p=S.player;p.x=0;p.y=0;S.cam.x=0;S.cam.y=0;
      for(let i=0;i<26;i++){const a=i/26*Math.PI*2,d=220+(i%5)*70;const e=IS.debug.spawnRef(i%4===0?'iron':'sloop',p.x+Math.cos(a)*d,p.y+Math.sin(a)*d);e.spawnT=0;e.hp=99999;e.maxHp=99999;e.cd=999;e.def=Object.assign({},e.def,{spd:0});}}"""
    setup(base); print("enemies only", pg.evaluate(FPS))
    setup("""()=>{IS.debug.relics(); const S=IS.S; S.wep={broadside:5,swivel:5,harpoon:5,mortar:5,flame:5,escort:5}; S.pas={powder:3,gunner:3,sail:5,ramplate:5}; S.level=9; G.recalc(); G.spawnEscorts();}""")
    print("gear+relics", pg.evaluate(FPS))
    setup("""()=>{const S=IS.S;const p=S.player;for(let i=0;i<3;i++){const a=i/3*Math.PI*2;G.spawnCurrent(p.x+Math.cos(a)*180,p.y+Math.sin(a)*180,a);} for(let i=0;i<5;i++) G.spawnMine(p.x+Math.cos(i)*250,p.y+Math.sin(i)*250);}""")
    print("+currents+mines", pg.evaluate(FPS))
    setup("""()=>{IS.S.currents.length=0;}""")
    print("mines only (no current)", pg.evaluate(FPS))
    b.close()
