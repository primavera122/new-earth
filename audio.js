/* NEW EARTH SFX SYSTEM — short, non-musical interface effects; no external dependencies. */
(function(){
 'use strict';
 const KEY='ne-audio-settings-v2';
 const defaults={sfx:true,sfxVolume:.62,ambience:false,ambienceVolume:.12};
 let settings={...defaults};
 try{settings={...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(_){}
 let ctx=null,master=null,sfxBus=null,ambBus=null,noiseBuffer=null,ambienceNodes=[],ambienceSource=null;
 let lastInputAt=0;
 function save(){try{localStorage.setItem(KEY,JSON.stringify(settings))}catch(_){}}
 function ensure(){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
  if(!ctx){
   ctx=new AC();master=ctx.createGain();sfxBus=ctx.createGain();ambBus=ctx.createGain();
   sfxBus.gain.value=settings.sfxVolume;ambBus.gain.value=settings.ambience?settings.ambienceVolume:0;
   sfxBus.connect(master);ambBus.connect(master);master.connect(ctx.destination);
   const b=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),d=b.getChannelData(0);
   let seed=173;for(let i=0;i<d.length;i++){seed=(seed*16807)%2147483647;d[i]=(seed/1073741823.5)-1;}
   noiseBuffer=b;
  }
  if(ctx.state==='suspended')ctx.resume();
  return true;
 }
 function env(g,t,peak,attack,decay,end){
  g.gain.setValueAtTime(.0001,t);
  g.gain.linearRampToValueAtTime(peak,t+attack);
  g.gain.exponentialRampToValueAtTime(.0001,t+decay);
  if(end)g.gain.setValueAtTime(.0001,t+end);
 }
 function noiseBurst({at=0,dur=.18,low=500,high=3500,peak=.08,attack=.006,decay=dur,pan=0,filter='bandpass'}={}){
  if(!ensure()||!settings.sfx)return;
  const t=ctx.currentTime+at,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),p=ctx.createStereoPanner();
  src.buffer=noiseBuffer;f.type=filter;f.frequency.setValueAtTime(low,t);f.frequency.exponentialRampToValueAtTime(Math.max(low,high),t+dur*.8);f.Q.value=filter==='bandpass'?0.8:0.45;
  p.pan.value=pan;env(g,t,peak,attack,decay);
  src.connect(f);f.connect(g);g.connect(p);p.connect(sfxBus);src.start(t);src.stop(t+dur+.03);
 }
 function osc({at=0,dur=.12,freq=300,to=null,type='sine',peak=.05,attack=.005,decay=dur,pan=0,detune=0}={}){
  if(!ensure()||!settings.sfx)return;
  const t=ctx.currentTime+at,o=ctx.createOscillator(),g=ctx.createGain(),p=ctx.createStereoPanner();
  o.type=type;o.frequency.setValueAtTime(Math.max(20,freq),t);if(to)o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur);
  o.detune.value=detune;p.pan.value=pan;env(g,t,peak,attack,decay);
  o.connect(g);g.connect(p);p.connect(sfxBus);o.start(t);o.stop(t+dur+.04);
 }
 function playClick(kind='soft'){
  if(!ensure()||!settings.sfx)return;
  const t=ctx.currentTime;
  const cfg=kind==='deep'?{low:220,high:950,peak:.075,dur:.105,freq:175}:{low:420,high:1750,peak:.065,dur:.085,freq:245};
  noiseBurst({dur:cfg.dur,low:cfg.low,high:cfg.high,peak:cfg.peak,decay:cfg.dur*.72,attack:.002,filter:'lowpass'});
  osc({dur:.075,freq:cfg.freq,to:cfg.freq*.78,type:'sine',peak:.075,decay:.055});
  if(kind==='tactile')noiseBurst({at:.026,dur:.045,low:1200,high:2300,peak:.018,decay:.035,attack:.001});
 }
 function playTransfer(){
  if(!ensure()||!settings.sfx)return;
  noiseBurst({dur:.42,low:420,high:4200,peak:.055,attack:.055,decay:.38,pan:-.22});
  osc({dur:.36,freq:180,to:520,type:'sine',peak:.035,attack:.05,decay:.34,pan:.18});
 }
 function playInput(){
  if(!ensure()||!settings.sfx)return;
  const t=ctx.currentTime;
  noiseBurst({dur:.045,low:1300,high:3100,peak:.022,attack:.001,decay:.035,filter:'highpass'});
  noiseBurst({at:.052,dur:.038,low:1450,high:2800,peak:.014,attack:.001,decay:.03,filter:'highpass'});
 }
 function playCharge(){
  if(!ensure()||!settings.sfx)return;
  noiseBurst({dur:.68,low:180,high:1450,peak:.075,attack:.12,decay:.62,filter:'lowpass'});
  osc({dur:.62,freq:68,to:148,type:'sawtooth',peak:.035,attack:.14,decay:.58});
  osc({at:.48,dur:.20,freq:105,to:58,type:'sine',peak:.11,attack:.003,decay:.18});
 }
 function playReveal(){
  if(!ensure()||!settings.sfx)return;
  noiseBurst({dur:.72,low:700,high:5200,peak:.065,attack:.13,decay:.68,pan:.08});
  osc({at:.22,dur:.44,freq:620,to:1040,type:'sine',peak:.025,attack:.1,decay:.4,pan:-.12});
  osc({at:.31,dur:.55,freq:1240,to:1860,type:'sine',peak:.012,attack:.16,decay:.5,pan:.14});
 }
 function playWarp(){
  if(!ensure()||!settings.sfx)return;
  noiseBurst({dur:.82,low:260,high:5600,peak:.085,attack:.035,decay:.78,pan:-.65});
  noiseBurst({at:.08,dur:.70,low:380,high:3300,peak:.055,attack:.08,decay:.66,pan:.65});
  osc({dur:.72,freq:480,to:72,type:'sine',peak:.055,attack:.02,decay:.68});
 }
 function playInfo(){
  if(!ensure()||!settings.sfx)return;
  osc({dur:.105,freq:740,to:680,type:'sine',peak:.042,attack:.003,decay:.10});
  noiseBurst({at:.025,dur:.055,low:1800,high:3400,peak:.012,attack:.002,decay:.05,filter:'highpass'});
 }
 function startAmbience(){
  if(!ensure()||!settings.ambience||ambienceSource)return;
  ambBus.gain.cancelScheduledValues(ctx.currentTime);ambBus.gain.setTargetAtTime(settings.ambienceVolume,ctx.currentTime,.08);
  const src=ctx.createBufferSource(),lp=ctx.createBiquadFilter(),g=ctx.createGain();
  src.buffer=noiseBuffer;src.loop=true;lp.type='lowpass';lp.frequency.value=260;lp.Q.value=.4;
  g.gain.setValueAtTime(.0001,ctx.currentTime);g.gain.linearRampToValueAtTime(settings.ambienceVolume,ctx.currentTime+1.8);
  src.connect(lp);lp.connect(g);g.connect(ambBus);src.start();ambienceSource=src;ambienceNodes=[lp,g];
  oscAmbient();
 }
 function oscAmbient(){
  if(!ctx||!ambienceSource)return;
  [54,81.4].forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=f;g.gain.value=i?.009:.014;o.connect(g);g.connect(ambBus);o.start();ambienceNodes.push(o,g)});
 }
 function stopAmbience(){
  if(!ctx||!ambienceSource)return;
  const now=ctx.currentTime;ambBus.gain.cancelScheduledValues(now);ambBus.gain.setValueAtTime(ambBus.gain.value,now);ambBus.gain.linearRampToValueAtTime(0,now+.35);
  const src=ambienceSource,nodes=ambienceNodes.slice();ambienceSource=null;ambienceNodes=[];
  setTimeout(()=>{try{src.stop()}catch(_){};nodes.forEach(n=>{if(n.stop)try{n.stop()}catch(_){}});},420);
 }
 function classifyClick(target){
  if(target.closest('#neAudioDock'))return null;
  const el=target.closest('button,a,[role="button"],.heritage-card,.site-card,[data-heritage-id],[data-site-id]');
  if(!el)return null;
  const text=((el.innerText||el.getAttribute('aria-label')||el.title||'')+' '+(el.dataset.page||'')+' '+(el.dataset.neGroup||'')).toLowerCase();
  if(el.matches('[data-page],[data-ne-group],.navbtn,.sidebar button')||/世界主界面|学习中心|排行榜|社区|世界建筑大典|返回首页|导航/.test(text))return 'transfer';
  if(/定位|坐标|地球|时空|跳转|传送/.test(text))return 'warp';
  if(/搜索|查询|输入|筛选/.test(text))return 'info';
  if(/升级|建造|修复|启动|充能|购买|复刻|确认建造/.test(text))return 'charge';
  if(el.matches('.heritage-card,.site-card,[data-heritage-id],[data-site-id]')||/遗迹档案|建筑档案|查看详情|展开档案/.test(text))return 'reveal';
  if(/提示|通知|消息|详情/.test(text))return 'info';
  return 'click';
 }
 document.addEventListener('click',function(e){
  const kind=classifyClick(e.target);if(!kind)return;
  if(kind==='transfer')playTransfer();
  else if(kind==='warp')playWarp();
  else if(kind==='info')playInfo();
  else if(kind==='charge')playCharge();
  else if(kind==='reveal')playReveal();
  else playClick('soft');
 },true);
 document.addEventListener('input',function(e){
  const el=e.target;if(!el||el.closest('#neAudioDock'))return;
  if(!(el.matches('input[type="search"],input[placeholder*="搜索"],input[placeholder*="Search"],input[placeholder*="查询"],textarea[placeholder*="搜索"]')))return;
  const now=Date.now();if(now-lastInputAt<115)return;lastInputAt=now;playInput();
 },true);
 function mount(){
  if(document.getElementById('neAudioDock'))return;
  const dock=document.createElement('div');dock.id='neAudioDock';
  dock.innerHTML='<button id="neAudioToggle" type="button" aria-label="音频设置" title="音频设置">♫ <span>AUDIO</span></button><div id="neAudioPanel" hidden><div class="ne-audio-head"><b>NEW EARTH · AUDIO</b><button id="neAudioClose" type="button" aria-label="关闭">×</button></div><label><span>交互音效</span><input id="neSfxOn" type="checkbox"></label><label><span>音效音量</span><input id="neSfxVol" type="range" min="0" max="100"></label><label><span>太空环境氛围</span><input id="neAmbOn" type="checkbox"></label><label><span>环境音量</span><input id="neAmbVol" type="range" min="0" max="100"></label><div class="ne-audio-tests"><button id="neTestClick" type="button">试听 · 低沉点击</button><button id="neTestTransfer" type="button">试听 · 传输波</button><button id="neTestCharge" type="button">试听 · 充能启动</button><button id="neTestReveal" type="button">试听 · 全息显现</button><button id="neTestWarp" type="button">试听 · 时空穿梭</button></div><small>音效首次播放需点击页面激活。设置保存在本设备；音效加载或播放失败不会影响游戏功能。</small></div>';
  const style=document.createElement('style');style.textContent='#neAudioDock{position:fixed;right:22px;bottom:22px;z-index:10000;font:11px var(--sans,Arial);color:#eaf8fb}#neAudioToggle{border:1px solid rgba(115,227,223,.55);background:rgba(5,22,35,.94);color:#aaf6f0;padding:10px 14px;border-radius:5px;box-shadow:0 0 24px #35c9d522;backdrop-filter:blur(12px)}#neAudioToggle span{font:9px monospace;letter-spacing:.15em;margin-left:5px}#neAudioPanel{position:absolute;right:0;bottom:48px;width:min(310px,calc(100vw - 32px));padding:15px;background:rgba(5,20,33,.97);border:1px solid rgba(115,227,223,.42);border-radius:7px;box-shadow:0 16px 55px #0009;backdrop-filter:blur(18px)}#neAudioPanel[hidden]{display:none}#neAudioPanel .ne-audio-head{display:flex;justify-content:space-between;align-items:center;color:#8cebe6;font:10px monospace;letter-spacing:.1em;margin-bottom:12px}#neAudioPanel button{cursor:pointer}#neAudioClose{background:none;border:0;color:#d9f4f4;font-size:20px}#neAudioPanel label{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:12px 0;color:#c5d9df}#neAudioPanel input[type=range]{width:115px;accent-color:#70dcd8}#neAudioPanel input[type=checkbox]{accent-color:#70dcd8}#neAudioPanel .ne-audio-tests{display:grid;gap:7px;margin:14px 0}#neAudioPanel .ne-audio-tests button{padding:9px;background:rgba(91,196,204,.1);border:1px solid rgba(115,227,223,.28);color:#c9f8f5;border-radius:4px;text-align:left;font-size:10px}#neAudioPanel small{color:#7899a8;line-height:1.6;display:block}';
  document.head.appendChild(style);document.body.appendChild(dock);
  const $=id=>document.getElementById(id),panel=$('neAudioPanel');
  $('neSfxOn').checked=settings.sfx;$('neAmbOn').checked=settings.ambience;$('neSfxVol').value=Math.round(settings.sfxVolume*100);$('neAmbVol').value=Math.round(settings.ambienceVolume*100);
  $('neAudioToggle').onclick=()=>{panel.hidden=!panel.hidden;if(!panel.hidden)ensure()};
  $('neAudioClose').onclick=()=>panel.hidden=true;
  $('neSfxOn').onchange=e=>{settings.sfx=e.target.checked;save();if(settings.sfx)ensure()};
  $('neAmbOn').onchange=e=>{settings.ambience=e.target.checked;save();if(settings.ambience)startAmbience();else stopAmbience()};
  $('neSfxVol').oninput=e=>{settings.sfxVolume=Number(e.target.value)/100;if(sfxBus)sfxBus.gain.value=settings.sfxVolume;save()};
  $('neAmbVol').oninput=e=>{settings.ambienceVolume=Number(e.target.value)/100;if(ambienceSource){ambBus.gain.cancelScheduledValues(ctx.currentTime);ambBus.gain.setTargetAtTime(settings.ambienceVolume,ctx.currentTime,.08)}save()};
  $('neTestClick').onclick=()=>playClick('deep');$('neTestTransfer').onclick=playTransfer;$('neTestCharge').onclick=playCharge;$('neTestReveal').onclick=playReveal;$('neTestWarp').onclick=playWarp;
 }
 const api={playClick:()=>playClick('soft'),playTransfer,playInput,playCharge,playReveal,playWarp,playInfo,playPkVictory:playInfo,playHeritage:playReveal,startMusic:()=>{},stopMusic:stopAmbience,settings:()=>({...settings})};
 window.NEAudio=api;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
