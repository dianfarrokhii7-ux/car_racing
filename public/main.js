import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
import { EffectComposer } from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/postprocessing/OutputPass.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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
  {name:'DUST CANYON',fa:'دره غبار',theme:0x65462f,road:0x39312b,sky:0x241a17,accent:0xe5a34c},
  {name:'ALPINE PASS',fa:'گردنه آلپ',theme:0x82929a,road:0x343d46,sky:0x192a3b,accent:0x9de5ef,snow:true},
  {name:'NIGHT DISTRICT',fa:'منطقه شب',theme:0x222331,road:0x24252d,sky:0x090b18,accent:0xb76aff},
  {name:'TROPIC COAST',fa:'ساحل استوایی',theme:0x28645e,road:0x343b37,sky:0x102d31,accent:0x51e0b0,water:true}
];
const paintColors = ['#daa63d','#e9e9e5','#d84c48','#237fa8','#252a34','#7e58b5','#53a875','#e77e32','#101318'];
const wheelStyles = ['APEX FORGED','CARBON SPLIT','TURBINE X'];
const state = {
  view:'home', car:0, selectedCar:0, color:paintColors[0], wheel:0, spoiler:true, neon:true,
  engine:0, tires:0, bots:5, difficulty:'normal', map:0,
  room:null, isHost:false, username:'Player One', online:false,
  raceMode:'offline', racing:false, raceStarted:0, raceGoAt:0, speed:0, rotation:0,
  player:null, ai:[], remotes:new Map(), keys:{}, lap:0, lastAngle:0, angle:0,
  raceProgress:0, finishSent:false, customTab:'paint', audio:false
};

// ---------- Three.js renderer and cinematic pipeline ----------
const canvas = $('#world');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0b121a, .0028);
const camera = new THREE.PerspectiveCamera(48, innerWidth/innerHeight, .1, 1200);
camera.position.set(105,62,105);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight), .75, .65, .82);
composer.addPass(bloom);
composer.addPass(new OutputPass());
let worldGroup = new THREE.Group(); scene.add(worldGroup);
let showcaseCar = null;
let roadTexture, roadNormal, roadRough;

function canvasTexture(draw, size=512, colorSpace=true){
  const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');draw(ctx,size);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=colorSpace?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=8;return t;
}
function makeTextures(){
  roadTexture=canvasTexture((ctx,s)=>{ctx.fillStyle='#35383c';ctx.fillRect(0,0,s,s);for(let i=0;i<18000;i++){const v=35+Math.random()*65;ctx.fillStyle=`rgba(${v},${v},${v},${Math.random()*.17})`;ctx.fillRect(Math.random()*s,Math.random()*s,1+Math.random()*2,1+Math.random()*2)}for(let i=0;i<40;i++){ctx.strokeStyle='rgba(10,12,15,.16)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(Math.random()*s,Math.random()*s);ctx.lineTo(Math.random()*s,Math.random()*s);ctx.stroke()}});
  roadNormal=canvasTexture((ctx,s)=>{const img=ctx.createImageData(s,s);for(let i=0;i<img.data.length;i+=4){const n=120+Math.random()*16;img.data[i]=n;img.data[i+1]=n;img.data[i+2]=255;img.data[i+3]=255}ctx.putImageData(img,0,0)},256,false);
  roadRough=canvasTexture((ctx,s)=>{ctx.fillStyle='#b8b8b8';ctx.fillRect(0,0,s,s);for(let i=0;i<9000;i++){const v=100+Math.random()*150;ctx.fillStyle=`rgb(${v},${v},${v})`;ctx.fillRect(Math.random()*s,Math.random()*s,2,2)}},256,false);
}
makeTextures();
const hemi = new THREE.HemisphereLight(0xb9d8ed,0x151820,1.35);scene.add(hemi);
const keyLight = new THREE.DirectionalLight(0xffe2b0,3.1);keyLight.position.set(-80,120,60);keyLight.castShadow=true;keyLight.shadow.mapSize.set(2048,2048);keyLight.shadow.camera.left=-160;keyLight.shadow.camera.right=160;keyLight.shadow.camera.top=160;keyLight.shadow.camera.bottom=-160;keyLight.shadow.bias=-.00015;scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x65b9e8,1.6);rimLight.position.set(80,40,-90);scene.add(rimLight);
const fillLight = new THREE.PointLight(0xe4b65b,70,180);fillLight.position.set(0,30,0);scene.add(fillLight);

function paintMaterial(hex){
  const mat=new THREE.MeshPhysicalMaterial({color:hex,metalness:.78,roughness:.22,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:1.2});
  mat.onBeforeCompile=(shader)=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n float fresnelRim = pow(1.0 - max(dot(normalize(normal), normalize(vViewPosition)), 0.0), 3.0);\n totalEmissiveRadiance += vec3(0.10,0.16,0.20) * fresnelRim * 0.65;`);
  };
  return mat;
}
function createCar(index,color){
  const spec=cars[index];const group=new THREE.Group();group.userData={carIndex:index};
  const bodyMat=paintMaterial(color||spec.body);const dark=new THREE.MeshStandardMaterial({color:0x10151b,metalness:.6,roughness:.28});const glass=new THREE.MeshPhysicalMaterial({color:0x172b3b,metalness:.35,roughness:.12,transparent:true,opacity:.88,clearcoat:1});const chrome=new THREE.MeshStandardMaterial({color:0x9ca8ae,metalness:.9,roughness:.18});
  const body=new THREE.Mesh(new THREE.BoxGeometry(spec.shape===3?4.3:3.9,.85,spec.shape===4?7.2:6.5),bodyMat);body.position.y=.95;body.castShadow=true;body.receiveShadow=true;group.add(body);
  const hood=new THREE.Mesh(new THREE.BoxGeometry(3.75,.28,2.1),bodyMat);hood.position.set(0,1.25,2.05);hood.castShadow=true;group.add(hood);
  const cabin=new THREE.Mesh(new THREE.BoxGeometry(2.75,.92,2.65),glass);cabin.position.set(0,1.68,-.45);cabin.castShadow=true;group.add(cabin);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(2.65,.13,1.75),bodyMat);roof.position.set(0,2.16,-.48);group.add(roof);
  const front=new THREE.Mesh(new THREE.BoxGeometry(3.25,.12,.22),dark);front.position.set(0,.67,3.22);group.add(front);
  const rear=new THREE.Mesh(new THREE.BoxGeometry(3.2,.18,.2),dark);rear.position.set(0,.68,-3.22);group.add(rear);
  const wheelMat=new THREE.MeshStandardMaterial({color:0x080a0d,roughness:.85});const rimTone=state.wheel===1?0x303943:state.wheel===2?0xd4ad5b:0xb6b9bc;const rimMat=new THREE.MeshStandardMaterial({color:rimTone,metalness:.95,roughness:.2});
  for(const x of [-2.02,2.02])for(const z of [-2.05,2.05]){const tire=new THREE.Mesh(new THREE.CylinderGeometry(.68,.68,.38,24),wheelMat);tire.rotation.z=Math.PI/2;tire.position.set(x,.68,z);tire.castShadow=true;group.add(tire);const rim=new THREE.Mesh(new THREE.CylinderGeometry(.38,.38,.4,16),rimMat);rim.rotation.z=Math.PI/2;rim.position.set(x*1.01,.68,z);group.add(rim)}
  const headMat=new THREE.MeshStandardMaterial({color:0xeaf9ff,emissive:0x9edfff,emissiveIntensity:2.4});for(const x of [-1.25,1.25]){const lamp=new THREE.Mesh(new THREE.BoxGeometry(.8,.16,.12),headMat);lamp.position.set(x,1.02,3.3);group.add(lamp)}
  const tailMat=new THREE.MeshStandardMaterial({color:0xff3434,emissive:0xff1010,emissiveIntensity:1.6});for(const x of [-1.25,1.25]){const lamp=new THREE.Mesh(new THREE.BoxGeometry(.75,.13,.12),tailMat);lamp.position.set(x,1.03,-3.3);group.add(lamp)}
  if(spec.shape!==4&&state.spoiler){const spoiler=new THREE.Group();const bar=new THREE.Mesh(new THREE.BoxGeometry(3.5,.12,.55),bodyMat);bar.position.y=2.1;bar.position.z=-2.9;spoiler.add(bar);for(const x of [-1.25,1.25]){const post=new THREE.Mesh(new THREE.BoxGeometry(.1,.55,.12),chrome);post.position.set(x,1.85,-2.9);spoiler.add(post)}group.add(spoiler)}
  if(state.neon){const glow=new THREE.PointLight(new THREE.Color(color||spec.body),10,10);glow.position.set(0,.3,0);group.add(glow)}
  group.scale.setScalar(index===3?1.04:1);return group;
}
function makeNameplate(name,color='#e6b64e'){
  const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='rgba(5,10,16,.72)';ctx.beginPath();ctx.roundRect(8,10,496,108,18);ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#fff';ctx.font='bold 44px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(name).slice(0,18),256,65);const tex=new THREE.CanvasTexture(c);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));sprite.scale.set(10,2.5,1);sprite.position.y=7;return sprite;
}
function clearWorld(){while(worldGroup.children.length){const o=worldGroup.children[0];worldGroup.remove(o);o.traverse?.(n=>{if(n.geometry)n.geometry.dispose();if(n.material){if(Array.isArray(n.material))n.material.forEach(m=>m.dispose());else n.material.dispose()}})}showcaseCar=null;state.player=null;state.ai=[];state.remotes.clear()}
function trackGeometry(a=70,b=43,width=15){const verts=[],uv=[],idx=[],segments=240;for(let i=0;i<=segments;i++){const t=i/segments*Math.PI*2;const x=a*Math.cos(t),z=b*Math.sin(t);const nx=Math.cos(t),nz=Math.sin(t);for(const side of [-1,1]){verts.push(x+nx*width/2*side,.06,z+nz*width/2*side);uv.push(i/segments*12,(side+1)/2)}}for(let i=0;i<segments;i++){const n=i*2;idx.push(n,n+1,n+2,n+1,n+3,n+2)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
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
  if(m.water){const waterMat=new THREE.MeshPhysicalMaterial({color:0x123e53,metalness:.52,roughness:.12,clearcoat:1,clearcoatRoughness:.05,transparent:true,opacity:.94});const water=new THREE.Mesh(new THREE.PlaneGeometry(600,600),waterMat);water.rotation.x=-Math.PI/2;water.position.set(-210,-.05,-180);worldGroup.add(water);for(let i=0;i<20;i++){const caustic=new THREE.Mesh(new THREE.RingGeometry(3+i*.3,3.2+i*.3,40),new THREE.MeshBasicMaterial({color:m.accent,transparent:true,opacity:.07,side:THREE.DoubleSide}));caustic.rotation.x=-Math.PI/2;caustic.position.set(-230+Math.random()*130,.02,-230+Math.random()*130);worldGroup.add(caustic)}}
  // volumetric-looking light shafts
  for(let i=0;i<5;i++){const shaft=new THREE.Mesh(new THREE.ConeGeometry(18,100,24,1,true),new THREE.MeshBasicMaterial({color:m.accent,transparent:true,opacity:.025,side:THREE.DoubleSide,depthWrite:false}));shaft.position.set(-80+i*42,48,-90-i*15);worldGroup.add(shaft)}
}
function setupWorld(mapIndex=0,mode='showcase'){
  clearWorld();const m=maps[mapIndex];scene.background=new THREE.Color(m.sky);scene.fog=new THREE.FogExp2(m.sky,.0025);hemi.color.set(mapIndex===2?0xcde6ff:0xb9d8ed);keyLight.color.set(mapIndex===1?0xffc58a:0xffe2b0);rimLight.color.set(m.accent);fillLight.color.set(m.accent);
  addScenery(mapIndex);
  if(mode==='showcase'){
    const platform=new THREE.Mesh(new THREE.CylinderGeometry(23,25,1.2,96),new THREE.MeshStandardMaterial({color:0x101820,metalness:.65,roughness:.28}));platform.position.y=.25;platform.receiveShadow=true;worldGroup.add(platform);const ring=new THREE.Mesh(new THREE.TorusGeometry(21,.12,8,120),new THREE.MeshBasicMaterial({color:m.accent}));ring.rotation.x=Math.PI/2;ring.position.y=.9;worldGroup.add(ring);
    showcaseCar=createCar(state.car,state.color);showcaseCar.position.set(0,1,0);showcaseCar.rotation.y=-.48;worldGroup.add(showcaseCar);camera.position.set(35,19,45);camera.lookAt(0,1,0);
  } else {
    state.player=createCar(state.car,state.color);state.player.position.set(70,0,0);state.player.rotation.y=0;worldGroup.add(state.player);if(state.raceMode==='online')state.player.add(makeNameplate(state.username,state.color));
    if(state.raceMode==='online'&&state.room){const players=state.room.players||[];players.forEach((p,i)=>{if(p.id===socket?.id)return;const remote=createCar(p.carId,p.color);remote.position.set(70-i*8,0,-8);worldGroup.add(remote);remote.add(makeNameplate(p.username,p.color));state.remotes.set(p.id,remote)})}
    const count=state.raceMode==='offline'?state.bots:(state.room?.bots||0);const diffScale={easy:.75,normal:.9,hard:1.02,legend:1.12}[state.difficulty]||.9;
    for(let i=0;i<count;i++){const botIndex=(i+1)%cars.length;const bot=createCar(botIndex,paintColors[(i+2)%paintColors.length]);const angle=(i+1)*.18;bot.position.set(70*Math.cos(angle),0,43*Math.sin(angle));bot.rotation.y=0;bot.add(makeNameplate(['AI_RAVEN','DRIFT_KING','APEX_07','GHOST','TURBO_X','NOVA_AI','REDLINE','ZERO'][i%8],'#9fb5c7'));worldGroup.add(bot);state.ai.push({mesh:bot,angle,laps:0,lastAngle:angle,speed:(state.difficulty==='easy'?20:state.difficulty==='hard'?32:state.difficulty==='legend'?37:27)*diffScale,progress:angle/(Math.PI*2),name:'AI'})}
    camera.position.set(85,28,58);camera.lookAt(70,0,0);
  }
}

// ---------- UI navigation and garage ----------
function showView(name){state.view=name;$$('.view').forEach(v=>v.classList.toggle('active',v.id===`view-${name}`));if(name==='home'||name==='garage'||name==='customize'){setupWorld(state.map,'showcase');if(name==='home')camera.position.set(110,48,75)}if(name==='garage')renderGarage();if(name==='customize')renderCustomize();if(name==='offline'){renderMapOptions($('#offline-maps'));$('#offline-car-name').textContent=cars[state.car].name;$('#offline-car-class').textContent=cars[state.car].class}if(name==='online')updateOnlineStatus();}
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
fillMapSelect($('#create-map'));fillMapSelect($('#lobby-map'));renderMapOptions($('#offline-maps'));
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
function startRace(mode='offline',fromServer=false){state.raceMode=mode;state.racing=true;state.finishSent=false;state.speed=0;state.rotation=0;state.lap=0;state.lastAngle=0;state.raceProgress=0;state.raceStarted=performance.now();state.raceGoAt=state.raceStarted+2700;state.difficulty=mode==='offline'?state.difficulty:(state.room?.difficulty||'normal');if(mode==='online'&&state.room){const player=state.room.players.find(p=>p.id===socket?.id);if(player){state.car=player.carId;state.color=player.color}}setupWorld(state.map=mode==='offline'?state.map:(state.room?.map||0),'race');$('#race-map-name').textContent=maps[state.map].name;$('#race-message').textContent='3';showView('race');state.racing=true;setTimeout(()=>$('#race-message').textContent='2',650);setTimeout(()=>$('#race-message').textContent='1',1300);setTimeout(()=>$('#race-message').textContent='GO!',1950);setTimeout(()=>$('#race-message').textContent='',2700);}
function finishRace(){if(!state.racing)return;state.racing=false;const elapsed=(performance.now()-state.raceStarted)/1000;$('#result-title').textContent='FINISH!';$('#result-copy').textContent=`زمان مسابقه: ${elapsed.toFixed(2)} ثانیه · ${maps[state.map].fa}`;$('#result-modal').classList.add('show');if(state.raceMode==='online'&&!state.finishSent){socket?.emit('race:finish',{username:state.username,time:elapsed});state.finishSent=true}}
function resetPlayer(){if(!state.player)return;state.player.position.set(70,0,0);state.rotation=0;state.speed=0;state.player.rotation.y=0;state.lap=0;state.lastAngle=0;state.raceProgress=0}
$('#exit-race').onclick=()=>{state.racing=false;$('#result-modal').classList.remove('show');if(state.raceMode==='online'&&state.room)showView('lobby');else showView('home')};$('#race-again').onclick=()=>{$('#result-modal').classList.remove('show');startRace(state.raceMode)};$('#result-home').onclick=()=>{$('#result-modal').classList.remove('show');state.racing=false;showView('home')};
window.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();state.keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==='r'&&state.racing)resetPlayer()});window.addEventListener('keyup',e=>state.keys[e.key.toLowerCase()]=false);
function updateRace(dt){if(!state.racing||!state.player||performance.now()<state.raceGoAt)return;const k=state.keys;const forward=k.w||k.arrowup,back=k.s||k.arrowdown,left=k.a||k.arrowleft,right=k.d||k.arrowright,drift=k[' '];const spec=cars[state.car];const maxSpeed=(26+spec.top*.28)*(1+state.engine*.06+state.tires*.015);const accel=(14+spec.accel*.12)*(1+state.engine*.08);if(forward)state.speed+=accel*dt;else if(back)state.speed-=accel*.9*dt;else state.speed*=Math.pow(.985,dt*60);if(drift)state.speed*=Math.pow(.965,dt*60);state.speed=clamp(state.speed,-12,maxSpeed);const steer=(left?1:0)-(right?1:0);const steerPower=(.55+Math.min(Math.abs(state.speed)/maxSpeed,1)*1.25)*(1+state.tires*.06)*(drift?1.35:1);state.rotation+=steer*steerPower*dt*(state.speed>=0?1:-1);state.player.position.x+=Math.sin(state.rotation)*state.speed*dt;state.player.position.z+=Math.cos(state.rotation)*state.speed*dt;state.player.rotation.y=state.rotation;
  const a=Math.atan2(state.player.position.z/43,state.player.position.x/70);let angle=a<0?a+Math.PI*2:a;if(state.lastAngle>5.3&&angle<1.0)state.lap++;state.lastAngle=angle;state.raceProgress=state.lap+angle/(Math.PI*2);const progress=clamp(state.raceProgress/3,0,1);$('#race-progress-bar').style.width=`${progress*100}%`;$('#speed-value').textContent=String(Math.round(Math.abs(state.speed)*4.2)).padStart(3,'0');$('#gear-value').textContent=state.speed<0?'R':String(clamp(Math.floor(Math.abs(state.speed)/10)+1,1,6));$('#lap-display').textContent=`${String(Math.min(state.lap+1,3)).padStart(2,'0')} / 03`;
  let rank=1;state.ai.forEach(bot=>{if(bot.progress>state.raceProgress)rank++});state.remotes.forEach(car=>{const p=car.userData.progress||0;if(p>state.raceProgress)rank++});$('#position-display').textContent=`${String(rank).padStart(2,'0')} / ${String(1+state.ai.length+state.remotes.size).padStart(2,'0')}`;
  state.ai.forEach(bot=>{bot.angle+=bot.speed*dt/52;if(bot.angle>=Math.PI*2){bot.angle-=Math.PI*2;bot.laps++}bot.progress=bot.laps+(bot.angle/(Math.PI*2));bot.mesh.position.set(70*Math.cos(bot.angle),0,43*Math.sin(bot.angle));bot.mesh.rotation.y=Math.atan2(70*Math.sin(bot.angle),43*Math.cos(bot.angle))});
  state.remotes.forEach(car=>{const t=car.userData.target;if(t){car.position.x=lerp(car.position.x,t.x,.24);car.position.z=lerp(car.position.z,t.z,.24);car.rotation.y=t.rotation;car.userData.progress=(Math.atan2(car.position.z/43,car.position.x/70)+Math.PI*2)%(Math.PI*2)/(Math.PI*2)}});
  if(state.raceMode==='online'&&socket?.connected&&Math.random()<.9)socket.volatile.emit('race:state',{x:state.player.position.x,z:state.player.position.z,rotation:state.rotation,speed:state.speed});
  if(state.lap>=3)finishRace();
}

function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2600)}
$('#sound-toggle').onclick=()=>{state.audio=!state.audio;$('#sound-toggle').style.color=state.audio?'#e6b64e':'#8c98a5';toast(state.audio?'افکت صوتی در نسخه بعدی اضافه می‌شود':'صدا خاموش شد')};

// ---------- Render loop ----------
let last=performance.now();function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.04);last=now;if(state.racing){updateRace(dt);if(state.player){const p=state.player.position;const forward=new THREE.Vector3(Math.sin(state.rotation),0,Math.cos(state.rotation));const desired=p.clone().add(new THREE.Vector3(-forward.x*17,10,-forward.z*17));camera.position.lerp(desired,.08);camera.lookAt(p.x,1.2,p.z)}}else if(showcaseCar){showcaseCar.rotation.y+=dt*.16;const target=new THREE.Vector3(0,1,0);camera.lookAt(target)}composer.render()};requestAnimationFrame(animate);
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);bloom.setSize(innerWidth,innerHeight)});

// Initial scene and setup
setupWorld(0,'showcase');renderGarage();renderCustomize();updateOnlineStatus();
