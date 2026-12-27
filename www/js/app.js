/* Ocean Motion – de schermen Zee, Maquette, Kaart, Bron, Geheugen en Kist.
   Alles wat naar de kist gaat, loopt via send() -> route() -> de functies van OM.Box (js/box.js).
   De tekeningen (zee, maquette, rond scherm) zijn door de app berekend uit golfhoogte en periode: het zijn geen metingen van de boei zelf. */
"use strict";
const $=id=>document.getElementById(id);
const nl=(v,d=1)=>v==null||!isFinite(v)?"–":Number(v).toFixed(d).replace(".",",");
function css(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim()}
(function(){const h=new Date().getHours();$("hello").textContent=(h<6?"Goedenacht":h<12?"Goedemorgen":h<18?"Goedemiddag":"Goedenavond")})();
const Box=OM.Box,{BUOYS,MOODS,PRESETS,LIM,REC_MAX,LIB_MAX}=Box.DATA;
const WINCH=OM.Screen.LINE_NL;
/* de schermen lezen de toestand van de kist waarmee we nu praten: de demo-kist of de echte */
const sim={get st(){return Box.st},log:t=>Box.log(t)};

/* ---------- Meldingen ---------- */
let toastT;function toast(t,err){const el=$("toast");el.textContent=t;el.className=err?"err":"";el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>el.hidden=true,err?5200:2400)}
/* Eén opdracht naar de kist. route() vertaalt de naam naar de juiste functie van OM.Box. */
const ROUTE={
  pause:()=>Box.pause(),play:()=>Box.play(),sleep:()=>Box.sleep(),wake:()=>Box.wake(),park:()=>Box.park(),sleep_set:c=>Box.setSleep(c.v),
  source:c=>c.mode==="spot"?Box.setSea({label:c.label,hs:c.hs,tp:c.tp,dir:c.dir}):c.mode==="storm"?Box.playStorm({label:c.label,hs:c.hs,tp:c.tp,dir:c.dir}):c.mode==="live"?Box.playBuoy(c.buoy):c.mode==="mood"?Box.playMood(c.i):c.mode==="preset"?Box.playPreset(c.i):c.mode==="log"?Box.playLog():Box.playRecording(c.i),
  data:c=>Box.setDataMode(c.v),speed:c=>Box.isReal()?Box.boxSpeed(c.v):Box.setSpeed(c.v),bright:c=>Box.setBrightness(c.v),rest:c=>Box.setRestHeight(c.v),heading:c=>Box.setHeading(c.v),
  tight_start:c=>Box.setTightenAtStart(c.v),fan:c=>Box.setFan(c.mode?{mode:c.mode}:{on:c.on,off:c.off}),wifi:c=>Box.setWifi(c.v),screen_set:c=>Box.setScreen(c.v),scale_auto:c=>Box.setScaleAuto(c.v),
  settings_set:c=>Box.settingsSet(c.v),rec_save:c=>Box.recSave({n:c.n,info:c.info,hs:c.hs,tp:c.tp,dir:c.dir}),rec_delete:c=>Box.recDelete(c.i),
  lib_put:c=>Box.libPut({n:c.n,hs:c.hs,tp:c.tp,dir:c.dir}),lib_play:c=>Box.libPlay(c.n),lib_sync:()=>Box.libSync(),auto:c=>Box.setAuto(c.v),lib_remove:c=>Box.libRemove(c.n),
  log_clear:()=>Box.logClear(),reboot:()=>Box.reboot(),ota_done:c=>Box.otaDone(c.ver),pair:c=>Box.pair(c.code)
};
function route(c){const f=ROUTE[c.cmd];return f?f(c):Promise.resolve({ok:false,err:"onbekende opdracht"})}
async function send(c,okText){const r=await route(c);
  if(r.ok){if(okText)toast(okText)}else if(r.nyi)toast("Dat kan je kist nog niet. De firmware volgt.",true);else toast("Dat lukt niet: "+r.err,true);
  return r.ok}
/* een typed functie van Box rechtstreeks, met dezelfde meldingen */
async function ask(p,okText){const r=await p;if(r.ok){if(okText)toast(okText)}else if(r.nyi)toast("Dat kan je kist nog niet. De firmware volgt.",true);else toast("Dat lukt niet: "+r.err,true);return r}

/* ---------- Wat kan deze kist? Wat ze nog niet kan, wordt grijs met een eerlijk etiket. ---------- */
function applyNeeds(){document.querySelectorAll("[data-need]").forEach(el=>{const ok=Box.can(el.dataset.need);el.classList.toggle("nyi",!ok);
  if(ok)el.removeAttribute("inert");else el.setAttribute("inert","");
  let tag=el.querySelector(":scope > .nyiTag");
  if(!ok&&!tag){tag=document.createElement("div");tag.className="nyiTag";tag.textContent="nog niet in de kist (firmware volgt)";el.append(tag)}
  if(ok&&tag)tag.remove()})}

/* ---------- Schermen wisselen ---------- */
let curTab="bedien";
const TABS=["bedien","afstel","zee","maquette","kaart","bron","geheugen","kist"];let kistSub="onderhoud";
const tabHooks=[];
function show(t){if(!TABS.includes(t))t="bedien";TABS.forEach(x=>{$("v-"+x).hidden=x!==t});document.querySelectorAll(".tab").forEach(b=>{if(b.dataset.tab===t)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});window.scrollTo(0,0);curTab=t;$("sky").hidden=t!=="zee";document.body.classList.toggle("onsea",t==="zee");tint();if(still&&window.omReady)frame(0);if(t==="kaart")mapShow();tabHooks.forEach(f=>f(t))}
function go(t){if(location.hash.slice(1)!==t)location.hash=t;show(t)}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>go(b.dataset.tab)));
window.addEventListener("hashchange",()=>show(location.hash.slice(1)));
/* ---------- Scherm van de telefoon wakker houden onder Bedienen en Afstellen (als het toestel dat toelaat) ---------- */
let wakeLock=null;
async function keepAwake(){const want=(curTab==="bedien"||curTab==="afstel")&&OM.Link.state==="connected"&&document.visibilityState==="visible";
  try{if(want&&!wakeLock&&navigator.wakeLock){wakeLock=await navigator.wakeLock.request("screen");wakeLock.addEventListener("release",()=>{wakeLock=null})}
      else if(!want&&wakeLock){const w=wakeLock;wakeLock=null;await w.release()}}catch(e){wakeLock=null}}
window.addEventListener("hashchange",()=>setTimeout(keepAwake,0));document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>setTimeout(keepAwake,0)));document.addEventListener("visibilitychange",keepAwake);OM.Link.onState(keepAwake);
function kistShow(k){kistSub=k;document.querySelectorAll("#kistSeg button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.k===k)));["onderhoud","service","updates"].forEach(q=>{$("k-"+q).hidden=q!==kistSub})}
document.querySelectorAll("#kistSeg button").forEach(b=>b.onclick=()=>kistShow(b.dataset.k));

/* ---------- Toestand tonen ---------- */
const DATA_TXT={phone:"via je telefoon",wifi:"via de eigen wifi",offline:"offline"};
const DATA_NOTE={phone:"Je telefoon haalt de meting op en geeft ze via Bluetooth door. De wifi in de kist blijft uit.",wifi:"De kist haalt de metingen zelf op via je wifi. Ze vraagt alleen op, niemand kan er van buiten bij.",offline:"Dit is de gewone stand. De boei speelt wat in de kist staat, zonder wifi. Je telefoon ververst de boeien via Bluetooth wanneer jij dat vraagt."};
const onoff=v=>v==null?"–":v?"aan":"uit";
function setIf(el,v){if(document.activeElement!==el&&v!=null)el.value=v}
function render(s){
  const R=!!s.real,L=OM.Link;
  /* kop en strook */
  $("connDot").className="dot "+(L.state==="connecting"?"d-wait":R?"d-on":"d-demo");
  $("connTxt").textContent=L.state==="connecting"?"Zoeken…":R?(L.deviceName||"Kist verbonden"):"Demo-kist";
  $("modeStrip").className="strip "+(R?"s-real":"s-demo");
  $("modeStrip").textContent=R?"Verbonden met je echte kist"+(s.fw?" (firmware "+s.fw+")":"")+". De app werkt via de knop op afstand.":"Demo-kist: alles hier is een voorbeeld. Er gaat niets naar je echte kist.";
  $("demoNote").textContent=R?"Wat grijs is met “nog niet in de kist”, vraagt nieuwe firmware (protocol v2). De rest gaat via de knop op afstand: de app draait zelf door het menu van de kist.":"Je kijkt naar de demo-kist. Alle waarden zijn voorbeelden, geen metingen. Je kan alles uitproberen. Verbind bovenaan met je echte kist.";
  /* Zee */
  $("buoyName").textContent=s.label||(R?"Je kist":"–");
  const p=$("statePill"); const hot=s.state==="hot"||(s.temp!=null&&s.temp>=45);
  p.className="pill "+(hot?"hot":s.state==="live"?"live":s.state==="paused"||s.state==="menu"||s.state==="busy"?"pause":"");
  p.textContent=hot?"te warm":s.state==="paused"?"gepauzeerd":s.state==="sleep"?"slaapt":s.state==="parked"?"geparkeerd":s.state==="menu"?"menu open, de boei wacht":s.state==="busy"?"bezig, kijk onder Bedienen":s.state==="unknown"?"nog geen bericht":R?"speelt":(s.mode==="live"?"voorbeeld · live":s.mode==="lib"?"voorbeeld · uit het geheugen":s.mode==="preset"?"vaste zee":s.mode==="mood"?"sfeer":"voorbeeld · opname");
  $("zeeLead").textContent=s.state==="sleep"?"Je boei slaapt. Draai aan de knop om haar te wekken.":s.state==="parked"?"Je boei hangt stil op haar rusthoogte.":s.state==="paused"?"Je boei wacht even, de lijnen blijven gespannen.":s.state==="menu"?"Het menu van de kist staat open. De boei wacht tot het dicht is.":s.state==="busy"?"De kist is ergens mee bezig.":s.state==="unknown"?"De kist heeft nog niets gestuurd.":R?"Deze zee meldt je kist op haar scherm.":s.mode==="live"?"Je boei beweegt mee met deze zee.":s.mode==="preset"?"Je boei speelt een vaste zee.":s.mode==="mood"?"Je boei speelt een sfeer. Dit is geen meting.":"Je boei speelt een zee uit haar geheugen.";
  $("srcLine").textContent=R?"Naam, golfhoogte en periode komen van het scherm van de kist. Richting, ouderdom en bron stuurt de firmware nog niet door.":s.mode==="live"?("voorbeeld: meting van "+Math.round(s.age)+" min geleden, "+DATA_TXT[s.data]):s.mode==="lib"?("een lus van ongeveer 30 minuten"+(s.auto?", daarna zacht naar de volgende boei":"")):s.mode==="preset"?"geen meting, altijd dezelfde zee":s.mode==="mood"?"sfeer: een verzonnen zee die langzaam verandert en de hele ruimte tussen de palen gebruikt":(s.speed==1?"in echte tijd":s.speed+" × sneller");
  $("fHs").textContent=nl(s.hs);$("fTp").textContent=nl(s.tp,R?0:1);$("fDir").textContent=s.dir==null?"–":Math.round(s.dir)+"°";$("dirArrow").style.visibility=s.dir==null?"hidden":"visible";$("dirArrow").style.transform="rotate("+((s.dir||0)+180)+"deg)";tint();
  {const has=s.tp!=null,Lw=has?9.81*s.tp*s.tp/(2*Math.PI):null,c=has?Lw/s.tp*3.6:null;$("fLen").textContent=has?Math.round(Lw)+" m":"–";$("fSpd").textContent=has?Math.round(c)+" km/u":"–";
   $("mSea").textContent=s.label||"–";$("mHsTp").textContent=nl(s.hs)+" m · "+nl(s.tp)+" s";$("mLen").textContent=has?Math.round(Lw)+" m · "+Math.round(c)+" km/u":"–";
   const e=effScale(s,s.hs||1),known=s.set.scale!=null;
   $("mScale").textContent=known?"1 m zee = "+nl(e,0)+" mm"+(s.autoScale||s.mode==="mood"?" (vanzelf)":""):"– (de firmware meldt dit niet)";$("mScaleS").textContent=known?"1 m zee = "+nl(e*.4,0)+" mm":"–";$("mLimH").textContent=s.set.heave==null?"–":s.set.heave+" mm";
   $("scaleTxt").textContent="1 m zee = "+nl(e,0)+" mm";if(known)$("scaleR").value=s.set.scale;$("scaleR").disabled=!!(s.autoScale||s.mode==="mood");$("scaleAuto").checked=!!s.autoScale;
   document.querySelectorAll("[data-sc]").forEach(b=>{b.setAttribute("aria-pressed",String(!(s.autoScale||s.mode==="mood")&&+b.dataset.sc===s.set.scale));b.disabled=!!(s.autoScale||s.mode==="mood")});
   document.querySelectorAll("[data-mood]").forEach(b=>b.setAttribute("aria-pressed",String(s.mode==="mood"&&+b.dataset.mood===s.mood)));
   $("kLibN").textContent=s.lib?s.lib.length+" boeien bewaard":"–";$("scrClock").checked=!!s.scr.clock;setIf($("scrSwap"),s.scr.swap);$("scrSwap").disabled=!s.scr.clock;$("scrSleep").checked=!!s.scr.sleepClock;
   $("rndSub").textContent=R?"Een tekening van het nieuwe speelscherm. Wat je kist nu echt toont, staat onder Bedienen.":s.state==="sleep"?(s.scr.sleepClock?"In slaap: alleen de klok, heel zacht.":"In slaap: het scherm is donker."):s.scr.clock?"Wisselt tussen de boei en de klok.":"Toont alleen de boei.";
   $("mqLead").textContent=s.state==="parked"?"De maquette hangt stil.":s.state==="sleep"?"De maquette slaapt en hangt stil.":s.state==="paused"||s.state==="menu"?"De maquette wacht, de lijnen blijven gespannen.":"Zo beweegt de maquette tussen haar palen.";
   $("mqNote").textContent=R?"Dit is een tekening: de app rekent de beweging zelf uit de golfhoogte en periode die de kist meldt. De echte stand van je boei stuurt de kist nog niet door.":"Een tekening op de demo-kist: berekend, niet gemeten."}
  /* knoppen op Zee */
  {const w=$("playWrap"),b=$("playBtn");
   if(R){const stopped=s.state==="parked"||s.state==="menu"||s.state==="paused";w.dataset.need=stopped?"play":"pause";b.textContent=stopped?"Laat weer spelen":"Even pauzeren"}
   else{w.dataset.need="pause";b.textContent=s.state==="live"?"Even pauzeren":(s.state==="parked"?"Weer starten":s.state==="sleep"?"Wakker maken":"Verder spelen")}}
  $("parkBtn").disabled=s.state==="parked";$("sleepBtn").disabled=s.state==="sleep"||s.state==="parked";
  /* Kist */
  $("sleepSub").textContent=s.sleep.timer==null?"–":(s.sleep.timer?"Gaat slapen na "+s.sleep.timer+" minuten spelen.":"Geen slaaptimer.")+(s.sleep.night?" Slaapt elke nacht van "+s.sleep.from+" tot "+s.sleep.to+".":"");
  setIf($("sleepTimer"),s.sleep.timer);$("sleepNight").checked=!!s.sleep.night;setIf($("sleepFrom"),s.sleep.from);setIf($("sleepTo"),s.sleep.to);
  const tTxt=s.temp==null?"–":nl(s.temp)+" °C",fTxt=onoff(s.fan),uTxt=s.up==null?"–":Math.floor(s.up/60)+" u "+String(Math.floor(s.up%60)).padStart(2,"0")+" min";
  $("kTemp").textContent=tTxt;$("kFan").textContent=fTxt;$("kUp").textContent=uTxt;$("tTemp").textContent=tTxt;$("tFan").textContent=fTxt;$("tUp").textContent=uTxt;
  $("tTempNote").textContent=R?"De firmware stuurt warmte en ventilator nog niet door. Alleen als het te warm wordt (boven 45 °C) zie je dat op het scherm onder Bedienen.":"Voorbeeldwaarden van de demo-kist.";
  $("kWifi").textContent=onoff(s.wifi);$("uCur").textContent=s.fw||(R?"onbekend (de kist meldt haar versie alleen bij het opstarten)":"–");
  document.querySelectorAll("#dataSeg button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.v===s.data)));$("dataNote").textContent=s.data?DATA_NOTE[s.data]:"";
  document.querySelectorAll("#fanSeg button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.v===s.fanMode)));setIf($("fanOn"),s.fanOn);setIf($("fanOff"),s.fanOff);
  $("wifiOn").checked=!!s.wifi;$("wifiSub").textContent=s.wifi==null?"–":s.wifi?"aan, op het netwerk 'thuis' (voorbeeld)":"uit, er is geen netwerk bewaard";
  $("tightStart").checked=!!s.tightStart;$("tightStartSub").textContent=R?(s.tightStart==null?"De kist zegt pas hoe het staat als je de schakelaar hier omzet.":"Zo heb je het net gezet: "+onoff(s.tightStart)+"."):"";
  if(document.activeElement!==$("bright")&&s.bright!=null){$("bright").value=s.bright}$("brightVal").textContent=s.bright==null?"onbekend":s.bright+" %";
  if(document.activeElement!==$("restR")&&s.rest!=null){$("restR").value=s.rest;$("restVal").textContent=s.rest+" mm"}else if(s.rest==null&&document.activeElement!==$("restR"))$("restVal").textContent="onbekend";
  if(s.heading!=null)setIf($("headSel"),String(s.heading));
  for(const k in SAVE)for(const q in SAVE[k]){const el=$(SAVE[k][q]);if(document.activeElement!==el)el.value=s.set[q]==null?"":s.set[q]}
  $("dgRssi").textContent=s.rssi==null?"–":s.rssi+" dBm";$("dgHeap").textContent=s.heap==null?"–":s.heap+" kB";$("dgReset").textContent=s.reset||"–";
  $("dgClock").textContent=s.clock==null?"–":new Date(s.clock*1000).toLocaleTimeString("nl-BE",{hour:"2-digit",minute:"2-digit"})+" (gezet door de app)";
  $("dgNote").textContent=R?"De firmware stuurt geen diagnose door. Wat de app zelf meet over de verbinding, staat onder Afstellen → Tests.":"Voorbeeldwaarden van de demo-kist.";
  $("realBron").hidden=!R;$("realMem").hidden=!R;$("wifiUpd").hidden=!R;
  if(R)realLists(s);
  {const p=$("ppBtn"),on=OM.Link.state==="connected",can=s.state==="live"||s.state==="paused"||(!R&&(s.state==="parked"||s.state==="sleep"));
   p.hidden=!on;p.disabled=!can||!!s.busy;p.textContent=s.state==="live"?"Pauze":"Play";p.classList.toggle("on",s.state!=="live"&&can);
   p.setAttribute("aria-label",s.state==="live"?"De boei speelt. Tik om te pauzeren.":can?"De boei wacht. Tik om te laten spelen.":"Play en pauze kunnen nu niet: de kist is ergens mee bezig.")}
  memRender(s);applyNeeds();
}
Box.on(render);OM.Link.onState(()=>render(Box.st));

/* ---------- Zee ---------- */
$("playBtn").onclick=()=>{const s=Box.st;if(s.real)return s.state==="live"?ask(Box.pause(),"De boei wacht"):ask(Box.play(),"Je boei speelt weer");send({cmd:s.state==="live"?"pause":s.state==="sleep"?"wake":"play"})};
/* play / pauze bovenaan, op elk scherm */
$("ppBtn").onclick=()=>{const s=Box.st;if(s.state==="live")ask(Box.pause(),"De boei wacht");else ask(s.state==="sleep"&&!s.real?Box.wake():Box.play(),"Je boei speelt")};
$("parkBtn").onclick=()=>{$("parkConfirm").hidden=false};
$("sleepBtn").onclick=()=>send({cmd:"sleep"},"Slaap zacht. De boei komt tot rust.");
$("parkNo").onclick=()=>{$("parkConfirm").hidden=true};
$("parkYes").onclick=async()=>{$("parkConfirm").hidden=true;if(sim.st.real)toast("De app draait nu door het menu van je kist…");await send({cmd:"park"},"Geparkeerd. De schakelaar mag uit.")};
const cv=$("sea"),cx=cv.getContext("2d");
const still=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Eén zee voor alles. Onregelmatige zee uit een JONSWAP-spectrum (Hs, Tp), diep water: k = w²/g.
   De boei volgt het wateroppervlak: op en neer, heen en weer (baanbeweging) en de helling van de golf. ---------- */
const GRAV=9.81,NC=28;
const COMP=Array.from({length:NC},(_,i)=>({r:.62+2.0*Math.pow(i/(NC-1),1.35),ph:Math.random()*6.283,a:0,k:0,w:0,s:0,dr:0}));
COMP.forEach((c,i)=>{c.dr=i?c.r-COMP[i-1].r:COMP[1].r-COMP[0].r});
let hsS=sim.st.hs||1,tpS=sim.st.tp||6,samp=0,lastT=0,numT=0;
const SEA={eta:0,surge:0,tilt:0};
function seaAt(x){let y=0,dx=0,sl=0;for(const c of COMP){const th=c.k*x-c.ph,sn=Math.sin(th);y+=c.a*Math.cos(th);dx-=c.a*sn;sl-=c.a*c.k*sn}return{y,dx,sl}}
function seaStep(ts){const s=sim.st;let dt=lastT?Math.min((ts-lastT)/1000,.1):0;lastT=ts;
  const target=(s.state==="live"&&s.hs!=null)?1:0,HS=s.hs==null?hsS:s.hs,TP=s.tp==null?tpS:s.tp;
  if(still){dt=0;hsS=HS;tpS=TP;samp=target}else{hsS+=(HS-hsS)*.02;tpS+=(TP-tpS)*.02;samp+=(target-samp)*.025}
  const fp=1/Math.max(tpS,2),gam=tpS>=10?7:3.3;let sum=0;
  COMP.forEach(c=>{const sg=c.r<1?.07:.09;c.s=Math.pow(c.r,-5)*Math.exp(-1.25*Math.pow(c.r,-4))*Math.pow(gam,Math.exp(-Math.pow(c.r-1,2)/(2*sg*sg)))*c.dr;sum+=c.s});
  const m0=Math.pow(hsS/4,2);
  COMP.forEach(c=>{c.a=Math.sqrt(2*m0*c.s/sum)*samp;c.w=2*Math.PI*fp*c.r;c.k=c.w*c.w/GRAV;c.ph+=c.w*dt});
  const b=seaAt(0);SEA.eta=b.y;SEA.surge=b.dx;SEA.tilt+=(Math.atan(b.sl)*.85-SEA.tilt)*(still?1:.12);
}
const clampv=(v,m)=>Math.max(-m,Math.min(m,v));
/* zoals firmware 6.3: op en neer 20 mm per meter (instelbaar), opzij 0,4 keer zoveel, zacht begrensd met tanh */
const dflt=(v,d)=>v==null?d:v;
function effScale(s,hs){return s.autoScale||s.mode==="mood"?Math.max(5,Math.min(40,dflt(s.set.heave,40)/Math.max(hs,.05))):dflt(s.set.scale,20)}
function boxMove(){const s=sim.st,sc=effScale(s,hsS),H=Math.max(dflt(s.set.heave,40),.01),S=Math.max(dflt(s.set.sway,10),.01),T=Math.max(dflt(s.set.tilt,20),.01)*Math.PI/180;
  return{h:H*Math.tanh(SEA.eta*sc/H),s:S*Math.tanh(SEA.surge*sc*.4/S),t:T*Math.tanh(SEA.tilt/T)}}

/* ---------- Maquette: de boei tussen de palen, gedreven door dezelfde zee ---------- */
function drawBox(){const s=sim.st,W=cv.width,parked=s.state==="parked",m=boxMove();
  const heave=m.h,tilt=-m.t,sway=m.s;
  cx.clearRect(0,0,W,cv.height);
  const K=1.75, deckY=560, cxm=W/2+sway*K, by=parked?deckY-38*K:deckY-140-heave*K;
  cx.fillStyle=css("--mapland");cx.beginPath();cx.roundRect(150,deckY,W-300,64,16);cx.fill();
  cx.fillStyle=css("--coral");[[215,deckY],[W-215,deckY]].forEach(([x,y])=>{cx.beginPath();cx.roundRect(x-9,y-500,18,500,8);cx.fill()});
  cx.strokeStyle=css("--muted");cx.lineWidth=2.5;
  const top=[[215,deckY-494],[W-215,deckY-494]], eye=[[285,deckY],[W-285,deckY]];
  const rot=(dx,dy)=>[cxm+K*(dx*Math.cos(tilt)-dy*Math.sin(tilt)),by+K*(dx*Math.sin(tilt)+dy*Math.cos(tilt))];
  const ft=[rot(-52,-26),rot(52,-26)], arm=[rot(-62,-78),rot(62,-78)];
  cx.beginPath();for(let i=0;i<2;i++){cx.moveTo(top[i][0],top[i][1]);cx.lineTo(ft[i][0],ft[i][1]);cx.moveTo(eye[i][0],eye[i][1]);cx.lineTo(arm[i][0],arm[i][1])}cx.stroke();
  cx.save();cx.translate(cxm,by);cx.rotate(tilt);cx.scale(K,K);buoyShape(cx,0);cx.restore();
  if(parked){cx.fillStyle=css("--muted");cx.beginPath();cx.roundRect(cxm-80,deckY-66,160,66,10);cx.fill()}
  const now=performance.now();if(now-numT>220||still){numT=now;$("mHeave").textContent=(m.h>=0?"+":"−")+Math.abs(Math.round(m.h));$("mTilt").textContent=nl(Math.abs(m.t)*180/Math.PI);$("mSway").textContent=(m.s>=0?"+":"−")+Math.abs(Math.round(m.s))}
}

/* ---------- De zee bovenaan: lucht volgens het uur, golven op schaal ---------- */
const mixc=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)), rgbc=a=>"rgb("+a[0]+","+a[1]+","+a[2]+")";
const SKY={night:[[8,20,48],[26,58,92]],dawn:[[44,74,124],[244,170,136]],day:[[26,104,162],[168,218,232]],dusk:[[40,44,104],[240,140,96]]};
function tones(s){const h=new Date().getHours(),ph=s.state==="sleep"?"night":h<6||h>=21?"night":h<9?"dawn":h<17?"day":"dusk";
  const k=Math.min(s.hs/6,1),d=ph==="night"?.55:ph==="day"?1:.8;
  const surf=mixc([30,146,150],[44,78,104],k).map(v=>Math.round(v*d));return{ph,surf,deep:mixc(surf,[7,34,44],.55)}}
function tint(){const o=tones(sim.st),r=document.documentElement.style;r.setProperty("--w1",rgbc(o.deep));r.setProperty("--band",curTab==="zee"?rgbc(SKY[o.ph][0]):rgbc(o.deep))}
const sk=$("sky"),sg=sk.getContext("2d");let SW=0,SH=640,sdpr=1;
const STARS=Array.from({length:70},()=>({x:Math.random(),y:Math.random()*.42,r:.5+Math.random()*1.1,p:Math.random()*6.3}));
function skySize(){sdpr=Math.min(window.devicePixelRatio||1,2);SW=sk.clientWidth;SH=sk.clientHeight||640;sk.width=Math.round(SW*sdpr);sk.height=Math.round(SH*sdpr)}
function buoyShape(c,lamp,dk){dk=dk||"#14181b";
  c.fillStyle="#f6c431";c.beginPath();c.moveTo(-52,-30);c.lineTo(52,-30);c.lineTo(40,0);c.lineTo(-40,0);c.closePath();c.fill();
  c.fillStyle=dk;c.fillRect(-52,-38,104,10);
  c.fillStyle="#f6c431";c.fillRect(-9,-150,18,112);
  c.fillStyle=dk;c.fillRect(-64,-82,128,6);
  c.beginPath();c.moveTo(-14,-150);c.lineTo(14,-150);c.lineTo(0,-176);c.closePath();c.fill();
  c.beginPath();c.moveTo(-14,-180);c.lineTo(14,-180);c.lineTo(0,-206);c.closePath();c.fill();
  if(lamp>0){const g=c.createRadialGradient(0,-212,0,0,-212,70);g.addColorStop(0,"rgba(255,246,200,"+(.95*lamp)+")");g.addColorStop(.12,"rgba(255,236,160,"+(.5*lamp)+")");g.addColorStop(1,"rgba(255,236,160,0)");c.fillStyle=g;c.beginPath();c.arc(0,-212,70,0,7);c.fill()}
}
const PXM=11, LAY=[{d:.42,x:340,y:0},{d:.58,x:200,y:26},{d:.78,x:90,y:53},{d:1,x:0,y:82}];
function scene(ts){
  if(sk.clientWidth!==SW||!SW)skySize(); if(!SW)return;
  const s=sim.st,t=still?4:ts/1000,W=SW,H=SH,g=sg,o=tones(s),HZ=318,sky=SKY[o.ph];
  g.setTransform(sdpr,0,0,sdpr,0,0);
  let gr=g.createLinearGradient(0,0,0,HZ+30);gr.addColorStop(0,rgbc(sky[0]));gr.addColorStop(1,rgbc(sky[1]));g.fillStyle=gr;g.fillRect(0,0,W,H);
  const sx=Math.min(W-70,W/2+Math.min(W*.3,230));
  if(o.ph==="night"){
    g.fillStyle="#fff";STARS.forEach(z=>{g.globalAlpha=.35+.45*Math.abs(Math.sin(t*.6+z.p));g.beginPath();g.arc(z.x*W,z.y*H,z.r,0,7);g.fill()});g.globalAlpha=1;
    const m=g.createRadialGradient(sx,236,0,sx,236,90);m.addColorStop(0,"rgba(230,240,255,.35)");m.addColorStop(1,"rgba(230,240,255,0)");g.fillStyle=m;g.fillRect(sx-90,146,180,180);
    g.fillStyle="#eef3fb";g.beginPath();g.arc(sx,236,19,0,7);g.fill();g.fillStyle=rgbc(mixc(sky[0],sky[1],.7));g.beginPath();g.arc(sx+9,230,17,0,7);g.fill();
  }else{
    const sy=o.ph==="day"?226:HZ-6,c=o.ph==="day"?"255,244,200":"255,214,150";
    const m=g.createRadialGradient(sx,sy,0,sx,sy,150);m.addColorStop(0,"rgba("+c+",.85)");m.addColorStop(.16,"rgba("+c+",.5)");m.addColorStop(1,"rgba("+c+",0)");g.fillStyle=m;g.fillRect(sx-150,sy-150,300,300);
    g.fillStyle="rgb("+c+")";g.beginPath();g.arc(sx,sy,o.ph==="day"?22:30,0,7);g.fill();
  }
  const steep=hsS/(GRAV*tpS*tpS/(2*Math.PI)); /* steilheid: schuim vanaf ongeveer 1/25 */
  const layer=j=>{const l=LAY[j],q=PXM*l.d,pts=[];for(let px=-60;px<=W+60;px+=6){const p=seaAt((px-W/2)/q+l.x);pts.push(px+p.dx*q,HZ+l.y-p.y*q)}
    g.beginPath();g.moveTo(-60,H);for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);g.lineTo(W+60,H);g.closePath();
    if(j<3)g.fillStyle=rgbc(mixc(sky[1],o.surf,.5+.17*j));else{const f=g.createLinearGradient(0,HZ+140,0,H);f.addColorStop(0,rgbc(o.surf));f.addColorStop(1,rgbc(o.deep));g.fillStyle=f}
    g.fill();g.beginPath();for(let i=0;i<pts.length;i+=2)i?g.lineTo(pts[i],pts[i+1]):g.moveTo(pts[i],pts[i+1]);
    const foam=steep>.04&&samp>.5;g.strokeStyle="rgba(255,255,255,"+(foam?.3+.2*l.d:.16)+")";g.lineWidth=foam?1+2*l.d:1.5;g.stroke()};
  layer(0);layer(1);layer(2);
  const bx=W/2+SEA.surge*PXM,by=HZ+LAY[3].y-SEA.eta*PXM+7;
  const lamp=s.state==="sleep"?.25+.25*Math.sin(t*1.2):o.ph==="night"?((t%3)<.35?1:.12):o.ph==="day"?0:((t%3)<.35?.7:0);
  g.save();g.translate(bx,by);g.rotate(-SEA.tilt);g.scale(.5,.5);buoyShape(g,lamp);g.restore();
  layer(3);
  /* maatstreep: 10 meter */
  const mx=Math.max(16,(W-528)/2),my=HZ-22;g.strokeStyle="rgba(255,255,255,.8)";g.lineWidth=1.5;g.beginPath();g.moveTo(mx,my-5);g.lineTo(mx,my);g.lineTo(mx+10*PXM,my);g.lineTo(mx+10*PXM,my-5);g.stroke();
  g.fillStyle="rgba(255,255,255,.9)";g.font="700 12px Nunito,system-ui,sans-serif";g.fillText("10 m",mx,my-9);
}

/* ---------- Voorbeeld van het ronde scherm (240 x 240): boei en klok wisselen af ---------- */
const rc=$("rnd"),rg=rc.getContext("2d"),RF="Nunito,system-ui,sans-serif";
function clockFace(g,dim){const d=new Date(),h=d.getHours(),m=d.getMinutes(),sc=d.getSeconds()+d.getMilliseconds()/1000;
  g.save();g.translate(120,120);g.strokeStyle="#f4f4ee";g.fillStyle="#f4f4ee";g.lineCap="round";
  for(let i=0;i<60;i++){const a=i*Math.PI/30,big=i%5===0;g.lineWidth=big?3:1.2;g.globalAlpha*=1;g.beginPath();g.moveTo(Math.sin(a)*(big?107:111),-Math.cos(a)*(big?107:111));g.lineTo(Math.sin(a)*116,-Math.cos(a)*116);g.stroke()}
  g.font="800 21px "+RF;g.textAlign="center";g.textBaseline="middle";for(let i=1;i<=12;i++){const a=i*Math.PI/6;g.fillText(String(i),Math.sin(a)*90,-Math.cos(a)*90+1)}
  g.fillStyle="#f6c431";g.font="800 19px "+RF;g.fillText(String(h).padStart(2,"0")+":"+String(m).padStart(2,"0"),0,44);
  const hand=(a,l,w,c)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(-Math.sin(a)*(l>60?14:8),Math.cos(a)*(l>60?14:8));g.lineTo(Math.sin(a)*l,-Math.cos(a)*l);g.stroke()};
  hand((h%12+m/60)*Math.PI/6,50,7,"#f4f4ee");hand((m+sc/60)*Math.PI/30,78,4.5,"#f4f4ee");if(!dim)hand(sc*Math.PI/30,84,1.6,"#f6c431");
  g.fillStyle=dim?"#f4f4ee":"#f6c431";g.beginPath();g.arc(0,0,5,0,7);g.fill();g.restore()}
function infoFace(g,s){g.save();g.textAlign="center";g.textBaseline="middle";
  const fr=(Date.now()/1000%1800)/1800;g.strokeStyle="#16343d";g.lineWidth=5;g.beginPath();g.arc(120,120,114,0,7);g.stroke();
  g.strokeStyle="#f6c431";g.lineCap="round";g.beginPath();g.arc(120,120,114,-Math.PI/2,-Math.PI/2+fr*2*Math.PI);g.stroke();
  g.fillStyle="#cfe6e6";g.font="700 17px "+RF;let nm=s.label||"–";while(g.measureText(nm).width>150&&nm.length>4)nm=nm.slice(0,-2)+"…";g.fillText(nm,120,62);
  g.fillStyle="#fff";g.font="800 66px "+RF;const hs=nl(s.hs),w=g.measureText(hs).width;g.fillText(hs,120-9,122);g.font="800 22px "+RF;g.fillText("m",120+w/2+6,138);
  g.fillStyle="#cfe6e6";g.font="700 17px "+RF;g.fillText(s.state==="paused"?"pauze":nl(s.tp)+" s"+(s.dir==null?"":"  ·  "+Math.round(s.dir)+"°"),120,172);
  g.fillStyle="#7fe0b0";g.beginPath();g.arc(120,200,4,0,7);g.fill();g.restore()}
let logoUntil=0;
/* testbeeld: kleurvlakken, rand en ruitjes */
function testFace(g){const c=["#ff3b30","#34c759","#0a84ff","#ffffff","#f6c431","#000000"];for(let i=0;i<6;i++){g.fillStyle=c[i];g.fillRect(i*40,0,40,240)}g.strokeStyle="#888";g.lineWidth=1;for(let i=0;i<=240;i+=24){g.beginPath();g.moveTo(i,0);g.lineTo(i,240);g.moveTo(0,i);g.lineTo(240,i);g.stroke()}g.strokeStyle="#f0f";g.lineWidth=3;g.beginPath();g.arc(120,120,117,0,7);g.stroke()}
function logoFace(g,t){g.save();
  /* logo B (gekozen 29-11): de gele ring is de O, de twee golftoppen erin vormen de M */
  g.save();g.beginPath();g.arc(120,100,45,0,7);g.clip();
  const crest=(dy,amp,c)=>{g.beginPath();g.moveTo(70,150);for(let x=78;x<=162;x+=2)g.lineTo(x,112+dy-amp*Math.pow(Math.abs(Math.sin(Math.PI*(x-78)/42)),.9));g.lineTo(170,150);g.closePath();g.fillStyle=c;g.fill()};
  crest(0,17*(.88+.12*Math.sin(t*1.4)),"#2f8f95");crest(13,17*(.88+.12*Math.sin(t*1.4+1.2)),"#1d5f68");g.restore();
  g.beginPath();g.arc(120,100,50,0,7);g.strokeStyle="#f6c431";g.lineWidth=9;g.stroke();
  g.font="800 17px "+RF;g.textBaseline="alphabetic";g.textAlign="left";g.fillStyle="#f4f4ee";const txt="OCEAN MOTION",ls=4,w=[...txt].reduce((a,ch)=>a+g.measureText(ch).width+ls,-ls);let x=120-w/2;for(const ch of txt){g.fillText(ch,x,184);x+=g.measureText(ch).width+ls}
  g.beginPath();for(let x2=84;x2<=156;x2+=3){const y=200+3*Math.sin(2*Math.PI*x2/34-t*1.6);x2===84?g.moveTo(x2,y):g.lineTo(x2,y)}g.strokeStyle="#5ec4c0";g.lineWidth=2.4;g.lineCap="round";g.stroke();
  g.restore()}
function drawRound(ts){const s=sim.st,g=rg,t=ts/1000;g.setTransform(2,0,0,2,0,0);g.globalAlpha=1;g.fillStyle="#000";g.fillRect(0,0,240,240);
  if(s.test&&s.test.type==="display"){testFace(g);return}
  if(performance.now()<logoUntil){logoFace(g,t);return}
  if(s.state==="sleep"){if(s.scr.sleepClock){g.globalAlpha=.2;clockFace(g,true);g.globalAlpha=1}return}
  let face="info",a=1;if(s.scr.clock&&!still){const P=s.scr.swap,ph=t%(2*P);face=ph<P?"info":"clock";a=Math.min(1,Math.min(ph%P,P-ph%P)/.5)}
  g.globalAlpha=a;face==="clock"?clockFace(g,false):infoFace(g,s);g.globalAlpha=1}
function frame(ts){if(!still)requestAnimationFrame(frame);seaStep(ts);if(curTab==="zee")scene(ts);else if(curTab==="maquette")drawBox();else if(curTab==="kist")drawRound(ts)}
window.addEventListener("resize",()=>{skySize();if(still)frame(0)});
skySize();tint();window.omReady=true;if(still){frame(0);Box.on(()=>frame(0))}else requestAnimationFrame(frame);

/* ---------- Bron ---------- */
let favs=new Set([0,2]);try{const f=JSON.parse(localStorage.getItem("om-favs")||"null");if(Array.isArray(f))favs=new Set(f)}catch(e){}
function saveFavs(){try{localStorage.setItem("om-favs",JSON.stringify([...favs]))}catch(e){}}
function buoyList(){const q=$("buoySearch").value.trim().toLowerCase(),box=$("buoyList");box.textContent="";
  const idx=BUOYS.map((b,i)=>i).filter(i=>BUOYS[i][0].toLowerCase().includes(q)).sort((a,b)=>(favs.has(b)-favs.has(a))||a-b);
  if(!idx.length){const d=document.createElement("div");d.className="item sub";d.textContent="Geen boei met die naam. Kijk ook eens op de kaart.";box.append(d);return}
  idx.forEach(i=>{const b=BUOYS[i],row=document.createElement("div");row.className="item";
    const st=document.createElement("button");st.type="button";st.className="star"+(favs.has(i)?" on":"");st.textContent=favs.has(i)?"★":"☆";st.setAttribute("aria-label",(favs.has(i)?"Niet meer favoriet: ":"Maak favoriet: ")+b[0]);
    st.onclick=()=>{favs.has(i)?favs.delete(i):favs.add(i);saveFavs();buoyList()};
    const g=document.createElement("div");g.className="grow";const n=document.createElement("div");n.className="name";n.textContent=b[0];const t=document.createElement("div");t.className="sub";t.textContent=b[1]+" · voorbeeld "+nl(b[2])+" m";g.append(n,t);
    const on=(sim.st.mode==="live"&&sim.st.buoy===i),go=document.createElement("button");go.type="button";go.className="btn small"+(on?"":" primary");go.textContent=on?"Speelt nu":"Kies";go.disabled=on;
    go.onclick=async()=>{if(sim.st.data==="offline"){await route({cmd:"lib_put",n:b[0],hs:b[2],tp:b[3],dir:b[4]});if(await send({cmd:"lib_play",n:b[0]},b[0]+" staat in de kist en speelt nu"))buoyList();return} if(await send({cmd:"source",mode:"live",buoy:i},"Je boei gaat naar "+b[0]))buoyList()};
    row.append(st,g,go);box.append(row)})}
$("buoySearch").addEventListener("input",buoyList);
MOODS.forEach((m,i)=>{const b=document.createElement("button");b.type="button";b.className="chip";b.dataset.mood=i;b.textContent=m[0];b.title=m[5];b.onclick=async()=>{if(await send({cmd:"source",mode:"mood",i},"Sfeer "+m[0]+": "+m[5]))buoyList()};$("moodBtns").append(b)});
PRESETS.forEach((p,i)=>{const b=document.createElement("button");b.type="button";b.className="btn";b.textContent=p[0];b.onclick=async()=>{if(await send({cmd:"source",mode:"preset",i},"Vaste zee: "+p[0]))buoyList()};$("presetBtns").append(b)});
document.querySelectorAll("#dataSeg button").forEach(b=>b.onclick=()=>send({cmd:"data",v:b.dataset.v}));

/* ---------- Geheugen ---------- */
function rowEl(title,sub,btns){const row=document.createElement("div");row.className="item";const g=document.createElement("div");g.className="grow";const n=document.createElement("div");n.className="name";n.textContent=title;g.append(n);
  if(sub){const s=document.createElement("div");s.className="sub";s.textContent=sub;g.append(s)} row.append(g);
  (btns||[]).forEach(([txt,fn,cls])=>{const b=document.createElement("button");b.type="button";b.className="btn small"+(cls?" "+cls:"");b.textContent=txt;b.onclick=fn;row.append(b)});return row}
function emptyRow(t){const d=document.createElement("div");d.className="item sub";d.textContent=t;return d}
let memKey="";
function memRender(s){const key=JSON.stringify([s.real,s.recs,s.lib,s.auto,s.log,s.speed]);if(key===memKey)return;memKey=key;const R=!!s.real;
  if(s.lib){const used=72+(s.recs?s.recs.length:0)*3.5+s.lib.length*0.1,pct=used/3500*100;$("memTxt").textContent=Math.round(used)+" kB gebruikt van 3,5 MB (voorbeeld)";$("memSub").textContent="Er is nog ruim plaats: "+nl(100-pct,0)+" % vrij.";$("memBar").style.width=Math.max(pct,2)+"%"}
  else{$("memTxt").textContent="Hoe vol het geheugen is";$("memSub").textContent="–";$("memBar").style.width="0"}
  const rl=$("recList");rl.textContent="";
  if(!s.recs){$("recCount").textContent="nog niet gelezen";rl.append(emptyRow("Tik hierboven op “Lees de opnames uit de kist”."))}
  else{$("recCount").textContent=s.recs.length+" van "+REC_MAX;
    if(!s.recs.length)rl.append(emptyRow(R?"Er staan geen opnames in je kist.":"Nog geen opnames. Bewaar de zee van nu, of een storm vanop de kaart."));
    s.recs.forEach((r,i)=>rl.append(rowEl(r.n,r.info,R?[["Speel",()=>ask(Box.boxPlayRecording(r.n),"Je boei speelt: "+r.n),"primary"],["Wis",()=>ask(Box.boxDeleteRecording(r.n),"Opname gewist")]]:[["Speel",()=>send({cmd:"source",mode:"replay",i},"Je boei speelt: "+r.n),"primary"],["Wis",()=>send({cmd:"rec_delete",i},"Opname gewist")]])))}
  const kl=$("libList");kl.textContent="";
  if(!s.lib){$("libCount").textContent="–";kl.append(emptyRow("De bibliotheek met lussen komt met de nieuwe firmware."))}
  else{$("libCount").textContent=s.lib.length+" van "+LIB_MAX;$("autoOn").checked=!!s.auto;
    if(!s.lib.length)kl.append(emptyRow("De kist is nog leeg. Kies een plek op de kaart en tik op 'Zet in de kist'."));
    s.lib.forEach(l=>kl.append(rowEl(l.n,"voorbeeld: "+nl(l.hs)+" m · "+nl(l.tp)+" s · "+l.when,[["Speel",()=>send({cmd:"lib_play",n:l.n},"Je boei gaat naar "+l.n),"primary"],["Weg",()=>send({cmd:"lib_remove",n:l.n},"Uit de kist gehaald")]])))}
  if(s.log){$("logTxt").textContent=s.log.n?s.log.n+" metingen bewaard (voorbeeld)":"Het logboek is leeg";$("logSub").textContent=s.log.n?"Sinds "+s.log.from+". Er passen er 2000 in, ongeveer 41 dagen. Daarna schuiven de oudste eruit.":"Zodra er metingen binnenkomen, bewaart de kist ze hier.";$("logPlay").disabled=!s.log.n;$("logClear").disabled=!s.log.n}
  else{$("logTxt").textContent="Het logboek van de kist";$("logSub").textContent="–"}
  setIf($("speedSel"),s.speed==null?null:String(s.speed));
}
(function(){const fl=$("fixList");MOODS.forEach((m,i)=>fl.append(rowEl(m[0],"sfeer · "+m[5],[["Speel",()=>send({cmd:"source",mode:"mood",i},"Sfeer "+m[0]+": "+m[5]),"primary"]])));PRESETS.forEach((p,i)=>fl.append(rowEl(p[0],"vaste zee · "+nl(p[1])+" m, "+nl(p[2])+" s",[["Speel",()=>send({cmd:"source",mode:"preset",i},"Vaste zee: "+p[0]),"primary"]])));
  fl.append(rowEl("De laatste zee","wat de boei speelde voor ze uitging",[]))})();
$("recNow").onclick=()=>{const s=sim.st;if(s.real)return ask(Box.boxSave(false)).then(r=>{if(r.ok)toast("Bewaard in je kist: "+r.name)});send({cmd:"rec_save",n:"Zee bij "+s.label,info:"nu bewaard · tot "+nl(s.hs)+" m",hs:s.hs,tp:s.tp,dir:s.dir},"Bewaard in de kist")};
$("rec24").onclick=()=>{const s=sim.st;if(s.real)return ask(Box.boxSave(true)).then(r=>{if(r.ok)toast("Bewaard in je kist: "+r.name)});if(!s.log.n){toast("Het logboek is leeg, er valt nog niets te bewaren.",true);return}send({cmd:"rec_save",n:"Laatste 24 uur",info:"24 uur · tot "+nl(s.hs+0.6)+" m",hs:s.hs+0.6,tp:s.tp,dir:s.dir},"De laatste 24 uur staan in de kist")};
$("speedSel").onchange=e=>send({cmd:"speed",v:+e.target.value},"Afspeelsnelheid bewaard");
$("libSync").onclick=()=>send({cmd:"lib_sync"},sim.st.lib.length+" boeien ververst (voorbeeld: de app haalt nog geen echte metingen op)");
$("autoOn").onchange=e=>send({cmd:"auto",v:e.target.checked},e.target.checked?"De boei wisselt vanzelf":"De boei blijft bij één zee");
$("logPlay").onclick=()=>send({cmd:"source",mode:"log"},"Je boei speelt het logboek versneld af");
$("logClear").onclick=()=>{$("logConfirm").hidden=false};$("logNo").onclick=()=>{$("logConfirm").hidden=true};
$("logYes").onclick=async()=>{$("logConfirm").hidden=true;await send({cmd:"log_clear"},"Logboek gewist")};

/* ---------- Alleen op de echte kist (firmware 6.4.0): lijsten uit haar eigen menu ---------- */
let realKey="";
function realLists(s){const key=JSON.stringify([s.boxBuoys,s.boxPresets,s.label]);if(key===realKey)return;realKey=key;
  const bl=$("rbList");bl.textContent="";
  if(!s.boxBuoys)bl.append(emptyRow("Nog niet gelezen."));
  else s.boxBuoys.forEach(n=>{const on=s.label===n;bl.append(rowEl(n,on?"speelt nu":"",[[on?"Speelt nu":"Kies",async()=>{const r=await ask(Box.boxPlayBuoy(n),null);if(!r.ok)return;if(r.chosenOnly)toast(n+" is gekozen en bewaard, maar de kist speelt nog "+r.playing+". Ze haalt golfgegevens alleen zelf via wifi; zonder wifi blijft ze de laatst bewaarde zee spelen.",true);else toast("Je kist speelt nu "+n)},on?"":"primary"]]))});
  const pl=$("rpList"),W=Box.DATA.WAVES,have=s.boxPresets;pl.textContent="";
  /* eerst de bekende golven, van rustig naar zwaar; daarna wat de kist nog extra heeft */
  const names=W.map(w=>w[0]).filter(n=>!have||have.includes(n)).concat((have||[]).filter(n=>!W.some(w=>w[0]===n)));
  names.forEach(n=>{const w=W.find(x=>x[0]===n),nm=w?w[1]:n,on=s.label===n;
    pl.append(rowEl(nm,(on?"speelt nu · ":"")+(w?w[2]:"vaste zee in de kist"),[[on?"Speelt nu":"Speel",()=>ask(Box.boxPlayPreset(n),"Je kist speelt nu: "+nm),on?"":"primary"]]))})}
$("rbRead").onclick=()=>ask(Box.boxBuoys()).then(r=>{if(r.ok)toast(r.items.length+" boeien gelezen uit je kist")});
$("rpRead").onclick=()=>ask(Box.boxPresets()).then(r=>{if(r.ok)toast(r.items.length+" standaardgolven in je kist")});
$("rpLast").onclick=()=>ask(Box.boxPlayLast(),"Je kist speelt de laatst bewaarde zee");
$("rmRead").onclick=()=>ask(Box.boxRecordings()).then(r=>{if(r.ok)toast(r.items.length?r.items.length+" opnames gelezen":"Er staan geen opnames in je kist")});
$("rmHist").onclick=()=>ask(Box.boxPlayHistory(),"Je kist speelt haar logboek versneld");

/* ---------- Kist: onderhoud ---------- */
$("tightBtn").onclick=()=>OM.Wizard.start("Tighten lines");
$("dirBtn").onclick=()=>OM.Wizard.start("Motor directions");
$("lierBtn").onclick=$("lierBtn2").onclick=()=>OM.Wizard.open("lier");
$("tightStart").onchange=e=>{const v=e.target.checked;send({cmd:"tight_start",v},v?"De kist spant voortaan bij elke start":"De kist spant niet meer bij elke start").then(ok=>{if(!ok)render(sim.st)})};
$("restR").oninput=e=>{$("restVal").textContent=e.target.value+" mm"};
$("restSave").onclick=()=>{$("restR").blur();send({cmd:"rest",v:+$("restR").value},"Rusthoogte bewaard: "+$("restR").value+" mm")};
(function(){const names=["noord","noordoost","oost","zuidoost","zuid","zuidwest","west","noordwest"];for(let d=0;d<360;d+=15){const o=document.createElement("option");o.value=d;o.textContent=d+"°"+(d%45===0?" · "+names[d/45]:"");$("headSel").append(o)}})();
$("headSel").onchange=e=>send({cmd:"heading",v:+e.target.value},"Bewaard: het scherm kijkt naar "+e.target.value+"°");
$("sleepTimer").onchange=e=>send({cmd:"sleep_set",v:{timer:+e.target.value}},"Slaaptimer bewaard");
$("sleepNight").onchange=e=>send({cmd:"sleep_set",v:{night:e.target.checked}},e.target.checked?"De boei slaapt voortaan 's nachts":"Geen nachtrust meer");
$("sleepFrom").onchange=$("sleepTo").onchange=()=>send({cmd:"sleep_set",v:{from:$("sleepFrom").value,to:$("sleepTo").value}},"Uren bewaard");
$("bright").oninput=e=>{$("brightVal").textContent=e.target.value+" %"};$("bright").onchange=e=>{e.target.blur();send({cmd:"bright",v:+e.target.value},"Helderheid bewaard")};
document.querySelectorAll("#fanSeg button").forEach(b=>b.onclick=()=>send({cmd:"fan",mode:b.dataset.v}));
$("fanSave").onclick=()=>send({cmd:"fan",on:+$("fanOn").value,off:+$("fanOff").value},"Bewaard");
$("wifiOn").onchange=e=>send({cmd:"wifi",v:e.target.checked},e.target.checked?"Wifi staat aan":"Wifi staat uit");
$("rebootBtn").onclick=()=>send({cmd:"reboot"},"De kist start opnieuw");
function pairOpen(){$("pairIn").value="";$("pairSheet").hidden=false}
$("pairShow").onclick=pairOpen;$("pairClose").onclick=()=>{$("pairSheet").hidden=true};
$("pairGo").onclick=async()=>{const v=$("pairIn").value.replace(/\D/g,"");if(await send({cmd:"pair",code:v},"Gekoppeld met je demo-kist"))$("pairSheet").hidden=true};
$("wuStart").onclick=async()=>{toast("De kist parkeert en start haar wifi. Dat duurt even…");const r=await ask(Box.wifiUpdateStart());if(!r.ok)return;const o=$("wuOut");o.hidden=false;o.textContent="";
  const b=document.createElement("b");b.textContent="De kist wacht op het bestand.";const d=document.createElement("div");d.style.marginTop="4px";
  d.textContent=/^Wi-Fi /.test(r.line1)?"Verbind je telefoon of laptop met het wifi-netwerk “"+r.line1.slice(6)+"” (wachtwoord: "+r.line2.replace(/^pw /,"")+") en open daar de updatepagina van de kist.":"Open in je browser, op hetzelfde wifi-netwerk: http://"+r.line1+" . Annuleren: kort drukken onder Bedienen.";
  const n=document.createElement("div");n.className="sub";n.style.marginTop="6px";n.textContent="Letterlijk van de kist: “"+r.line1+"” / “"+r.line2+"”. De kist wacht hoogstens 15 minuten.";o.append(b,d,n)};

/* ---------- Kist: service ---------- */
try{if(localStorage.getItem("om-adv")==="1"){$("advOn").checked=true;$("advBody").hidden=false}}catch(e){}
$("advOn").onchange=e=>{$("advBody").hidden=!e.target.checked;try{localStorage.setItem("om-adv",e.target.checked?"1":"0")}catch(x){}};
$("scaleR").onchange=e=>send({cmd:"settings_set",v:{scale:+e.target.value}},"Schaal bewaard in de kist");
$("scaleR").oninput=e=>{$("scaleTxt").textContent="1 m zee = "+e.target.value+" mm"};
document.querySelectorAll("[data-sc]").forEach(b=>b.onclick=()=>send({cmd:"settings_set",v:{scale:+b.dataset.sc}},"Schaal bewaard in de kist"));
$("scaleAuto").onchange=e=>send({cmd:"scale_auto",v:e.target.checked},e.target.checked?"De schaal past zich nu vanzelf aan":"Vaste schaal");
$("scrClock").onchange=e=>send({cmd:"screen_set",v:{clock:e.target.checked}});
$("scrSwap").onchange=e=>send({cmd:"screen_set",v:{swap:+e.target.value}});
$("scrSleep").onchange=e=>send({cmd:"screen_set",v:{sleepClock:e.target.checked}});
$("logoBtn").onclick=()=>{logoUntil=performance.now()+6000;if(still)frame(0)};
$("kLibGo").onclick=()=>{location.hash="geheugen";show("geheugen")};
const SAVE={motor:{run:"sRun",hold:"sHold",spd:"sSpd"},env:{tilt:"sTilt",heave:"sHeave",sway:"sSway",yaw:"sYaw"},geo:{pz:"sPz",pin:"sPin"}};
document.querySelectorAll("[data-save]").forEach(b=>b.onclick=async()=>{const m=SAVE[b.dataset.save],v={};for(const k in m)v[k]=parseFloat($(m[k]).value);
  if(!(await send({cmd:"settings_set",v},"Bewaard in de kist")))for(const k in m)$(m[k]).value=sim.st.set[k]});
Box.onLog(line=>{const el=$("log");el.textContent+=(el.textContent?"\n":"")+line;const L=el.textContent.split("\n");if(L.length>80)el.textContent=L.slice(-80).join("\n");el.scrollTop=el.scrollHeight});

/* ---------- Kist: updates ---------- */
let fw=null,fwT;
$("fwFile").onchange=async e=>{const f=e.target.files[0];fw=null;$("fwStart").disabled=true;if(!f){$("fwInfo").textContent="Nog geen bestand gekozen.";return}
  const first=new Uint8Array(await f.slice(0,1).arrayBuffer())[0];
  if(!/\.bin$/i.test(f.name)){$("fwInfo").textContent="Dit is geen .bin-bestand.";return}
  if(first!==0xE9){$("fwInfo").textContent="Dit bestand is geen firmware voor de kist.";return}
  if(f.size>6.5*1024*1024){$("fwInfo").textContent="Te groot: "+nl(f.size/1048576,2)+" MB, er is plaats voor 6,5 MB.";return}
  fw=f;$("fwInfo").textContent=f.name+", "+nl(f.size/1048576,2)+" MB. Reken op 1 tot 3 minuten via Bluetooth.";$("fwStart").disabled=false};
$("fwStart").onclick=async()=>{if(!fw)return;await send({cmd:"park"});$("knobConfirm").hidden=false;$("fwStart").disabled=true};
$("knobCancel").onclick=()=>{$("knobConfirm").hidden=true;$("fwStart").disabled=!fw;toast("Geen update. De boei blijft geparkeerd.")};
$("knobPress").onclick=()=>{$("knobConfirm").hidden=true;$("fwBox").hidden=false;let p=0;clearInterval(fwT);
  fwT=setInterval(()=>{p+=2;$("fwBar").style.width=Math.min(p,100)+"%";$("fwTxt").textContent=p<100?"Versturen… "+p+" % (hier versneld)":p<110?"Controleren en opnieuw starten…":"";
    if(p>=110){clearInterval(fwT);$("fwBox").hidden=true;$("fwBar").style.width="0";route({cmd:"ota_done",ver:"6.5-demo"}).then(()=>toast("De nieuwe versie draait: 6.5-demo"))}},90)};

/* ---------- Kaart: gegevens ---------- */
/* SPOTS: meetpunten en plekken met grote golven. n naam, la/lo positie (afgerond), r regio, k soort, s bron, id stationscode, big bekend om grote golven,
   t toelichting, rec historisch feit, storm [Hs m, Tp s, richting] alleen waar de golfhoogte gedocumenteerd is (periode geschat). */
const SPOTS=[
 {n:"Westhinder",la:51.38,lo:2.44,r:"ns",k:"boei",s:"Meetnet Vlaamse Banken",t:"Meetpaal en boei op de Vlaamse Banken, 32 km uit de kust."},
 {n:"Wandelaar",la:51.39,lo:3.05,r:"ns",k:"boei",s:"Meetnet Vlaamse Banken",t:"Voor Zeebrugge, bij de loodskotter."},
 {n:"Bol van Heist",la:51.39,lo:3.20,r:"ns",k:"boei",s:"Meetnet Vlaamse Banken",t:"Vlak voor de haven van Zeebrugge."},
 {n:"Kwintebank",la:51.35,lo:2.71,r:"ns",k:"boei",s:"Meetnet Vlaamse Banken",t:"Zandbank voor Nieuwpoort en Oostende."},
 {n:"Trapegeer",la:51.14,lo:2.58,r:"ns",k:"boei",s:"Meetnet Vlaamse Banken",t:"Voor De Panne, dicht bij de Franse grens."},
 {n:"Oostende",la:51.25,lo:2.93,r:"ns",k:"boei",s:"Meetnet Vlaamse Banken",t:"Voor de havengeul van Oostende."},
 {n:"Europlatform",la:52.00,lo:3.28,r:"ns",k:"platform",s:"Rijkswaterstaat",t:"Meetplatform voor de monding van de Maas."},
 {n:"Lichteiland Goeree",la:51.93,lo:3.67,r:"ns",k:"platform",s:"Rijkswaterstaat",t:"Voormalig lichtplatform voor Goeree."},
 {n:"IJmuiden munitiestortplaats",la:52.55,lo:4.06,r:"ns",k:"boei",s:"Rijkswaterstaat",t:"Golfboei voor de pieren van IJmuiden."},
 {n:"K13a",la:53.22,lo:3.22,r:"ns",k:"platform",s:"Rijkswaterstaat",t:"Gasplatform midden op het Nederlandse deel van de Noordzee."},
 {n:"Eierlandse Gat",la:53.28,lo:4.66,r:"ns",k:"boei",s:"Rijkswaterstaat",t:"Tussen Texel en Vlieland."},
 {n:"Schiermonnikoog Noord",la:53.60,lo:6.17,r:"ns",k:"boei",s:"Rijkswaterstaat",t:"Boven de Waddeneilanden."},
 {n:"FINO1",la:54.01,lo:6.59,r:"ns",k:"platform",s:"model (Open-Meteo)",t:"Duits onderzoeksplatform bij het windpark Alpha Ventus."},
 {n:"Helgoland",la:54.18,lo:7.89,r:"ns",k:"boei",s:"model (Open-Meteo)",t:"Duitse Bocht, bij het rotseiland."},
 {n:"Hanstholm",la:57.13,lo:8.58,r:"ns",k:"boei",s:"model (Open-Meteo)",t:"Jutland, waar de Noordzee het Skagerrak in draait."},
 {n:"Sandettie lichtschip",la:51.10,lo:1.80,r:"ns",k:"lichtschip",s:"NDBC",id:"62304",t:"In het Nauw van Calais."},
 {n:"Greenwich lichtschip",la:50.40,lo:0.00,r:"ns",k:"lichtschip",s:"NDBC",id:"62305",t:"Het Kanaal, op de nulmeridiaan."},
 {n:"Channel lichtschip",la:49.90,lo:-2.90,r:"ns",k:"lichtschip",s:"NDBC",id:"62103",t:"Midden in het Kanaal, ten noorden van Guernsey."},
 {n:"West Gabbard",la:51.95,lo:2.08,r:"ns",k:"boei",s:"model (Open-Meteo)",t:"Britse golfboei voor Suffolk."},
 {n:"Dowsing",la:53.53,lo:1.05,r:"ns",k:"boei",s:"model (Open-Meteo)",t:"Britse golfboei voor de Humber."},
 {n:"Tyne/Tees",la:54.92,lo:-0.75,r:"ns",k:"boei",s:"model (Open-Meteo)",t:"Noordoost-Engeland."},
 {n:"Firth of Forth",la:56.19,lo:-2.50,r:"ns",k:"boei",s:"model (Open-Meteo)",t:"Voor Edinburgh."},
 {n:"Moray Firth",la:57.97,lo:-3.33,r:"ns",k:"boei",s:"model (Open-Meteo)",t:"Noord-Schotland."},
 {n:"Ekofisk",la:56.55,lo:3.21,r:"ns",k:"platform",s:"model (Open-Meteo)",t:"Noors olieveld, midden op de Noordzee."},
 {n:"Draupner",la:58.19,lo:2.47,r:"ns",k:"platform",s:"model (Open-Meteo)",big:1,t:"Noors gasplatform. Hier werd voor het eerst een monstergolf met instrumenten gemeten.",rec:"1 januari 1995: een golf van 25,6 m, in een zee met een significante golfhoogte van ongeveer 12 m.",storm:[11.9,16,320]},
 {n:"Sleipner",la:58.37,lo:1.91,r:"ns",k:"platform",s:"model (Open-Meteo)",t:"Noors gasveld ten westen van Stavanger."},
 {n:"Gullfaks C",la:61.20,lo:2.27,r:"ns",k:"platform",s:"model (Open-Meteo)",t:"Noordelijke Noordzee, tegen de Noorse Zee."},
 {n:"Sevenstones lichtschip",la:50.10,lo:-6.10,r:"eu",k:"lichtschip",s:"NDBC",id:"62107",t:"Tussen Land's End en de Scilly-eilanden."},
 {n:"M2 Ierse Zee",la:53.48,lo:-5.43,r:"eu",k:"boei",s:"Marine Institute (ERDDAP)",id:"M2",t:"Oostelijk van Dublin."},
 {n:"M3 Keltische Zee",la:51.22,lo:-10.55,r:"eu",k:"boei",s:"Marine Institute (ERDDAP)",id:"M3",t:"Zuidwestelijk van Mizen Head."},
 {n:"M4 Donegal",la:55.00,lo:-10.00,r:"eu",k:"boei",s:"Marine Institute (ERDDAP)",id:"M4",big:1,t:"Voor de kust van Donegal, open naar de Atlantische Oceaan.",rec:"13 december 2011: een golf van 20,4 m, toen de hoogste ooit gemeten in Ierse wateren."},
 {n:"M5 Wexford",la:51.69,lo:-6.70,r:"eu",k:"boei",s:"Marine Institute (ERDDAP)",id:"M5",t:"Zuidoosthoek van Ierland."},
 {n:"M6 Atlantische Oceaan",la:53.07,lo:-15.88,r:"eu",k:"boei",s:"Marine Institute (ERDDAP)",id:"M6",big:1,t:"400 km ten westen van Ierland, de meest blootgestelde Ierse boei."},
 {n:"K5",la:59.10,lo:-11.40,r:"eu",k:"boei",s:"NDBC",id:"64045",big:1,t:"Britse weerboei tussen Schotland en IJsland.",rec:"4 februari 2013: significante golfhoogte 19,0 m, het wereldrecord voor een boei volgens de WMO.",storm:[19.0,17,270]},
 {n:"K2",la:51.00,lo:-13.30,r:"eu",k:"boei",s:"NDBC",id:"62081",t:"Britse weerboei ten zuidwesten van Ierland."},
 {n:"K1",la:48.70,lo:-12.40,r:"eu",k:"boei",s:"NDBC",id:"62029",t:"Britse weerboei aan de rand van het continentaal plat."},
 {n:"Brittany",la:47.50,lo:-8.50,r:"eu",k:"boei",s:"NDBC",id:"62163",t:"Frans-Britse weerboei ten westen van Bretagne."},
 {n:"Gascogne",la:45.20,lo:-5.00,r:"eu",k:"boei",s:"NDBC",id:"62001",t:"Midden in de Golf van Biskaje."},
 {n:"Pierres Noires",la:48.29,lo:-4.97,r:"eu",k:"boei",s:"model (Open-Meteo)",t:"Voor Ouessant, de westpunt van Bretagne."},
 {n:"Belle-Île",la:47.28,lo:-3.28,r:"eu",k:"boei",s:"model (Open-Meteo)",t:"Zuid-Bretagne."},
 {n:"Bilbao-Vizcaya",la:43.64,lo:-3.05,r:"eu",k:"boei",s:"model (Open-Meteo)",t:"Spaanse diepwaterboei in de Golf van Biskaje."},
 {n:"Estaca de Bares",la:44.12,lo:-7.67,r:"eu",k:"boei",s:"model (Open-Meteo)",t:"Noordelijkste punt van Spanje."},
 {n:"Villano-Sisargas",la:43.50,lo:-9.21,r:"eu",k:"boei",s:"model (Open-Meteo)",t:"Costa da Morte, Galicië."},
 {n:"Cabo Silleiro",la:42.12,lo:-9.43,r:"eu",k:"boei",s:"model (Open-Meteo)",t:"Voor Vigo."},
 {n:"Leixões",la:41.32,lo:-8.98,r:"eu",k:"boei",s:"model (Open-Meteo)",t:"Voor Porto."},
 {n:"Sines",la:37.92,lo:-8.93,r:"eu",k:"boei",s:"model (Open-Meteo)",t:"Zuidwest-Portugal."},
 {n:"Faeröer",la:62.00,lo:-7.50,r:"eu",k:"model",s:"model (Open-Meteo)",t:"Open Noord-Atlantische Oceaan."},
 {n:"Heidrun",la:65.32,lo:7.32,r:"eu",k:"platform",s:"model (Open-Meteo)",t:"Noorse Zee."},
 {n:"Lofoten",la:68.00,lo:12.50,r:"eu",k:"model",s:"model (Open-Meteo)",t:"Boven de poolcirkel."},
 {n:"Garðskagi",la:64.08,lo:-22.70,r:"eu",k:"boei",s:"model (Open-Meteo)",t:"Zuidwestpunt van IJsland."},
 {n:"Waimea Bay (boei)",la:21.67,lo:-158.12,r:"w",k:"boei",s:"NDBC",id:"51201",big:1,t:"Noordkust van Oahu, Hawaï. De wedstrijd ter ere van Eddie Aikau gaat alleen door bij golven van ruim 12 m."},
 {n:"Pauwela (boei bij Jaws)",la:21.02,lo:-156.42,r:"w",k:"boei",s:"NDBC",id:"51205",big:1,t:"Noordkust van Maui. Jaws breekt enkele keren per winter op volle grootte."},
 {n:"Noordwest-Hawaï",la:24.45,lo:-162.00,r:"w",k:"boei",s:"NDBC",id:"51001",t:"Open oceaan: hier komt de winterdeining een halve dag eerder voorbij dan op de eilanden."},
 {n:"Half Moon Bay (boei bij Mavericks)",la:37.36,lo:-122.88,r:"w",k:"boei",s:"NDBC",id:"46012",big:1,t:"Californië, ten zuiden van San Francisco. Koud water en golven tot ruim 15 m."},
 {n:"Monterey Bay",la:36.79,lo:-122.40,r:"w",k:"boei",s:"NDBC",id:"46042",t:"Californië."},
 {n:"Tanner Bank (boei bij Cortes Bank)",la:32.40,lo:-119.50,r:"w",k:"boei",s:"NDBC",id:"46047",big:1,t:"Een onderzeese berg 160 km uit de kust van Californië, met brekers midden op zee."},
 {n:"Ocean Station Papa",la:50.02,lo:-145.17,r:"w",k:"boei",s:"NDBC",id:"46246",t:"Noordelijke Stille Oceaan, een van de langste meetreeksen ter wereld."},
 {n:"Golf van Alaska",la:56.30,lo:-148.02,r:"w",k:"boei",s:"NDBC",id:"46001",t:"Waar veel winterstormen van de Stille Oceaan ontstaan."},
 {n:"Beringzee",la:57.03,lo:-177.74,r:"w",k:"boei",s:"NDBC",id:"46035",big:1,t:"Een van de ruwste zeeën ter wereld."},
 {n:"Cape Hatteras",la:31.76,lo:-74.84,r:"w",k:"boei",s:"NDBC",id:"41002",t:"Oostkust van de VS, in de baan van orkanen."},
 {n:"Long Island",la:40.25,lo:-73.16,r:"w",k:"boei",s:"NDBC",id:"44025",t:"Voor New York."},
 {n:"Georges Bank",la:41.10,lo:-66.60,r:"w",k:"boei",s:"NDBC",id:"44011",t:"Noordwest-Atlantische Oceaan."},
 {n:"Golf van Mexico",la:29.21,lo:-88.21,r:"w",k:"boei",s:"NDBC",id:"42040",big:1,t:"Voor de monding van de Mississippi.",rec:"15 september 2004, orkaan Ivan: significante golfhoogte 15,96 m, toen de hoogste ooit door een Amerikaanse boei gemeten.",storm:[15.96,17,150]},
 {n:"Cape Sorell",la:-42.12,lo:145.03,r:"w",k:"boei",s:"model (Open-Meteo)",t:"Westkust van Tasmanië."},
 {n:"Campbell Island",la:-52.76,lo:169.04,r:"w",k:"boei",s:"model (Open-Meteo)",big:1,t:"Zuidelijke Oceaan, ten zuiden van Nieuw-Zeeland.",rec:"Mei 2018: een golf van 23,8 m, toen de hoogste ooit gemeten op het zuidelijk halfrond."},
 {n:"Kaap Hoorn",la:-56.00,lo:-67.30,r:"w",k:"model",s:"model (Open-Meteo)",big:1,t:"De zuidpunt van Zuid-Amerika, waar twee oceanen elkaar ontmoeten."}
];
/* SURF: eigen top 100. rk rang, c land, src lijsten waarin de plek voorkomt. */
const SURF=[{"n":"Pipeline","c":"Hawaï","la":21.66,"lo":-158.05,"rk":1,"src":"CNN 1, The Inertia, inkl","big":1},{"n":"Teahupo'o","c":"Tahiti","la":-17.85,"lo":-149.26,"rk":2,"src":"CNN 3, The Inertia, inkl","big":1},{"n":"P-Pass","c":"Pohnpei, Micronesië","la":6.99,"lo":158.11,"rk":3,"src":"CNN 5, The Inertia"},{"n":"Cloudbreak","c":"Fiji","la":-17.87,"lo":177.19,"rk":4,"src":"CNN 23, The Inertia, inkl","big":1},{"n":"Supertubes, Jeffreys Bay","c":"Zuid-Afrika","la":-34.03,"lo":24.93,"rk":5,"src":"CNN 2"},{"n":"Uluwatu","c":"Bali, Indonesië","la":-8.82,"lo":115.09,"rk":6,"src":"CNN 4"},{"n":"Mavericks","c":"Californië","la":37.49,"lo":-122.5,"rk":7,"src":"CNN 6","big":1},{"n":"Hossegor","c":"Frankrijk","la":43.67,"lo":-1.44,"rk":8,"src":"CNN 7"},{"n":"Puerto Escondido","c":"Mexico","la":15.85,"lo":-97.07,"rk":9,"src":"CNN 8","big":1},{"n":"Cloud Nine","c":"Siargao, Filipijnen","la":9.81,"lo":126.16,"rk":10,"src":"CNN 9"},{"n":"Raglan","c":"Nieuw-Zeeland","la":-37.82,"lo":174.81,"rk":11,"src":"CNN 17, inkl"},{"n":"Lance's Right","c":"Mentawai, Indonesië","la":-2.37,"lo":99.83,"rk":12,"src":"CNN 10"},{"n":"Hainan","c":"China","la":18.6,"lo":110.2,"rk":13,"src":"CNN 18, inkl"},{"n":"Sultans","c":"Malediven","la":4.31,"lo":73.59,"rk":14,"src":"CNN 11"},{"n":"Trestles","c":"Californië","la":33.38,"lo":-117.59,"rk":15,"src":"CNN 12"},{"n":"Honolua Bay","c":"Maui, Hawaï","la":21.02,"lo":-156.64,"rk":16,"src":"CNN 13"},{"n":"Malibu","c":"Californië","la":34.03,"lo":-118.68,"rk":17,"src":"CNN 21, inkl"},{"n":"Montañita","c":"Ecuador","la":-1.83,"lo":-80.75,"rk":18,"src":"CNN 14"},{"n":"Rincon","c":"Californië","la":34.37,"lo":-119.48,"rk":19,"src":"CNN 15"},{"n":"Kirra","c":"Gold Coast, Australië","la":-28.17,"lo":153.52,"rk":20,"src":"The Inertia"},{"n":"G-Land","c":"Java, Indonesië","la":-8.74,"lo":114.36,"rk":21,"src":"The Inertia"},{"n":"Desert Point","c":"Lombok, Indonesië","la":-8.75,"lo":115.83,"rk":22,"src":"The Inertia"},{"n":"Nihiwatu","c":"Sumba, Indonesië","la":-9.78,"lo":119.37,"rk":23,"src":"CNN 16"},{"n":"Jaws (Pe'ahi)","c":"Maui, Hawaï","la":20.94,"lo":-156.3,"rk":24,"src":"CNN 19","big":1},{"n":"The Box","c":"Margaret River, Australië","la":-33.98,"lo":114.98,"rk":25,"src":"CNN 20"},{"n":"Superbank","c":"Gold Coast, Australië","la":-28.16,"lo":153.55,"rk":26,"src":"CNN 22"},{"n":"Aileen's","c":"Cliffs of Moher, Ierland","la":52.97,"lo":-9.43,"rk":27,"src":"inkl","big":1},{"n":"Nazaré","c":"Portugal","la":39.61,"lo":-9.09,"rk":28,"src":"inkl","big":1},{"n":"Crescent Head","c":"Australië","la":-31.19,"lo":152.98,"rk":29,"src":"inkl"},{"n":"St Agnes","c":"Cornwall, Engeland","la":50.32,"lo":-5.2,"rk":30,"src":"inkl"},{"n":"Skeleton Bay","c":"Namibië","la":-22.68,"lo":14.52,"rk":31,"src":"inkl"},{"n":"Lofoten (Unstad)","c":"Noorwegen","la":68.27,"lo":13.58,"rk":32,"src":"inkl"},{"n":"Rio de Janeiro (Arpoador)","c":"Brazilië","la":-22.99,"lo":-43.19,"rk":33,"src":"inkl"},{"n":"Kamchatka","c":"Rusland","la":53.0,"lo":158.8,"rk":34,"src":"inkl"},{"n":"Watergate Bay","c":"Cornwall, Engeland","la":50.44,"lo":-5.04,"rk":35,"src":"CNN 24"},{"n":"Backdoor","c":"Hawaï","la":21.67,"lo":-158.05,"rk":36,"src":"CNN 25"},{"n":"Pasta Point","c":"Malediven","la":4.32,"lo":73.61,"rk":37,"src":"CNN 26"},{"n":"Tamarindo","c":"Costa Rica","la":10.3,"lo":-85.84,"rk":38,"src":"CNN 27"},{"n":"Bundoran","c":"Ierland","la":54.48,"lo":-8.28,"rk":39,"src":"CNN 28"},{"n":"Rincón","c":"Puerto Rico","la":18.34,"lo":-67.26,"rk":40,"src":"CNN 29"},{"n":"Hanalei Bay","c":"Kauai, Hawaï","la":22.21,"lo":-159.5,"rk":41,"src":"CNN 30"},{"n":"Carrapateira","c":"Portugal","la":37.19,"lo":-8.9,"rk":42,"src":"CNN 31"},{"n":"Coconuts","c":"Samoa","la":-14.03,"lo":-171.75,"rk":43,"src":"CNN 32"},{"n":"São Francisco do Sul","c":"Brazilië","la":-26.24,"lo":-48.5,"rk":44,"src":"CNN 33"},{"n":"Pedra Branca","c":"Ericeira, Portugal","la":38.97,"lo":-9.42,"rk":45,"src":"CNN 34"},{"n":"Killer Point","c":"Taghazout, Marokko","la":30.55,"lo":-9.72,"rk":46,"src":"CNN 35"},{"n":"Les Cavaliers","c":"Anglet, Frankrijk","la":43.52,"lo":-1.53,"rk":47,"src":"CNN 36"},{"n":"Bells Beach","c":"Australië","la":-38.37,"lo":144.28,"rk":48,"src":"eigen keuze"},{"n":"Mundaka","c":"Baskenland, Spanje","la":43.41,"lo":-2.7,"rk":49,"src":"eigen keuze"},{"n":"Chicama","c":"Peru","la":-7.7,"lo":-79.45,"rk":50,"src":"eigen keuze"},{"n":"Byron Bay","c":"Australië","la":-28.64,"lo":153.63,"rk":51,"src":"CNN 37"},{"n":"Nias, Lagundri Bay","c":"Indonesië","la":0.57,"lo":97.73,"rk":52,"src":"eigen keuze"},{"n":"Supertubos, Peniche","c":"Portugal","la":39.34,"lo":-9.36,"rk":53,"src":"eigen keuze"},{"n":"Tofino","c":"Canada","la":49.11,"lo":-125.89,"rk":54,"src":"CNN 38"},{"n":"Padang Padang","c":"Bali, Indonesië","la":-8.81,"lo":115.1,"rk":55,"src":"eigen keuze"},{"n":"Sunset Beach","c":"Hawaï","la":21.68,"lo":-158.04,"rk":56,"src":"eigen keuze"},{"n":"Waimea Bay","c":"Hawaï","la":21.64,"lo":-158.07,"rk":57,"src":"eigen keuze","big":1},{"n":"Ponta Preta","c":"Kaapverdië","la":16.61,"lo":-22.93,"rk":58,"src":"CNN 39"},{"n":"Noosa Heads","c":"Australië","la":-26.38,"lo":153.09,"rk":59,"src":"eigen keuze"},{"n":"Macaronis","c":"Mentawai, Indonesië","la":-2.78,"lo":99.98,"rk":60,"src":"eigen keuze"},{"n":"Biarritz","c":"Frankrijk","la":43.48,"lo":-1.57,"rk":61,"src":"CNN 40"},{"n":"Shipstern Bluff","c":"Tasmanië","la":-43.21,"lo":147.75,"rk":62,"src":"eigen keuze","big":1},{"n":"Punta de Lobos","c":"Chili","la":-34.42,"lo":-72.04,"rk":63,"src":"eigen keuze","big":1},{"n":"Thurso East","c":"Schotland","la":58.6,"lo":-3.51,"rk":64,"src":"eigen keuze"},{"n":"Mullaghmore Head","c":"Ierland","la":54.47,"lo":-8.45,"rk":65,"src":"eigen keuze","big":1},{"n":"Anchor Point","c":"Taghazout, Marokko","la":30.54,"lo":-9.71,"rk":66,"src":"eigen keuze"},{"n":"Pavones","c":"Costa Rica","la":8.39,"lo":-83.14,"rk":67,"src":"eigen keuze"},{"n":"Punta Roca","c":"El Salvador","la":13.49,"lo":-89.38,"rk":68,"src":"eigen keuze"},{"n":"Scorpion Bay","c":"Baja California, Mexico","la":26.24,"lo":-112.48,"rk":69,"src":"eigen keuze"},{"n":"Arugam Bay","c":"Sri Lanka","la":6.84,"lo":81.84,"rk":70,"src":"eigen keuze"},{"n":"Lakey Peak","c":"Sumbawa, Indonesië","la":-8.8,"lo":118.38,"rk":71,"src":"eigen keuze"},{"n":"Steamer Lane","c":"Santa Cruz, Californië","la":36.95,"lo":-122.03,"rk":72,"src":"eigen keuze"},{"n":"Huntington Beach","c":"Californië","la":33.66,"lo":-118.0,"rk":73,"src":"eigen keuze"},{"n":"Black's Beach","c":"San Diego, Californië","la":32.88,"lo":-117.25,"rk":74,"src":"eigen keuze"},{"n":"Ocean Beach","c":"San Francisco, Californië","la":37.76,"lo":-122.51,"rk":75,"src":"eigen keuze"},{"n":"Todos Santos","c":"Baja California, Mexico","la":31.8,"lo":-116.8,"rk":76,"src":"eigen keuze","big":1},{"n":"Pascuales","c":"Mexico","la":18.86,"lo":-103.96,"rk":77,"src":"eigen keuze"},{"n":"Witch's Rock","c":"Costa Rica","la":10.83,"lo":-85.7,"rk":78,"src":"eigen keuze"},{"n":"Popoyo","c":"Nicaragua","la":11.45,"lo":-86.1,"rk":79,"src":"eigen keuze"},{"n":"Santa Catalina","c":"Panama","la":7.63,"lo":-81.25,"rk":80,"src":"eigen keuze"},{"n":"Soup Bowl","c":"Barbados","la":13.21,"lo":-59.52,"rk":81,"src":"eigen keuze"},{"n":"Cape Hatteras","c":"North Carolina, VS","la":35.25,"lo":-75.52,"rk":82,"src":"eigen keuze"},{"n":"Fernando de Noronha","c":"Brazilië","la":-3.85,"lo":-32.44,"rk":83,"src":"eigen keuze"},{"n":"Saquarema","c":"Brazilië","la":-22.94,"lo":-42.48,"rk":84,"src":"eigen keuze"},{"n":"Florianópolis, Joaquina","c":"Brazilië","la":-27.63,"lo":-48.45,"rk":85,"src":"eigen keuze"},{"n":"Coxos","c":"Ericeira, Portugal","la":38.99,"lo":-9.42,"rk":86,"src":"eigen keuze"},{"n":"Belharra","c":"Frankrijk","la":43.4,"lo":-1.72,"rk":87,"src":"eigen keuze","big":1},{"n":"Fistral Beach","c":"Cornwall, Engeland","la":50.42,"lo":-5.1,"rk":88,"src":"eigen keuze"},{"n":"Safi","c":"Marokko","la":32.32,"lo":-9.26,"rk":89,"src":"eigen keuze"},{"n":"Ngor Right","c":"Dakar, Senegal","la":14.75,"lo":-17.52,"rk":90,"src":"eigen keuze"},{"n":"Dungeons","c":"Kaapstad, Zuid-Afrika","la":-34.06,"lo":18.33,"rk":91,"src":"eigen keuze","big":1},{"n":"Durban, New Pier","c":"Zuid-Afrika","la":-29.86,"lo":31.04,"rk":92,"src":"eigen keuze"},{"n":"Cape St Francis","c":"Zuid-Afrika","la":-34.2,"lo":24.83,"rk":93,"src":"eigen keuze"},{"n":"Tamarin Bay","c":"Mauritius","la":-20.33,"lo":57.37,"rk":94,"src":"eigen keuze"},{"n":"Saint-Leu","c":"Réunion","la":-21.17,"lo":55.28,"rk":95,"src":"eigen keuze"},{"n":"Canggu","c":"Bali, Indonesië","la":-8.66,"lo":115.13,"rk":96,"src":"eigen keuze"},{"n":"Angourie","c":"Australië","la":-29.48,"lo":153.37,"rk":97,"src":"eigen keuze"},{"n":"Lennox Head","c":"Australië","la":-28.8,"lo":153.6,"rk":98,"src":"eigen keuze"},{"n":"Burleigh Heads","c":"Gold Coast, Australië","la":-28.09,"lo":153.46,"rk":99,"src":"eigen keuze"},{"n":"Gnaraloo","c":"West-Australië","la":-23.87,"lo":113.5,"rk":100,"src":"eigen keuze"}];
const SURF_NOTE={"Nazaré":"Een onderzeese kloof bundelt de deining tot de hoogste golven die ooit gesurft zijn.","Pipeline":"De bekendste golf ter wereld: een holle buis boven een ondiep rif.","Teahupo'o":"Niet de hoogste, wel een van de zwaarste golven ter wereld.","Mavericks":"Koud water en golven tot ruim 15 m, ten zuiden van San Francisco.","Jaws (Pe'ahi)":"Breekt enkele keren per winter op volle grootte.","Hossegor":"Krachtige strandbrekers door een diepe geul vlak voor de kust."};
const SURF_REC={"Nazaré":"29 oktober 2020: Sebastian Steudtner surft hier een golf van 26,21 m, het erkende wereldrecord."};
const IMP={"Westhinder":1,"Europlatform":2,"K13a":3,"Wandelaar":3,"Ekofisk":2,"Sandettie lichtschip":3,"M2 Ierse Zee":2,"M3 Keltische Zee":2,"M5 Wexford":3,"K1":2,"K2":2,"Brittany":2,"Gascogne":2,"Faeröer":2,"Lofoten":2,"Garðskagi":2,"Noordwest-Hawaï":2,"Ocean Station Papa":2,"Golf van Alaska":2,"Cape Hatteras":2,"Long Island":3,"Georges Bank":3,"Monterey Bay":3,"Cape Sorell":2,"Heidrun":3,"FINO1":3,"Helgoland":3,"Hanstholm":3};
const DENSE=new Set(["Bol van Heist","Kwintebank","Trapegeer","Oostende","Lichteiland Goeree","IJmuiden munitiestortplaats","Eierlandse Gat","Schiermonnikoog Noord","West Gabbard","Dowsing","Tyne/Tees","Firth of Forth","Moray Firth","Greenwich lichtschip","Channel lichtschip","Sleipner","Gullfaks C","Sevenstones lichtschip","Pierres Noires","Belle-Île","Bilbao-Vizcaya","Estaca de Bares","Villano-Sisargas","Cabo Silleiro","Leixões","Sines"]);
const ITEMS=[];
SPOTS.forEach(sp=>ITEMS.push({n:sp.n,la:sp.la,lo:sp.lo,L:(sp.rec||sp.big)?"g":"m",imp:sp.rec?1:(IMP[sp.n]||(sp.big?2:DENSE.has(sp.n)?4:3)),kind:sp.k+(sp.id?" "+sp.id:""),t:sp.t,rec:sp.rec,storm:sp.storm,src:sp.s,reg:sp.r}));
SURF.forEach(sf=>ITEMS.push({n:sf.n,la:sf.la,lo:sf.lo,L:"s",imp:sf.rk<=10?1:sf.rk<=30?2:sf.rk<=60?3:4,kind:"surfplek",t:(SURF_NOTE[sf.n]?SURF_NOTE[sf.n]+" ":"")+sf.c+".",rec:SURF_REC[sf.n],src:"berekende golven (Open-Meteo)",rk:sf.rk,lists:sf.src,reg:"w",big:sf.big}));
function exSea(it){let h=0;for(const ch of it.n)h=(h*31+ch.charCodeAt(0))%9973;const u=h/9973,v=((h*7)%9973)/9973;
  const R=it.reg==="ns"?[0.7,1.6,4.8,2.2,230]:it.reg==="eu"?[1.8,2.4,9,4,270]:[1.2,1.8,10,5,280];
  return [Math.round((R[0]+u*R[1]+((it.big||it.L==="g")&&it.reg!=="ns"?1.4:0))*10)/10,Math.round((R[2]+v*R[3])*10)/10,Math.round((R[4]+(u-.5)*80+360)%360)]}

/* ---------- Kaart: fiche ---------- */
function spotOpen(it){const ex=exSea(it);$("spName").textContent=it.n;$("spRank").hidden=!it.rk;$("spRank").textContent=it.rk||"";
  $("spKind").textContent=it.kind+(it.rk?" · nr "+it.rk+" van 100":"");
  $("spPos").textContent=nl(Math.abs(it.la),2)+"° "+(it.la>=0?"N":"Z")+" · "+nl(Math.abs(it.lo),2)+"° "+(it.lo>=0?"O":"W");
  $("spNote").textContent=it.t+(it.lists?" In onze lijst door: "+it.lists+".":"");$("spRecBox").hidden=!it.rec;$("spRec").textContent=it.rec||"";
  $("spSrc").textContent=it.src;$("spEx").textContent=nl(ex[0])+" m · "+nl(ex[1])+" s · "+ex[2]+"°";
  $("spStorm").hidden=!it.storm;$("spKeep").hidden=!it.storm;$("spScale").hidden=!it.storm;
  $("spLive").onclick=async()=>{if(sim.st.data==="offline"){await route({cmd:"lib_put",n:it.n,hs:ex[0],tp:ex[1],dir:ex[2]});if(await send({cmd:"lib_play",n:it.n},it.n+" staat in de kist en speelt nu")){$("spotSheet").hidden=true;buoyList()}return}
    if(await send({cmd:"source",mode:"spot",label:it.n,hs:ex[0],tp:ex[1],dir:ex[2]},"Je boei gaat naar "+it.n)){$("spotSheet").hidden=true;buoyList()}};
  $("spStorm").onclick=async()=>{if(await send({cmd:"source",mode:"storm",label:"De storm bij "+it.n,hs:it.storm[0],tp:it.storm[1],dir:it.storm[2]},"Je boei speelt die storm")){$("spotSheet").hidden=true;buoyList()}};
  $("spKnob").onclick=()=>send({cmd:"lib_put",n:it.n,hs:ex[0],tp:ex[1],dir:ex[2]},it.n+" staat nu in de kist");
  $("spKeep").onclick=()=>send({cmd:"rec_save",n:"De storm bij "+it.n,info:"historisch · tot "+nl(it.storm[0])+" m",hs:it.storm[0],tp:it.storm[1],dir:it.storm[2]},"De storm staat in de kist");
  $("spotSheet").hidden=false}
$("spClose").onclick=()=>{$("spotSheet").hidden=true};

/* ---------- Kaart: tekenen, slepen, zoomen ---------- */
const RAD=Math.PI/180,mil=la=>1.25*Math.log(Math.tan(Math.PI/4+0.4*la*RAD));
const M={cx:3*RAD,cy:mil(54),z:5,land:null,W:0,H:0,dpr:2,layers:{m:true,g:true,s:true},hits:[],ready:false};
const mc=$("map"),mg=mc.getContext("2d");
const COL={m:"--sea",g:"--coral",s:"--surf"};
function mS(){return M.W/(2*Math.PI)*M.z}
function mProj(la,lo){const S=mS();return [(lo*RAD-M.cx)*S+M.W/2,(M.cy-mil(la))*S+M.H/2]}
function mClamp(){M.z=Math.max(1,Math.min(90,M.z));M.cx=Math.max(-Math.PI,Math.min(Math.PI,M.cx));M.cy=Math.max(mil(-62),Math.min(mil(74),M.cy))}
function mapSize(){const b=$("mapBox");M.dpr=Math.min(window.devicePixelRatio||1,2);M.W=b.clientWidth;M.H=b.clientHeight;mc.width=M.W*M.dpr;mc.height=M.H*M.dpr}
function mapDraw(){if(!M.W)return;mClamp();const g=mg,S=mS(),d=M.dpr;g.setTransform(d,0,0,d,0,0);g.fillStyle=css("--mapsea");g.fillRect(0,0,M.W,M.H);
  if(M.land){try{const L=M.land;g.save();g.setTransform(d*S/L.aX,0,0,-d*S/L.aY,d*((-L.bX0/L.aX-M.cx)*S+M.W/2),d*((M.cy+L.bY0/L.aY)*S+M.H/2));g.fillStyle=css("--mapland");L.paths.forEach(p=>g.fill(p));g.restore()}catch(e){M.land=null}}
  const st=M.z<2.5?30:M.z<8?10:M.z<25?5:1;g.strokeStyle=css("--grid");g.lineWidth=1;g.fillStyle=css("--muted");g.font="600 11px Nunito,sans-serif";
  for(let lo=-180;lo<=180;lo+=st){const x=mProj(0,lo)[0];if(x<-2||x>M.W+2)continue;g.beginPath();g.moveTo(x,0);g.lineTo(x,M.H);g.stroke();if(!M.land)g.fillText(Math.abs(lo)+"°"+(lo<0?" W":lo>0?" O":""),x+4,M.H-6)}
  for(let la=-60;la<=80;la+=st){const y=mProj(la,0)[1];if(y<-2||y>M.H+2)continue;g.beginPath();g.moveTo(0,y);g.lineTo(M.W,y);g.stroke();if(!M.land)g.fillText(Math.abs(la)+"°"+(la<0?" Z":" N"),6,y-4)}
  /* welke plekken op dit zoomniveau: hoe belangrijker, hoe vroeger zichtbaar */
  const lim=Math.min(4,(M.z<2.2?1:M.z<5.5?2:M.z<14?3:4)+(M.one?1:0)),vis=[];
  ITEMS.forEach(it=>{if(!M.layers[it.L]||it.imp>lim)return;const [x,y]=mProj(it.la,it.lo);if(x<-20||x>M.W+20||y<-20||y>M.H+20)return;vis.push({it,x,y})});
  vis.sort((a,b)=>a.it.imp-b.it.imp||((a.it.rk||50)-(b.it.rk||50)));M.hits=vis;
  const boxes=[],fg=css("--fg"),halo=css("--mapsea");
  vis.slice().reverse().forEach(v=>{g.beginPath();g.arc(v.x,v.y,v.it.imp===1?6.5:v.it.imp===2?5.5:4.5,0,7);g.fillStyle=css(COL[v.it.L]);g.fill();g.lineWidth=2;g.strokeStyle=css("--card");g.stroke()});
  g.textBaseline="middle";
  vis.forEach(v=>{const big=v.it.imp===1;g.font=(big?"800 13px":"700 12px")+" Nunito,sans-serif";const w=g.measureText(v.it.n).width,h=16;
    let bx=v.x+9,by=v.y-h/2;if(bx+w>M.W-4)bx=v.x-9-w;const b=[bx-2,by-1,bx+w+2,by+h+1];
    if(boxes.some(o=>!(b[2]<o[0]||b[0]>o[2]||b[3]<o[1]||b[1]>o[3])))return;boxes.push(b);
    g.lineWidth=3.5;g.strokeStyle=halo;g.lineJoin="round";g.strokeText(v.it.n,bx,v.y);g.fillStyle=fg;g.fillText(v.it.n,bx,v.y)});
  spotList(vis)}
let listKey="";
function spotList(vis){const key=vis.map(v=>v.it.n).join("|");if(key===listKey)return;listKey=key;const box=$("spotList");box.textContent="";
  $("spotCount").textContent=vis.length?"Nu in beeld: "+vis.length+(vis.length===1?" plek":" plekken"):"Hier is niets in beeld";
  if(!vis.length){const dd=document.createElement("div");dd.className="item sub";dd.textContent="Zoom wat uit, of zet een laag aan.";box.append(dd);return}
  vis.slice(0,40).forEach(v=>{const it=v.it,row=document.createElement("div");row.className="item";
    if(it.rk){const r=document.createElement("div");r.className="rank";r.textContent=it.rk;row.append(r)}else{const dk=document.createElement("span");dk.className="dotk";dk.style.background="var("+COL[it.L]+")";row.append(dk)}
    const gr=document.createElement("div");gr.className="grow";const n=document.createElement("div");n.className="name";n.textContent=it.n;gr.append(n);
    const s=document.createElement("div");s.className="sub";s.textContent=it.rec?it.rec.split(":")[0]:(it.rk?"surfplek":it.kind);gr.append(s);
    const b=document.createElement("button");b.type="button";b.className="btn small";b.textContent="Bekijk";b.onclick=()=>spotOpen(it);row.append(gr,b);box.append(row)});
  if(vis.length>40){const dd=document.createElement("div");dd.className="item sub";dd.textContent="En nog "+(vis.length-40)+" meer. Zoom in om ze te zien.";box.append(dd)}}
function mZoom(f,px,py){const S0=mS();if(px===undefined){px=M.W/2;py=M.H/2}const lon=(px-M.W/2)/S0+M.cx,my=M.cy-(py-M.H/2)/S0;M.z*=f;mClamp();const S1=mS();M.cx=lon-(px-M.W/2)/S1;M.cy=my+(py-M.H/2)/S1;mapDraw()}
const ptr=new Map();let moved=0,pinch=0;
mc.addEventListener("pointerdown",e=>{mc.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.offsetX,e.offsetY]);moved=0;if(ptr.size===2){const p=[...ptr.values()];pinch=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])}});
mc.addEventListener("pointermove",e=>{if(!ptr.has(e.pointerId))return;const o=ptr.get(e.pointerId),dx=e.offsetX-o[0],dy=e.offsetY-o[1];ptr.set(e.pointerId,[e.offsetX,e.offsetY]);
  if(ptr.size===1){moved+=Math.abs(dx)+Math.abs(dy);const S=mS();M.cx-=dx/S;M.cy+=dy/S;mapDraw()}
  else if(ptr.size===2){const p=[...ptr.values()],dist=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);if(pinch>0&&dist>0){mZoom(dist/pinch,(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2)}pinch=dist;moved=99}});
function pUp(e){if(!ptr.has(e.pointerId))return;const o=ptr.get(e.pointerId);ptr.delete(e.pointerId);if(ptr.size<2)pinch=0;
  if(moved<8&&ptr.size===0){let best=null,d=26*26;M.hits.forEach(v=>{const q=(v.x-o[0])**2+(v.y-o[1])**2;if(q<d){d=q;best=v}});if(best)spotOpen(best.it)}}
mc.addEventListener("pointerup",pUp);mc.addEventListener("pointercancel",e=>{ptr.delete(e.pointerId);pinch=0});
mc.addEventListener("wheel",e=>{e.preventDefault();mZoom(e.deltaY<0?1.25:0.8,e.offsetX,e.offsetY)},{passive:false});
mc.addEventListener("keydown",e=>{const S=mS(),k=e.key;if(k==="+"||k==="=")mZoom(1.4);else if(k==="-")mZoom(1/1.4);else if(k==="ArrowLeft"){M.cx-=40/S;mapDraw()}else if(k==="ArrowRight"){M.cx+=40/S;mapDraw()}else if(k==="ArrowUp"){M.cy+=40/S;mapDraw()}else if(k==="ArrowDown"){M.cy-=40/S;mapDraw()}else return;e.preventDefault()});
$("zIn").onclick=()=>mZoom(1.6);$("zOut").onclick=()=>mZoom(1/1.6);
$("zHome").onclick=()=>{M.cx=3*RAD;M.cy=mil(54);M.z=5;mapDraw()};$("zWorld").onclick=()=>{M.cx=0;M.cy=mil(15);M.z=1;mapDraw()};
document.querySelectorAll("#layerChips .chip").forEach(b=>b.onclick=()=>{const l=b.dataset.l;M.one=l!=="a";M.layers={m:l==="a"||l==="m",g:l==="a"||l==="g",s:l==="a"||l==="s"};document.querySelectorAll("#layerChips .chip").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));mapDraw()});
/* Landen: de vormen komen uit de kaartbibliotheek, als die geladen is. Twee hulppunten geven de omrekening naar onze eigen kaart. */
function landLoad(){if(typeof jsVectorMap==="undefined")return;const h=document.createElement("div");h.id="landSrc";h.style.cssText="position:absolute;left:-3000px;top:0;width:900px;height:450px;visibility:hidden";document.body.append(h);
  try{new jsVectorMap({selector:"#landSrc",map:"world",zoomButtons:false,markers:[{name:"a",coords:[0,0]},{name:"b",coords:[60,100]}]})}catch(e){h.remove();return}
  let tries=0;const t=setInterval(()=>{tries++;try{const paths=[...h.querySelectorAll("path")],circ=[...h.querySelectorAll("circle")];
    if(paths.length>50&&circ.length>=2){clearInterval(t);const svg=h.querySelector("svg"),inv=paths[0].getCTM().inverse();
      const pt=c=>{const p=svg.createSVGPoint();p.x=+c.getAttribute("cx");p.y=+c.getAttribute("cy");return p.matrixTransform(c.getCTM()).matrixTransform(inv)};
      const A=pt(circ[0]),B=pt(circ[1]),aX=(B.x-A.x)/(100*RAD),aY=(B.y-A.y)/(mil(60)-mil(0));
      if(aX>0&&aY<0&&isFinite(aX)&&isFinite(aY)){M.land={paths:paths.map(p=>new Path2D(p.getAttribute("d"))),aX,bX0:A.x,aY,bY0:A.y};$("mapNote").textContent="";mapDraw()}
      h.remove()}
    else if(tries>24){clearInterval(t);h.remove()}}catch(e){clearInterval(t);h.remove()}},250)}
function mapShow(){mapSize();if(!M.ready){M.ready=true;$("mapNote").textContent=typeof jsVectorMap==="undefined"?"De landen konden niet geladen worden. Je ziet de plekken op een graadnet.":"";landLoad()}mapDraw()}
window.addEventListener("resize",()=>{if(!$("v-kaart").hidden){mapSize();mapDraw()}});

/* ---------- Start ---------- */
Box.logLines.forEach(()=>{});
buoyList();
