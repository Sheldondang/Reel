// The Studio's entry to this tool (api/src/reels_api/mat_cat_3d.py runs every template as `node render.mjs`): build.mjs as it
// is, in the same process (a killed step leaves no child of its own behind), with two things around it:
//   --python <exe>  the Python that has numpy, scipy and soundfile (build.mjs reads PYTHON_PATH)
//   the progress    build.mjs prints {"step","percent"}; the Studio reads `khung i/N`
const at = process.argv.indexOf('--python');
if (at > 0) process.env.PYTHON_PATH = process.argv.splice(at, 2)[1];
const print = console.log;
console.log = (...parts) => {
  print(...parts);
  const percent = /^\{"step":.*"percent":(\d+)\}$/.exec(String(parts[0]))?.[1];
  if (percent !== undefined) print(`khung ${percent}/100`);
};
await import('./build.mjs');
