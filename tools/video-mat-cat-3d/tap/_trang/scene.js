// KHUNG TRỐNG cho tập mới. Chép thư mục này thành tap/<ten-tap>/ rồi vẽ cảnh vào từng câu.
// T0(n): giây bắt đầu câu n | WD(n,'từ'): giây đọc tới từ đó | pop(a,t): bật ra | sm/lin(a,b,t): 0→1 | C(...): máy quay
import {THREE,L,S,add,grp,bx,sp,cy,mkGrip,T0,TE,WD,TM,mix,sm,lin,pop,C,tag,mark,timeTag,puff,puffReset,run,O2} from '/lib/engine.js';
// sa bàn: khối đất, nền gạch, tường
const base=grp();bx(base,3.1,.1,2.1,0xd9a066,0,.05,0,.03);bx(base,3,2,2,0xa87a50,0,1.1,0,.02);bx(base,3,.14,2,0xf0c9a8,0,2.17,0,.01);bx(base,3,2.4,.12,0xbfe0cf,0,3.44,-.94,.02);
// vật chính của câu 1, và bàn tay cầm nó
const pot=grp();add(pot,cy(.26,.34,.22),L(0xef7f78),0,.17,0);add(pot,sp(.24,1,.35,1),L(0xffd98a),0,.36,0);const hand=mkGrip(.24,.45,-.35);hand.position.y=.22;pot.add(hand);
const dyn=[pot];
run(t=>{dyn.forEach(o=>o.visible=false);puffReset();let ui=()=>{};
  let n=TM.lines.length;while(n>1&&t<T0(n)-.12)n--;const a=T0(n)-.12,b=TE(n),k=lin(a,b,t);
  if(n===1){pot.visible=true;const o=1-pop(a+.2,t,.5);pot.position.set(o*1.4,2.24+o*.8,.2);for(let i=0;i<8;i++){const u=(t*.7+i/8)%1;puff(o*1.4+.06*Math.sin(i+t*3),2.7+u*.7,.2,.12+.2*u,.7*(1-u))}
    C([2.2,5.0,9.5],[0,2.6,0],[1.6,4.2,7.2],[0,2.7,0],sm(0,1,k),28);ui=()=>tag('Tên vật',[0,2.6,.45],260,-300,pop(a+.8,t),{bg:'#ffd45e',s:50})}
  else{C([2.6,5.3,12.6],[0,2.42,0],[2.6,5.3,12.6],[0,2.42,0],0,28)}
  return ui});
