// Dựng một tập "Mặt cắt 3D".
//   node build.mjs --tap moi --voice giong.mp3 --times thoi-gian.json --out ket-qua.mp4 [--work thu-muc-tam] [--workers 2]
//   node build.mjs --tap moi --stills out-anh            -> 1 ảnh tĩnh mỗi câu (75% câu), không cần giọng
//   node build.mjs --tap moi --stills out-anh --at 3.2,7  -> ảnh ở các giây chỉ định
// times.json: {"lines":[{"text","start","end","words"?:[["từ",giây trong file giọng],...]}],"channel"?:"@tên kênh"}. Bỏ --times thì dùng tap/<tập>/kich-ban.json.
// Tập có tap/<tập>/phim.blend thì hình do Blender vẽ (lib/blender.mjs), 24 khung/giây; thêm --nhap 1 để vẽ nhanh, nhỏ và ít mẫu.
// stdout: mỗi dòng một JSON {"step","percent"} để hiện thanh tiến độ. Lỗi thì thoát mã 1.
import {KEYS} from './lib/ma-hoa.mjs';import puppeteer from 'puppeteer-core';import http from 'http';import fs from 'fs';import path from 'path';import os from 'os';import {createHash} from 'crypto';import {spawn,spawnSync} from 'child_process';import {fileURLToPath} from 'url';import {FPS as BFPS,film} from './lib/blender.mjs';
const ROOT=path.dirname(fileURLToPath(import.meta.url)),A={};{const v=process.argv.slice(2);for(let i=0;i<v.length;i+=2)A[v[i].replace(/^--/,'')]=v[i+1]}
const say=(step,percent)=>console.log(JSON.stringify({step,percent})),die=m=>{console.error('LỖI: '+m);process.exit(1)};
const SEG=150,GAP=+(A.gap||.38),LEAD=.2,TAP=A.tap||die('thiếu --tap');if(!/^[\w-]+$/.test(TAP)||!fs.existsSync(path.join(ROOT,'tap',TAP,'scene.js')))die('không có tập '+TAP);
const BLENDER=fs.existsSync(path.join(ROOT,'tap',TAP,'phim.blend')),FPS=BLENDER?BFPS:30;
const FF=process.env.FFMPEG_PATH||'ffmpeg',FP=process.env.FFPROBE_PATH||'ffprobe',PY=process.env.PYTHON_PATH||(process.platform==='win32'?'python':'python3');
const CH=process.env.CHROME_PATH||['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser','C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f=>fs.existsSync(f))||die('không thấy Chrome, đặt CHROME_PATH');
Object.assign(process.env,{PYTHONUTF8:'1',PYTHONIOENCODING:'utf-8'});
const run=(c,a)=>{const r=spawnSync(c,a,{encoding:'utf8',maxBuffer:1e8});if(r.error||r.status!==0)die(`${path.basename(c)}: ${r.error?.message||r.stderr.slice(-1200)}`);return r.stdout+r.stderr};
const WORK=path.resolve(A.work||fs.mkdtempSync(path.join(os.tmpdir(),'matcat3d-')));fs.mkdirSync(path.join(WORK,'vo'),{recursive:true});fs.mkdirSync(path.join(WORK,'seg'),{recursive:true});
// 1. thời gian: xếp lại các câu cách nhau GAP giây; giờ từng từ lấy từ words; không có thì theo chỗ ngắt trong giọng (lib/words.py), chưa có giọng thì chia theo âm tiết
const file=JSON.parse(fs.readFileSync(A.times||path.join(ROOT,'tap',TAP,'kich-ban.json'),'utf8')),src=file.lines;if(!src?.length)die('times không có câu nào');
if(A.voice)src.forEach((l,i)=>run(FF,['-y','-loglevel','error','-i',A.voice,'-af',`atrim=${Math.max(0,l.start)}:${l.end+.12},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,areverse,afade=t=in:d=0.04,areverse`,'-ac','1','-ar','44100',path.join(WORK,'vo',`s${i+1}.wav`)]));
if(A.voice&&!src.some(l=>l.words)){const f=path.join(WORK,'lines.json');fs.writeFileSync(f,JSON.stringify(src));const r=JSON.parse(run(PY,[path.join(ROOT,'lib','words.py'),WORK,f]).trim().split('\n')[0]);src.forEach((l,i)=>{l.words=l.text.trim().split(/\s+/).map((q,k)=>[q,l.start+r[i][k]])})}
let cur=LEAD;const lines=src.map((l,i)=>{const d=l.end-l.start;if(!(d>.2))die(`câu ${i+1} sai thời gian`);const w=l.text.trim().split(/\s+/);let words;
 if(l.words?.length===w.length)words=w.map((q,k)=>[q,+(cur+l.words[k][1]-l.start).toFixed(5)]);
 else{const wt=w.map((q,k)=>k===w.length-1?1:1+(/[,:]$/.test(q)?.55:/[.?!]$/.test(q)?1.1:0)),s=wt.reduce((a,b)=>a+b);let c=0;words=w.map((q,k)=>{const r=[q,+(cur+d*c/s).toFixed(5)];c+=wt[k];return r})}
 const o={name:'s'+(i+1),t0:+cur.toFixed(5),dur:+d.toFixed(3),words};cur+=d+GAP;if(BLENDER)cur=Math.ceil(cur*FPS-.01)/FPS;return o}); // câu bắt đầu đúng khung: xem lib/khung.js
const END=+(cur-GAP+.4).toFixed(2),NF=Math.floor(END*FPS);fs.writeFileSync(path.join(WORK,'time.json'),JSON.stringify({lines,end:END,...(file.channel?{channel:String(file.channel)}:{})}));
// 2. máy chủ file nội bộ + trang dựng
const mt={'.js':'text/javascript','.html':'text/html','.json':'application/json','.ttf':'font/ttf','.jpg':'image/jpeg','.png':'image/png'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=u==='/time.json'?path.join(WORK,'time.json'):path.join(ROOT,path.normalize(u));if(u!=='/time.json'&&!f.startsWith(ROOT+path.sep)){r.writeHead(403);return r.end()}fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':mt[path.extname(f)]||'application/octet-stream'});r.end(d)})});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const args=['--no-sandbox','--ignore-gpu-blocklist'];if(!process.env.GPU)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
const CAU=BLENDER&&!A.stills&&JSON.parse(fs.readFileSync(path.join(ROOT,'tap',TAP,'blender.json'),'utf8')).tung_cau;
const open=async()=>{const b=await puppeteer.launch({executablePath:CH,headless:true,protocolTimeout:600000,args}),g=await b.newPage();const er=[];g.on('pageerror',e=>er.push(e.message));g.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))er.push(m.text())});await g.goto(`http://127.0.0.1:${srv.address().port}/lib/index.html?tap=${TAP}${CAU?'&tung_cau='+FPS:''}`);await g.waitForFunction('window.ready||window.loi',{timeout:120000});const l=await g.evaluate('window.loi');if(l)die('cảnh: '+l);return{b,g,er}};
const shot=async(g,t)=>Buffer.from((await g.evaluate(t=>window.draw(t),t)).split(',')[1],'base64');
if(A.stills){fs.mkdirSync(A.stills,{recursive:true});const{b,g,er}=await open(),ts=A.at?A.at.split(',').map(Number):lines.map(l=>l.t0+l.dur*.75);for(let i=0;i<ts.length;i++){fs.writeFileSync(path.join(A.stills,A.at?`t${ts[i].toFixed(2)}.jpg`:`cau-${String(i+1).padStart(2,'0')}.jpg`),await shot(g,ts[i]));say('ảnh tĩnh',Math.round((i+1)/ts.length*100))}await b.close();if(er.length)die('cảnh báo từ cảnh: '+[...new Set(er)].join(' | ').slice(0,800));process.exit(0)}
const OUT=path.resolve(A.out||die('thiếu --out'));
// 3. tiếng
run(PY,[path.join(ROOT,'lib','mix.py'),WORK,TAP]);say('tiếng',5);
const raw=path.join(WORK,'mix_raw.wav'),mix=path.join(WORK,'mix.wav'),AF='acompressor=threshold=-12dB:ratio=2:attack=12:release=180';
const I=+run(FF,['-hide_banner','-i',raw,'-af',AF+',ebur128','-f','null','-']).match(/I:\s+(-?[\d.]+) LUFS/g).pop().match(/-?[\d.]+/)[0];
run(FF,['-y','-loglevel','error','-i',raw,'-af',`${AF},volume=${(-14-I).toFixed(2)}dB,aresample=192000,alimiter=limit=0.80:attack=3:release=60:level=0,aresample=48000`,'-c:a','pcm_s24le',mix]);
if(BLENDER){const{b,g,er}=await open();try{await film({page:g,tap:path.join(ROOT,'tap',TAP),work:WORK,mix,out:OUT,frames:NF,draft:!!A.nhap,ff:FF,say,progress:(last=>k=>{const p=5+Math.round(k*85);if(p!==last)say('dựng hình',last=p)})(0)})}catch(e){die(e.message)}await b.close();if(er.length)die('cảnh báo từ cảnh: '+[...new Set(er)].join(' | ').slice(0,800));say('xong',100);process.exit(0)}
// 4. hình: chia đoạn, dựng song song
const jobs=[];for(let a=0;a<NF;a+=SEG)jobs.push([a,Math.min(NF,a+SEG),path.join(WORK,'seg',String(a).padStart(6,'0')+'.mp4')]);const count=f=>+run(FP,['-v','error','-show_entries','stream=nb_frames','-of','default=nw=1:nk=1',f]);
// chạy tiếp: cùng --work, cùng lời và cảnh thì dùng lại đoạn đã xong
const key=createHash('sha1').update(['time.json'].map(f=>fs.readFileSync(path.join(WORK,f))).join('')+fs.readFileSync(path.join(ROOT,'lib','engine.js'))+fs.readFileSync(path.join(ROOT,'tap',TAP,'scene.js'))).digest('hex'),kf=path.join(WORK,'seg','key.txt');
const same=fs.existsSync(kf)&&fs.readFileSync(kf,'utf8')===key;fs.writeFileSync(kf,key);const list=jobs.filter(([a,z,f])=>!(same&&fs.existsSync(f)&&count(f)===z-a));let done=NF-list.reduce((s,[a,z])=>s+z-a,0);const errs=[];
const worker=async()=>{const{b,g,er}=await open();for(let j;j=list.shift();){const[a,z,f]=j,tmp=f.replace('.mp4','.part.mp4');const p=spawn(FF,['-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-framerate',''+FPS,'-i','-','-vf','noise=alls=4:allf=t,format=yuv420p','-c:v','libx264','-crf','21','-preset','veryfast',...KEYS(FPS),'-maxrate','10M','-bufsize','20M','-threads','1','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',tmp],{stdio:['pipe','ignore','inherit']});const end=new Promise(r=>p.on('close',r));for(let i=a;i<z;i++){if(!p.stdin.write(await shot(g,i/FPS)))await new Promise(r=>p.stdin.once('drain',r));if(++done%30===0)say('dựng hình',5+Math.round(done/NF*90))}p.stdin.end();if(await end)die('ffmpeg đoạn '+a);const n=count(tmp);if(n!==z-a)die(`đoạn ${a}: ${n}/${z-a} khung`);fs.renameSync(tmp,f)}await b.close();errs.push(...er)};
await Promise.all(Array.from({length:Math.min(list.length,+(A.workers||Math.max(1,Math.min(4,os.cpus().length))))},worker));if(errs.length)die('cảnh báo từ cảnh: '+[...new Set(errs)].join(' | ').slice(0,800));
// 5. ghép
const li=path.join(WORK,'seg.txt');fs.writeFileSync(li,jobs.map(j=>`file '${j[2].replace(/\\/g,'/')}'`).join('\n'));
const tmpOut=OUT.replace(/\.mp4$/i,'')+'.part.mp4';run(FF,['-y','-loglevel','error','-f','concat','-safe','0','-i',li,'-i',mix,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',tmpOut]);fs.renameSync(tmpOut,OUT);say('xong',100);srv.close();process.exit(0);
