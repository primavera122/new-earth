(() => {
 const $=id=>document.getElementById(id),root=$('intro'),screen=$('screen'),sub=$('filmSubs'),skip=$('filmSkip'),start=$('filmStart'),next=$('filmNext'),end=$('filmEnd');
 const offsets=[0];
 for(const scene of window.story||[]) offsets.push(offsets.at(-1)+scene.d);
 const localTime=()=>audio.currentTime-offsets[act];
 const audio=new Audio(),key='ne.inheritance.v1.complete';
 let introAudioContext=null;
 try{
  introAudioContext=new (window.AudioContext||window.webkitAudioContext)();
  const introSource=introAudioContext.createMediaElementSource(audio);
  const introGain=introAudioContext.createGain();
  introGain.gain.value=2.2;
  introSource.connect(introGain);introGain.connect(introAudioContext.destination);
 }catch(e){console.warn('Intro audio gain unavailable; using native playback.',e)}
 const boot=performance.now();let act=0,active=true,played=false,waiting=false,full=-1,current=-1,pending=0,lock=0,frame=0,last=0,failed=false,replaying=false,wasPlaying=false,entered=false,preloaded=false,cut=false;
 try{if(localStorage.getItem(key))skip.classList.add('ready')}catch{}
 function resize(){
  const ratio=Math.min(devicePixelRatio,1800/screen.clientWidth,1450/screen.clientHeight);
  screen.width=Math.round(screen.clientWidth*ratio);screen.height=Math.round(screen.clientHeight*ratio);
 }
 addEventListener('resize',()=>{if(active)resize()});
 if(!window.story||!window.makeFilm){start.textContent='载入中断 · 重新加载';return}
 const visual=window.makeFilm(screen);
 function prompt(label){start.textContent=label;start.hidden=false;start.classList.add('ready')}
 function error(){failed=true;audio.pause();prompt('载入中断 · 点此重试');skip.classList.add('ready')}
 function play(){
  if(!active||waiting||entered)return;
  if(introAudioContext?.state==='suspended')introAudioContext.resume().catch(()=>{});
  const id=act;
  start.hidden=true;
  audio.play().then(()=>{if(id===act&&active){played=true;start.hidden=true}}).catch(e=>{
   if(id!==act||!active||e.name==='AbortError')return;
   if(e.name==='NotAllowedError'){start.hidden=false}else error()
  })
 }
 function load(i){
  clearTimeout(pending);clearTimeout(timer);audio.pause();act=i;full=current=-1;played=waiting=failed=preloaded=false;
  end.hidden=next.hidden=sub.hidden=true;
  visual.load(i,error);
  audio.src='./film/inheritance.mp3';audio.load();
  if(i)audio.currentTime=offsets[i];
  play();
 }
 audio.onerror=()=>{if(active&&audio.getAttribute('src'))error()};
 let timer;
 audio.onwaiting=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(active&&!waiting&&audio.readyState<3)error()},8500)};
 audio.onplaying=()=>{clearTimeout(timer);start.hidden=true};
 function finish(){
  clearTimeout(pending);audio.pause();waiting=true;
  sub.hidden=true;
  {
   if(!cut)try{localStorage.setItem(key,'1')}catch{}
   end.hidden=false;skip.hidden=true;next.hidden=true;
  }
 }
 audio.onended=finish;
 function advance(){
  if(entered||!end.hidden)return;
  if(failed){load(act);return}
  if(!played){play();return}
  if(waiting)return;
  const cue=story[act].c[current];
  if(!cue||full!==current&&localTime()<cue[1]-.12)return;
  cut=true;
  if(current+1<story[act].c.length){
    audio.currentTime=offsets[act]+story[act].c[current+1][0];full=-1;play();
  }else if(act<7)audio.currentTime=offsets[act+1];
  else {audio.currentTime=offsets[8]-.35;play()}
 }
 function tap(){
  const now=performance.now();if(now<lock||!active)return;
  if(!played||failed){advance();lock=now+350;return}
  if(pending){clearTimeout(pending);pending=0;full=current;lock=now+350;return}
  if(!waiting&&current>=0&&localTime()<story[act].c[current][1]&&full!==current){pending=setTimeout(()=>{pending=0},310);return}
  const at=current;
  pending=setTimeout(()=>{pending=0;if(at===current)advance()},310)
 }
 root.addEventListener('click',e=>{if(!e.target.closest('button'))tap()});
 start.onclick=()=>{if(failed)load(act);else play()};
 next.onclick=()=>{lock=performance.now()+400;advance()};
 document.addEventListener('keydown',e=>{
  if(!active||e.repeat||!['Enter',' '].includes(e.key)||e.target.closest?.('button'))return;
  e.preventDefault();if(!end.hidden)return;
  if(played&&!waiting&&current>=0&&localTime()<story[act].c[current][1]&&full!==current)full=current;else advance()
 });
 document.addEventListener('visibilitychange',()=>{
  if(!active)return;
  if(document.hidden){wasPlaying=!audio.paused;audio.pause()}else if(wasPlaying){wasPlaying=false;play()}
 });
 function tick(now){
  if(!active)return;
  frame=requestAnimationFrame(tick);
  if(now-last<(innerWidth<750?30:14))return;last=now;
  const index=waiting?7:played?Math.min(7,offsets.findLastIndex(o=>o<=audio.currentTime)):act;
  if(index!==act){
   clearTimeout(pending);pending=0;act=index;current=full=-1;preloaded=false;visual.load(act,error);
  }
  const s=story[act],t=waiting?s.d:played?localTime():Math.min(2.98,(now-boot)/1000);
  if(!preloaded&&t>s.d-4&&act<7){visual.warm(act+1);preloaded=true}
  try{visual.draw(act,t,now/1000,s)}catch(e){console.error(e);cancelAnimationFrame(frame);error();start.onclick=()=>location.reload();return}
  if(waiting)return;
  const j=s.c.findLastIndex(c=>c[0]<=t);
  current=j;const cue=s.c[j];
  sub.hidden=!played||!cue||t>cue[1]+.55;
  if(!sub.hidden){
   const f=full===j?1:Math.max(.055,Math.min(1,(t-cue[0])/(cue[1]-cue[0]) *1.08));
   const words=cue[3].split(' ');
   sub.children[0].textContent=cue[2].slice(0,Math.ceil(f*cue[2].length));
   sub.children[1].textContent=words.slice(0,Math.ceil(f*words.length)).join(' ');
   sub.children[2].textContent=act===3&&j===2?'当前测试阶段仅预警':'';
  }
 }
 async function leave(page){
  if(entered)return;
  entered=true;active=false;cancelAnimationFrame(frame);clearTimeout(pending);clearTimeout(timer);audio.pause();audio.removeAttribute('src');audio.load();
  visual?.dispose();skip.hidden=false;skip.textContent='正在连接…';
  try{
   if(replaying){root.classList.add('hidden');$('app').classList.remove('hidden');window.neAudio?.enter();render(page)}
   else await enterAfterPrologue(page)
  }finally{
   entered=false;skip.textContent=root.classList.contains('hidden')?'跳过序章　SKIP':'连接失败 · 重试';
  }
 }
 window.inheritance={leave,get finished(){return !end.hidden},replay(){
   if(active)return;replaying=true;active=true;cut=false;skip.hidden=false;
   root.classList.remove('hidden');$('app').classList.add('hidden');window.neAudio?.suspend();
   resize();load(0);frame=requestAnimationFrame(tick)
 }};
 resize();load(0);frame=requestAnimationFrame(tick)
})();