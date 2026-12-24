// Logo PC LIFE ở góc trái trên của mọi khuôn PC, quạt trong chữ C quay (docs/decisions/2026-12-24-pc-life-logo.md).
// Trượt vào đầu video, ở lại vài giây rồi nhường chỗ cho chữ, hiện lại ở mấy giây cuối. Vẽ bằng ffmpeg lên khung đã chụp nên
// khuôn nào cũng như nhau. Cùng số với reels_render/corner_logo.py (video thường và Săn Sale): sửa thì sửa cả hai, có test so.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLACE = {
  x: 36, y: 64, width: 230, // trên khung 1080×1920
  frames: 5, // pc-life.png là 5 hình cạnh nhau: quạt 7 cánh quay 1/7 vòng, lặp lại là quay liền
  from: 0.3, hold: 3.2, slide: 0.4, // trượt vào từ giây `from`, trượt ra từ giây `hold`
  last: 3.4, // hiện lại chừng này giây cuối
  short: 8, // video ngắn hơn thì ở lại suốt
};
const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pc-life.png');
const { x, y, width, frames, from, hold, slide, last, short } = PLACE;
const AWAY = x + width;
const cube = u => `pow(clip(${u},0,1),3)`;

/** Hoành độ của logo theo giây (biểu thức ffmpeg); ra ngoài mép trái là không thấy. */
function across(total) {
  const come = at => `${x}-${AWAY}*${cube(`1-(t-${at})/${slide}`)}`;
  if (total < short) return come(from);
  const back = +(total - last).toFixed(3);
  return `if(lt(t,${hold}),${come(from)},if(lt(t,${back}),${x}-${AWAY}*${cube(`(t-${hold})/${slide}`)},${come(back)}))`;
}

const strip = scale => `crop=iw/${frames}:ih:mod(n\\,${frames})*iw/${frames}:0,scale=${Math.round(width * scale)}:-1`;

/** Tham số ffmpeg ghép MP4: khung hình là đầu vào 0, tiếng là 1. `scale` 1 = 1080×1920. `cover` khung đầu là ảnh bìa:
 * logo đứng yên ở đó. */
export function overlay(total, fps, scale, cover) {
  const at = `if(lt(n,${cover}),${x},${across(total)})`;
  return ['-loop', '1', '-framerate', String(fps), '-i', FILE, '-filter_complex',
    `[2:v]${strip(scale)}[logo];[0:v][logo]overlay=x='(${at})*${scale}':y=${y * scale}:shortest=1:format=auto,scale=out_range=tv,format=yuv420p[v]`,
    '-map', '[v]', '-map', '1:a'];
}

/** Ảnh tĩnh ở giây `t` của video dài `total` giây, vẽ thêm logo vào chính file đó. */
export function onStill(file, t, total, scale) {
  const made = `${file}.logo.jpg`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-i', FILE, '-filter_complex',
    `[0:v]setpts=PTS+${t}/TB[a];[1:v]${strip(scale)},setpts=PTS+${t}/TB[logo];[a][logo]overlay=x='(${across(total)})*${scale}':y=${y * scale}`,
    '-frames:v', '1', '-q:v', '3', made]);
  fs.renameSync(made, file);
}
