// The Studio's entry to this tool (api/src/reels_api/mat_cat_3d.py runs every template as `node render.mjs`): build.mjs as it
// is, in the same process (a killed step leaves no child of its own behind), with a few things around it:
//   --python <exe>       the Python that has numpy, scipy and soundfile (build.mjs reads PYTHON_PATH)
//   the progress         build.mjs prints {"step","percent"}; the Studio reads `khung i/N`
//   a render machine     (render_nodes.render_template) calls every template as `render.mjs <data> --out <mp4> ... [--gpu]`:
//                        the data is times.json, --voice-file is a name beside it, --gpu is build.mjs's GPU=1
import path from 'path';

const argv = process.argv;
const take = (name, values) => {
  const at = argv.indexOf(name);
  return at > 0 ? argv.splice(at, 1 + values)[values] : undefined;
};
const python = take('--python', 1);
if (python) process.env.PYTHON_PATH = python;
if (argv[2] && !argv[2].startsWith('--')) {
  const [times] = argv.splice(2, 1);
  if (!python) {
    // A machine on code from before this template never says which Python it has: tell its owner, not "No module scipy".
    console.error('LỖI: máy render đang chạy bản cũ, hãy cập nhật mã nguồn rồi chạy lại api\\scripts\\render-node.ps1');
    process.exit(1);
  }
  const folder = path.dirname(path.resolve(times));
  const voice = take('--voice-file', 1);
  if (take('--gpu', 0)) process.env.GPU = '1';
  else delete process.env.GPU;
  argv.push('--times', path.resolve(times), '--work', path.join(folder, 'work'));
  if (voice) argv.push('--voice', path.join(folder, voice));
}
const print = console.log;
console.log = (...parts) => {
  print(...parts);
  const percent = /^\{"step":.*"percent":(\d+)\}$/.exec(String(parts[0]))?.[1];
  if (percent !== undefined) print(`khung ${percent}/100`);
};
await import('./build.mjs');
