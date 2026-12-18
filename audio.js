/* NEW EARTH original procedural audio system. No external audio assets or tracking. */
(function(){
 'use strict';
 const KEY='ne-audio-settings-v1';
 const defaults={music:true,sfx:true,musicVolume:0.22,sfxVolume:0.68};
 let settings={...defaults};
 try{settings={...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(_){}
 let ctx=null,master=null,musicGain=null,sfxGain=null,ready=false,musicNodes=[];
 function save(){try{localStorage.setItem(KEY,JSON.stringify(settings))}catch(_){}}
 function ensure(){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
  if(!ctx){ctx=new AC();master=ctx.createGain();musicGain=ctx.createGain();sfxGain=ctx.createGain();musicGain.gain.value=settings.musicVolume;sfxGain.gain.value=settings.sfxVolume;musicGain.connect(master);sfxGain.connect(master);master.connect(ctx.destination);master.gain.value=1;}
  if(ctx.state==='suspended')ctx.resume();
  ready=true;return true;
 }
 function startMusic(){
  if(!ensure()||!settings.music||musicNodes.length)return;
  const now=ctx.currentTime;
  [110,164.81,220,329.63].forEach((freq,i)=>{
   const o=ctx.createOscillator(),g=ctx.createGain(),lfo=ctx.createOscillator(),lg=ctx.createGain();
   o.type=i===3?'sine':'triangle';o.frequency.value=freq;g.gain.value=[.11,.075,.05,.018][i];
   lfo.frequency.value=.035+i*.009;lg.gain.value=2.2+i*.5;lfo.connect(lg);lg.connect(o.detune);
   o.connect(g);g.connect(musicGain);o.start(now);lfo.start(now);musicNodes.push(o,lfo);
  });
 }
 function stopMusic(){
  if(!ctx||!musicNodes.length)return;
  const nodes=musicNodes.splice(0);nodes.forEach(n=>{try{n.stop(ctx.currentTime+.12)}catch(_){}});
 }
 function env(g,t,d,a=.025,r=.18){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,a),t+.035);g.gain.setTargetAtTime(.0001,t+d,r);}
 function tone(freq,start,dur,opt={}){
  if(!ensure()||!settings.sfx)return;
  const g=ctx.createGain();g.connect(sfxGain);env(g,start,dur,opt.level||.18,opt.release||.12);
  const type=opt.type||'sawtooth';
  [1,2,3,4].forEach((h,i)=>{const o=ctx.createOscillator(),hg=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq*h,start);if(opt.vibrato){o.frequency.setValueAtTime(freq*h,start);const l=ctx.createOscillator(),lg=ctx.createGain();l.frequency.value=5.1;lg.gain.value=opt.vibrato*h;l.connect(lg);lg.connect(o.frequency);l.start(start);l.stop(start+dur+.2)}hg.gain.value=[1,.42,.18,.07][i];o.connect(hg);hg.connect(g);o.start(start);o.stop(start+dur+.35)});
 }
 function brass(freq,start,dur,level=.14){
  const g=ctx.createGain();g.connect(sfxGain);env(g,start,dur,level,.22);
  [1,2,3,4,5].forEach((h,i)=>{const o=ctx.createOscillator(),hg=ctx.createGain();o.type='sawtooth';o.frequency.setValueAtTime(freq*h,start);o.detune.value=(i%2?3:-2);hg.gain.value=[1,.52,.27,.12,.045][i];o.connect(hg);hg.connect(g);o.start(start);o.stop(start+dur+.4)});
 }
 function trumpet(){
  if(!ensure()||!settings.sfx)return;
  const t=ctx.currentTime+.06;
  // A short, original heraldic brass call: rising fifth, held tonic, resolving flourish.
  [[587.33,.00,.30],[783.99,.34,.34],[880,.73,.28],[1174.66,1.08,.72],[987.77,1.86,.24],[1174.66,2.14,.55]].forEach(n=>brass(n[0],t+n[1],n[2],.16));
 }
 function drum(start,freq=68,level=.32){
  const o=ctx.createOscillator(),g=ctx.createGain(),filter=ctx.createBiquadFilter();o.type='sine';o.frequency.setValueAtTime(freq*1.7,start);o.frequency.exponentialRampToValueAtTime(freq,start+.22);filter.type='lowpass';filter.frequency.value=180;o.connect(filter);filter.connect(g);g.connect(sfxGain);g.gain.setValueAtTime(level,start);g.gain.exponentialRampToValueAtTime(.0001,start+.72);o.start(start);o.stop(start+.75);
 }
 function shimmer(start,dur,level=.07){
  const n=Math.floor(ctx.sampleRate*dur),buf=ctx.createBuffer(1,n,ctx.sampleRate),data=buf.getChannelData(0);for(let i=0;i<n;i++)data[i]=(Math.random()*2-1)*(1-i/n);
  const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=buf;f.type='highpass';f.frequency.value=3600;g.gain.setValueAtTime(.0001,start);g.gain.linearRampToValueAtTime(level,start+.12);g.gain.exponentialRampToValueAtTime(.0001,start+dur);src.connect(f);f.connect(g);g.connect(sfxGain);src.start(start);src.stop(start+dur);
 }
 function heritage(){
  if(!ensure()||!settings.sfx)return;
  const t=ctx.currentTime+.08;
  // Cinematic restoration ceremony: low ceremonial impacts, sustained brass, rising harmonic glow.
  drum(t,48,.42);drum(t+1.05,58,.32);drum(t+2.35,72,.25);
  const chords=[[130.81,164.81,196],[146.83,185,220],[164.81,207.65,246.94]];
  chords.forEach((ch,i)=>ch.forEach((f,j)=>brass(f,t+i*1.65,2.15,.055+j*.012)));
  [[523.25,1.45,.65],[659.25,2.05,.65],[783.99,2.7,.8],[1046.5,3.55,1.65],[1318.5,4.0,1.4],[1567.98,4.5,1.1]].forEach(n=>brass(n[0],t+n[1],n[2],.09));
  shimmer(t+3.45,3.2,.085);
  // Gentle final resonance.
  [523.25,659.25,783.99,1046.5].forEach((f,i)=>tone(f,t+5.0+i*.035,1.5,{type:'sine',level:.045,release:.42}));
 }
 function mount(){
  if(document.getElementById('neAudioDock'))return;
  const dock=document.createElement('div');dock.id='neAudioDock';
  dock.innerHTML='<button id="neAudioToggle" type="button" aria-label="音频设置" title="音频设置">♫ <span>AUDIO</span></button><div id="neAudioPanel" hidden><div class="ne-audio-head"><b>NEW EARTH · AUDIO</b><button id="neAudioClose" type="button" aria-label="关闭">×</button></div><label><span>交互音效</span><input id="neSfxOn" type="checkbox"></label><label><span>音效音量</span><input id="neSfxVol" type="range" min="0" max="100"></label><label><span>背景音乐</span><input id="neMusicOn" type="checkbox"></label><label><span>音乐音量</span><input id="neMusicVol" type="range" min="0" max="100"></label><div class="ne-audio-tests"><button id="neTestTrumpet" type="button">试听 PK 胜利号角</button><button id="neTestHeritage" type="button">试听遗迹收录仪式</button></div><small>声音仅在你主动开启后播放。设置保存在本设备。</small></div>';
  const style=document.createElement('style');style.textContent='#neAudioDock{position:fixed;right:22px;bottom:22px;z-index:10000;font:11px var(--sans,Arial);color:#eaf8fb}#neAudioToggle{border:1px solid rgba(115,227,223,.55);background:rgba(5,22,35,.94);color:#aaf6f0;padding:10px 14px;border-radius:5px;box-shadow:0 0 24px #35c9d522;backdrop-filter:blur(12px)}#neAudioToggle span{font:9px monospace;letter-spacing:.15em;margin-left:5px}#neAudioPanel{position:absolute;right:0;bottom:48px;width:min(310px,calc(100vw - 32px));padding:15px;background:rgba(5,20,33,.97);border:1px solid rgba(115,227,223,.42);border-radius:7px;box-shadow:0 16px 55px #0009;backdrop-filter:blur(18px)}#neAudioPanel[hidden]{display:none}#neAudioPanel .ne-audio-head{display:flex;justify-content:space-between;align-items:center;color:#8cebe6;font:10px monospace;letter-spacing:.1em;margin-bottom:12px}#neAudioPanel button{cursor:pointer}#neAudioClose{background:none;border:0;color:#d9f4f4;font-size:20px}#neAudioPanel label{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:12px 0;color:#c5d9df}#neAudioPanel input[type=range]{width:115px;accent-color:#70dcd8}#neAudioPanel input[type=checkbox]{accent-color:#70dcd8}#neAudioPanel .ne-audio-tests{display:grid;gap:7px;margin:14px 0}#neAudioPanel .ne-audio-tests button{padding:9px;background:rgba(91,196,204,.1);border:1px solid rgba(115,227,223,.28);color:#c9f8f5;border-radius:4px;text-align:left;font-size:10px}#neAudioPanel small{color:#7899a8;line-height:1.6;display:block}';
  document.head.appendChild(style);document.body.appendChild(dock);
  const $=id=>document.getElementById(id),panel=$('neAudioPanel');
  $('neSfxOn').checked=settings.sfx;$('neMusicOn').checked=settings.music;$('neSfxVol').value=Math.round(settings.sfxVolume*100);$('neMusicVol').value=Math.round(settings.musicVolume*100);
  $('neAudioToggle').onclick=()=>{panel.hidden=!panel.hidden;if(!panel.hidden){ensure();if(settings.music)startMusic()}};
  $('neAudioClose').onclick=()=>panel.hidden=true;
  $('neSfxOn').onchange=e=>{settings.sfx=e.target.checked;save();if(settings.sfx)ensure()};
  $('neMusicOn').onchange=e=>{settings.music=e.target.checked;save();if(settings.music)startMusic();else stopMusic()};
  $('neSfxVol').oninput=e=>{settings.sfxVolume=Number(e.target.value)/100;if(sfxGain)sfxGain.gain.value=settings.sfxVolume;save()};
  $('neMusicVol').oninput=e=>{settings.musicVolume=Number(e.target.value)/100;if(musicGain)musicGain.gain.value=settings.musicVolume;save()};
  $('neTestTrumpet').onclick=()=>{settings.sfx=true;$('neSfxOn').checked=true;save();trumpet()};
  $('neTestHeritage').onclick=()=>{settings.sfx=true;$('neSfxOn').checked=true;save();heritage()};
 }
 const api={playPkVictory:trumpet,playHeritage:heritage,startMusic,stopMusic,playClick:()=>{if(!ensure()||!settings.sfx)return;const t=ctx.currentTime+.01;tone(880,t,.07,{type:'sine',level:.08})},settings:()=>({...settings})};
 window.NEAudio=api;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
