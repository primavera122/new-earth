(function(){
 'use strict';
 const instances=new Map();
 const B=()=>window.BABYLON;
 const V=(x,y,z)=>new (B().Vector3)(x,y,z);
 const C=(hex)=>B().Color3.FromHexString(hex);
 const palette={
  '冰川白':'#b9d7d5','深海蓝':'#4b819b','古文明金':'#c9a96c',
  '生态绿':'#79aa87','星云紫':'#9584bb','赤陶色':'#b9785f'
 };
 function noiseTexture(scene,name){
  const tex=new B().DynamicTexture(name,{width:128,height:128},scene,false);
  const ctx=tex.getContext(),img=ctx.createImageData(128,128);
  let seed=9173;for(let i=0;i<img.data.length;i+=4){seed=(seed*16807)%2147483647;const n=105+(seed%90);img.data[i]=n;img.data[i+1]=n;img.data[i+2]=n;img.data[i+3]=255}
  ctx.putImageData(img,0,0);tex.update(false);tex.uScale=3;tex.vScale=3;return tex;
 }
 function material(scene,name,hex,metallic,roughness,opts={}){
  const m=new B().PBRMaterial(name,scene);m.albedoColor=C(hex);m.metallic=metallic;m.roughness=roughness;
  if(opts.alpha!==undefined){m.alpha=opts.alpha;m.transparencyMode=B().PBRMaterial.PBRMATERIAL_ALPHABLEND;m.backFaceCulling=false}
  if(opts.emissive){m.emissiveColor=C(opts.emissive)}
  if(opts.bump){m.bumpTexture=noiseTexture(scene,name+'_grain');m.bumpTexture.level=.22}
  if(opts.fresnel){m.clearCoat.isEnabled=true;m.clearCoat.intensity=.65;m.clearCoat.roughness=.12}
  return m;
 }
 function mount(canvas,design){
  const bab=B();if(!bab?.Engine||!canvas)return false;
  dispose(canvas.id);
  const engine=new bab.Engine(canvas,true,{preserveDrawingBuffer:false,stencil:true,antialias:true},true);
  const scene=new bab.Scene(engine);scene.clearColor=new bab.Color4(.012,.035,.06,1);
  const camera=new bab.ArcRotateCamera('architecture-camera',-Math.PI/2,Math.PI/2.55,15,bab.Vector3.Zero(),scene);
  camera.lowerRadiusLimit=5;camera.upperRadiusLimit=42;camera.wheelDeltaPercentage=.012;camera.panningSensibility=0;camera.attachControl(canvas,true);
  camera.inertia=.82;camera.pinchDeltaPercentage=.008;
  const hemi=new bab.HemisphericLight('architecture-hemi',V(0,1,0),scene);hemi.intensity=.85;
  const key=new bab.DirectionalLight('architecture-key',V(-.6,-1,-.5),scene);key.position=V(8,14,10);key.intensity=1.25;
  const rim=new bab.PointLight('architecture-rim',V(-8,4,-7),scene);rim.diffuse=C('#39cde0');rim.intensity=42;
  const glow=new bab.GlowLayer('architecture-glow',scene,{blurKernelSize:32});glow.intensity=.48;
  const mats={
   stone:material(scene,'white-stone','#d6e0df',0,.82,{bump:true}),
   gold:material(scene,'ancient-gold','#c6a15b',.82,.32,{bump:true}),
   metal:material(scene,'brushed-metal','#607b8b',.88,.28,{bump:true}),
   glass:material(scene,'architectural-glass','#73c9dc',.12,.12,{alpha:.38,fresnel:true}),
   green:material(scene,'living-green','#4d966e',.05,.9,{bump:true}),
   energy:material(scene,'energy-core','#5eeaff',.2,.18,{emissive:'#39dff5'}),
   terracotta:material(scene,'terracotta','#b9785f',.05,.86,{bump:true})
  };
  const all=[];
  const add=(mesh,mat)=>{mesh.material=mat;all.push(mesh);return mesh};
  const box=(n,w,h,d,x,y,z,mat)=>{const m=bab.MeshBuilder.CreateBox(n,{width:w,height:h,depth:d},scene);m.position=V(x,y,z);return add(m,mat)};
  const cyl=(n,top,bottom,h,x,y,z,mat,tes=32)=>{const m=bab.MeshBuilder.CreateCylinder(n,{diameterTop:top,diameterBottom:bottom,height:h,tessellation:tes},scene);m.position=V(x,y,z);return add(m,mat)};
  const sphere=(n,x,y,z,sx,sy,sz,mat)=>{const m=bab.MeshBuilder.CreateSphere(n,{diameter:1,segments:24},scene);m.position=V(x,y,z);m.scaling=V(sx,sy,sz);return add(m,mat)};
  const torus=(n,r,t,x,y,z,mat)=>{const m=bab.MeshBuilder.CreateTorus(n,{diameter:r*2,thickness:t,tessellation:72},scene);m.position=V(x,y,z);return add(m,mat)};
  const cone=(n,r,h,x,y,z,mat)=>cyl(n,0,r*2,h,x,y,z,mat,4);
  function base(size){cyl('foundation',size*1.45,size*1.45,.38,0,.19,0,mats.metal);cyl('upper-plinth',size*1.22,size*1.22,.18,0,.47,0,mats.gold);torus('foundation-ring',size*.72,.045,0,.58,0,mats.energy)}
  function floorBands(count,width,depth,height){
   const n=Math.min(24,Math.max(1,count));for(let i=1;i<=n;i++){const y=.65+i*(height/n);box('floor-band-'+i,width*1.025,.035,depth*1.025,0,y,0,mats.gold)}
  }
  function addWindows(count,width,height,depth){
   const rows=Math.min(18,count),cols=6;for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const y=.85+(r+.5)*(height/rows),x=(c-(cols-1)/2)*(width/(cols+1));box('window-'+r+'-'+c,.075,.19,.018,x,y,depth/2+.012,mats.glass)}
  }
  function buildTemplate(d){
   const floors=Math.max(1,Math.min(100,Number(d.floors)||12));
   const scaleMap={'巨型地标':1.5,'大型':1,'中型':.78,'小型':.58};const scale=scaleMap[d.scale]||1;
   const h=Math.max(2.4,Math.min(14,floors*.22))*scale;
   const w=2.1*scale,dep=1.7*scale;
   base(1.7*scale);
   const roofMat=d.color==='赤陶色'?mats.terracotta:mats.stone;
   switch(d.template_type||'spire_ark'){
    case 'dome_temple':
     box('temple-podium',w*2,.35,dep*1.8,0,.72,0,mats.stone);
     for(let i=0;i<8;i++){const a=i*Math.PI/4;const p=cyl('temple-column',.13,.16,h*.48,Math.cos(a)*w*.78,h*.48+0.9,Math.sin(a)*dep*.72,mats.gold,16)}
     cyl('temple-cella',w*1.2,w*1.2,h*.46,0,h*.24+.85,0,mats.stone);
     const dome=sphere('temple-dome',0,h*.82+.9,0,w*1.18,h*.75,dep*1.18,roofMat);dome.scaling.y*=.72;
     cone('temple-finial',.22,.85,0,h*1.55+.7,0,mats.gold);break;
    case 'eco_megastructure':
     for(let i=0;i<Math.min(8,Math.max(3,Math.ceil(floors/3)));i++){const y=.9+i*(h/Math.min(8,Math.max(3,Math.ceil(floors/3))));const factor=1+(i%2)*.2;box('eco-terrace-'+i,w*2.3*factor,.42,dep*2.1*factor,0,y,0,i%2?mats.stone:mats.green);box('eco-glass-core-'+i,w*1.15,.65,dep*1.05,0,y+.5,0,mats.glass);for(let k=0;k<5;k++)sphere('eco-canopy-'+i+'-'+k,-w*.9+k*w*.45,y+.55,dep*.72,.25,.14,.25,mats.green)}
     break;
    case 'twin_towers':
     for(const x of [-w*.65,w*.65]){box('twin-tower',w*.78,h,dep*.8,x,h/2+.65,0,mats.glass);floorBands(Math.min(floors,18),w*.78,dep*.8,h);cone('twin-crown',w*.5,.75,x,h+.95,0,mats.gold)}
     box('skybridge',w*1.5,.3,dep*.9,0,h*.58+.65,0,mats.metal);break;
    case 'eastern_palace':
     box('palace-courtyard',w*2.4,.35,dep*2.1,0,.72,0,mats.stone);
     for(let i=0;i<3;i++){const y=.95+i*h/4,ww=w*(1.7-i*.32),dd=dep*(1.5-i*.25);box('palace-hall-'+i,ww,.75,dd,0,y,0,mats.terracotta);const roof=cone('palace-roof-'+i,ww*.78,.52,0,y+.55,0,roofMat);roof.scaling.z=dd/ww;roof.rotation.y=Math.PI/4}
     for(let i=0;i<6;i++)box('palace-pillar-'+i,.11,h*.48,.11,-w+i*w*.4,h*.24+.85,dep*.68,mats.gold);break;
    case 'orbital_citadel':
     sphere('orbital-core',0,h*.55+.8,0,w*.75,h*.75,dep*.75,mats.glass);
     torus('orbital-ring',w*2.2,.18,0,h*.55+.8,0,mats.gold);
     const ring2=torus('orbital-ring-2',w*1.6,.1,0,h*.55+.8,0,mats.energy);ring2.rotation.x=Math.PI/2.6;
     for(let i=0;i<6;i++){const a=i*Math.PI/3;box('orbital-module-'+i,.65,.7,.75,Math.cos(a)*w*1.3,h*.55+.8,Math.sin(a)*w*1.3,mats.metal)}break;
    case 'spire_ark':
    default:
     box('spire-lower',w*1.4,h*.55,dep*1.25,0,h*.275+.65,0,mats.stone);
     box('spire-glass-core',w*.82,h*.86,dep*.78,0,h*.43+.85,0,mats.glass);
     for(let i=0;i<Math.min(20,floors);i++){const y=.95+(i+.5)*(h*.86/Math.min(20,floors));box('spire-floor-'+i,w*.95,.045,dep*.9,0,y,0,mats.gold)}
     cone('spire-crown',w*.55,1.6,0,h+.95,0,mats.gold);
     for(let i=0;i<4;i++){const a=i*Math.PI/2;box('spire-wing-'+i,.42,h*.34,.42,Math.cos(a)*w*.95,h*.2+.8,Math.sin(a)*dep*.95,mats.metal)}
   }
   floorBands(Math.min(floors,16),w*1.2,dep*1.2,h);
   addWindows(Math.min(floors,18),w*.8,h*.8,dep*.8);
   torus('energy-halo',w*1.55,.045,0,.78,0,mats.energy);
   return h;
  }
  function buildFreeParts(parts){
   const types={sphere:(n)=>bab.MeshBuilder.CreateSphere(n,{diameter:1,segments:24},scene),capsule:(n)=>bab.MeshBuilder.CreateCapsule(n,{height:1.5,radius:.5,tessellation:20},scene),cone:(n)=>bab.MeshBuilder.CreateCylinder(n,{diameterTop:0,diameterBottom:1,height:1.2,tessellation:24},scene),torus:(n)=>bab.MeshBuilder.CreateTorus(n,{diameter:1,thickness:.12,tessellation:48},scene),box:(n)=>bab.MeshBuilder.CreateBox(n,{size:1},scene),cylinder:(n)=>bab.MeshBuilder.CreateCylinder(n,{diameter:1,height:1,tessellation:24},scene)};
   (parts||[]).slice(0,30).forEach((p,i)=>{const m=(types[p.type]||types.sphere)('custom-part-'+i);m.position=V(Number(p.x)||0,Number(p.y)||1,Number(p.z)||0);m.rotation=V(Number(p.rx)||0,Number(p.ry)||0,Number(p.rz)||0);m.scaling=V(Math.max(.1,Math.min(5,Number(p.sx)||1)),Math.max(.1,Math.min(5,Number(p.sy)||1)),Math.max(.1,Math.min(5,Number(p.sz)||1)));const mat=p.material==='gold'?mats.gold:p.material==='metal'?mats.metal:p.material==='glass'?mats.glass:p.material==='green'?mats.green:p.material==='energy'?mats.energy:mats.stone;add(m,mat)});
  }
  function rebuild(d){
   all.splice(0).forEach(m=>m.dispose(false,false));
   const design=d||{};const h=buildTemplate(design);buildFreeParts(design.components);
   camera.target=V(0,h*.48+.5,0);camera.radius=Math.max(7,Math.min(30,h*1.65));
  }
  const state={canvas,engine,scene,camera,renderFn:()=>scene.render(),resize:()=>engine.resize()};
  instances.set(canvas.id,state);rebuild(design||{});
  engine.runRenderLoop(state.renderFn);window.addEventListener('resize',state.resize);
  return true;
 }
 function update(id,design){
  const s=instances.get(id);if(!s)return false;
  const bab=B(),scene=s.scene;
  const d=design||{};
  const floors=Math.max(1,Math.min(100,Number(d.floors)||12));
  // Rebuild only meshes; keep the Engine, Scene, camera and controls alive.
  scene.meshes.slice().forEach(m=>m.dispose(false,false));
  const w=1.8,h=Math.max(2.4,Math.min(14,floors*.22))*({'巨型地标':1.5,'大型':1,'中型':.78,'小型':.58}[d.scale]||1);
  const matByName={stone:scene.getMaterialByName('white-stone'),gold:scene.getMaterialByName('ancient-gold'),metal:scene.getMaterialByName('brushed-metal'),glass:scene.getMaterialByName('architectural-glass'),green:scene.getMaterialByName('living-green'),energy:scene.getMaterialByName('energy-core'),terracotta:scene.getMaterialByName('terracotta')};
  // Recreate using the same public builder via a clean scene replacement.
  const canvas=s.canvas;dispose(id);mount(canvas,d);return true;
 }
 function dispose(id){
  const s=instances.get(id);if(!s)return;
  window.removeEventListener('resize',s.resize);
  s.engine.stopRenderLoop(s.renderFn);s.scene.dispose();s.engine.dispose();instances.delete(id);
 }
 window.NEArchitecture3D={mount,update,dispose,has:id=>instances.has(id)};
})();