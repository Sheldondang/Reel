// Tạo phim.blend cho một tập từ chính scene.js của nó: mỗi vật của cảnh thành một vật Blender cùng hình, chất liệu lấy theo tên
// (material.name, xem lib/tao-blend.py). Chạy khi cảnh thêm, bớt hay đổi hình vật; đổi chuyển động hay lời thì không cần.
//   node lib/tao-blend.mjs <tập>        cần Blender 5.3 trở lên, Chrome
import puppeteer from 'puppeteer-core';import http from 'http';import fs from 'fs';import os from 'os';import path from 'path';import {fileURLToPath} from 'url';import {spawnSync} from 'child_process';import {findBlender} from './blender.mjs';
const ROOT=path.dirname(path.dirname(fileURLToPath(import.meta.url))),TAP=process.argv[2],dir=path.join(ROOT,'tap',TAP),W=fs.mkdtempSync(path.join(os.tmpdir(),'tao-blend-'));
const CH=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/chromium','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(f=>fs.existsSync(f));
const lines=JSON.parse(fs.readFileSync(path.join(dir,'kich-ban.json'),'utf8')).lines.map((l,i)=>({name:'s'+(i+1),t0:l.start,dur:l.end-l.start,words:l.text.split(/\s+/).map((w,k,a)=>[w,l.start+(l.end-l.start)*k/a.length])}));
const time=JSON.stringify({lines,end:lines.at(-1).t0+lines.at(-1).dur+.4}),mt={'.js':'text/javascript','.html':'text/html','.ttf':'font/ttf'};
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];if(u==='/time.json')return r.end(time);fs.readFile(path.join(ROOT,path.normalize(u)),(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':mt[path.extname(u)]||'application/octet-stream'});r.end(d)})});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const b=await puppeteer.launch({executablePath:CH,headless:true,protocolTimeout:600000,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),g=await b.newPage();g.on('pageerror',e=>console.error(e.message));
await g.goto(`http://127.0.0.1:${srv.address().port}/lib/index.html?tap=${TAP}`);await g.waitForFunction('window.ready||window.loi',{timeout:120000});const loi=await g.evaluate('window.loi');if(loi)throw Error(loi);
const data=await g.evaluate(async()=>{const{S}=await import('/lib/engine.js');const first=o=>[].concat(o.material)[0],meshes=[],pools=[];const arr=a=>a?Array.from(a.array,v=>+v.toFixed(5)):null;
 const geo=o=>({p:arr(o.geometry.attributes.position),i:o.geometry.index?Array.from(o.geometry.index.array):null,c:arr(o.geometry.attributes.color),mat:first(o).name,col:'#'+first(o).color.getHexString()});
 S.traverse(o=>{if(!o.isMesh||first(o).side===1)return;(o.isInstancedMesh?pools:meshes).push(geo(o))});return JSON.stringify({meshes,pools})});
await b.close();srv.close();fs.writeFileSync(path.join(W,'hinh.json'),data);const d=JSON.parse(data),names=d.pools.map((_,i)=>'dan'+i);
fs.writeFileSync(path.join(dir,'blender.json'),JSON.stringify({objects:d.meshes.length,meshes:d.meshes.map((_,i)=>i),pools:names,puffs:46,dead_from:1,tung_cau:true})+'\n');
const r=spawnSync(findBlender().exe,['-b','--disable-autoexec',path.join(ROOT,'tap','moi-blender','phim.blend'),'--python-exit-code','1','--python',path.join(ROOT,'lib','tao-blend.py'),'--',path.join(W,'hinh.json'),path.join(dir,'phim.blend')],{encoding:'utf8',maxBuffer:1e8});
if(r.status!==0)throw Error((r.stdout+r.stderr).slice(-2500));console.log(d.meshes.length,'vật,',names.length,'đàn');fs.rmSync(W,{recursive:true,force:true});
