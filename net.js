/* Lazer 2 — play together (online co-op, 2–4 players).
   The player who makes the room (the host) runs the game. Friends fly their own ship on their
   own screen with no delay and send where it is ~30 times a second; the host sends back the
   world (monsters, boss, shots, prizes) ~30 times a second. A tiny Cloudflare relay passes
   the messages (coop-server/worker.mjs). */
(()=>{
'use strict';
const Q=new URLSearchParams(location.search);
const SERVER = Q.get('coopws') || (/^(localhost|127\.)/.test(location.hostname)? 'ws://localhost:8787' : 'wss://lazer2.mekalanet.com');
const SLOT_COL=['#ffd23f','#4cc9f0','#ff70c6','#9ef01a'];
const SEND_MS=15;
const SPAWN_X=[.5,.28,.72,.12];
const r1=v=>Math.round(v*10)/10, r2=v=>Math.round(v*100)/100;

Object.assign(T.tr,{ coop:"BİRLİKTE OYNA", mkRoom:"Oda Kur", joinRoom:"Katıl", roomCode:"Oda Kodu", pickPlanet:"GEZEGEN SEÇ",
  waitHost:"Arkadaşın gezegen seçiyor", share:"Davet Et", copied:"Bağlantı kopyalandı!", leave:"Çık", help:"Kurtar beni!", saved:"Kurtarıldı!",
  errNohost:"Bu kodla oda yok", errFull:"Oda dolu (4 oyuncu)", errNet:"Bağlanamadı, tekrar dene", hostLeft:"Oda kapandı", typeCode:"Arkadaşının kodunu yaz",
  rotate:"Telefonu yan çevir", friendJoined:"Arkadaşın geldi!", friendLeft:"Arkadaşın çıktı", reviveHint:"Düşen arkadaşının yanına uç, onu kurtar!" });
Object.assign(T.en,{ coop:"PLAY TOGETHER", mkRoom:"Make a Room", joinRoom:"Join", roomCode:"Room Code", pickPlanet:"PICK A PLANET",
  waitHost:"Your friend is picking a planet", share:"Invite", copied:"Link copied!", leave:"Leave", help:"Save me!", saved:"Saved!",
  errNohost:"No room with that code", errFull:"The room is full (4 players)", errNet:"Can't connect, try again", hostLeft:"The room closed", typeCode:"Type your friend's code",
  rotate:"Turn your phone sideways", friendJoined:"A friend joined!", friendLeft:"A friend left", reviveHint:"Fly next to a fallen friend to save them!" });
ICONS.coop='<circle cx="8" cy="8.5" r="3.2"/><circle cx="16.5" cy="8.5" r="3.2"/><path d="M2.5 19.5c.6-3.6 2.8-5.4 5.5-5.4s4.9 1.8 5.5 5.4"/><path d="M13.8 14.6c.8-.3 1.7-.5 2.7-.5 2.7 0 4.9 1.8 5.5 5.4"/>';
ICONS.phone='<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>';
ICONS.plus='<path d="M12 5v14M5 12h14"/>';
ICONS.enter='<path d="M10 7l5 5-5 5"/><path d="M15 12H3.5"/><path d="M14 4h5.5v16H14"/>';
ICONS.share='<circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="6" r="2.6"/><circle cx="18" cy="18" r="2.6"/><path d="M8.3 10.8l7.4-3.6M8.3 13.2l7.4 3.6"/>';
ICONS.del='<path d="M9 6h11v12H9l-6-6z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>';
ICONS.ok='<path d="M5 12.5l4.5 4.5L19 7.5"/>';
document.querySelectorAll('i.ic[data-ic]').forEach(el=>{ if(!el.querySelector('svg *')) el.dataset.done=''; }); fillIcons();

/* ---------- styles ---------- */
const css=document.createElement('style'); css.textContent=`
.coopbtn{margin-top:18px;background:linear-gradient(180deg,#5ee7ff,#2a9df4);box-shadow:0 8px 0 #1c5fa8,inset 0 3px 0 rgba(255,255,255,.45)}
.coopbtn .ic{width:34px;height:34px}
.credit{pointer-events:none}
@media (max-height:780px){ #titleShip{width:min(44vw,30vh,280px);height:min(44vw,30vh,280px)} .coopbtn{margin-top:10px;height:66px} }
#sCoop{gap:16px;padding:calc(env(safe-area-inset-top) + 14px) 16px 16px;justify-content:safe center;overflow-y:auto}
#sCoop .maphead{padding-right:0;justify-content:center}
@media (min-width:701px),(min-aspect-ratio:1/1){ #sCoop .maphead{position:relative;justify-content:center} #sCoop .maphead .btn{position:absolute;left:0} #sCoop .maphead .h1{flex:none;text-align:center} }
.cview{display:none;flex-direction:column;align-items:center;gap:18px;width:100%;max-width:720px}
.cview.on{display:flex}
.cchoices{display:flex;gap:22px;flex-wrap:wrap;justify-content:center}
.cbig{width:clamp(150px,36vw,250px);height:clamp(150px,36vw,230px);border-radius:36px;flex-direction:column;gap:12px;font-size:clamp(22px,4.6vw,32px);padding:0 10px}
.cbig .ic{width:clamp(54px,11vw,80px);height:clamp(54px,11vw,80px)}
.cbig.join{background:linear-gradient(180deg,#b8f28a,#2ec4b6);box-shadow:0 10px 0 #17806f,inset 0 3px 0 rgba(255,255,255,.45)}
.digits{display:flex;gap:12px}
.digits b{width:clamp(58px,14vw,92px);height:clamp(74px,17vw,112px);border-radius:22px;background:rgba(0,0,0,.35);border:3px solid rgba(255,255,255,.35);display:flex;align-items:center;justify-content:center;font-size:clamp(42px,10vw,72px);color:#ffe66d;text-shadow:0 4px 0 rgba(0,0,0,.4)}
.digits b.cur{border-color:#ffe66d;animation:sunpulse 1s infinite}
.pad{display:grid;grid-template-columns:repeat(3,clamp(70px,19vw,100px));gap:12px}
.pad .btn{height:clamp(64px,14vw,84px);min-width:0;padding:0;font-size:clamp(30px,7vw,44px);border-radius:24px}
.pad .btn .ic{width:36px;height:36px}
.slots{display:flex;gap:14px;flex-wrap:wrap;justify-content:center}
.slot{width:clamp(96px,20vw,140px);height:clamp(110px,23vw,160px);border-radius:28px;border:3px dashed rgba(255,255,255,.3);display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative}
.slot.full{border-style:solid;background:rgba(255,255,255,.1)}
.slot canvas{width:100%;height:78%}
.slot i{position:absolute;bottom:8px;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#1b1340;font-weight:700;font-style:normal;font-size:20px;border:3px solid #1b1340}
.cmsg{min-height:1.4em;font-size:clamp(18px,3.6vw,24px);color:#ffe66d;text-align:center}
.cmsg.err{color:#ff8fa3}
.cwait{font-size:clamp(20px,4vw,28px);opacity:.9;text-align:center}
.cwait::after{content:'';animation:dots 1.4s steps(4) infinite}
@keyframes dots{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}
.cping{font-size:14px;opacity:.55}
#coopPill{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom) + 12px);z-index:14;display:none;align-items:center;gap:10px;height:56px;padding:0 20px;border-radius:30px;background:var(--panel);border:2px solid var(--panel-b);color:#fff;font:inherit;font-size:22px}
#coopPill .ic{width:30px;height:30px}
#coopPill span.d{width:14px;height:14px;border-radius:50%;display:inline-block}
body.inroom:not(.playing) #coopPill{display:flex}
body.inroom #sCoop.on ~ #coopPill, body.inroom.hidepill #coopPill{display:none}
.coopWait{display:none;flex-direction:row;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px 16px}
.coopWait .btn{height:60px}
#rotHint{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 24px);transform:translateX(-50%);z-index:13;display:none;align-items:center;gap:12px;padding:10px 20px;border-radius:30px;background:var(--panel);border:2px solid var(--panel-b);font-size:20px;color:#fff;pointer-events:none}
#rotHint .ic{width:34px;height:34px;animation:spin 2.5s ease-in-out infinite}
body.playing.rotate #rotHint{display:flex}
body.coopGuest #doneCanvas,body.coopGuest #loseCanvas{height:min(20vh,150px)}
@media (max-height:760px){ .cview{gap:10px} .digits b{width:clamp(48px,11vh,80px);height:clamp(58px,13vh,96px);font-size:clamp(34px,8vh,60px)} .slot{width:clamp(80px,17vh,130px);height:clamp(90px,19vh,140px)} #sCoop .btn{height:62px} .pad .btn{height:clamp(50px,10vh,80px)} }

@media (max-height:500px) and (min-aspect-ratio:1/1){
  #sCoop{gap:8px}
  #sCoop .maphead{padding-right:0}
  .cview{gap:8px}
  .cchoices{gap:16px}
  .cbig{width:min(28vw,210px);height:min(44vh,160px);border-radius:28px;gap:6px;font-size:22px}
  .cbig .ic{width:44px;height:44px}
  #cvJoin.on{flex-direction:row;flex-wrap:wrap;justify-content:center;align-items:center;column-gap:30px;row-gap:6px}
  #cvJoin>p{flex-basis:100%;margin:0;font-size:20px}
  .digits{gap:8px}
  .digits b{width:min(13vh,60px);height:min(17vh,74px);font-size:min(12vh,52px);border-radius:16px}
  .pad{grid-template-columns:repeat(3,min(19vh,80px));gap:8px}
  .pad .btn{height:min(11.5vh,58px);font-size:26px;border-radius:16px}
  .pad{gap:6px}
  #cvJoin>p{font-size:17px}
}
@media (max-height:360px) and (min-aspect-ratio:1/1){
  #cvJoin>p{display:none}
  #sCoop .maphead{min-height:44px}
  #cvRoom.on{display:grid;grid-template-columns:auto auto;column-gap:28px;row-gap:6px;justify-content:center;align-items:center;justify-items:center}
  #cvRoom>p.sub{grid-column:1;grid-row:1;font-size:18px}
  #cCode{grid-column:1;grid-row:2}
  #cShare{grid-column:1;grid-row:3}
  #cvRoom .cLeave{grid-column:1;grid-row:4}
  #cSlots{grid-column:2;grid-row:1/3}
  #cPick,#cWait{grid-column:2;grid-row:3}
  #cPing{grid-column:2;grid-row:4}
  .slots{gap:8px;flex-wrap:nowrap}
  .slot{width:min(22vh,13vw);height:min(30vh,15vw);border-radius:20px}
  .slot i{width:26px;height:26px;font-size:15px;bottom:4px}
  .cwait{font-size:18px}
  #sCoop .btn{height:52px}
  #sCoop .cbig{height:min(44vh,160px)}
  .coopWait .btn{height:48px}
  #coopPill{height:46px;font-size:18px}
  #rotHint{font-size:16px;padding:6px 14px}
}
@media (max-height:640px) and (max-aspect-ratio:1/1){ .cview{gap:8px} .digits b{height:min(9vh,70px);width:min(8vh,60px);font-size:min(7vh,48px)} .pad{gap:8px} .pad .btn{height:min(8.5vh,64px)} #sCoop .btn{height:52px} .cwait{font-size:18px} }
@media (max-width:700px) and (max-aspect-ratio:1/1){ .slots{flex-wrap:nowrap;gap:8px} .slot{width:min(21vw,110px);height:min(26vw,130px)} }
#sCoop .cbig{height:clamp(130px,30vw,230px)}
@media (max-height:760px) and (max-aspect-ratio:1/1){ #sCoop .cbig{height:clamp(120px,32vw,200px)} }
@media (max-height:500px) and (min-aspect-ratio:1/1){ #sCoop .cbig{height:min(44vh,160px)} }
body.coopGuest .coopWait{display:flex}
body.coopGuest #sDone .navrow, body.coopGuest #sLose .navrow, body.coopGuest #sPause [data-map]{display:none}
`; document.head.appendChild(css);

/* ---------- screens ---------- */
const sc=document.createElement('section'); sc.className='screen'; sc.id='sCoop';
sc.innerHTML=`<div class="maphead"><button class="btn ghost" id="coopBack" aria-label="back"><i class="ic" data-ic="back"></i></button><h2 class="h1" data-t="coop"></h2></div>
<div class="cview" id="cvStart"><div class="cchoices">
  <button class="btn cbig" id="cMake"><i class="ic" data-ic="plus"></i><span data-t="mkRoom"></span></button>
  <button class="btn cbig join" id="cJoin"><i class="ic" data-ic="enter"></i><span data-t="joinRoom"></span></button></div></div>
<div class="cview" id="cvJoin"><p class="cwait" style="animation:none" data-t="typeCode"></p><div class="digits" id="cDigits"><b></b><b></b><b></b><b></b></div><div class="pad" id="cPad"></div></div>
<div class="cview" id="cvRoom"><p class="sub" style="margin:0" data-t="roomCode"></p><div class="digits" id="cCode"><b></b><b></b><b></b><b></b></div>
  <button class="btn ghost" id="cShare"><i class="ic" data-ic="share"></i><span data-t="share"></span></button>
  <div class="slots" id="cSlots"></div>
  <button class="btn" id="cPick"><i class="ic" data-ic="galaxy"></i><span data-t="pickPlanet"></span></button>
  <p class="cwait" id="cWait" data-t="waitHost"></p>
  <button class="btn ghost cLeave"><i class="ic" data-ic="home"></i><span data-t="leave"></span></button>
  <span class="cping" id="cPing"></span></div>
<p class="cmsg" id="cMsg"></p>`;
document.body.appendChild(sc);
const rot=document.createElement('div'); rot.id='rotHint'; rot.innerHTML='<i class="ic" data-ic="phone"></i><span data-t="rotate"></span>'; document.body.appendChild(rot);
const pill=document.createElement('button'); pill.id='coopPill'; pill.innerHTML='<i class="ic" data-ic="coop"></i><b></b><span class="dots"></span>'; document.body.appendChild(pill);
const pad=$('cPad'); ['1','2','3','4','5','6','7','8','9','del','0','ok'].forEach(k=>{ const b=document.createElement('button'); b.className='btn'+(k==='del'?' ghost':'')+(k==='ok'?' shopb':''); b.dataset.k=k; b.innerHTML=k.length>1?`<i class="ic" data-ic="${k}"></i>`:k; pad.appendChild(b); });
for(const id of ['sDone','sLose']){ const card=$(id).querySelector('.card'), w=document.createElement('div'); w.className='coopWait'; w.innerHTML='<p class="cwait" data-t="waitHost"></p><button class="btn ghost cLeave"><i class="ic" data-ic="home"></i><span data-t="leave"></span></button>'; card.appendChild(w); }
applyLang();

/* ---------- state ---------- */
const NET=window.NET={ ws:null, role:null, id:null, code:'', ev:[], roster:{}, rtt:0, loop:0, hostRtt:0, stats:{snaps:0,bytes:0} };
let typed='', lastSend=0, lastPing=0, pingAt=0, seq=0, seqT=new Map(), msgTimer=0, lastSnapAt=0;
const EN=new Map(), PK=new Map(), BU=new Map(), EB=new Map();
let lastB=new Set(), lastE=new Set(), nidN=1;
const nid=o=>o._n||(o._n=nidN++);
function msg(txt,err){ const el=$('cMsg'); el.textContent=txt||''; el.classList.toggle('err',!!err); clearTimeout(msgTimer); if(txt) msgTimer=setTimeout(()=>el.textContent='',4000); }
function view(v){ ['cvStart','cvJoin','cvRoom'].forEach(id=>$(id).classList.toggle('on',id===v)); }
function send(o){ const w=NET.ws; if(w&&w.readyState===1){ const s=typeof o==='string'?o:JSON.stringify(o); w.send(s); return s.length; } return 0; }
NET.send=send;
function myDesign(){ return {ship:S.ship, up:{heart:S.up.heart||0,rate:S.up.rate||0,shield:S.up.shield||0,magnet:S.up.magnet||0,power:S.up.power||0}}; }
function slotOf(id){ return id==='h'?0:+id; }

/* ---------- lobby ---------- */
function openCoop(){ leaveToMenu('coop',MENU_THEME); show('sCoop'); document.body.classList.remove('coopGuest'); refreshRoom(); msg(''); }
NET.open=openCoop;
function refreshRoom(){
  if(!NET.ws){ view(typed&&$('cvJoin').classList.contains('on')?'cvJoin':'cvStart'); return; }
  view('cvRoom');
  [...$('cCode').children].forEach((b,i)=>b.textContent=NET.code[i]||'');
  const host=NET.role==='host'; $('cPick').style.display=host?'':'none'; $('cWait').style.display=host?'none':'';
  const sl=$('cSlots'); sl.innerHTML='';
  for(let i=0;i<4;i++){ const id=i?String(i):'h', r=NET.roster[id], d=document.createElement('div'); d.className='slot'+(r?' full':'');
    if(r){ d.innerHTML='<canvas></canvas><i></i>'; const badge=d.querySelector('i'); badge.style.background=SLOT_COL[i]; badge.textContent=id===NET.id?'★':String(i+1); d._ship=r.ship; }
    sl.appendChild(d); }
  updatePill();
}
function drawLobby(time){
  if(!$('sCoop').classList.contains('on')) return;
  document.querySelectorAll('#cSlots .slot.full').forEach((d,i)=>{ const cv=d.querySelector('canvas'); if(!cv) return; const {c,w,h}=fitCanvas(cv); c.clearRect(0,0,w,h);
    drawShip(c,w/2,h*.5+Math.sin(time*2+i)*h*.04,Math.min(w,h)*.33,d._ship||S.ship,time,{tilt:Math.sin(time*1.3+i)*.12}); });
  if(NET.ws) $('cPing').textContent=NET.rtt?`📶 ${Math.round(NET.role==='host'?NET.rtt:(NET.rtt+NET.hostRtt)/2)} ms`:'';
}
function updatePill(){ document.body.classList.toggle('inroom',!!NET.ws); pill.querySelector('b').textContent=NET.code;
  pill.querySelector('.dots').innerHTML=Object.keys(NET.roster).map(id=>`<span class="d" style="background:${SLOT_COL[slotOf(id)]}"></span>`).join(' '); }
pill.addEventListener('click',()=>{ sfx.click(); openCoop(); });
$('coopBtn').addEventListener('click',()=>{ audio(); sfx.click(); typed=''; openCoop(); });
$('coopBack').addEventListener('click',()=>{ sfx.click(); if($('cvJoin').classList.contains('on')&&!NET.ws){ typed=''; view('cvStart'); return; } if(NET.role==='guest') NET.leave(); goHome(); });
$('cMake').addEventListener('click',()=>{ sfx.click(); connect('host'); });
$('cJoin').addEventListener('click',()=>{ sfx.click(); typed=''; showTyped(); view('cvJoin'); });
function showTyped(){ [...$('cDigits').children].forEach((b,i)=>{ b.textContent=typed[i]||''; b.classList.toggle('cur',i===typed.length); }); }
pad.addEventListener('click',e=>{ const b=e.target.closest('.btn'); if(!b) return; audio(); const k=b.dataset.k;
  if(k==='del'){ typed=typed.slice(0,-1); sfx.click(); } else if(k==='ok'){ if(typed.length===4) connect('guest',typed); else tone(200,.15,'square',.08,-60); }
  else if(typed.length<4){ typed+=k; tone(500+typed.length*90,.08,'sine',.08); if(typed.length===4) setTimeout(()=>connect('guest',typed),250); }
  showTyped(); });
$('cShare').addEventListener('click',async()=>{ sfx.click(); const url=location.origin+location.pathname+'#oda='+NET.code;
  try{ if(navigator.share){ await navigator.share({title:'Lazer 2',text:t('roomCode')+': '+NET.code,url}); return; } }catch(e){ if(e&&e.name==='AbortError') return; }
  try{ await navigator.clipboard.writeText(url); msg(t('copied')); }catch(e){ msg(url); } });
$('cPick').addEventListener('click',()=>{ sfx.click(); openGalaxy(); });
document.querySelectorAll('.cLeave').forEach(b=>b.addEventListener('click',()=>{ sfx.click(); NET.leave(); goHome(); }));

/* ---------- connection ---------- */
function connect(role,code,tries=0){
  if(NET.ws) try{ NET.ws.onclose=null; NET.ws.close(); }catch(e){}
  if(role==='host') code=String(1000+Math.floor(Math.random()*9000));
  msg('…'); let ws;
  try{ ws=new WebSocket(`${SERVER}/coop/ws?code=${code}&role=${role}`); }catch(e){ msg(t('errNet'),true); return; }
  let ok=false;
  ws.onmessage=e=>{ const d=e.data; if(d==='P'){ NET.rtt=NET.rtt? NET.rtt*.7+(performance.now()-pingAt)*.3 : performance.now()-pingAt; pingAt=0; return; }
    let m; try{ m=JSON.parse(d); }catch(_){ return; }
    if(m.t==='err'){ ok=true; ws.onclose=null; if(m.e==='taken'&&tries<6) return connect(role,code,tries+1); msg(t(m.e==='nohost'?'errNohost':m.e==='full'?'errFull':'errNet'),true); typed=''; showTyped(); return; }
    if(m.t==='hi'){ ok=true; NET.ws=ws; NET.role=role; NET.id=m.id; NET.code=code; NET.roster={}; G.coop=true; G.guest=role==='guest'; msg('');
      if(role==='host'){ NET.roster.h=myDesign(); } else send({t:'hello',...myDesign()});
      sfx.yay(); refreshRoom(); history.replaceState(null,'',location.pathname+location.search); return; }
    if(NET.role==='host') onHost(m); else onGuest(m); };
  ws.onclose=()=>{ if(!ok){ msg(t('errNet'),true); return; } if(NET.ws!==ws) return; dropped(NET.role==='guest'); };
  ws.onerror=()=>{};
}
function dropped(showMsg){
  const wasGuest=G.guest; NET.ws=null; NET.role=null; NET.roster={}; G.coop=false; G.guest=false; mates=[]; document.body.classList.remove('coopGuest'); updatePill();
  if(wasGuest){ if(G.mode==='play'||G.mode==='done'||G.mode==='lose'||G.mode==='coop'){ openCoop(); } if(showMsg) msg(t('hostLeft'),true); }
  else if($('sCoop').classList.contains('on')) refreshRoom();
}
NET.leave=()=>{ const w=NET.ws; NET.ws=null; if(w) try{ w.onclose=null; w.close(); }catch(e){} dropped(false); };

/* ---------- host side ---------- */
function makeMate(id){
  const r=NET.roster[id], up=(r&&r.up)||{}, mh=5+(up.heart||0), slot=slotOf(id);
  const x=W*SPAWN_X[slot], y=P? P.y : H*.7;
  return { id, design:r&&r.ship, x, y, tx:x, ty:y, vx:0, vy:0, r:P?P.r:clamp(U*8.5,34,58), hearts:mh, maxH:mh, inv:2, triple:0, shield:[0,5,8,12][up.shield||0], tilt:0, dead:false,
    jx:0, jv:0, magnet:0, mega:0, megaT:0, megaB:0, drones:0, droneT:0, dr:null, fireT:0, down:false, reviveT:0, rateLv:up.rate||0, powLv:up.power||0, magLv:up.magnet||0, fireHeld:false, q:0 };
}
function rosterMsg(){ const r={}; for(const k in NET.roster) r[k]={ship:NET.roster[k].ship}; return {t:'roster',r}; }
function goMsg(){ return {t:'go',ep:G.ep,ab:phase==='warn'||phase==='boss'?1:0,en:G.endless?1:0,st:G.stage||0,sc:G.score||0,w:W,h:H}; }
function onHost(m){
  if(m.t==='join'){ return; }
  if(m.t==='leave'){ delete NET.roster[m.id]; mates=mates.filter(s=>s.id!==m.id); send(rosterMsg()); refreshRoom(); if(G.mode==='play') praise(t('friendLeft'),'#ff9ad5'); return; }
  const f=m.f, d=m.m; if(!f||!d) return;
  if(d.t==='hello'){ NET.roster[f]={ship:d.ship,up:d.up||{}}; send(rosterMsg()); refreshRoom(); sfx.yay();
    if(G.mode==='play'&&P){ mates=mates.filter(s=>s.id!==f); mates.push(makeMate(f)); send('@'+f+'|'+JSON.stringify(goMsg())); praise(t('friendJoined'),'#9ef01a'); }
    return; }
  const s=mates.find(s=>s.id===f); if(!s) return;
  if(d.t==='i'){ if(typeof d.x==='number'&&typeof d.y==='number'){ s.tx=clamp(d.x,0,W); s.ty=clamp(d.y,0,H); } s.tilt=+d.tl||0; s.fireHeld=!!d.f; s.q=d.q|0; if(typeof d.r==='number') NET.rttOf=d.r; }
  else if(d.t==='bomb'){ if(!s.down&&G.mode==='play'){ doBomb(s); cheer('pBomb','#ff9f1c',null); } }
  else if(d.t==='pw'){ if(d.d) s.drones=pdur(14,s); if(d.tr) s.triple=pdur(14,s); }
}
function hostSnap(){
  const ev=NET.ev; NET.ev=[];
  const cb=new Set(); for(const b of bullets){ if(!b._n){ nid(b); ev.push(['b',b._n,r1(b.x),r1(b.y),r1(b.vx),r1(b.vy),b.col,b.kind,b.own||'h']); } cb.add(b._n); }
  for(const n of lastB) if(!cb.has(n)) ev.push(['k',n]); lastB=cb;
  const ce=new Set(); for(const b of ebul){ if(!b._n){ nid(b); ev.push(['e',b._n,r1(b.x),r1(b.y),r1(b.vx),r1(b.vy),r1(b.r),b.kind]); } ce.add(b._n); }
  for(const n of lastE) if(!ce.has(n)) ev.push(['K',n]); lastE=ce;
  return { t:'s', ph:phase, k:kills, tg:EP.target, sl:r2(G.slow||0), fl:r2(G.flash||0), sc:G.score||0, pa:G.paused?1:0, hr:Math.round(NET.rtt),
    sh:allShips().map(s=>[s.id,r1(s.x),r1(s.y),r2(s.tilt||0),s.hearts,s.maxH,s.inv>0?1:0,r1(s.shield),r1(s.triple),r1(s.mega),r1(s.drones),r1(s.magnet),s.down?1:0,r2(s.reviveT||0),r2(s.jx||0),s.q||0]),
    en:enemies.map(e=>[nid(e),e.kind,r1(e.x),r1(e.y),r1(e.r),e.col,r2(e.seed),e.flash>0?1:0,r2(e.jx||0),r1(e.vy),e.hp]),
    bo:boss?[nid(boss),boss.type,boss.hue||0,r1(boss.x),r1(boss.y),r1(boss.r),boss.hp,boss.max,boss.flash>0?1:0,r2(boss.mouth||0),r2(boss.jx||0),boss.enter?1:0]:0,
    pk:pickups.map(p=>[nid(p),p.kind,r1(p.x),r1(p.y)]), ev };
}
NET.shareCoins=v=>{ if(!G.guest) NET.ev.push(['c',v]); };
NET.flush=()=>{ if(NET.role==='host'&&G.mode==='play') NET.stats.bytes+=send(hostSnap()); };

/* ---------- guest side ---------- */
function resetWorld(){ EN.clear(); PK.clear(); BU.clear(); EB.clear(); enemies=[]; pickups=[]; bullets=[]; ebul=[]; boss=null; }
function onGuest(m){
  if(m.t==='roster'){ const had=Object.keys(NET.roster).length; NET.roster=m.r||{}; refreshRoom(); if(G.mode==='play'&&Object.keys(NET.roster).length<had) praise(t('friendLeft'),'#ff9ad5'); return; }
  if(m.t==='end'){ dropped(true); return; }
  if(m.t==='go'){ G.world={w:m.w,h:m.h}; G.stage=m.st; G.score=m.sc; resize();
    startEpisode(m.ep,!!m.ab,!!m.en); return; }
  if(m.t==='stop'){ if(G.mode==='play'||G.mode==='done'||G.mode==='lose'){ openCoop(); } return; }
  if(m.t==='s'&&G.mode==='play') applySnap(m);
}
function applySnap(m){
  NET.stats.snaps++; lastSnapAt=performance.now(); NET.hostRtt=m.hr||0;
  for(const e of m.ev||[]) guestEvent(e);
  if(G.mode!=='play') return;
  const prevPh=phase; phase=m.ph; kills=m.k; EP.target=m.tg; G.slow=m.sl; G.flash=Math.max(G.flash||0,m.fl); G.score=m.sc;
  if(prevPh!==phase){ if(phase==='fight'){ hideBanner(); }
    else if((phase==='warn'||phase==='boss')&&prevPh!=='warn'&&prevPh!=='boss'){ banner('warn',t('boss'),bossName(G.ep)); sfx.alarm(); musicMode='boss'; setTimeout(()=>{ if(phase==='boss') hideBanner(); },2600); }
    else if(phase==='boss'&&prevPh==='warn'){ setTimeout(()=>{ if(phase==='boss') hideBanner(); },1500); }
    else if(phase==='done'){ hideBanner(); } }
  if(m.pa&&!G.hostPaused){ G.hostPaused=true; banner('intro',t('paused'),''); } else if(!m.pa&&G.hostPaused){ G.hostPaused=false; hideBanner(); }
  // ships
  const seen=new Set();
  for(const r of m.sh){ const [id,x,y,tl,hearts,maxH,inv,shield,triple,mega,drones,magnet,down,revT,jx,q]=r;
    if(id===NET.id){ // my own ship: the host decides hearts and powers, I decide where it is
      if(q&&seqT.has(q)){ const lt=performance.now()-seqT.get(q); NET.loop=NET.loop? NET.loop*.8+lt*.2 : lt; for(const k of seqT.keys()) if(k<=q) seqT.delete(k); }
      if(hearts<P.hearts&&!down){ shake=.35; sfx.hurt(); poke(P,6); if(navigator.vibrate) try{navigator.vibrate(120);}catch(e){} }
      else if(shield<=0&&P.shield>0.3&&inv&&hearts===P.hearts){ sfx.boing(); }
      if(hearts>P.hearts&&!P.down&&!down) sfx.heart();
      if(down&&!P.down){ sfx.boom(); } if(!down&&P.down){ sfx.yay(); }
      P.hearts=hearts; P.maxH=maxH; P.inv=inv?Math.max(P.inv,.25):0; P.shield=shield; P.triple=triple; P.mega=mega; P.drones=drones; P.magnet=magnet; P.down=!!down; P.reviveT=revT;
      continue; }
    seen.add(id); let s=mates.find(o=>o.id===id);
    if(!s){ s={id,x,y,vx:0,vy:0,r:P.r,jx:0,jv:0,dead:false,dr:null}; mates.push(s); }
    const ro=NET.roster[id]; s.design=ro&&ro.ship;
    s.tx=x; s.ty=y; s.tilt=tl; s.hearts=hearts; s.maxH=maxH; s.inv=inv?.25:0; s.shield=shield; s.triple=triple; s.mega=mega; s.drones=drones; s.magnet=magnet; s.down=!!down; s.reviveT=revT; s.jx=jx; }
  mates=mates.filter(s=>seen.has(s.id));
  // monsters
  const ne=[]; for(const r of m.en){ const [n,kind,x,y,rad,col,seed,fl,jx,vy,hp]=r; let e=EN.get(n);
    if(!e){ e={kind,x,y,r:rad,col,seed,spin:rnd(-2,2),t:0,flash:0,jx:0,jv:0,hp,vy,baseX:x,amp:0,freq:1,fire:9}; EN.set(n,e); }
    e.sx=x; e.sy=y; e.vy=vy; e.r=rad; e.jx=jx; e.hp=hp; if(fl) e.flash=.18; ne.push(e); }
  for(const [n,e] of EN) if(!ne.includes(e)) EN.delete(n);
  enemies=ne;
  if(m.bo){ const [n,type,hue,x,y,rad,hp,max,fl,mouth,jx,enter]=m.bo;
    if(!boss||boss._n!==n){ boss={_n:n,type,hue,x,y,r:rad,hp,max,t:0,flash:0,mouth:0,jx:0,jv:0,enter:!!enter,atk:9,pat:0,queue:[]}; }
    if(fl&&!(boss.flash>0)&&performance.now()-(NET.bhT||0)>90){ NET.bhT=performance.now(); sfx.bossHit(); }
    boss.sx=x; boss.sy=y; boss.r=rad; boss.hp=hp; boss.max=max; boss.mouth=mouth; boss.jx=jx; boss.enter=!!enter; if(fl) boss.flash=.12; }
  else boss=null;
  const np=[]; for(const r of m.pk){ const [n,kind,x,y]=r; let p=PK.get(n); if(!p){ p={kind,x,y,t:0}; PK.set(n,p); } p.sx=x; p.sy=y; np.push(p); }
  for(const [n,p] of PK) if(!np.includes(p)) PK.delete(n);
  pickups=np;
}
function guestEvent(e){
  const k=e[0];
  if(k==='b'){ const [,n,x,y,vx,vy,col,kind,own]=e; if(own===NET.id) return; const b={x,y,vx,vy,col,kind,spin:rnd(0,6),own}; BU.set(n,b); bullets.push(b); }
  else if(k==='k'){ const b=BU.get(e[1]); if(b){ BU.delete(e[1]); const i=bullets.indexOf(b); if(i>=0) bullets.splice(i,1); } }
  else if(k==='e'){ const [,n,x,y,vx,vy,r,kind]=e; const b={x,y,vx,vy,r,kind,rot:0}; EB.set(n,b); ebul.push(b); }
  else if(k==='K'){ const b=EB.get(e[1]); if(b){ EB.delete(e[1]); const i=ebul.indexOf(b); if(i>=0) ebul.splice(i,1); } }
  else if(k==='x'){ const [,x,y,col,n,sp]=e; explode(x,y,col,n,sp); if(n>=40) sfx.boom(); else if(n>=18) sfx.pop(); }
  else if(k==='p'){ const [,key,col,to]=e; if(to==='*'||to===NET.id){ const v=T[S.lang][key]; praise(Array.isArray(v)?pick(v):t(key),col); } }
  else if(k==='c'){ addCoins(e[1]); sfx.coin(); }
  else if(k==='wave'){ G.ep=e[1]; G.stage=e[2]; EP=Object.assign({},EPS[G.ep]); setTheme(EP.theme); banner('intro',`${t('wave')} ${G.stage+1}`,epName(G.ep)); sfx.intro(); musicMode='calm'; resetWorld(); }
  else if(k==='end'){ const won=!!e[1]; setTimeout(()=>{ if(G.mode==='play'&&G.guest) endEpisode(won); },0); }
}
NET.guestBomb=()=>send({t:'bomb'});
NET.guestUpdate=function(dt){
  phaseT+=dt; G.time+=dt; G.flash=Math.max(0,(G.flash||0)-dt*2.5); G.slow=Math.max(0,(G.slow||0)-dt);
  const edt=dt*(G.slow>0?.45:1), k=Math.min(1,dt*16);
  movePlayer(dt); shipTick(P,dt,inp.fire&&!P.down);
  for(const s of mates){ s.x+=(s.tx-s.x)*k; s.y+=(s.ty-s.y)*k; s.inv=Math.max(0,s.inv-dt);
    s.dr= s.drones>0? [{x:s.x-s.r*1.7,y:s.y+s.r*.45},{x:s.x+s.r*1.7,y:s.y+s.r*.45}] : null; }
  for(let i=bullets.length-1;i>=0;i--){ const b=bullets[i]; b.x+=b.vx*dt; b.y+=b.vy*dt;
    if(b.y<-40||b.x<-40||b.x>W+40){ bullets.splice(i,1); continue; }
    if(b.own===NET.id){ // my own shots vanish on what they hit right away (the host counts the damage)
      let hit=false; for(const e of enemies){ if(Math.hypot(e.x-b.x,e.y-b.y)<e.r+U*1.5){ hit=true; e.flash=.18; poke(e,4.5); break; } }
      if(!hit&&boss&&boss.y>-boss.r*.3){ const dx=(b.x-boss.x)/(boss.r*.95), dy=(b.y-boss.y)/(boss.r*.8); if(dx*dx+dy*dy<1){ hit=true; explode(b.x,b.y,'#fff36b',4,.6); } }
      if(hit) bullets.splice(i,1); } }
  for(const e of enemies){ e.t+=edt; e.flash=Math.max(0,e.flash-dt); if(e.sy!==undefined){ e.sy+=e.vy*edt; e.x+=(e.sx-e.x)*k; e.y+=(e.sy-e.y)*k; } }
  if(boss){ boss.t+=edt; boss.flash=Math.max(0,boss.flash-dt); if(boss.sx!==undefined){ boss.x+=(boss.sx-boss.x)*k; boss.y+=(boss.sy-boss.y)*k; } }
  for(let i=ebul.length-1;i>=0;i--){ const b=ebul[i]; b.x+=b.vx*edt; b.y+=b.vy*edt; b.rot=(b.rot||0)+edt*3; if(b.y>H+30||b.y<-80||b.x<-30||b.x>W+30) ebul.splice(i,1); }
  for(const p of pickups){ p.t+=dt; if(p.sx!==undefined){ p.x+=(p.sx-p.x)*k; p.y+=(p.sy-p.y)*k; } }
  for(let i=parts.length-1;i>=0;i--){ const p=parts[i]; p.life-=dt; if(p.life<=0){ parts.splice(i,1); continue; }
    if(p.ring){ p.r+=p.vr*dt; continue; } p.x+=(p.vx||0)*dt; p.y+=(p.vy||0)*dt; if(!p.txt){ p.vx*=.96; p.vy=p.vy*.96+(p.goo?260*dt:0); } }
  shake=Math.max(0,shake-dt);
};

/* ---------- game hooks ---------- */
const _start=startEpisode;
startEpisode=function(i,atBoss,endless){
  if(G.coop&&!G.guest){ G.world={w:innerWidth,h:innerHeight}; resize(); }
  if(G.guest){ resetWorld(); document.body.classList.add('coopGuest'); }
  _start(i,atBoss,endless);
  if(!G.coop) return;
  P.id=NET.id||'h'; P.x=W*SPAWN_X[slotOf(P.id)];
  if(G.guest){ EP=Object.assign({},EPS[i]); setTheme(EP.theme); send({t:'pw',d:P.drones>0?1:0,tr:P.triple>0?1:0}); seqT.clear(); }
  else { mates=Object.keys(NET.roster).filter(k=>k!=='h').map(makeMate); lastB=new Set(); lastE=new Set(); NET.ev=[]; send(goMsg());
    if(mates.length) setTimeout(()=>{ if(G.mode==='play') praise(t('reviveHint'),'#7cf5ff'); },2600); }
};
const _wave=nextWave;
nextWave=function(){ _wave(); if(G.coop&&!G.guest){ lastB=new Set(); lastE=new Set(); NET.ev.push(['wave',G.ep,G.stage]); } };
const _end=endEpisode;
endEpisode=function(won){ if(G.coop&&!G.guest&&G.mode==='play'){ NET.ev.push(['end',won?1:0]); NET.flush(); } _end(won); };
const _leave=leaveToMenu;
leaveToMenu=function(mode,theme){
  const wasGame=G.mode==='play'||G.mode==='done'||G.mode==='lose';
  if(G.coop&&!G.guest&&wasGame) send({t:'stop'});
  mates=[]; if(G.guest) document.body.classList.remove('coopGuest');
  const hadWorld=!!G.world; G.world=null; G.hostPaused=false;
  _leave(mode,theme); if(hadWorld) resize();
};
const _back=backToMap;
backToMap=function(){ if(G.guest) openCoop(); else _back(); };

/* ---------- every frame ---------- */
NET.tick=function(now){
  drawLobby(now/1000);
  document.body.classList.toggle('rotate',!!(G.world&&document.body.classList.contains('touch')&&((innerWidth<innerHeight)!==(W<H))&&Math.min(innerWidth/W,innerHeight/H)<.75));
  if(!NET.ws) return;
  if(now-lastPing>1000&&!pingAt){ lastPing=now; pingAt=now; send('p'); } else if(pingAt&&now-pingAt>5000) pingAt=0;
  if(now-lastSend<SEND_MS) return; lastSend=now;
  if(NET.role==='host'){ if(G.mode==='play') NET.stats.bytes+=send(hostSnap()); }
  else if(G.mode==='play'&&P){ seq++; seqT.set(seq,now); if(seqT.size>90) seqT.delete(seqT.keys().next().value);
    send({t:'i',q:seq,x:r1(P.x),y:r1(P.y),tl:r2(P.tilt||0),f:(inp.fire&&!P.down&&!G.paused)?1:0}); }
};

/* a shared link (…#oda=1234) opens the room straight away */
const hm=location.hash.match(/oda=(\d{4})/);
if(hm){ typed=hm[1]; setTimeout(()=>{ openCoop(); showTyped(); view('cvJoin'); connect('guest',hm[1]); },300); }
})();
