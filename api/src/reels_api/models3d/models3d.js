/* The 3D parts library of the picture layer (docs/decisions/2026-12-15-visual-layer-phase-b.md).
 *
 * Needs three.js (r152, UMD) loaded first. Everything is a function of the arguments and the time `t`, never of the
 * clock or Math.random, so a render is the same every time. Sizes are written in centimetres and the model group is
 * scaled by UNIT (1 unit = 4 cm, the spec's choice). Text on a model is generic (DDR5, NVMe, 750W), never a brand.
 *
 *   M3D.start({canvas, width, height, model, theme, motion, params, seconds})
 *   M3D.render(t)            draws the frame at second t
 *   M3D.anchors()            {name: {x, y}} in canvas pixels, for the HUD lines (spec 5.2)
 *   M3D.MODELS, M3D.THEMES, M3D.MOTIONS
 */
(function (global) {
  'use strict';
  var THREE = global.THREE;
  var UNIT = 0.25;

  // ---- Colour themes: one table of material slots per theme (spec 3.1, 3.2) ----
  function theme(led, o) {
    return Object.assign({ led: led, shroud: 0x23252f, matteBlk: 0x15161c, darkAlu: 0x353844, gunAlu: 0x464a58, alu: 0xaab0bd,
      blade: 0x3a3d4a, hub: 0x14151a, plastic: 0x262831, pcbBlk: 0x15161c, keyA: 0x2c2f3a, keyB: 0x3d4152, label: 0xdadde6,
      bright: false, bloom: 0.5, exposure: 0.9, env: 0.9, wire: 0xb87333 }, o || {});
  }
  var THEMES = {
    den_tim: theme(0x9b4dff, {}),
    do_den: theme(0xff2a3d, { shroud: 0x1a1214, darkAlu: 0x30222a, alu: 0xb0a0a4 }),
    trang_bac: theme(0x22e3ff, { shroud: 0xc9ceda, matteBlk: 0xb9bfcd, darkAlu: 0x9ea6b8, gunAlu: 0xaab2c3, alu: 0xdde2ec, blade: 0xcfd4e0,
      hub: 0xa9afbe, plastic: 0xc2c7d4, pcbBlk: 0xa7aebf, keyA: 0xd3d7e2, keyB: 0xa3abbd, label: 0x30343f, bright: true, bloom: 0.2, exposure: 0.72, env: 0.45 }),
    xanh_navy: theme(0x3d8bff, { shroud: 0x101a33, matteBlk: 0x0b1226, darkAlu: 0x1f2d52, gunAlu: 0x2a3a66, alu: 0x9fb2d8, plastic: 0x121b34, keyA: 0x182546, keyB: 0x2a3d70 }),
    hong_pastel: theme(0xff8fc1, { shroud: 0xe3b5cd, matteBlk: 0xd29bb8, darkAlu: 0xc088a6, gunAlu: 0xcc97b2, alu: 0xf3d3e3, blade: 0xe8bfd5, hub: 0xc791ac,
      plastic: 0xdca9c2, pcbBlk: 0xc98fac, keyA: 0xf1cfe0, keyB: 0xd987b0, label: 0x4a2a3b, bright: true, bloom: 0.2, exposure: 0.72, env: 0.45 }),
    den_vang: theme(0xffb300, { shroud: 0x17140d, darkAlu: 0x33291a, gunAlu: 0x4a3c22, alu: 0xd8c08a, wire: 0xd69a2d })
  };
  var SLOTS = ['shroud', 'matteBlk', 'darkAlu', 'gunAlu', 'alu', 'blade', 'hub', 'plastic', 'pcbBlk', 'keyA', 'keyB', 'label'];
  var MET = { shroud: [0.35, 0.45], matteBlk: [0.1, 0.8], darkAlu: [0.85, 0.38], gunAlu: [0.85, 0.32], alu: [0.95, 0.22], blade: [0.2, 0.55],
    hub: [0.6, 0.4], plastic: [0.0, 0.6], pcbBlk: [0.2, 0.6], keyA: [0.0, 0.55], keyB: [0.0, 0.5], label: [0.0, 0.7] };
  var mats = {}, ledMats = [], screenMats = [];
  function mat(slot) {
    if (!mats[slot]) {
      mats[slot] = new THREE.MeshStandardMaterial({ color: THEMES.den_tim[slot], metalness: MET[slot][0], roughness: MET[slot][1], envMapIntensity: 1.7 });
    }
    return mats[slot];
  }
  function led(intensity) {
    var m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: THEMES.den_tim.led, emissiveIntensity: intensity || 2.2, roughness: 0.4 });
    ledMats.push(m);
    return m;
  }
  var copper = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 1, roughness: 0.3 });
  var gold = new THREE.MeshStandardMaterial({ color: 0xd4a73a, metalness: 1, roughness: 0.28 });
  var glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0c12, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.28 });
  function applyTheme(name) {
    var t = THEMES[name] || THEMES.den_tim;
    SLOTS.forEach(function (s) { if (mats[s]) mats[s].color.setHex(t[s]); });
    ledMats.forEach(function (m) { m.emissive.setHex(t.led); });
    screenMats.forEach(function (m) { m.color.setHex(t.led); });
    copper.color.setHex(t.wire);
    return t;
  }

  // ---- Small builders ----
  function box(w, h, d, m, x, y, z, parent) {
    var o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(o); return o;
  }
  function cyl(rt, rb, h, m, x, y, z, parent, seg, axis) {
    var o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 32), m); o.position.set(x || 0, y || 0, z || 0);
    if (axis === 'z') o.rotation.x = Math.PI / 2; else if (axis === 'x') o.rotation.z = Math.PI / 2;
    if (parent) parent.add(o); return o;
  }
  function tube(r, tr, m, x, y, z, parent) {
    var o = new THREE.Mesh(new THREE.TorusGeometry(r, tr, 12, 48), m); o.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(o); return o;
  }
  function anchor(group, name, x, y, z) {
    var a = new THREE.Object3D(); a.name = 'anchor_' + name; a.position.set(x, y, z); group.add(a);
    group.userData.anchors = group.userData.anchors || {}; group.userData.anchors[name] = a;
  }
  function labelTex(text, sub, fg, bg) {
    var c = document.createElement('canvas'); c.width = 512; c.height = 256; var g = c.getContext('2d');
    g.fillStyle = bg || '#10121a'; g.fillRect(0, 0, 512, 256); g.fillStyle = fg || '#e8ebf2';
    g.font = 'bold 110px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, sub ? 100 : 128);
    if (sub) { g.font = 'bold 40px sans-serif'; g.fillText(sub, 256, 200); }
    var t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  function labelMat(text, sub, fg, bg) { return new THREE.MeshStandardMaterial({ map: labelTex(text, sub, fg, bg), roughness: 0.5, metalness: 0.1 }); }
  // A fan faces +Z. `spin` is turns per second (kept small: a fast fan makes the part look like a toy, spec 6).
  function fan(r, blades, ledRing, parent, x, y, z, spin) {
    var f = new THREE.Group(); f.position.set(x, y, z);
    cyl(r * 0.2, r * 0.2, 0.6, mat('hub'), 0, 0, 0, f, 24, 'z');
    var rotor = new THREE.Group(); f.add(rotor);
    for (var i = 0; i < blades; i++) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(r * 0.46, r * 0.86, 0.12), mat('blade'));
      b.geometry.translate(r * 0.1, r * 0.5, 0);
      var holder = new THREE.Group(); holder.rotation.z = i * 2 * Math.PI / blades; b.rotation.z = -0.45; holder.add(b); rotor.add(holder);
    }
    if (ledRing) tube(r * 0.98, r * 0.035, led(2.4), 0, 0, 0.1, f);
    tube(r * 1.02, r * 0.05, mat('darkAlu'), 0, 0, 0, f);
    rotor.userData.spin = spin || 0.12; parent.add(f); return f;
  }

  // ---- The 14 models ----
  var MODELS = {};
  function model(id, name, anchors, build, size) { MODELS[id] = { id: id, name: name, anchors: anchors, build: build, size: size }; }
  var MOTIONS = ['turntable', 'hero_orbit', 'flip_reveal', 'scan_reveal', 'hologram_in', 'light_sweep'];

  model('gpu_3fan', 'Card đồ họa 3 quạt', ['fan_l', 'fan_m', 'fan_r', 'power', 'pcie', 'io', 'rgb'], function () {
    var g = new THREE.Group(), L = 31, H = 13.5, D = 4.2;
    box(L, H, D, mat('shroud'), 0, 0, 0, g);
    box(L, 0.6, D + 0.1, mat('alu'), 0, H / 2 + 0.1, 0, g); box(L, 0.4, D + 0.1, led(2.4), 0, -H / 2 + 0.6, D / 2 + 0.05, g);
    box(L + 0.3, H * 0.97, 0.3, mat('darkAlu'), 0, 0, -D / 2 - 0.1, g);
    var xs = [-10.2, 0, 10.2];
    xs.forEach(function (x, i) { fan(4.7, 9, true, g, x, 0, D / 2 + 0.2, i % 2 ? -0.1 : 0.1); });
    box(1.4, H + 1, 0.3, mat('alu'), -L / 2 - 0.5, 0, 0, g);
    box(7, 1.6, 0.4, gold, -6, -H / 2 - 0.9, -D / 2 + 0.7, g);
    box(2.4, 1.1, 1.2, mat('matteBlk'), L / 2 - 2, H / 2 + 0.5, 0, g);
    for (var i = 0; i < 4; i++) cyl(0.35, 0.35, 5, copper, -8 + i * 1.1, H / 2 + 1.1, 0, g, 12, 'x');
    anchor(g, 'fan_l', xs[0], 0, D / 2 + 0.6); anchor(g, 'fan_m', 0, 0, D / 2 + 0.6); anchor(g, 'fan_r', xs[2], 0, D / 2 + 0.6);
    anchor(g, 'power', L / 2 - 2, H / 2 + 1.2, 0); anchor(g, 'pcie', -6, -H / 2 - 1, 0); anchor(g, 'io', -L / 2 - 0.8, 0, 0); anchor(g, 'rgb', 0, -H / 2 + 0.6, D / 2 + 0.2);
    return g;
  }, 33);

  model('cpu_lga', 'CPU', ['ihs', 'pads', 'substrate'], function () {
    var g = new THREE.Group(), S = 4.5;
    box(S, 0.25, S, mat('pcbBlk'), 0, -0.2, 0, g);
    box(S - 0.5, 0.35, S - 0.5, mat('alu'), 0, 0.12, 0, g);
    box(S - 1.7, 0.1, S - 1.7, mat('darkAlu'), 0, 0.36, 0, g);
    var plate = new THREE.Mesh(new THREE.PlaneGeometry(S - 1.9, (S - 1.9) / 2), labelMat('CPU', '8 CORE', '#e8ebf2', '#1d2029')); plate.rotation.x = -Math.PI / 2; plate.position.y = 0.42; g.add(plate);
    var pads = new THREE.Group(); pads.position.y = -0.36; pads.rotation.x = Math.PI;
    for (var i = 0; i < 14; i++) for (var j = 0; j < 14; j++) box(0.16, 0.05, 0.16, gold, (i - 6.5) * 0.28, 0, (j - 6.5) * 0.28, pads);
    g.add(pads);
    anchor(g, 'ihs', 0, 0.45, 0); anchor(g, 'pads', 0, -0.4, 0); anchor(g, 'substrate', S / 2, -0.2, S / 2);
    return g;
  }, 5.5);

  model('ram_ddr5_x2', '2 thanh RAM DDR5', ['led', 'heatspreader', 'pins', 'label'], function () {
    var g = new THREE.Group();
    [-1, 1].forEach(function (s) {
      var d = new THREE.Group(); d.position.z = s * 2.6;
      box(13.5, 3.2, 0.2, mat('pcbBlk'), 0, 0, 0, d);
      box(13.5, 3.9, 0.12, mat('alu'), 0, 0.9, 0.36, d); box(13.5, 3.9, 0.12, mat('alu'), 0, 0.9, -0.36, d);
      box(13.3, 3.7, 0.5, mat('darkAlu'), 0, 0.9, 0, d);
      box(12.9, 0.7, 0.95, led(2.6), 0, 3.15, 0, d);
      box(13.3, 0.25, 0.95, mat('alu'), 0, 2.7, 0, d);
      var lab = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), labelMat('DDR5', '16GB 6000', '#101218', '#e9ecf3')); lab.position.set(2.6, 0.5, s * 0.43); if (s < 0) lab.rotation.y = Math.PI; d.add(lab);
      for (var i = 0; i < 24; i++) box(0.22, 0.9, 0.06, gold, -6.2 + i * 0.5 + (i > 11 ? 0.4 : 0), -1.9, 0, d);
      g.add(d);
    });
    anchor(g, 'led', 0, 5, 0); anchor(g, 'heatspreader', 0, 1.5, 3.2); anchor(g, 'pins', 0, -2, 2.6); anchor(g, 'label', 2.6, 1.4, 3.2);
    return g;
  }, 14);

  model('ssd_m2', 'SSD M.2 2280', ['label', 'connector', 'chips'], function () {
    var g = new THREE.Group();
    box(8, 0.12, 2.2, mat('pcbBlk'), 0, 0, 0, g);
    var lab = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.1), labelMat('NVMe', 'PCIe 4.0 · 1TB', '#f4f6fb', '#1a1c24')); lab.rotation.x = -Math.PI / 2; lab.position.set(0.8, 0.09, 0); g.add(lab);
    box(5.6, 0.04, 0.12, gold, 0.8, 0.1, -1.1, g);
    for (var i = 0; i < 12; i++) box(0.12, 0.05, 0.5, gold, -3.9 + i * 0.16, 0.06, 0.55, g);
    box(1.4, 0.14, 1.4, mat('matteBlk'), -2.3, -0.1, 0, g);
    anchor(g, 'label', 0.8, 0.12, 0); anchor(g, 'connector', -3.95, 0.05, 0); anchor(g, 'chips', -2.3, 0.1, 0);
    return g;
  }, 9);

  model('mb_matx', 'Mainboard mATX', ['socket', 'vrm', 'dimm', 'pcie', 'm2', 'chipset', 'atx24'], function () {
    var g = new THREE.Group(), W = 24.4;
    box(W, 0.18, W, mat('pcbBlk'), 0, 0, 0, g);
    box(5.5, 0.35, 5.5, mat('darkAlu'), -3, 0.25, -3.6, g); box(4.2, 0.1, 4.2, mat('plastic'), -3, 0.5, -3.6, g);
    box(5.2, 1.2, 2.3, mat('gunAlu'), -3, 0.8, -8.2, g); box(2.3, 1.8, 5.8, mat('gunAlu'), -8.8, 1, -3.6, g);
    box(4.4, 0.25, 0.6, led(2.4), -3, 1.45, -8.2, g);
    for (var i = 0; i < 4; i++) box(0.5, 0.7, 13, mat('alu'), 4.4 + i * 0.95, 0.5, -4, g);
    for (var k = 0; k < 4; k++) box(0.5, 0.35, 0.8, led(1.8), 4.4 + k * 0.95, 0.9, -10.1, g);
    box(11, 0.5, 1.1, mat('alu'), 1.5, 0.35, 4.2, g); box(11, 0.5, 1.1, mat('darkAlu'), 1.5, 0.35, 8, g);
    box(5, 0.2, 1.5, mat('matteBlk'), -3, 0.3, 1.2, g); box(4, 0.7, 4, mat('gunAlu'), 6.5, 0.45, 8.2, g);
    box(1.4, 1.6, 6, mat('plastic'), 11.3, 0.9, -3, g); for (var s = 0; s < 4; s++) box(1.6, 0.8, 0.6, mat('shroud'), 9.5, 0.4, 3 + s * 0.8, g);
    box(5, 3.2, 2.4, mat('gunAlu'), -9.4, 1.7, 3.5, g);
    for (var c = 0; c < 8; c++) cyl(0.35, 0.35, 0.9, mat('alu'), -10 + c * 0.9, 0.55, -8.1, g, 12);
    // Taller parts so the board reads as a board from the side too: I/O shroud, VRM fins, chipset fins, M.2 cover, headers.
    box(2.6, 4.2, 9, mat('shroud'), -10.4, 2.1, -3.6, g);
    for (var f = 0; f < 6; f++) box(0.25, 1.0, 5.4, mat('alu'), -8.8 + f * 0.0, 2.1 + 0.0, -3.6 + (f - 2.5) * 0.9, g).scale.set(1, 0.7, 0.1 + 0.9);
    for (var h = 0; h < 7; h++) box(3.4, 0.35, 0.18, mat('alu'), 6.5, 0.95 + h * 0.0, 6.7 + h * 0.3, g);
    box(5.4, 0.18, 1.6, mat('alu'), -3, 0.45, 1.2, g);
    for (var e = 0; e < 3; e++) box(0.9, 0.5, 0.5, mat('plastic'), 11.2, 0.35, 7 + e * 1.1, g);
    box(1.6, 1.0, 1.6, mat('label'), 3, 0.35, 11, g);
    anchor(g, 'socket', -3, 0.7, -3.6); anchor(g, 'vrm', -8.8, 1.9, -3.6); anchor(g, 'dimm', 6.4, 1.0, -4); anchor(g, 'pcie', 1.5, 0.7, 4.2);
    anchor(g, 'm2', -3, 0.4, 1.2); anchor(g, 'chipset', 6.5, 1.0, 8.2); anchor(g, 'atx24', 11.3, 1.8, -3);
    return g;
  }, 26);

  model('psu_atx', 'Nguồn ATX 750W', ['fan', 'label', 'modular'], function () {
    var g = new THREE.Group();
    box(15, 8.6, 14, mat('shroud'), 0, 0, 0, g);
    cyl(5.6, 5.6, 0.3, mat('matteBlk'), 0, 4.35, 0, g, 40);
    var f = fan(5.2, 7, false, g, 0, 4.6, 0, 0.1); f.rotation.x = -Math.PI / 2;
    tube(5.5, 0.12, led(1.8), 0, 4.55, 0, g).rotation.x = Math.PI / 2;
    var lab = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.4), labelMat('750W', '80 PLUS GOLD · FULL MODULAR', '#ffd60a', '#12141b')); lab.position.set(0, 0.2, 7.05); g.add(lab);
    for (var i = 0; i < 6; i++) box(1.5, 1.2, 0.2, mat('plastic'), -5.2 + i * 2.1, -2.9, -7.05, g);
    anchor(g, 'fan', 0, 4.8, 0); anchor(g, 'label', 0, 0.2, 7.2); anchor(g, 'modular', 0, -2.9, -7.2);
    return g;
  }, 16);

  model('case_mid', 'Case mid tower', ['front_fans', 'glass', 'rear_fan', 'psu_shroud'], function () {
    var g = new THREE.Group(), W = 21, H = 46, D = 45, T = 0.6;
    box(W, T, D, mat('matteBlk'), 0, H / 2, 0, g); box(W, T, D, mat('matteBlk'), 0, -H / 2, 0, g);
    box(W, H, T, mat('matteBlk'), 0, 0, -D / 2, g); box(T, H, D, mat('shroud'), -W / 2, 0, 0, g);
    box(W, H, T, mat('shroud'), 0, 0, D / 2, g);
    box(T, H, D, glass, W / 2, 0, 0, g);
    box(W - 2, 9, D - 3, mat('gunAlu'), 0, -H / 2 + 5.2, 0, g);
    box(1.2, H - 4, 0.6, mat('alu'), W / 2 - 0.6, 0, D / 2 - 0.4, g);
    [-12, 0, 12].forEach(function (y) { fan(5.4, 9, true, g, 0, y, D / 2 - 1.2, -0.12); });
    fan(5.4, 9, true, g, 0, H / 2 - 9, -D / 2 + 1.2, 0.12).rotation.y = Math.PI;
    box(5, 0.5, 5, mat('alu'), 0, 0, -6, g).visible = false;
    box(1.2, 0.5, 3, mat('alu'), 0, -H / 2 - 0.5, D / 2 - 5, g); box(1.2, 0.5, 3, mat('alu'), 0, -H / 2 - 0.5, -D / 2 + 5, g);
    anchor(g, 'front_fans', 0, 0, D / 2); anchor(g, 'glass', W / 2 + 0.3, 5, 0); anchor(g, 'rear_fan', 0, H / 2 - 9, -D / 2); anchor(g, 'psu_shroud', 0, -H / 2 + 5, 0);
    return g;
  }, 48);

  model('cooler_tower', 'Tản khí tháp 4 ống đồng', ['fan', 'fins', 'heatpipes', 'base'], function () {
    var g = new THREE.Group();
    box(12, 13.5, 6.4, mat('darkAlu'), 0, 1.2, 0, g);
    box(12.2, 0.5, 6.6, mat('matteBlk'), 0, 8.2, 0, g);
    fan(5.6, 11, true, g, 0, 1.2, 3.6, 0.1);
    for (var p = 0; p < 4; p++) { cyl(0.32, 0.32, 3.4, copper, -2.4 + p * 1.6, -6.2, 0, g, 12); cyl(0.32, 0.32, 2, copper, -2.4 + p * 1.6, 9.6, 0, g, 12); }
    box(7, 0.8, 7, copper, 0, -7.4, 0, g);
    anchor(g, 'fan', 0, 1.2, 4.2); anchor(g, 'fins', 5.8, 1.2, 0); anchor(g, 'heatpipes', 0, 9.6, 0); anchor(g, 'base', 0, -7.4, 0);
    return g;
  }, 20);

  model('aio_360', 'Tản nước AIO 360', ['radiator', 'fans', 'pump', 'tubes'], function () {
    var g = new THREE.Group();
    box(39.5, 2.7, 12.2, mat('matteBlk'), 0, 0, 0, g); box(39.7, 1.4, 12.4, mat('darkAlu'), 0, 0, 0, g);
    [-12.9, 0, 12.9].forEach(function (x) { var f = fan(5.9, 9, true, g, x, 3.1, 0, 0.12); f.rotation.x = -Math.PI / 2; });
    cyl(3.6, 3.6, 3.2, mat('shroud'), -22, -6, 8, g, 32); tube(3.5, 0.2, led(2.4), -22, -4.5, 8, g).rotation.x = Math.PI / 2;
    var curve2 = new THREE.CatmullRomCurve3([new THREE.Vector3(19.5, 0, 5), new THREE.Vector3(14, -4, 9), new THREE.Vector3(-18.5, -6, 8)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve2, 40, 0.55, 12), mat('matteBlk')));
    anchor(g, 'radiator', 0, -1.6, 6); anchor(g, 'fans', 0, 4, 0); anchor(g, 'pump', -22, -4.2, 8); anchor(g, 'tubes', 0, -5, 9);
    return g;
  }, 40);

  model('fan_pack3', 'Bộ 3 quạt case LED', ['fan_1', 'fan_2', 'fan_3', 'led'], function () {
    var g = new THREE.Group();
    [-13, 0, 13].forEach(function (x, i) {
      var f = new THREE.Group(); f.position.set(x, 0, 0); g.add(f);
      box(12, 12, 2.5, mat('plastic'), 0, 0, 0, f); fan(5.2, 11, true, f, 0, 0, 1.4, 0.15);
      tube(5.9, 0.18, led(2.6), 0, 0, 1.3, f);
      anchor(g, 'fan_' + (i + 1), x, 0, 2);
    });
    anchor(g, 'led', 0, -6, 1.5);
    return g;
  }, 40);

  model('drives_sata', 'HDD 3.5" và SSD 2.5"', ['hdd_label', 'ssd', 'sata'], function () {
    var g = new THREE.Group();
    var hdd = new THREE.Group(); hdd.position.set(-4, 0, 0); g.add(hdd);
    box(14.7, 2.6, 10.2, mat('darkAlu'), 0, 0, 0, hdd); box(14.5, 0.1, 10, mat('alu'), 0, 1.35, 0, hdd);
    var lab = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), labelMat('4TB', '7200 RPM · SATA', '#101218', '#dfe3ec')); lab.rotation.x = -Math.PI / 2; lab.position.set(0, 1.42, 0); hdd.add(lab);
    box(2.4, 0.4, 0.8, gold, -6.2, -0.4, 5.3, hdd);
    var ssd = new THREE.Group(); ssd.position.set(8, -0.6, 7); ssd.rotation.y = -0.2; g.add(ssd);
    box(10, 0.7, 7, mat('gunAlu'), 0, 0, 0, ssd);
    var l2 = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 4.4), labelMat('SSD', '1TB · SATA III', '#f4f6fb', '#1b1d26')); l2.rotation.x = -Math.PI / 2; l2.position.set(0, 0.36, 0); ssd.add(l2);
    anchor(g, 'hdd_label', -4, 1.5, 0); anchor(g, 'ssd', 8, 0.4, 7); anchor(g, 'sata', -10.2, -0.4, 5.3);
    return g;
  }, 24);

  model('monitor_27c', 'Màn hình cong 27"', ['screen', 'stand', 'rgb'], function () {
    var g = new THREE.Group();
    var R = 100, W = 60, H = 34, arc = W / R;
    var bez = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 48, 1, true, Math.PI - arc / 2, arc), mat('matteBlk').clone());
    bez.material.side = THREE.DoubleSide; bez.scale.set(1.0, 1.0, 1.0); bez.position.set(0, 4, R - 0.5); g.add(bez);
    var sm = new THREE.MeshBasicMaterial({ color: THEMES.den_tim.led, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); screenMats.push(sm);
    var screen = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.1, R - 0.1, H - 2.4, 48, 1, true, Math.PI - (arc - 0.05) / 2, arc - 0.05), sm);
    screen.position.set(0, 4, R - 0.1); g.add(screen);
    cyl(1.6, 2.2, 15, mat('gunAlu'), 0, -15, -2, g, 24); box(26, 0.8, 18, mat('gunAlu'), 0, -22.6, -2, g);
    box(14, 0.3, 0.3, led(2.6), 0, -13.8, 1, g);
    anchor(g, 'screen', 0, 4, 1); anchor(g, 'stand', 0, -15, -2); anchor(g, 'rgb', 0, -13.8, 1.2);
    return g;
  }, 66);

  model('kb_75', 'Bàn phím cơ 75%', ['knob', 'keys', 'accent_keys', 'underglow'], function () {
    var g = new THREE.Group();
    box(32, 2.4, 11.6, mat('shroud'), 0, 0, 0, g); box(32.2, 0.5, 11.8, mat('alu'), 0, -1.1, 0, g); box(32.2, 0.3, 11.8, led(2.2), 0, -1.45, 0, g);
    var cols = 15, rows = 6;
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var accent = (r === 0) || (c === cols - 1) || (r === 3 && c === 0);
      box(1.78, 0.9, 1.78, mat(accent ? 'keyB' : 'keyA'), -14.4 + c * 2.05, 1.6, -4.3 + r * 2.0, g);
    }
    cyl(0.9, 0.9, 1.1, mat('alu'), 14.4, 1.9, -4.8, g, 24);
    anchor(g, 'knob', 14.4, 2.6, -4.8); anchor(g, 'keys', 0, 2.4, 0); anchor(g, 'accent_keys', -14.4, 2.4, -4.3); anchor(g, 'underglow', 0, -1.5, 5.9);
    return g;
  }, 34);

  model('paste_tube', 'Keo tản nhiệt và CPU', ['syringe', 'paste_x', 'ihs'], function () {
    var g = new THREE.Group();
    var cpu = new THREE.Group(); cpu.position.set(-3, 0, 0); g.add(cpu);
    box(4.5, 0.25, 4.5, mat('pcbBlk'), 0, -0.2, 0, cpu); box(4, 0.35, 4, mat('alu'), 0, 0.12, 0, cpu);
    var paste = new THREE.MeshStandardMaterial({ color: 0xc9ccd4, metalness: 0.4, roughness: 0.35 });
    [0, 1].forEach(function (i) { var b = box(3.8, 0.12, 0.35, paste, 0, 0.36, 0, cpu); b.rotation.y = i ? 0.78 : -0.78; });
    var syr = new THREE.Group(); syr.position.set(5, 3.2, 0); syr.rotation.z = 0.6; g.add(syr);
    cyl(0.9, 0.9, 7, mat('plastic'), 0, 0, 0, syr, 24); cyl(0.95, 0.95, 7.04, glass, 0, 0, 0, syr, 24); cyl(0.55, 0.55, 5.8, paste, 0, 0.3, 0, syr, 24);
    cyl(0.1, 0.5, 1.2, mat('alu'), 0, -4.1, 0, syr, 16); cyl(0.3, 0.3, 1.8, mat('keyB'), 0, 4.2, 0, syr, 16);
    cyl(1.4, 1.4, 0.3, mat('keyB'), 0, 5.2, 0, syr, 24);
    anchor(g, 'syringe', 5, 3.2, 1); anchor(g, 'paste_x', -3, 0.5, 0); anchor(g, 'ihs', -3, 0.2, 2);
    return g;
  }, 12);

  // ---- Stage ----
  var S = null;
  function makeEnv(renderer) {
    var sc = new THREE.Scene(); sc.background = new THREE.Color(0x05060a);
    function panel(w, h, x, y, z, c, i) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
    }
    panel(8, 4, 0, 6, 4, 0xffffff, 3.2); panel(5, 5, -7, 2, 2, 0xbfc8ff, 1.5); panel(5, 5, 7, 1, -3, 0xffe3c0, 1.2); panel(10, 2, 0, -5, 3, 0x7080ff, 0.6);
    var pm = new THREE.PMREMGenerator(renderer); var tex = pm.fromScene(sc, 0.03).texture; pm.dispose(); return tex;
  }

  function start(o) {
    var canvas = o.canvas, W = o.width || 1080, H = o.height || 1920;
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(W, H, false); renderer.setPixelRatio(1); renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
    var scene = new THREE.Scene(); scene.environment = makeEnv(renderer);
    var def = MODELS[o.model]; if (!def) throw new Error('unknown model ' + o.model);
    var root = new THREE.Group(), obj = def.build(); root.add(obj);
    var th = applyTheme(o.theme); // after the build: materials are made lazily by the models obj.scale.setScalar(UNIT);
    var bb = new THREE.Box3().setFromObject(obj), c = bb.getCenter(new THREE.Vector3()); obj.position.sub(c);
    scene.add(root);
    renderer.toneMappingExposure = th.exposure;
    var key = new THREE.DirectionalLight(0xffffff, 3.6 * (th.bright ? 0.7 : 1)); key.position.set(-4, 6, 8); scene.add(key);
    var fill = new THREE.DirectionalLight(0xcdd6ff, 1.4); fill.position.set(7, 1, 6); scene.add(fill);
    var rim = new THREE.PointLight(th.led, 26, 60); rim.position.set(5, 2, -7); scene.add(rim);
    var sweepLight = new THREE.PointLight(0xffffff, 0, 30); scene.add(sweepLight);
    scene.add(new THREE.AmbientLight(0xffffff, 0.3));
    var cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 300);
    var sphere = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
    // Far enough that the model's bounding sphere fits both the vertical and the (narrower) horizontal field of view.
    var halfV = THREE.MathUtils.degToRad(15), halfH = Math.atan(Math.tan(halfV) * W / H);
    var dist = sphere.radius / Math.sin(Math.min(halfV, halfH)) * 0.98;
    var clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100);
    var holo = new THREE.MeshBasicMaterial({ color: 0x22e3ff, wireframe: true, transparent: true, opacity: 0.8 });
    var list = []; root.traverse(function (m) { if (m.isMesh) { var ms = Array.isArray(m.material) ? m.material : [m.material]; ms.forEach(function (x) { if (list.indexOf(x) < 0) list.push(x); }); } });
    S = { renderer: renderer, scene: scene, cam: cam, root: root, obj: obj, dist: dist, sphere: sphere, W: W, H: H, o: o, rim: rim, sweepLight: sweepLight,
      clip: clip, holo: holo, mats: list, def: def, theme: th, key: key };
    return S;
  }

  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }

  function render(t) {
    var p = S.o.params || {}, m = S.o.motion || 'turntable', cam = S.cam, root = S.root, seconds = S.o.seconds || 4;
    var a = 0, elev = 0.18, dist = S.dist, floatY = 0;
    root.rotation.set(0, 0, 0); root.position.set(0, 0, 0);
    S.scene.overrideMaterial = null; S.mats.forEach(function (x) { x.clippingPlanes = null; });
    S.sweepLight.intensity = 0;
    var spin = THREE.MathUtils.degToRad(p.start_deg !== undefined ? p.start_deg : -25);
    if (m === 'turntable') {
      spin += THREE.MathUtils.degToRad((p.speed_deg_s || 15) * t); floatY = Math.sin(t * 1.6) * (p.float_amp !== undefined ? p.float_amp : 0.12);
    } else if (m === 'hero_orbit') {
      var arc = p.arc_deg || 30, f = clamp01(t / seconds), e0 = p.elev_from !== undefined ? p.elev_from : 8, e1 = p.elev_to !== undefined ? p.elev_to : 22;
      a = THREE.MathUtils.degToRad(-arc / 2 + arc * f); elev = THREE.MathUtils.degToRad(e0 + (e1 - e0) * f); spin = 0;
    } else if (m === 'flip_reveal') {
      var fe = p.flip_end_s || 1.4, la = p.land_s || 0.5, ff = ease(t / fe), lk = clamp01((t - fe) / la);
      root.rotation.x = Math.PI * (1 - ff) + Math.sin(lk * Math.PI) * 0.1 * (t > fe ? 1 : 0); spin = THREE.MathUtils.degToRad(-20 + 10 * ff);
    } else if (m === 'scan_reveal') {
      var q = clamp01(t / (p.dur_s || 0.9)), r = S.sphere.radius;
      S.clip.normal.set(0, -1, 0); S.clip.constant = -r + 2 * r * q;
      S.mats.forEach(function (x) { x.clippingPlanes = q < 1 ? [S.clip] : null; }); spin += THREE.MathUtils.degToRad(8 * t);
    } else if (m === 'hologram_in') {
      var hs = p.holo_s || 1.6, so = p.solidify_s || 0.5;
      if (t < hs) { S.scene.overrideMaterial = S.holo; S.holo.opacity = 0.55 + 0.35 * (Math.sin(t * 38) > 0 ? 1 : 0.4); }
      else if (t < hs + so) { var k = (t - hs) / so; S.scene.overrideMaterial = k < 0.5 ? S.holo : null; S.holo.opacity = 0.9 * (1 - k); }
      spin += THREE.MathUtils.degToRad(12 * t);
    } else if (m === 'light_sweep') {
      var at = p.at_s || 0.6, ds = p.dur_s || 1.2, g = clamp01((t - at) / ds);
      S.sweepLight.intensity = (p.intensity || 26) * 4 * Math.sin(g * Math.PI); S.sweepLight.position.set(-14 + 28 * g, 3, 7);
      spin += THREE.MathUtils.degToRad(8 * t);
    }
    root.rotation.y = spin + a; root.position.y = floatY;
    cam.position.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist); cam.lookAt(0, 0, 0);
    S.obj.traverse(function (n) { if (n.userData && n.userData.spin) { n.rotation.z = n.userData.spin * t * 2 * Math.PI; } });
    S.renderer.render(S.scene, cam);
  }

  function anchors() {
    var out = {}, a = S.obj.userData.anchors || {}, v = new THREE.Vector3();
    S.root.updateMatrixWorld(true); S.cam.updateMatrixWorld(true);
    Object.keys(a).forEach(function (k) { a[k].getWorldPosition(v); v.project(S.cam); out[k] = { x: (v.x * 0.5 + 0.5) * S.W, y: (1 - (v.y * 0.5 + 0.5)) * S.H }; });
    return out;
  }

  global.M3D = { start: start, render: render, anchors: anchors, MODELS: MODELS, THEMES: THEMES, MOTIONS: MOTIONS, UNIT: UNIT };
})(typeof window !== 'undefined' ? window : this);
