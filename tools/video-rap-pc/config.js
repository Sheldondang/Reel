// Hằng số của khuôn Ráp PC. api/src/reels_api/rap_pc.py giữ cùng các số này (một test so hai bên).
export const KINDS=['main','cpu','ram','ssd','cooler','case','psu','gpu'];
export const KEYS=['hook','req',...KINDS,'done','poll'];
export const BASE=[5,3.5,3.5,4.5,4,4.2,4.3,4.6,4.2,4.5,5,3.7]; // giây gốc từng cảnh; mở đầu 5 giây cho đủ 8 món bay ra
// Cú lắp của từng cảnh (giây gốc): số dấu "|" trong lời đọc của cảnh phải bằng số cú lắp này (sync.mjs)
export const HITS={main:[1.35],cpu:[2.2,3.35],ram:[1.75,2.75],ssd:[1.7,3.85],cooler:[2.6],case:[2.6],psu:[2.6],gpu:[2.3],done:[1.4]};
export const FASTEST=1.4; // món bay tới nhanh nhất 1,4 lần tốc độ gốc; giọng tới sớm hơn thì giọng vào trễ lại
export const LEAD=0.25,TAIL=0.35; // giọng vào sau đầu cảnh 0,25s, chừa 0,35s trước cảnh sau
export const SLOWEST=0.8; // cảnh dài theo giọng: chuyển động chậm nhất còn 80%, phần dư giữ khung cuối
// Bộ màu: nền, sàn, thảm, kẻ, nhấn, nền khi bật máy, lớp phủ (đầu chuỗi rgba), hai đèn viền, màu đèn trong case (hue)
export const PALETTES={
 tim:{halo:'#8f5bff',bg:'#5b45d6',floor:'#5a45d0',mat:'#4a37b8',line:'#6a56e0',accent:'#ffd60a',night:'#1a1040',veil:'rgba(8,6,20',rim:'#8a5bff',rim2:'#28c8ff',glow:.76},
 do:{halo:'#ff2a1e',bg:'#8c0f14',floor:'#7d0d12',mat:'#640a0e',line:'#a8383a',accent:'#ffd9a0',night:'#240507',veil:'rgba(20,3,5',rim:'#ff9a78',rim2:'#ffc48a',glow:.01},
 xanh:{halo:'#2fa8ff',bg:'#1b62bd',floor:'#1a5ab0',mat:'#144a94',line:'#4f94e6',accent:'#8af6ff',night:'#08204a',veil:'rgba(4,12,30',rim:'#7fd0ff',rim2:'#9fffe8',glow:.55},
 hong:{halo:'#ff4f9e',bg:'#a02c7c',floor:'#8f2874',mat:'#701f60',line:'#d85a9c',accent:'#ffb46b',night:'#2a0f3a',veil:'rgba(28,8,36',rim:'#ff8a5c',rim2:'#3fe0d8',glow:.9},
 sang:{halo:'#ff9a3d',bg:'#ccd2dc',floor:'#c2c9d5',mat:'#dde2ea',line:'#aab3c3',accent:'#ff9a3d',night:'#39414f',veil:'rgba(26,30,40',rim:'#ffffff',rim2:'#dfe8ff',glow:.08},
};
