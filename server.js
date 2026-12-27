const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const server=http.createServer((q,r)=>{const f=/^\/(car|p9x8|focus|onyx)\.glb/.exec(q.url);if(f){const g=path.join(__dirname,'public',f[1]+'.glb');r.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':fs.statSync(g).size});return fs.createReadStream(g).pipe(r)}r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});fs.createReadStream(path.join(__dirname,'public/index.html')).pipe(r)});
const rooms=new Map();let nid=1;
const txt=s=>String(s||'').replace(/[<>&"']/g,'').slice(0,14)||'Racer';
const col=c=>/^#[0-9a-f]{6}$/i.test(c)?c:'#888888';
const car=c=>({m:Math.min(3,Math.max(0,c?.m|0)),body:col(c?.body),stripe:col(c?.stripe),wheel:col(c?.wheel),glass:col(c?.glass),glow:col(c?.glow),light:col(c?.light),spoiler:(c?.spoiler|0)%3,finish:(c?.finish|0)%3});
const num=(v,a,b)=>Math.min(b,Math.max(a,v|0));
const send=(w,o)=>w.readyState===1&&w.send(JSON.stringify(o));
const all=(r,o,skip)=>r.players.forEach(p=>p!==skip&&send(p,o));
const info=r=>r.players.forEach(p=>send(p,{t:'room',code:r.code,on:r.on,you:p.id,host:r.players[0].id,cfg:r.cfg,players:r.players.map(x=>({id:x.id,name:x.name,car:x.car}))}));
new WebSocketServer({server,maxPayload:8192}).on('connection',ws=>{
 ws.id='p'+nid++;let room;
 ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;
  if((m.t==='create'||m.t==='join')&&!room){
   let r;
   if(m.t==='create'){let c;do c=Math.random().toString(36).slice(2,6).toUpperCase();while(rooms.has(c));r={code:c,players:[],cfg:{map:0,bots:0,diff:1,laps:3},on:false};rooms.set(c,r)}
   else r=rooms.get(String(m.code).toUpperCase());
   if(!r||r.on||r.players.length>=8)return send(ws,{t:'err',msg:!r?'اتاقی با این کد نیست':r.on?'مسابقه شروع شده':'اتاق پر است'});
   room=r;ws.name=txt(m.name);ws.car=car(m.car);r.players.push(ws);info(r);
  }
  if(!room)return;const host=room.players[0]===ws;
  if(m.t==='cfg'&&host&&!room.on){const c=m.cfg||{};room.cfg={map:num(c.map,0,4),bots:num(c.bots,0,7),diff:num(c.diff,0,2),laps:num(c.laps,1,9)};info(room)}
  if(m.t==='start'&&host){room.on=true;all(room,{t:'start',cfg:room.cfg,host:ws.id,players:room.players.map(x=>({id:x.id,name:x.name,car:x.car}))})}
  if(m.t==='st'&&Array.isArray(m.list))all(room,{t:'st',list:m.list.slice(0,8).filter(s=>s&&(s.id===ws.id||(host&&String(s.id).startsWith('b'))))},ws);
  if(m.t==='end'&&host){room.on=false;info(room)}
 });
 ws.on('close',()=>{if(!room)return;room.players=room.players.filter(p=>p!==ws);if(!room.players.length)return rooms.delete(room.code);all(room,{t:'left',id:ws.id,host:room.players[0].id});info(room)});
});
server.listen(process.env.PORT||3000);
