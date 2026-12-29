// Mỗi câu một đồng hồ riêng, để đổi lời một câu thì các câu khác vẫn ra đúng những khung cũ và khỏi vẽ lại (lib/blender.mjs).
// split: câu thứ n luôn bắt đầu ở giây n*GOC, giờ từ và độ dài tròn theo khung hình; TM.at(i) là giây của khung thứ i.
// Chỉ dùng cho cảnh mà mỗi câu chỉ xem giờ của chính nó (blender.json có "tung_cau").
const GOC=200;
export const split=(TM,fps)=>{const q=x=>Math.round(+(x*fps).toFixed(3))/fps,F=TM.lines.map(l=>Math.round(l.t0*fps)),end=Math.round(TM.end*fps);
 TM.lines=TM.lines.map((l,i)=>{const v=(i+1)*GOC,last=i===TM.lines.length-1;return{...l,t0:v,dur:q(l.dur),words:l.words.map(([w,t])=>[w,v+q(t-l.t0)]),te:last?v+(end-F[i])/fps:v+(F[i+1]-F[i])/fps-.12}});
 TM.end=TM.lines.at(-1).te;
 // cảnh đổi câu trước lời 0,12 giây, tức 2 khung
 TM.at=i=>{let n=F.length-1;while(n&&i<F[n]-2)n--;return(n+1)*GOC+(i-F[n])/fps};return TM};
// Tên ảnh của từng khung: băm nội dung khung (không kể chỗ trống của đàn, chỗ trống đổi theo khung đông nhất phim).
export const keys=(rows,frames,base,pools,most,sha)=>{const w=base+pools.reduce((s,k)=>s+most[k]*19,0),out=[];
 for(let f=0;f<frames;f++){const h=sha(),bytes=(a,n)=>new Uint8Array(rows.buffer,rows.byteOffset+(f*w+a)*4,n*4);h.update(bytes(0,base));let p=base;
  for(const k of pools){h.update(k);for(let i=0;i<most[k];i++){const m=bytes(p+i*16,16);if(m.some(b=>b))h.update(m).update(bytes(p+most[k]*16+i*3,3))}p+=most[k]*19}
  out.push(h.digest('hex').slice(0,20))}return out};
