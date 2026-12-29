// Hình của một tập có phim.blend: Blender vẽ từng khung (lib/phim.py), nhãn và phụ đề của scene.js đặt lên trên.
import fs from 'fs';import path from 'path';import os from 'os';import {createHash} from 'crypto';import {fileURLToPath} from 'url';import {spawn,spawnSync} from 'child_process';
import {KEYS} from './ma-hoa.mjs';import {keys} from './khung.js';
export const FPS=24;
const CHUNK=60,W=1080,H=1920;

// Nơi có thể có Blender: BLENDER_PATH, PATH, bản cài thường, rồi bản Microsoft Store (Windows thường không cho
// chương trình khác gọi bản này: EPERM; vẫn thử để báo đúng lý do).
const places=function*(){
 if(process.env.BLENDER_PATH){yield process.env.BLENDER_PATH;return}
 yield 'blender';
 if(process.platform==='darwin')yield '/Applications/Blender.app/Contents/MacOS/Blender';
 if(process.platform!=='win32')return;
 for(const root of[process.env.ProgramFiles,process.env['ProgramFiles(x86)']]){const f=root&&path.join(root,'Blender Foundation');if(f&&fs.existsSync(f))for(const v of fs.readdirSync(f).sort().reverse())yield path.join(f,v,'blender.exe')}
 const store=spawnSync('powershell',['-NoProfile','-Command','(Get-AppxPackage BlenderFoundation.Blender*).InstallLocation'],{encoding:'utf8'}).stdout||'';
 for(const f of store.split(/\r?\n/).filter(Boolean))yield path.join(f.trim(),'Blender','blender.exe');
};
export const findBlender=()=>{const tried=[];for(const exe of places()){const r=spawnSync(exe,['--version'],{encoding:'utf8',timeout:60000}),v=/Blender (\d+)\.(\d+)/.exec(r.stdout||'');if(v)return{exe,major:+v[1],minor:+v[2]};tried.push(`${exe}: ${r.error?.code||'không trả lời'}`)}
 throw Error(`máy ${os.hostname()} chưa chạy được Blender, hãy cài Blender 5.3 trở lên từ blender.org (bản Microsoft Store không cho tool gọi) hoặc đặt BLENDER_PATH (đã thử ${tried.join('; ')})`)};

// Dọn kho khung: bỏ tập quá 30 ngày không dựng lại; ổ đĩa còn dưới 20 GB thì bỏ thêm từ tập cũ nhất, trừ tập đang dựng.
const free=d=>{const s=fs.statfsSync(d);return s.bavail*s.bsize};
export const tidy=(store,keep,left=()=>free(store))=>{const drop=p=>fs.rmSync(p,{recursive:true,force:true});
 const old=fs.readdirSync(store).map(f=>path.join(store,f)).filter(p=>p!==keep).map(p=>[p,fs.statSync(p).mtimeMs]).sort((a,b)=>a[1]-b[1]);
 for(const[p,at]of old)if(Date.now()-at>30*864e5||left()<20*2**30)drop(p)};

export const film=async({page,tap,work,mix,out,frames,draft,ff,say,progress})=>{
 const blend=path.join(tap,'phim.blend'),script=path.join(path.dirname(fileURLToPath(import.meta.url)),'phim.py'),map=JSON.parse(fs.readFileSync(path.join(tap,'blender.json'),'utf8'));
 const found=findBlender();if(found.major<5||(found.major===5&&found.minor<3))throw Error(`máy ${os.hostname()} có Blender ${found.major}.${found.minor}, phim.blend cần 5.3 trở lên`);
 // 1. chuyển động
 const head=await page.evaluate(async(map,n,fps)=>{const m=await import('/lib/chuyen-dong.js');const o=window.film=m.open(map);o.at=o.times(n,fps);o.most=o.sizes(o.at);return{c0:o.c0,dead:o.dead,most:o.most,count:o.count,at:o.at,base:o.base}},map,frames,FPS);
 const data=path.join(work,'chuyen-dong.bin'),fd=fs.openSync(data,'w'),names=[];
 for(let a=0;a<frames;a+=CHUNK){const z=Math.min(frames,a+CHUNK),b=Buffer.from(await page.evaluate((a,z)=>window.film.rows(window.film.at.slice(a,z),window.film.most),a,z),'base64');names.push(...keys(b,z-a,head.base,map.pools,head.most,()=>createHash('sha1')));fs.writeSync(fd,b)}
 fs.closeSync(fd);
 const info={...head,names,frames,fps:FPS,pools:map.pools,puffs:map.puffs,scale:draft?50:100,samples:draft?8:32};
 // 2. hình: mỗi khung một ảnh đặt tên theo nội dung, giữ lại 30 ngày ngoài thư mục tạm của lần dựng: bị dừng giữa chừng thì lần sau vẽ tiếp,
 // đổi lời một câu thì chỉ vẽ lại câu đó. Đổi phim.blend, phim.py, cỡ hình hay bản Blender thì vẽ lại hết. Tập không chia đồng hồ theo câu
 // (tổ mối) còn có hình phụ thuộc giây của phim nên giờ của khung cũng là một phần của tên.
 const hash=createHash('sha1');for(const f of[blend,script])hash.update(fs.readFileSync(f));hash.update(JSON.stringify([found.major,found.minor,info.scale,info.samples,info.c0,map]));
 if(!map.tung_cau)names.forEach((n,i)=>names[i]=n+'-'+i);
 const store=path.join(os.tmpdir(),'reels-blender'),dir=path.join(store,hash.digest('hex').slice(0,16)),now=new Date();fs.mkdirSync(dir,{recursive:true});fs.utimesSync(dir,now,now);
 tidy(store,dir);
 const pic=i=>path.join(dir,names[i]+'.jpg'),seen=new Set(),missing=names.flatMap((n,i)=>seen.has(n)||fs.existsSync(pic(i))?[]:(seen.add(n),[i]));
 console.log(`khung phải vẽ: ${missing.length}/${frames}`);
 if(missing.length){
  fs.writeFileSync(path.join(work,'chuyen-dong.json'),JSON.stringify({...info,only:missing}));
  const p=spawn(found.exe,['-b','--disable-autoexec',blend,'--python-exit-code','1','--python',script,'--',path.join(work,'chuyen-dong.json'),data,dir],{stdio:['ignore','pipe','pipe']});
  let tail='';const read=b=>{const s=String(b);tail=(tail+s).slice(-3000);for(const m of s.matchAll(/hinh (\d+)\/(\d+)/g))progress(+m[1]/+m[2]);const g=/^card do hoa: .+$/m.exec(s);if(g)console.log(g[0])};
  p.stdout.on('data',read);p.stderr.on('data',read);
  await new Promise((ok,no)=>{p.on('error',no);p.on('close',c=>c?no(Error(`Blender dừng (mã ${c}) ${tail.slice(-1200)}`)):ok())});
  const left=missing.filter(i=>!fs.existsSync(pic(i))).length;if(left)throw Error(`Blender còn thiếu ${left}/${frames} khung ${tail.slice(-1200)}`)}
 // ffmpeg cần tên theo số thứ tự
 const line=path.join(work,'hinh');fs.mkdirSync(line,{recursive:true});for(let i=0;i<frames;i++){const to=path.join(line,String(i+1).padStart(6,'0')+'.jpg');fs.rmSync(to,{force:true});try{fs.linkSync(pic(i),to)}catch{fs.copyFileSync(pic(i),to)}}
 say('ghép chữ và tiếng',92);
 // 3. chữ lên hình, tiếng vào; dưới 95 MB (giới hạn khi máy render gửi MP4 về)
 const rate=Math.floor(Math.min(8000,80*8192/(frames/FPS))),tmp=out.replace(/\.mp4$/i,'')+'.part.mp4';
 const f=spawn(ff,['-y','-loglevel','error','-framerate',''+FPS,'-start_number','1','-i',path.join(line,'%06d.jpg'),'-f','image2pipe','-c:v','png','-framerate',''+FPS,'-i','-','-i',mix,
  '-filter_complex',`[0:v]scale=${W}:${H}:in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p[a];[1:v]scale=out_range=tv:out_color_matrix=bt709,format=yuva420p[b];[a][b]overlay=shortest=1,format=yuv420p[v]`,
  '-map','[v]','-map','2:a','-c:v','libx264','-preset','medium','-crf','18',...KEYS(FPS),'-maxrate',rate+'k','-bufsize',2*rate+'k','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-c:a','aac','-b:a','192k','-movflags','+faststart',tmp],{stdio:['pipe','ignore','inherit']});
 const end=new Promise(r=>f.on('close',r));f.stdin.on('error',()=>{});
 for(let i=0;i<frames;i++)if(!f.stdin.write(Buffer.from((await page.evaluate(i=>window.film.label(window.film.at[i]),i)).split(',')[1],'base64')))await Promise.race([new Promise(r=>f.stdin.once('drain',r)),end]);
 f.stdin.end();if(await end)throw Error('ffmpeg không ghép được hình');
 fs.renameSync(tmp,out)};
