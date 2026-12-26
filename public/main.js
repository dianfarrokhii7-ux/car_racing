import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
window.addEventListener('error',e=>{console.error('[APEX] runtime error',e.error||e.message);const t=document.querySelector('#toast');if(t){t.textContent='خطای موتور بازی؛ صفحه را تازه‌سازی کن.';t.classList.add('show')}});
window.addEventListener('unhandledrejection',e=>{console.error('[APEX] async error',e.reason)});
const lerp = (a,b,t) => a+(b-a)*t;
const cars = [
  {name:'VORTEX GT-R',class:'CLASS S / HYPER',desc:'مهندسی‌شده برای سلطه بر پیچ‌ها و مسیرهای سریع.',hp:820,top:96,accel:88,handling:91,brake:86,grip:90,body:0xdaa63d,shape:0,price:'FREE'},
  {name:'NOVA RSX',class:'CLASS A / SPORT',desc:'شتاب انفجاری با تعادل دقیق؛ انتخاب راننده‌های جسور.',hp:690,top:89,accel:95,handling:84,brake:82,grip:86,body:0x26a6c4,shape:1,price:'FREE'},
  {name:'FALCON XR',class:'CLASS S / TRACK',desc:'آیرودینامیک مسابقه‌ای و پایداری بی‌رحمانه در سرعت بالا.',hp:760,top:93,accel:82,handling:96,brake:94,grip:97,body:0xd64b4b,shape:2,price:'FREE'},
  {name:'TITAN X',class:'CLASS B / MUSCLE',desc:'قدرت خام، صدای سنگین و دریفت‌های تماشایی.',hp:910,top:86,accel:91,handling:72,brake:78,grip:80,body:0x8b77c9,shape:3,price:'FREE'},
  {name:'SPECTRE E',class:'CLASS A / ELECTRIC',desc:'شتاب الکتریکی، سکوت مرگبار و نورپردازی آینده‌نگر.',hp:740,top:91,accel:99,handling:88,brake:90,grip:89,body:0x53b783,shape:4,price:'FREE'}
];
const maps = [
  {name:'NEON HARBOR',fa:'بندر نئون',theme:0x142a37,road:0x252c34,sky:0x09131f,accent:0x3bd7e8,water:true},
  {name:'REDLINE DESERT',fa:'بزرگراه بیابان سرخ',theme:0x9a6840,road:0x25272a,sky:0xe6a66f,accent:0xffc36c},
  {name:'ALPINE PASS',fa:'گردنه آلپ',theme:0x82929a,road:0x343d46,sky:0x192a3b,accent:0x9de5ef,snow:true},
  {name:'NIGHT DISTRICT',fa:'منطقه شب',theme:0x222331,road:0x24252d,sky:0x090b18,accent:0xb76aff},
  {name:'TROPIC COAST',fa:'ساحل استوایی',theme:0x28645e,road:0x343b37,sky:0x102d31,accent:0x51e0b0,water:true}
];
const paintColors = ['#daa63d','#e9e9e5','#d84c48','#237fa8','#252a34','#7e58b5','#53a875','#e77e32','#101318'];
const wheelStyles = ['APEX FORGED','CARBON SPLIT','TURBINE X'];
const state = {
  view:'home', car:0, selectedCar:0, color:paintColors[0], wheel:0, spoiler:true, neon:true,
  engine:0, tires:0, bots:5, difficulty:'normal', map:1,
  room:null, isHost:false, username:'Player One', online:false,
  raceMode:'offline', racing:false, raceStarted:0, raceGoAt:0, speed:0, rotation:0,
  player:null, ai:[], remotes:new Map(), keys:{}, lap:0, lastAngle:0, angle:0,
  raceProgress:0, finishSent:false, customTab:'paint', audio:false
};

// ---------- Three.js renderer and cinematic pipeline ----------
const canvas = $('#world');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.45));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.physicallyCorrectLights = true;
renderer.setClearColor(0x000000,0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0b121a, .0028);
const camera = new THREE.PerspectiveCamera(48, innerWidth/innerHeight, .1, 6000);
camera.position.set(105,62,105);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
const ssaoPass = new SSAOPass(scene,camera,innerWidth,innerHeight);ssaoPass.kernelRadius=12;ssaoPass.minDistance=.005;ssaoPass.maxDistance=.12;composer.addPass(ssaoPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight), .75, .65, .82);
composer.addPass(bloom);
composer.addPass(new OutputPass());
let worldGroup = new THREE.Group(); scene.add(worldGroup);
let showcaseCar = null;
let roadTexture, roadNormal, roadRough, paintNormal, paintRoughness, desertCurve=null, desertDust=null;

function canvasTexture(draw, size=512, colorSpace=true){
  const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');draw(ctx,size);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=colorSpace?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=8;return t;
}
function makeTextures(){
  roadTexture=canvasTexture((ctx,s)=>{ctx.fillStyle='#35383c';ctx.fillRect(0,0,s,s);for(let i=0;i<18000;i++){const v=35+Math.random()*65;ctx.fillStyle=`rgba(${v},${v},${v},${Math.random()*.17})`;ctx.fillRect(Math.random()*s,Math.random()*s,1+Math.random()*2,1+Math.random()*2)}for(let i=0;i<40;i++){ctx.strokeStyle='rgba(10,12,15,.16)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(Math.random()*s,Math.random()*s);ctx.lineTo(Math.random()*s,Math.random()*s);ctx.stroke()}});
  roadNormal=canvasTexture((ctx,s)=>{const img=ctx.createImageData(s,s);for(let i=0;i<img.data.length;i+=4){const n=120+Math.random()*16;img.data[i]=n;img.data[i+1]=n;img.data[i+2]=255;img.data[i+3]=255}ctx.putImageData(img,0,0)},256,false);
  roadRough=canvasTexture((ctx,s)=>{ctx.fillStyle='#b8b8b8';ctx.fillRect(0,0,s,s);for(let i=0;i<9000;i++){const v=100+Math.random()*150;ctx.fillStyle=`rgb(${v},${v},${v})`;ctx.fillRect(Math.random()*s,Math.random()*s,2,2)}},256,false);
  paintNormal=canvasTexture((ctx,s)=>{const img=ctx.createImageData(s,s);for(let i=0;i<img.data.length;i+=4){const n=126+Math.random()*5;img.data[i]=n;img.data[i+1]=n;img.data[i+2]=255;img.data[i+3]=255}ctx.putImageData(img,0,0)},256,false);
  paintRoughness=canvasTexture((ctx,s)=>{ctx.fillStyle='rgb(48,48,48)';ctx.fillRect(0,0,s,s);for(let i=0;i<12000;i++){const v=32+Math.random()*35;ctx.fillStyle=`rgb(${v},${v},${v})`;ctx.fillRect(Math.random()*s,Math.random()*s,1+Math.random()*2,1+Math.random()*2)}},256,false);
}
makeTextures();
function makeStudioEnvironment(){
  const c=document.createElement('canvas');c.width=1024;c.height=512;const ctx=c.getContext('2d');
  const g=ctx.createLinearGradient(0,0,0,512);g.addColorStop(0,'#18283a');g.addColorStop(.42,'#8a9ba8');g.addColorStop(.56,'#e7c39a');g.addColorStop(1,'#26313b');ctx.fillStyle=g;ctx.fillRect(0,0,1024,512);
  for(let i=0;i<18;i++){const x=i*62,y=120+Math.sin(i*.7)*35;const rg=ctx.createRadialGradient(x,y,2,x,y,40+Math.random()*35);rg.addColorStop(0,'rgba(255,244,218,.8)');rg.addColorStop(1,'rgba(255,244,218,0)');ctx.fillStyle=rg;ctx.fillRect(x-70,y-70,140,140)}
  for(let i=0;i<7;i++){ctx.fillStyle=`rgba(255,255,255,${.10+Math.random()*.12})`;ctx.fillRect(i*145,245,80+Math.random()*65,5+Math.random()*5)}
  const tex=new THREE.CanvasTexture(c);tex.mapping=THREE.EquirectangularReflectionMapping;tex.colorSpace=THREE.SRGBColorSpace;scene.environment=tex;scene.environmentIntensity=1.15;
}
makeStudioEnvironment();
const hemi = new THREE.HemisphereLight(0xb9d8ed,0x151820,1.35);scene.add(hemi);
const keyLight = new THREE.DirectionalLight(0xffe2b0,3.1);keyLight.position.set(-80,120,60);keyLight.castShadow=true;keyLight.shadow.mapSize.set(2048,2048);keyLight.shadow.camera.left=-115;keyLight.shadow.camera.right=115;keyLight.shadow.camera.top=115;keyLight.shadow.camera.bottom=-115;keyLight.shadow.camera.near=1;keyLight.shadow.camera.far=420;keyLight.shadow.camera.updateProjectionMatrix();keyLight.shadow.bias=-.00015;scene.add(keyLight);scene.add(keyLight.target);
const rimLight = new THREE.DirectionalLight(0x65b9e8,1.6);rimLight.position.set(80,40,-90);scene.add(rimLight);
const fillLight = new THREE.PointLight(0xe4b65b,70,180);fillLight.position.set(0,30,0);scene.add(fillLight);

function paintMaterial(hex){
  return new THREE.MeshPhysicalMaterial({
    color:hex, metalness:.76, roughness:.2, roughnessMap:paintRoughness,
    normalMap:paintNormal, normalScale:new THREE.Vector2(.055,.055),
    clearcoat:1, clearcoatRoughness:.075, envMapIntensity:1.55,
    reflectivity:1, side:THREE.DoubleSide
  });
}
function createCar(index,color){
  const spec=cars[index], group=new THREE.Group();
  group.userData={carIndex:index};
  const paint=paintMaterial(color||spec.body);
  const dark=new THREE.MeshStandardMaterial({color:0x080c12,metalness:.68,roughness:.3});
  const carbon=new THREE.MeshStandardMaterial({color:0x111820,metalness:.58,roughness:.32});
  const glass=new THREE.MeshPhysicalMaterial({color:0x10202b,metalness:.25,roughness:.09,transparent:true,opacity:.91,clearcoat:1,clearcoatRoughness:.035,side:THREE.DoubleSide});
  const chrome=new THREE.MeshStandardMaterial({color:0xb8c3cc,metalness:.96,roughness:.16});
  const rubber=new THREE.MeshStandardMaterial({color:0x07090c,roughness:.94});
  const brake=new THREE.MeshStandardMaterial({color:0x8c3030,metalness:.55,roughness:.48});
  const rimTone=state.wheel===1?0x303943:state.wheel===2?0xd4ad5b:0xc2cbd1;
  const rimMat=new THREE.MeshStandardMaterial({color:rimTone,metalness:1,roughness:.17});
  const headMat=new THREE.MeshStandardMaterial({color:0xf4fbff,emissive:0x9bdcff,emissiveIntensity:3.6,roughness:.16});
  const tailMat=new THREE.MeshStandardMaterial({color:0xff3434,emissive:0xff1010,emissiveIntensity:3.1,roughness:.18});
  const add=(geo,mat,pos,rot=null,parent=group)=>{const o=new THREE.Mesh(geo,mat);o.position.set(...pos);if(rot)o.rotation.set(...rot);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;};
  const widthScale=spec.shape===3?1.09:spec.shape===2?1.02:spec.shape===4?.96:1;
  const lengthScale=spec.shape===4?1.05:spec.shape===3?1.04:1;
  const loft=(stations,ringFn,material)=>{
    const ring=ringFn(stations[0]).length,positions=[],uv=[],indices=[];
    stations.forEach((st,i)=>ringFn(st).forEach((pt,j)=>{positions.push(pt[0],pt[1],st[0]);uv.push(j/(ring-1),i/(stations.length-1))}));
    for(let i=0;i<stations.length-1;i++)for(let j=0;j<ring-1;j++){
      const a=i*ring+j,b=(i+1)*ring+j;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();
    return add(geo,material,[0,0,0]);
  };
  // Continuous sculpted body shell: tapered nose, shoulders, haunches and rear diffuser.
  const bodyStations=[
    [3.62,.68,.67,.59],[3.30,1.12,.76,.68],[2.72,1.48,.91,.80],
    [1.85,1.78,1.05,.94],[.70,1.91,1.12,1.02],
    [-.70,1.91,1.09,.99],[-1.85,1.78,.96,.86],
    [-2.78,1.55,.82,.73],[-3.45,1.05,.66,.58]
  ].map(([z,w,shoulder,top])=>[z*lengthScale,w*widthScale,shoulder,top]);
  const bodyRing=st=>[
    [0,.39],[st[1]*.72,.39],[st[1]*.96,.49],[st[1],st[2]],
    [st[1]*.82,st[3]],[0,st[3]+.025],[-st[1]*.82,st[3]],
    [-st[1],st[2]],[-st[1]*.96,.49],[-st[1]*.72,.39],[0,.39]
  ];
  loft(bodyStations,bodyRing,paint);
  // Low roofline canopy with sloped front and rear glass.
  const cabinStations=[
    [1.34,.92,1.06,1.58],[.82,1.02,1.08,1.94],
    [-.18,1.00,1.08,2.02],[-1.02,.92,1.04,1.82],
    [-1.72,.64,.98,1.22]
  ];
  const cabinRing=st=>[
    [0,st[2]],[st[1]*.82,st[2]+.06],[st[1],st[2]+.22],
    [st[1]*.92,st[3]-.10],[st[1]*.66,st[3]],[0,st[3]+.025],
    [-st[1]*.66,st[3]],[-st[1]*.92,st[3]-.10],
    [-st[1],st[2]+.22],[-st[1]*.82,st[2]+.06],[0,st[2]]
  ];
  loft(cabinStations,cabinRing,glass);
  // Painted roof insert and glass reflections.
  add(new THREE.BoxGeometry(1.28,.055,1.05),paint,[0,2.02,-.16]);
  add(new THREE.PlaneGeometry(1.78,.72),new THREE.MeshBasicMaterial({color:0xa8d8ec,transparent:true,opacity:.17,side:THREE.DoubleSide}),[0,1.53,1.04],[-.57,0,0]);
  add(new THREE.PlaneGeometry(1.72,.64),new THREE.MeshBasicMaterial({color:0xa8d8ec,transparent:true,opacity:.13,side:THREE.DoubleSide}),[0,1.50,-1.30],[.57,0,0]);
  // Hood creases, vents and front splitter.
  for(const x of [-.68,.68]){
    add(new THREE.BoxGeometry(.035,.018,1.38),chrome,[x,1.12,2.05],[0,0,x*.045]);
    add(new THREE.BoxGeometry(.27,.025,.66),carbon,[x,1.14,2.30]);
    for(let j=0;j<3;j++)add(new THREE.BoxGeometry(.025,.025,.50),chrome,[x-.075+j*.075,1.16,2.30]);
  }
  add(new THREE.BoxGeometry(2.85,.22,.28),carbon,[0,.58,3.35]);
  add(new THREE.BoxGeometry(1.32,.34,.08),dark,[0,.88,3.42]);
  add(new THREE.BoxGeometry(3.35,.09,.58),carbon,[0,.40,3.46]);
  // Front canards, side intakes and side skirts.
  for(const side of [-1,1]){
    add(new THREE.BoxGeometry(.13,.25,.62),dark,[side*1.76,.83,.48],[0,side*.12,0]);
    add(new THREE.BoxGeometry(.22,.15,4.35),carbon,[side*1.91,.54,-.05],[0,0,side*.025]);
    add(new THREE.BoxGeometry(.32,.08,.56),paint,[side*1.63,.93,-.20],[0,side*.15,0]);
    add(new THREE.BoxGeometry(.09,.17,.12),chrome,[side*1.70,1.06,-.18]);
    add(new THREE.BoxGeometry(.20,.20,.36),paint,[side*1.62,1.28,-.35],[0,side*.24,.08]);
  }
  // Forged multi-spoke wheels with brake discs and red calipers.
  const wheelGroups=[];
  for(const x of [-1.73*widthScale,1.73*widthScale])for(const z of [-2.18*lengthScale,2.18*lengthScale]){
    const wg=new THREE.Group();wg.position.set(x,.69,z);group.add(wg);wheelGroups.push(wg);
    add(new THREE.CylinderGeometry(.68,.68,.46,48,1),rubber,[0,0,0],[0,0,Math.PI/2],wg);
    add(new THREE.CylinderGeometry(.49,.49,.475,48,1),rimMat,[0,0,0],[0,0,Math.PI/2],wg);
    add(new THREE.CylinderGeometry(.39,.39,.485,40,1),brake,[0,0,0],[0,0,Math.PI/2],wg);
    add(new THREE.TorusGeometry(.44,.035,10,48),chrome,[.245,0,0],[0,Math.PI/2,0],wg);
    add(new THREE.CylinderGeometry(.13,.13,.50,24),chrome,[0,0,0],[0,0,Math.PI/2],wg);
    for(let k=0;k<10;k++){
      const a=k*Math.PI/5;
      add(new THREE.BoxGeometry(.055,.055,.68),chrome,[0,Math.sin(a)*.23,Math.cos(a)*.23],[a,0,Math.PI/2],wg);
    }
    add(new THREE.BoxGeometry(.13,.28,.16),new THREE.MeshStandardMaterial({color:0xb52e2e,metalness:.35,roughness:.55}),[x>0?-.19:.19,.08,.38],null,wg);
  }
  // Sculpted wheel arch lips, fender flares and rear aero.
  for(const side of [-1,1])for(const z of [-2.18*lengthScale,2.18*lengthScale]){
    add(new THREE.TorusGeometry(.72,.055,10,48),paint,[side*1.72*widthScale,.69,z],[0,Math.PI/2,0]);
  }
  add(new THREE.BoxGeometry(3.0,.22,.24),carbon,[0,.53,-3.38]);
  for(let i=-3;i<=3;i++)add(new THREE.BoxGeometry(.07,.20,.32),chrome,[i*.36,.51,-3.48]);
  for(const x of [-.92,.92])add(new THREE.CylinderGeometry(.12,.12,.28,24),chrome,[x,.66,-3.58],[Math.PI/2,0,0]);
  // Sharp LED headlamps and full-width rear light bar.
  for(const x of [-1.20,1.20]){
    add(new THREE.BoxGeometry(.92,.12,.15),headMat,[x,1.02,3.34],[0,x*.08,0]);
    add(new THREE.BoxGeometry(.12,.18,.13),dark,[x*1.48,.90,3.30]);
    add(new THREE.BoxGeometry(.10,.10,.10),headMat,[x*1.15,1.10,3.37]);
  }
  add(new THREE.BoxGeometry(2.72,.12,.12),tailMat,[0,1.10,-3.43]);
  // Raised GT wing and side plates.
  if(state.spoiler||spec.shape===2){
    for(const x of [-1.16,1.16])add(new THREE.BoxGeometry(.075,.57,.12),chrome,[x,1.66,-2.94]);
    add(new THREE.BoxGeometry(3.38,.13,.55),carbon,[0,1.98,-2.97],[.04,0,0]);
    add(new THREE.BoxGeometry(3.25,.04,.32),paint,[0,2.06,-2.97]);
    for(const x of [-1.65,1.65])add(new THREE.BoxGeometry(.09,.24,.42),paint,[x,1.98,-2.97]);
  }
  // Underbody emissive glow, contact shadow and functional headlights.
  if(state.neon){
    const glow=new THREE.Mesh(new THREE.PlaneGeometry(3.15,5.55),new THREE.MeshBasicMaterial({color:new THREE.Color(color||spec.body),transparent:true,opacity:.15,side:THREE.DoubleSide,depthWrite:false}));
    glow.rotation.x=-Math.PI/2;glow.position.y=.12;group.add(glow);
    const point=new THREE.PointLight(new THREE.Color(color||spec.body),13,12);point.position.set(0,.35,0);group.add(point);
  }
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(2.8,48),new THREE.MeshBasicMaterial({color:0x080706,transparent:true,opacity:.32,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(1,1.65,1);shadow.position.y=.025;group.add(shadow);
  group.scale.set(spec.shape===3?1.06:spec.shape===2?1.02:1,1,spec.shape===4?1.04:1);
  group.userData.wheels=wheelGroups;
  return group;
}
function makeNameplate(name,color='#e6b64e'){
  const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='rgba(5,10,16,.72)';ctx.beginPath();ctx.roundRect(8,10,496,108,18);ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#fff';ctx.font='bold 44px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(name).slice(0,18),256,65);const tex=new THREE.CanvasTexture(c);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));sprite.scale.set(10,2.5,1);sprite.position.y=7;return sprite;
}
function clearWorld(){while(worldGroup.children.length){const o=worldGroup.children[0];worldGroup.remove(o);o.traverse?.(n=>{if(n.geometry)n.geometry.dispose();if(n.material){if(Array.isArray(n.material))n.material.forEach(m=>m.dispose());else n.material.dispose()}})}showcaseCar=null;state.player=null;state.ai=[];state.remotes.clear()}
function trackGeometry(a=70,b=43,width=15){const verts=[],uv=[],idx=[],segments=240;for(let i=0;i<=segments;i++){const t=i/segments*Math.PI*2;const x=a*Math.cos(t),z=b*Math.sin(t);const nx=Math.cos(t),nz=Math.sin(t);for(const side of [-1,1]){verts.push(x+nx*width/2*side,.06,z+nz*width/2*side);uv.push(i/segments*12,(side+1)/2)}}for(let i=0;i<segments;i++){const n=i*2;idx.push(n,n+2,n+1,n+1,n+2,n+3)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
function addTrackEdge(a,b,radius,color){const pts=[];for(let i=0;i<=240;i++){const t=i/240*Math.PI*2;pts.push(new THREE.Vector3(a*Math.cos(t),.13,b*Math.sin(t)))}const geo=new THREE.BufferGeometry().setFromPoints(pts);const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color,transparent:true,opacity:.85}));worldGroup.add(line)}
function addScenery(mapIndex){const m=maps[mapIndex];const ground=new THREE.Mesh(new THREE.PlaneGeometry(900,900),new THREE.MeshStandardMaterial({color:m.theme,roughness:.98}));ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;worldGroup.add(ground);
  const roadMat=new THREE.MeshStandardMaterial({map:roadTexture,normalMap:roadNormal,normalScale:new THREE.Vector2(.35,.35),roughnessMap:roadRough,roughness:.88,metalness:.04,side:THREE.DoubleSide});const road=new THREE.Mesh(trackGeometry(),roadMat);road.receiveShadow=true;road.castShadow=false;worldGroup.add(road);
  addTrackEdge(70,43,0, m.accent);addTrackEdge(62.5,35.5,0,0xeeeeee);
  const curbMat=new THREE.MeshStandardMaterial({color:0xe8e5dc,roughness:.7});for(let i=0;i<80;i++){const t=i/80*Math.PI*2;const x=70*Math.cos(t),z=43*Math.sin(t);const curb=new THREE.Mesh(new THREE.BoxGeometry(2.2,.16,.65),new THREE.MeshStandardMaterial({color:i%2?0xe7e7e7:0xd94a42,roughness:.8}));curb.position.set(x,.18,z);curb.rotation.y=-Math.atan2(43*Math.cos(t),-70*Math.sin(t));worldGroup.add(curb)}
  const startLine=new THREE.Mesh(new THREE.BoxGeometry(15,.035,.8),new THREE.MeshBasicMaterial({color:0xf2f2ed}));startLine.position.set(70,.18,0);worldGroup.add(startLine);
  // soft contact shadows and environment landmarks
  const shadowMat=new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.16,depthWrite:false});
  for(let i=0;i<34;i++){const t=i/34*Math.PI*2;const x=105*Math.cos(t),z=72*Math.sin(t);const shadow=new THREE.Mesh(new THREE.CircleGeometry(7,24),shadowMat);shadow.rotation.x=-Math.PI/2;shadow.position.set(x,.015,z);shadow.scale.set(1,.7,1);worldGroup.add(shadow);
    if(mapIndex===2){const mountain=new THREE.Mesh(new THREE.ConeGeometry(12+Math.random()*12,24+Math.random()*30,5),new THREE.MeshStandardMaterial({color:0x71818c,roughness:1}));mountain.position.set(x*1.8,10,z*1.8);mountain.castShadow=true;worldGroup.add(mountain)}
    else if(mapIndex===1){const rock=new THREE.Mesh(new THREE.ConeGeometry(5+Math.random()*5,10+Math.random()*16,5),new THREE.MeshStandardMaterial({color:0x75513a,roughness:1}));rock.position.set(x*1.65,5,z*1.65);worldGroup.add(rock)}
    else {const h=mapIndex===3?18+Math.random()*28:7+Math.random()*9;const building=new THREE.Mesh(new THREE.BoxGeometry(8,h,8),new THREE.MeshStandardMaterial({color:mapIndex===3?0x171d2a:0x263e43,roughness:.8,metalness:.15}));building.position.set(x*1.55,h/2,z*1.55);building.castShadow=true;worldGroup.add(building);if(mapIndex===3){const strip=new THREE.Mesh(new THREE.BoxGeometry(8,.2,8.1),new THREE.MeshBasicMaterial({color:m.accent}));strip.position.set(building.position.x,h*.7,building.position.z);worldGroup.add(strip)}}
  }
  if(m.water){const water=new Reflector(new THREE.PlaneGeometry(600,600),{clipBias:.003,textureWidth:512,textureHeight:512,color:0x557987});water.rotation.x=-Math.PI/2;water.position.set(-210,-.045,-180);worldGroup.add(water);const waterTint=new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.MeshPhysicalMaterial({color:0x16465b,metalness:.22,roughness:.16,transparent:true,opacity:.20,side:THREE.DoubleSide}));waterTint.rotation.x=-Math.PI/2;waterTint.position.set(-210,-.04,-180);worldGroup.add(waterTint);for(let i=0;i<20;i++){const caustic=new THREE.Mesh(new THREE.RingGeometry(3+i*.3,3.2+i*.3,40),new THREE.MeshBasicMaterial({color:m.accent,transparent:true,opacity:.07,side:THREE.DoubleSide}));caustic.rotation.x=-Math.PI/2;caustic.position.set(-230+Math.random()*130,.02,-230+Math.random()*130);worldGroup.add(caustic)}}
  // volumetric-looking light shafts
  for(let i=0;i<5;i++){const shaft=new THREE.Mesh(new THREE.ConeGeometry(18,100,24,1,true),new THREE.MeshBasicMaterial({color:m.accent,transparent:true,opacity:.025,side:THREE.DoubleSide,depthWrite:false}));shaft.position.set(-80+i*42,48,-90-i*15);worldGroup.add(shaft)}
}
function makeDesertTexture(){
  return canvasTexture((ctx,size)=>{
    ctx.fillStyle='#a9784c';ctx.fillRect(0,0,size,size);
    const img=ctx.getImageData(0,0,size,size),d=img.data;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=(y*size+x)*4;const n=(Math.random()-.5)*34+Math.sin(x*.035)*5+Math.cos(y*.027)*4;
      d[i]=Math.max(0,166+n);d[i+1]=Math.max(0,116+n*.76);d[i+2]=Math.max(0,75+n*.55);d[i+3]=255;
    }ctx.putImageData(img,0,0);
    for(let i=0;i<18000;i++){const x=Math.random()*size,y=Math.random()*size,r=Math.random()*1.8;ctx.fillStyle=Math.random()>.5?'rgba(63,42,28,.22)':'rgba(242,190,126,.19)';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
    for(let i=0;i<90;i++){ctx.strokeStyle='rgba(72,48,31,.10)';ctx.lineWidth=1+Math.random()*2;ctx.beginPath();const x=Math.random()*size,y=Math.random()*size;ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.random()*80-40,y+Math.random()*40-20,x+Math.random()*120-60,y+Math.random()*100-50);ctx.stroke()}
  },1024,true);
}
function makeDesertRoad(){
  const pts=[[0,-120],[0,70],[18,270],[75,465],[112,665],[80,865],[8,1060],[-76,1260],[-58,1450],[20,1635],[100,1815],[130,2010]].map(([x,z])=>new THREE.Vector3(x,0,z));
  desertCurve=new THREE.CatmullRomCurve3(pts,false,'catmullrom',.42);
  const seg=760,width=22,positions=[],uv=[],indices=[];
  for(let i=0;i<=seg;i++){const t=i/seg,p=desertCurve.getPointAt(t),tan=desertCurve.getTangentAt(t),n=new THREE.Vector3(tan.z,0,-tan.x).normalize();for(const side of [-1,1]){const v=p.clone().addScaledVector(n,side*width*.5);positions.push(v.x,.08,v.z);uv.push(t*46,(side+1)*.5)}}
  for(let i=0;i<seg;i++){const a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
function addCactus(x,z,scale=1){
  const g=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:0x36513a,roughness:.96});
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.34*scale,.42*scale,4.5*scale,9),mat);trunk.position.y=2.25*scale;trunk.castShadow=true;g.add(trunk);
  for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.CylinderGeometry(.17*scale,.2*scale,1.8*scale,8),mat);arm.position.set(side*.62*scale,2.35*scale,0);arm.rotation.z=side*.55;arm.castShadow=true;g.add(arm);const up=new THREE.Mesh(new THREE.CylinderGeometry(.16*scale,.19*scale,1.15*scale,8),mat);up.position.set(side*1.0*scale,2.95*scale,0);up.castShadow=true;g.add(up)}
  g.position.set(x,0,z);worldGroup.add(g);
}
function makeDesertTerrain(){
  const divisions=150,size=5200,positions=[],uv=[],colors=[],indices=[];
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
  for(let iz=0;iz<=divisions;iz++){
    for(let ix=0;ix<=divisions;ix++){
      const x=(ix/divisions-.5)*size;
      const z=(iz/divisions-.5)*size+900;
      const edge=smooth(72,520,Math.abs(x));
      const n1=Math.sin(x*.006+z*.0024)*3.2;
      const n2=Math.sin(x*.014-z*.004)*1.7;
      const n3=Math.cos(z*.0036+x*.002)*2.1;
      const ridges=Math.pow(Math.max(0,Math.sin(x*.002+z*.0018)),3)*5;
      const y=-2.2+(n1+n2+n3+ridges)*edge;
      positions.push(x,y,z);uv.push(ix/divisions*28,iz/divisions*28);
      const shade=clamp(.88+(n1+n2)*.012+(Math.abs(x)>600?.05:0),.72,1.08);
      colors.push(.70*shade,.49*shade,.32*shade);
      if(ix<divisions&&iz<divisions){
        const a=iz*(divisions+1)+ix;
        indices.push(a,a+divisions+1,a+1,a+1,a+divisions+1,a+divisions+2);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}
function addDesertScenery(){
  // Build the centerline first: shoulders, road markings, rails and AI all depend on it.
  const desertRoadGeometry = makeDesertRoad();
  scene.background=new THREE.Color(0xe4a56e);scene.fog=new THREE.FogExp2(0xc98e60,.00034);keyLight.target.position.set(0,0,0);keyLight.position.set(-80,120,60);
  const sand=makeDesertTexture();sand.wrapS=sand.wrapT=THREE.RepeatWrapping;sand.repeat.set(28,28);
  const sandNormal=canvasTexture((ctx,s)=>{const im=ctx.createImageData(s,s);for(let i=0;i<im.data.length;i+=4){const n=118+Math.random()*24;im.data[i]=n;im.data[i+1]=n;im.data[i+2]=255;im.data[i+3]=255}ctx.putImageData(im,0,0)},512,false);
  const terrainMat=new THREE.MeshStandardMaterial({map:sand,vertexColors:true,normalMap:sandNormal,normalScale:new THREE.Vector2(.48,.48),roughness:.99,roughnessMap:roadRough});
  const ground=new THREE.Mesh(makeDesertTerrain(),terrainMat);ground.receiveShadow=true;ground.frustumCulled=false;worldGroup.add(ground);
  // Distant dunes, red-rock mesas and broken canyon walls.
  for(let i=0;i<34;i++){
    const side=i%2?1:-1,z=-180+Math.random()*2350,x=side*(150+Math.random()*520),h=35+Math.random()*125,w=55+Math.random()*145;
    const geo=new THREE.IcosahedronGeometry(1,2);const rock=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(.075+Math.random()*.025,.42,.27+Math.random()*.15),roughness:1}));rock.scale.set(w,h,w*.52);rock.position.set(x,h*.38,z);rock.rotation.set(Math.random()*.15,Math.random()*Math.PI,Math.random()*.12);rock.castShadow=true;rock.receiveShadow=true;worldGroup.add(rock);
  }
  for(let i=0;i<95;i++){
    const x=(Math.random()-.5)*1250,z=-180+Math.random()*2450;
    if(Math.abs(x)<100)continue;
    const dune=new THREE.Mesh(new THREE.SphereGeometry(1,18,12),new THREE.MeshStandardMaterial({color:i%3===0?0xc08a59:0xa9784c,roughness:1}));dune.scale.set(45+Math.random()*95,5+Math.random()*15,70+Math.random()*140);dune.position.set(x,-1,z);dune.receiveShadow=true;worldGroup.add(dune);
  }
  // Asphalt shoulder and textured race surface.
  // Wider compacted shoulder ribbon under the road.
  const shoulderGeo=(()=>{const ps=[],ix=[],uv=[];const seg=760;for(let i=0;i<=seg;i++){const t=i/seg,p=desertCurve.getPointAt(t),tan=desertCurve.getTangentAt(t),n=new THREE.Vector3(tan.z,0,-tan.x).normalize();for(const side of [-1,1]){const v=p.clone().addScaledVector(n,side*15.5);ps.push(v.x,.025,v.z);uv.push(t*30,(side+1)/2)}}for(let i=0;i<seg;i++){let a=i*2;ix.push(a,a+2,a+1,a+1,a+2,a+3)}const b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.Float32BufferAttribute(ps,3));b.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));b.setIndex(ix);b.computeVertexNormals();return b})();
  worldGroup.add(new THREE.Mesh(shoulderGeo,new THREE.MeshStandardMaterial({color:0x9b704d,roughness:1,side:THREE.DoubleSide})));
  const roadMat=new THREE.MeshStandardMaterial({map:roadTexture,normalMap:roadNormal,normalScale:new THREE.Vector2(.55,.55),roughnessMap:roadRough,roughness:.84,metalness:.03,side:THREE.DoubleSide});
  const road=new THREE.Mesh(desertRoadGeometry,roadMat);road.receiveShadow=true;worldGroup.add(road);
  // Continuous steel guard rails on both sides of the open desert highway.
  const railMat=new THREE.MeshStandardMaterial({color:0x777d82,metalness:.78,roughness:.28});
  for(const side of [-1,1]){
    const railPoints=[];
    for(let i=0;i<=180;i++){
      const t=i/180,p=desertCurve.getPointAt(t),tan=desertCurve.getTangentAt(t),n=new THREE.Vector3(tan.z,0,-tan.x).normalize();
      const q=p.clone().addScaledVector(n,side*12.35);railPoints.push(new THREE.Vector3(q.x,1.05,q.z));
    }
    const railCurve=new THREE.CatmullRomCurve3(railPoints);
    const rail=new THREE.Mesh(new THREE.TubeGeometry(railCurve,520,.105,8,false),railMat);
    rail.castShadow=true;rail.receiveShadow=true;worldGroup.add(rail);
  }
  // All road paint is batched into one mesh to keep the open world light.
  const markPos=[],markIdx=[];function addMark(cx,cz,tx,tz,width,len,y){const mag=Math.hypot(tx,tz)||1;tx/=mag;tz/=mag;const nx=tz,nz=-tx;const a=markPos.length/3;for(const [along,side] of [[-1,-1],[-1,1],[1,1],[1,-1]])markPos.push(cx+tx*along*len/2+nx*side*width/2,y,cz+tz*along*len/2+nz*side*width/2);markIdx.push(a,a+1,a+2,a,a+2,a+3)}
  for(let i=0;i<120;i++){const t=i/120,p=desertCurve.getPointAt(t),tan=desertCurve.getTangentAt(t);if(i%2===0)addMark(p.x,p.z,tan.x,tan.z,.22,8,.16);for(const side of [-1,1]){const n=new THREE.Vector3(tan.z,0,-tan.x).normalize();const e=p.clone().addScaledVector(n,side*10.35);addMark(e.x,e.z,tan.x,tan.z,.16,13,.15)}}
  const markingGeo=new THREE.BufferGeometry();markingGeo.setAttribute('position',new THREE.Float32BufferAttribute(markPos,3));markingGeo.setIndex(markIdx);markingGeo.computeVertexNormals();worldGroup.add(new THREE.Mesh(markingGeo,new THREE.MeshBasicMaterial({color:0xf2e5c9,side:THREE.DoubleSide})));
  // Instanced roadside posts and reflectors: detailed, but inexpensive to draw.
  const postGeo=new THREE.CylinderGeometry(.075,.095,1.25,8),postMat=new THREE.MeshStandardMaterial({color:0x3c3934,metalness:.4,roughness:.7});
  const postInstances=new THREE.InstancedMesh(postGeo,postMat,184),reflectorGeo=new THREE.BoxGeometry(.2,.2,.08),reflectorMat=new THREE.MeshBasicMaterial({color:0xffd18a}),reflectorInstances=new THREE.InstancedMesh(reflectorGeo,reflectorMat,184);const dummy=new THREE.Object3D();let pi=0;
  for(let i=0;i<92;i++){const t=i/92,p=desertCurve.getPointAt(t),tan=desertCurve.getTangentAt(t),n=new THREE.Vector3(tan.z,0,-tan.x).normalize();for(const side of [-1,1]){const q=p.clone().addScaledVector(n,side*14.4);dummy.position.set(q.x,.62,q.z);dummy.rotation.set(0,0,0);dummy.updateMatrix();postInstances.setMatrixAt(pi,dummy.matrix);dummy.position.set(q.x,.96,q.z);dummy.rotation.set(0,side===1?0:Math.PI,0);dummy.updateMatrix();reflectorInstances.setMatrixAt(pi,dummy.matrix);pi++}}
  postInstances.castShadow=true;worldGroup.add(postInstances);worldGroup.add(reflectorInstances);
  for(let i=0;i<26;i++){const side=i%2?1:-1,x=side*(120+Math.random()*420),z=-100+Math.random()*2200;if(Math.random()>.18)addCactus(x,z,.55+Math.random()*.8)}
  // Tire grooves and dust plumes close to the road edge.
  for(let i=0;i<48;i++){const t=Math.random(),p=desertCurve.getPointAt(t),tan=desertCurve.getTangentAt(t),n=new THREE.Vector3(tan.z,0,-tan.x).normalize();const q=p.clone().addScaledVector(n,(Math.random()>.5?1:-1)*(13+Math.random()*10));const rut=new THREE.Mesh(new THREE.BoxGeometry(.14,.012,5+Math.random()*9),new THREE.MeshBasicMaterial({color:0x5e4433,transparent:true,opacity:.18}));rut.position.set(q.x,.025,q.z);rut.rotation.y=Math.atan2(tan.x,tan.z);worldGroup.add(rut)}
  const dustGeo=new THREE.BufferGeometry(),dustPositions=[];for(let i=0;i<1700;i++)dustPositions.push((Math.random()-.5)*900,Math.random()*45,-100+Math.random()*2250);dustGeo.setAttribute('position',new THREE.Float32BufferAttribute(dustPositions,3));desertDust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xf0c18c,size:1.35,transparent:true,opacity:.20,depthWrite:false,sizeAttenuation:true}));worldGroup.add(desertDust);
  // Distant sun disc and warm atmospheric shafts.
  const sun=new THREE.Mesh(new THREE.SphereGeometry(42,32,24),new THREE.MeshBasicMaterial({color:0xffd39b}));sun.position.set(-360,245,1450);worldGroup.add(sun);
  for(let i=0;i<7;i++){const ray=new THREE.Mesh(new THREE.ConeGeometry(16,190,20,1,true),new THREE.MeshBasicMaterial({color:0xffc17e,transparent:true,opacity:.025,side:THREE.DoubleSide,depthWrite:false}));ray.position.set(-280+i*75,92,820+i*85);worldGroup.add(ray)}
  // Trackside start gantry and timing lights.
  const gantry=new THREE.Group();const metal=new THREE.MeshStandardMaterial({color:0x22272b,metalness:.8,roughness:.28});
  for(const x of [-12,12]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.45,8,.45),metal);leg.position.set(x,4,-72);gantry.add(leg)}
  const beam=new THREE.Mesh(new THREE.BoxGeometry(25,.65,.7),metal);beam.position.set(0,8,-72);gantry.add(beam);
  for(let i=0;i<5;i++){const lamp=new THREE.Mesh(new THREE.SphereGeometry(.28,12,10),new THREE.MeshBasicMaterial({color:0xff382e,emissive:0xff1a10}));lamp.position.set(-2+i,-7+15,-71.5);gantry.add(lamp)}worldGroup.add(gantry);
}
function setupWorld(mapIndex=1,mode='showcase'){
  clearWorld();const m=maps[mapIndex];keyLight.position.set(-80,120,60);keyLight.target.position.set(0,0,0);keyLight.target.updateMatrixWorld();
  hemi.intensity=mapIndex===1?1.65:1.35;keyLight.intensity=mapIndex===1?3.8:3.1;
  hemi.color.set(mapIndex===1?0xffdfbd:mapIndex===2?0xcde6ff:0xb9d8ed);
  keyLight.color.set(mapIndex===1?0xffc17e:mapIndex===2?0xd8eaff:mapIndex===3?0xb7baff:0xffe2b0);
  rimLight.color.set(m.accent);fillLight.color.set(m.accent);
  if(mapIndex===1){addDesertScenery();}
  else{scene.background=new THREE.Color(m.sky);scene.fog=new THREE.FogExp2(m.sky,.0025);addScenery(mapIndex)}
  if(mode==='showcase'){
    showcaseCar=createCar(state.car,state.color);showcaseCar.position.set(mapIndex===1?0:0,.15,mapIndex===1?30:0);showcaseCar.rotation.y=mapIndex===1?-.22:-.48;worldGroup.add(showcaseCar);
    camera.position.set(mapIndex===1?18:35,mapIndex===1?8:19,mapIndex===1?-17:45);camera.lookAt(0,1,mapIndex===1?30:0);
  }else{
    state.player=createCar(state.car,state.color);state.player.position.set(0,.05,mapIndex===1?-88:0);state.player.rotation.y=0;worldGroup.add(state.player);
    if(state.raceMode==='online')state.player.add(makeNameplate(state.username,state.color));
    if(state.raceMode==='online'&&state.room){const players=state.room.players||[];players.forEach((p,i)=>{if(p.id===socket?.id)return;const remote=createCar(p.carId,p.color);remote.position.set(mapIndex===1?(i%2?4:-4):70-i*8,0,mapIndex===1?-108-i*8:-8);worldGroup.add(remote);remote.add(makeNameplate(p.username,p.color));state.remotes.set(p.id,remote)})}
    const count=state.raceMode==='offline'?state.bots:(state.room?.bots||0);const diffScale={easy:.75,normal:.9,hard:1.02,legend:1.12}[state.difficulty]||.9;
    for(let i=0;i<count;i++){
      const botIndex=(i+1)%cars.length,bot=createCar(botIndex,paintColors[(i+2)%paintColors.length]);
      if(mapIndex===1){const lane=[-5,5,-2.5,2.5,-7,7,-4,4][i%8];const z=-116-i*15;bot.position.set(lane,0,z);bot.rotation.y=0;bot.add(makeNameplate(['AI_RAVEN','DRIFT_KING','APEX_07','GHOST','TURBO_X','NOVA_AI','REDLINE','ZERO'][i%8],'#f4c27b'));worldGroup.add(bot);state.ai.push({mesh:bot,distance:z,lane,speed:(state.difficulty==='easy'?29:state.difficulty==='hard'?43:state.difficulty==='legend'?49:36)*diffScale,progress:0,name:'AI'});}
      else{const angle=(i+1)*.18;bot.position.set(70*Math.cos(angle),0,43*Math.sin(angle));bot.rotation.y=0;bot.add(makeNameplate(['AI_RAVEN','DRIFT_KING','APEX_07','GHOST','TURBO_X','NOVA_AI','REDLINE','ZERO'][i%8],'#9fb5c7'));worldGroup.add(bot);state.ai.push({mesh:bot,angle,laps:0,lastAngle:angle,speed:(state.difficulty==='easy'?20:state.difficulty==='hard'?32:state.difficulty==='legend'?37:27)*diffScale,progress:angle/(Math.PI*2),name:'AI'})}
    }
    camera.position.set(mapIndex===1?0:85,mapIndex===1?10:28,mapIndex===1?-116:58);camera.lookAt(mapIndex===1?0:70,0,mapIndex===1?0:0);
  }
}

// ---------- UI navigation and garage ----------
function showView(name){state.view=name;$$('.view').forEach(v=>v.classList.toggle('active',v.id===`view-${name}`));if(name==='home'||name==='garage'||name==='customize'){setupWorld(state.map,'showcase');if(name==='home'){camera.position.set(18,8,-17);camera.lookAt(0,1,30)}}if(name==='garage')renderGarage();if(name==='customize')renderCustomize();if(name==='offline'){renderMapOptions($('#offline-maps'));$('#offline-car-name').textContent=cars[state.car].name;$('#offline-car-class').textContent=cars[state.car].class}if(name==='online')updateOnlineStatus();}
$$('[data-view]').forEach(btn=>btn.addEventListener('click',()=>showView(btn.dataset.view)));
function renderGarage(){const c=cars[state.car];$('#car-class').textContent=c.class;$('#car-name').textContent=c.name;$('#car-desc').textContent=c.desc;$('#car-number').textContent=String(state.car+1).padStart(2,'0');$('#car-stats').innerHTML=[['سرعت نهایی',c.top],['شتاب',c.accel],['هندلینگ',c.handling],['ترمز',c.brake],['چسبندگی',c.grip]].map(([n,v])=>`<div class="stat-row"><span>${n}</span><div class="stat-track"><i style="width:${v}%"></i></div><b>${v}</b></div>`).join('');$('#car-selector').innerHTML=cars.map((x,i)=>`<button class="car-choice ${i===state.car?'active':''}" data-car="${i}">${String(i+1).padStart(2,'0')}</button>`).join('');$$('[data-car]').forEach(b=>b.onclick=()=>{state.car=+b.dataset.car;state.color=paintColors[state.car%paintColors.length];setupWorld(state.map,'showcase');renderGarage()});}
$('#select-car').addEventListener('click',()=>{state.selectedCar=state.car;toast(`${cars[state.car].name} انتخاب شد`)});
function renderCustomize(){const c=cars[state.car];$('#custom-car-name').textContent=c.name;const root=$('#custom-content');$$('.custom-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===state.customTab));
  if(state.customTab==='paint')root.innerHTML=`<div class="custom-label">رنگ بدنه را انتخاب کن</div><div class="swatches">${paintColors.map(col=>`<button class="swatch ${state.color.toLowerCase()===col.toLowerCase()?'active':''}" data-color="${col}" style="background:${col}"></button>`).join('')}</div><div class="option-row"><span>افکت رنگ</span><select id="paint-finish"><option>Metallic</option><option>Matte</option><option>Glossy</option><option>Pearl</option></select></div><div class="option-row"><span>شدت بازتاب نور</span><input id="reflect-range" type="range" min="1" max="100" value="78"></div>`;
  if(state.customTab==='wheels')root.innerHTML=`<div class="custom-label">استایل رینگ</div>${wheelStyles.map((w,i)=>`<div class="option-row"><span>${w}</span><button class="text-link" data-wheel="${i}">${state.wheel===i?'انتخاب شده':'انتخاب'}</button></div>`).join('')}<div class="option-row"><span>رنگ رینگ</span><select><option>Chrome Silver</option><option>Matte Black</option><option>Gold</option></select></div><div class="option-row"><span>عرض لاستیک</span><select><option>Standard</option><option>Wide</option><option>Track</option></select></div>`;
  if(state.customTab==='performance')root.innerHTML=`<div class="custom-label">ارتقای فنی · سطح ${state.engine+1}</div><div class="option-row"><span>توربو و موتور</span><select id="engine-up"><option value="0">Stage 1</option><option value="1">Stage 2</option><option value="2">Stage 3</option></select></div><div class="option-row"><span>تنظیم سیستم تعلیق</span><select><option>Street</option><option>Sport</option><option>Track</option></select></div><div class="option-row"><span>ترکیب لاستیک</span><select id="tire-up"><option value="0">Road</option><option value="1">Sport</option><option value="2">Semi-Slick</option></select></div><p style="font-size:9px;color:#7f8d9b;line-height:2">ارتقاها در این نسخه نمایشی روی امتیاز عملکرد و هندلینگ اعمال می‌شوند.</p>`;
  if(state.customTab==='style')root.innerHTML=`<div class="custom-label">جزئیات ظاهری</div><div class="option-row"><span>اسپویلر مسابقه‌ای</span><input id="spoiler-toggle" type="checkbox" ${state.spoiler?'checked':''}></div><div class="option-row"><span>نور نئون زیر بدنه</span><input id="neon-toggle" type="checkbox" ${state.neon?'checked':''}></div><div class="option-row"><span>رنگ نور نئون</span><select><option>Cyan</option><option>Gold</option><option>Violet</option><option>Red</option></select></div><div class="option-row"><span>استیکر بدنه</span><select><option>APEX Racing</option><option>Minimal</option><option>Number 07</option><option>None</option></select></div>`;
  if($('#engine-up'))$('#engine-up').value=String(state.engine);if($('#tire-up'))$('#tire-up').value=String(state.tires);$$('[data-color]').forEach(b=>b.onclick=()=>{state.color=b.dataset.color;renderCustomize();setupWorld(state.map,'showcase')});$$('[data-wheel]').forEach(b=>b.onclick=()=>{state.wheel=+b.dataset.wheel;renderCustomize()});$('#engine-up')?.addEventListener('change',e=>state.engine=+e.target.value);$('#tire-up')?.addEventListener('change',e=>state.tires=+e.target.value);$('#spoiler-toggle')?.addEventListener('change',e=>state.spoiler=e.target.checked);$('#neon-toggle')?.addEventListener('change',e=>state.neon=e.target.checked);
}
$$('.custom-tab').forEach(b=>b.addEventListener('click',()=>{state.customTab=b.dataset.tab;renderCustomize()}));$('#save-custom').addEventListener('click',()=>{setupWorld(state.map,'showcase');toast('تنظیمات ماشین ذخیره شد')});

function renderMapOptions(root){root.innerHTML=maps.map((m,i)=>`<button class="map-option ${i===state.map?'selected':''}" data-map="${i}"><span>MAP 0${i+1}</span>${m.fa}</button>`).join('');$$('[data-map]').forEach(b=>b.onclick=()=>{state.map=+b.dataset.map;renderMapOptions(root);if(root.id==='offline-maps')$('#race-map-name').textContent=maps[state.map].name})}
function fillMapSelect(sel){sel.innerHTML=maps.map((m,i)=>`<option value="${i}">${m.name} · ${m.fa}</option>`).join('')}
fillMapSelect($('#create-map'));fillMapSelect($('#lobby-map'));$('#create-map').value=String(state.map);$('#lobby-map').value=String(state.map);renderMapOptions($('#offline-maps'));
$('#bots-minus').onclick=()=>{state.bots=clamp(state.bots-1,0,8);$('#bots-value').textContent=state.bots};$('#bots-plus').onclick=()=>{state.bots=clamp(state.bots+1,0,8);$('#bots-value').textContent=state.bots};
$$('[data-difficulty]').forEach(b=>b.onclick=()=>{$$('[data-difficulty]').forEach(x=>x.classList.toggle('selected',x===b));state.difficulty=b.dataset.difficulty});
$('#open-offline').onclick=()=>showView('offline');$('#open-online').onclick=()=>showView('online');$('#start-offline').onclick=()=>startRace('offline');$('#view-garage [data-view="customize"]').addEventListener('click',()=>$('#view-customize .back-button').dataset.view='garage');$('#online-customize').onclick=()=>{$('#view-customize .back-button').dataset.view='online';showView('customize');$('#custom-car-name').textContent=cars[state.car].name};

// ---------- Multiplayer networking ----------
let socket=null;
if(typeof window.io==='function'){
  socket=window.io({transports:['websocket','polling'],reconnectionAttempts:5,timeout:6000});
  socket.on('connect',()=>{state.online=true;$('#connection-label').textContent='ONLINE SERVER CONNECTED';updateOnlineStatus()});
  socket.on('disconnect',()=>{state.online=false;$('#connection-label').textContent='SERVER OFFLINE';updateOnlineStatus()});
  socket.on('connect_error',()=>{state.online=false;updateOnlineStatus()});
  socket.on('room:update',room=>{state.room=room;renderLobby(room)});
  socket.on('race:started',payload=>{state.room=payload.room;startRace('online',true)});
  socket.on('race:state',data=>{const car=state.remotes.get(data.id);if(car){car.userData.target={x:data.x,z:data.z,rotation:data.rotation,speed:data.speed}}});
  socket.on('race:finish',data=>{if(data.id!==socket.id)toast(`${data.username} از خط پایان عبور کرد`)});
}
function updateOnlineStatus(){const text=state.online?'سرور آنلاین و آماده است':'سرور در دسترس نیست؛ بازی آفلاین همچنان فعال است';$('#network-status-text').textContent=text;$('#connection-label').textContent=state.online?'ONLINE SERVER CONNECTED':'LOCAL BUILD';$('#online-note').textContent=state.online?'اتصال برقرار است؛ می‌توانی اتاق بسازی یا با کد وارد شوی.':'برای آنلاین واقعی، پروژه را روی Render به‌صورت Web Service اجرا کن.'}
function usernameFrom(id){return (id==='create'?'create-username':'join-username')}
$('#create-room').onclick=()=>{if(!socket||!socket.connected)return toast('سرور آنلاین متصل نیست. ابتدا پروژه را روی Render اجرا کن.');const username=$('#create-username').value.trim()||'Player';socket.emit('room:create',{username,carId:state.car,color:state.color,map:+$('#create-map').value,bots:+$('#create-bots').value,difficulty:$('#create-difficulty').value},res=>{if(!res?.ok)return toast(res?.error||'ساخت اتاق ناموفق بود');state.username=username;state.room=res.room;state.isHost=true;renderLobby(res.room);showView('lobby')})};
$('#join-room').onclick=()=>{if(!socket||!socket.connected)return toast('سرور آنلاین متصل نیست. ابتدا پروژه را روی Render اجرا کن.');const username=$('#join-username').value.trim()||'Player';const roomId=$('#join-code').value.trim().toUpperCase();if(roomId.length<4)return toast('کد اتاق را وارد کن');socket.emit('room:join',{username,roomId,carId:state.car,color:state.color},res=>{if(!res?.ok)return toast(res?.error||'ورود به اتاق ناموفق بود');state.username=username;state.room=res.room;state.isHost=res.room.hostId===socket.id;renderLobby(res.room);showView('lobby')})};
function renderLobby(room){if(!room)return;$('#room-code').textContent=room.id;$('#player-count').textContent=`${room.players.length} / 8 PLAYERS`;$('#lineup').querySelector('.lineup-grid').innerHTML=room.players.map((p,i)=>`<div class="lineup-car"><div class="mini-car" style="--car-color:${p.color}"></div><small>${p.username}${p.id===room.hostId?' ★':''}</small></div>`).join('');$('#player-list').innerHTML=room.players.map(p=>`<div class="player-row"><span class="player-dot" style="--player-color:${p.color}"></span>${p.username}<small>${p.id===room.hostId?'HOST':'READY'}</small></div>`).join('');$('#lobby-map').value=room.map;$('#lobby-bots').value=room.bots;$('#lobby-difficulty').value=room.difficulty;const host=room.hostId===socket?.id;state.isHost=host;['#lobby-map','#lobby-bots','#lobby-difficulty'].forEach(sel=>$(sel).disabled=!host);$('#start-online').disabled=!host;$('#start-online').style.opacity=host?'1':'.4';$('#host-badge').textContent=host?'★ HOST SETTINGS':'GUEST · WAITING FOR HOST';$('#host-hint').textContent=host?'همه آماده‌اند؟ مسابقه را شروع کن.':'منتظر میزبان بمان تا مسابقه را شروع کند.';}
['#lobby-map','#lobby-bots','#lobby-difficulty'].forEach(sel=>$(sel).addEventListener('change',()=>{if(socket&&state.isHost)socket.emit('room:settings',{map:+$('#lobby-map').value,bots:+$('#lobby-bots').value,difficulty:$('#lobby-difficulty').value})}));
$('#copy-code').onclick=()=>{if(state.room){navigator.clipboard?.writeText(state.room.id);toast('کد اتاق کپی شد')}};
$('#leave-room').onclick=()=>{socket?.emit('room:leave');state.room=null;state.isHost=false;showView('online')};
$('#start-online').onclick=()=>{if(!state.isHost)return toast('فقط میزبان می‌تواند مسابقه را شروع کند');socket?.emit('race:start')};

// ---------- Race simulation ----------
function startRace(mode='offline',fromServer=false){state.raceMode=mode;state.racing=true;state.finishSent=false;state.speed=0;state.rotation=0;state.lap=0;state.lastAngle=0;state.raceProgress=0;state.raceStarted=performance.now();state.raceGoAt=state.raceStarted+2700;state.difficulty=mode==='offline'?state.difficulty:(state.room?.difficulty||'normal');if(mode==='online'&&state.room){const player=state.room.players.find(p=>p.id===socket?.id);if(player){state.car=player.carId;state.color=player.color}}setupWorld(state.map=mode==='offline'?state.map:(state.room?.map||0),'race');$('#race-map-name').textContent=maps[state.map].name;$('#lap-display').parentElement.querySelector('small').textContent=state.map===1?'DISTANCE':'LAP';$('#lap-display').textContent=state.map===1?'00%':'01 / 03';$('#race-message').textContent='3';showView('race');state.racing=true;setTimeout(()=>$('#race-message').textContent='2',650);setTimeout(()=>$('#race-message').textContent='1',1300);setTimeout(()=>$('#race-message').textContent='GO!',1950);setTimeout(()=>$('#race-message').textContent='',2700);}
function finishRace(){if(!state.racing)return;state.racing=false;const elapsed=(performance.now()-state.raceStarted)/1000;$('#result-title').textContent='FINISH!';$('#result-copy').textContent=`زمان مسابقه: ${elapsed.toFixed(2)} ثانیه · ${maps[state.map].fa}`;$('#result-modal').classList.add('show');if(state.raceMode==='online'&&!state.finishSent){socket?.emit('race:finish',{username:state.username,time:elapsed});state.finishSent=true}}
function resetPlayer(){if(!state.player)return;state.player.position.set(state.map===1?0:70,0,state.map===1?-88:0);state.rotation=0;state.speed=0;state.player.rotation.y=0;state.player.userData.wheels?.forEach(w=>w.rotation.x=0);state.lap=0;state.lastAngle=0;state.raceProgress=0}
$('#exit-race').onclick=()=>{state.racing=false;$('#result-modal').classList.remove('show');if(state.raceMode==='online'&&state.room)showView('lobby');else showView('home')};$('#race-again').onclick=()=>{$('#result-modal').classList.remove('show');startRace(state.raceMode)};$('#result-home').onclick=()=>{$('#result-modal').classList.remove('show');state.racing=false;showView('home')};
window.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();state.keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==='r'&&state.racing)resetPlayer()});window.addEventListener('keyup',e=>state.keys[e.key.toLowerCase()]=false);
function updateRace(dt){
  if(!state.racing||!state.player||performance.now()<state.raceGoAt)return;
  const k=state.keys,forward=k.w||k.arrowup,back=k.s||k.arrowdown,left=k.a||k.arrowleft,right=k.d||k.arrowright,drift=k[' '];
  const spec=cars[state.car],maxSpeed=(26+spec.top*.28)*(1+state.engine*.06+state.tires*.015),accel=(14+spec.accel*.12)*(1+state.engine*.08);
  if(forward)state.speed+=accel*dt;else if(back)state.speed-=accel*.9*dt;else state.speed*=Math.pow(.985,dt*60);
  if(drift)state.speed*=Math.pow(.965,dt*60);state.speed=clamp(state.speed,-12,maxSpeed);
  const steer=(left?1:0)-(right?1:0),steerPower=(.55+Math.min(Math.abs(state.speed)/maxSpeed,1)*1.25)*(1+state.tires*.06)*(drift?1.35:1);
  state.rotation+=steer*steerPower*dt*(state.speed>=0?1:-1);
  state.player.position.x+=Math.sin(state.rotation)*state.speed*dt;state.player.position.z+=Math.cos(state.rotation)*state.speed*dt;state.player.rotation.y=state.rotation;state.player.userData.wheels?.forEach(w=>w.rotation.x-=state.speed*dt/.69);
  const desert=state.map===1;
  if(desert){
    const distance=clamp((state.player.position.z+100)/2000,0,1);state.raceProgress=distance;
    $('#lap-display').textContent=`${Math.round(distance*100)}%`;
    state.ai.forEach(bot=>{bot.distance+=bot.speed*dt;const t=clamp((bot.distance+120)/2000,0,1),p=desertCurve.getPointAt(t),tan=desertCurve.getTangentAt(t),normal=new THREE.Vector3(tan.z,0,-tan.x).normalize();bot.progress=t;bot.mesh.position.set(p.x+normal.x*bot.lane,0,p.z+normal.z*bot.lane);bot.mesh.rotation.y=Math.atan2(tan.x,tan.z);bot.mesh.userData.wheels?.forEach(w=>w.rotation.x-=bot.speed*dt/.69)});
    if(state.player.position.z>1880)finishRace();
  }else{
    const a=Math.atan2(state.player.position.z/43,state.player.position.x/70);let angle=a<0?a+Math.PI*2:a;if(state.lastAngle>5.3&&angle<1.0)state.lap++;state.lastAngle=angle;state.raceProgress=state.lap+angle/(Math.PI*2);
    state.ai.forEach(bot=>{bot.angle+=bot.speed*dt/52;if(bot.angle>=Math.PI*2){bot.angle-=Math.PI*2;bot.laps++}bot.progress=bot.laps+(bot.angle/(Math.PI*2));bot.mesh.position.set(70*Math.cos(bot.angle),0,43*Math.sin(bot.angle));bot.mesh.rotation.y=Math.atan2(70*Math.sin(bot.angle),43*Math.cos(bot.angle))});
    if(state.lap>=3)finishRace();
  }
  const progress=clamp(desert?state.raceProgress:state.raceProgress/3,0,1);$('#race-progress-bar').style.width=`${progress*100}%`;
  $('#speed-value').textContent=String(Math.round(Math.abs(state.speed)*4.2)).padStart(3,'0');$('#gear-value').textContent=state.speed<0?'R':String(clamp(Math.floor(Math.abs(state.speed)/10)+1,1,6));
  if(!desert)$('#lap-display').textContent=`${String(Math.min(state.lap+1,3)).padStart(2,'0')} / 03`;
  let rank=1;state.ai.forEach(bot=>{if(bot.progress>(desert?state.raceProgress:state.raceProgress))rank++});state.remotes.forEach(car=>{const p=car.userData.progress||0;if(p>state.raceProgress)rank++});$('#position-display').textContent=`${String(rank).padStart(2,'0')} / ${String(1+state.ai.length+state.remotes.size).padStart(2,'0')}`;
  state.remotes.forEach(car=>{const t=car.userData.target;if(t){car.position.x=lerp(car.position.x,t.x,.24);car.position.z=lerp(car.position.z,t.z,.24);car.rotation.y=t.rotation;car.userData.progress=desert?clamp((car.position.z+100)/2000,0,1):(Math.atan2(car.position.z/43,car.position.x/70)+Math.PI*2)%(Math.PI*2)/(Math.PI*2)}});
  if(state.raceMode==='online'&&socket?.connected&&Math.random()<.9)socket.volatile.emit('race:state',{x:state.player.position.x,z:state.player.position.z,rotation:state.rotation,speed:state.speed});
}

function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2600)}
$('#sound-toggle').onclick=()=>{state.audio=!state.audio;$('#sound-toggle').style.color=state.audio?'#e6b64e':'#8c98a5';toast(state.audio?'افکت صوتی در نسخه بعدی اضافه می‌شود':'صدا خاموش شد')};

// ---------- Render loop ----------
let last=performance.now();function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.04);last=now;if(state.racing){updateRace(dt);if(state.player){const p=state.player.position;const forward=new THREE.Vector3(Math.sin(state.rotation),0,Math.cos(state.rotation));const desired=p.clone().add(new THREE.Vector3(-forward.x*17,10,-forward.z*17));camera.position.lerp(desired,.08);camera.lookAt(p.x,1.2,p.z);keyLight.position.set(p.x-58,p.y+112,p.z+48);keyLight.target.position.set(p.x,p.y,p.z);keyLight.target.updateMatrixWorld()}}else if(showcaseCar){showcaseCar.rotation.y+=dt*.16;const target=new THREE.Vector3(0,1,state.map===1?30:0);camera.lookAt(target)}if(desertDust&&state.map===1)desertDust.rotation.y+=dt*.0015;composer.render()};requestAnimationFrame(animate);
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);bloom.setSize(innerWidth,innerHeight)});

// Initial scene and setup
setupWorld(1,'showcase');renderGarage();renderCustomize();updateOnlineStatus();window.__APEX_BOOTED=true;
