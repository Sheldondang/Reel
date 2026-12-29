// Lấy chuyển động của một tập cho Blender: vị trí từng vật, đàn vật nhỏ, khói, máy quay và đèn ở mỗi khung (tap/<tập>/blender.json
// nói vật nào của cảnh là vật nào trong phim.blend). Trang vẫn chạy scene.js như thường, chỉ không vẽ hình 3D.
import {S,cam,rd,hemi,sun,puffs,X,out,T0,TM} from '/lib/engine.js';
export const open=map=>{
 rd.render=()=>{};
 const shown=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true},first=o=>[].concat(o.material)[0];
 const all=[],swarms=[];let lamp=null;
 S.traverse(o=>{if(o.isPointLight)lamp=o;if(!o.isMesh||first(o).side===1)return;(o.isInstancedMesh?swarms:all).push(o)});
 if(all.length!==map.objects||swarms.length!==map.pools.length)throw Error(`cảnh có ${all.length} vật, ${swarms.length} đàn; phim.blend làm cho ${map.objects} vật, ${map.pools.length} đàn`);
 const L=map.meshes.map(i=>all[i]),pool=Object.fromEntries(map.pools.map((n,i)=>[n,swarms[i]]));
 const c0=L.flatMap(o=>first(o).color.toArray());
 // Đếm trước đàn lớn nhất để mỗi mảng có một cỡ cho mọi khung.
 const sizes=n=>{const most=Object.fromEntries(map.pools.map(k=>[k,1]));for(let i=0;i<n.length;i++){window.draw(n[i]);for(const k of map.pools)if(shown(pool[k]))most[k]=Math.max(most[k],pool[k].count)}return most};
 const b64=a=>{const u=new Uint8Array(a.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
 // Mỗi khung là một hàng số thực: m, c, cam, sc, puffs, rồi (ma trận, màu) của từng đàn.
 const rows=(times,most)=>{const width=L.length*19+16+4+map.puffs*8+map.pools.reduce((s,k)=>s+most[k]*19,0),R=new Float32Array(width*times.length);
  times.forEach((t,n)=>{window.draw(t);S.updateMatrixWorld(true);let p=n*width;const w=a=>{R.set(a,p);p+=a.length};
   for(const o of L){if(shown(o))R.set(o.matrixWorld.elements,p);p+=16}for(const o of L)w(first(o).color.toArray());
   w(cam.matrixWorld.elements);w([cam.fov,hemi.intensity,sun.intensity,lamp?lamp.intensity:0]);
   for(let i=0;i<map.puffs;i++){const q=puffs[i];if(q.visible)R.set([...q.position.toArray(),q.scale.x,q.material.opacity,...q.material.color.toArray()],p);p+=8}
   for(const k of map.pools){const o=pool[k],on=shown(o)?o.count:0;for(let i=0;i<most[k];i++,p+=16)if(i<on)R.set(o.instanceMatrix.array.subarray(i*16,i*16+16),p);for(let i=0;i<most[k];i++,p+=3)R.set(o.instanceColor?o.instanceColor.array.subarray(i*3,i*3+3):[1,1,1],p)}});
  return b64(R)};
 // Nhãn, phụ đề và dấu ở một khung, nền trong suốt.
 const image=X.drawImage;const label=t=>{X.drawImage=()=>X.clearRect(0,0,out.width,out.height);window.draw(t);X.drawImage=image;return out.toDataURL('image/png')};
 return{c0,times:(n,fps)=>Array.from({length:n},(_,i)=>TM.at?TM.at(i):i/fps),base:L.length*19+16+4+map.puffs*8,dead:T0(map.dead_from),sizes,rows,label,count:L.length}};
