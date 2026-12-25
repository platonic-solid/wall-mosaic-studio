/* Wall Mosaic Studio — standalone 3D relief wall designer.
 * Pure browser app (three.js local). Everything is computed in inches internally; the
 * sidebar shows lengths in the chosen unit. */
(function () {
  'use strict';
  var MM = 25.4;
  var TAU = Math.PI * 2;
  var $ = function (id) { return document.getElementById(id); };

  // ------------------------------------------------------------------ presets
  // Actual (surfaced) dimensions of common dimensional lumber, inches.
  var LUMBER = {
    '1x2': [0.75, 1.5], '1x3': [0.75, 2.5], '1x4': [0.75, 3.5], '1x6': [0.75, 5.5],
    '2x2': [1.5, 1.5], '2x3': [1.5, 2.5], '2x4': [1.5, 3.5], '2x6': [1.5, 5.5], '2x8': [1.5, 7.25],
    '4x4': [3.5, 3.5], '4x6': [3.5, 5.5], '6x6': [5.5, 5.5]
  };
  var LUMBER_LABEL = {
    '1x2': '1×2  (0.75 × 1.5 in)', '1x3': '1×3  (0.75 × 2.5 in)', '1x4': '1×4  (0.75 × 3.5 in)',
    '1x6': '1×6  (0.75 × 5.5 in)', '2x2': '2×2  (1.5 × 1.5 in)', '2x3': '2×3  (1.5 × 2.5 in)',
    '2x4': '2×4  (1.5 × 3.5 in)', '2x6': '2×6  (1.5 × 5.5 in)', '2x8': '2×8  (1.5 × 7.25 in)',
    '4x4': '4×4  (3.5 × 3.5 in) — default', '4x6': '4×6  (3.5 × 5.5 in)', '6x6': '6×6  (5.5 × 5.5 in)',
    'custom': 'Custom size…'
  };
  var STOCK = { '72': '6 ft', '96': '8 ft', '120': '10 ft', '144': '12 ft', '192': '16 ft', 'custom': 'Custom…' };
  var PATTERNS = [
    { id: 'waves', title: 'Waves — rolling dunes (bands)', cycles: true, angle: true, seed: true },
    { id: 'ripple', title: 'Ripple — concentric rings', cycles: true, angle: false, seed: true },
    { id: 'swirl', title: 'Swirl — spiral waves', cycles: true, angle: false, seed: true },
    { id: 'interference', title: 'Interference — crossing waves (moiré)', cycles: true, angle: true, seed: true },
    { id: 'bumps', title: 'Undulating bumps — egg-crate', cycles: true, angle: true, seed: true },
    { id: 'hills', title: 'Rolling hills — organic terrain', cycles: true, angle: false, seed: true },
    { id: 'pyramid', title: 'Stepped pyramid', cycles: false, angle: false, seed: false },
    { id: 'diamond', title: 'Diamond pyramid', cycles: false, angle: false, seed: false },
    { id: 'checker', title: 'Checkerboard', cycles: false, angle: false, seed: false },
    { id: 'gradient', title: 'Gradient — left to right', cycles: false, angle: false, seed: false },
    { id: 'random', title: 'Random relief', cycles: false, angle: false, seed: true },
    { id: 'custom', title: 'Custom JSON height map', cycles: false, angle: false, seed: false },
    { id: 'layers', title: 'Pattern editor — layered custom', cycles: false, angle: false, seed: true }
  ];
  var PATTERN_NAMES = {}; PATTERNS.forEach(function (p) { PATTERN_NAMES[p.id] = p; });

  // Layered pattern editor types.  A layer turns a coordinate into a 0..1 height
  // value; layers are then blended in order to make the continuous height field.
  var LAYER_TYPES = {
    flutes: { title: 'Fluted waves', desc: 'Dense vertical ribs with a flowing centreline — the Kyma-style flute look.', uses: { repeat: true, angle: true, sharpness: true, flow: true } },
    waves: { title: 'Waves', desc: 'Rolling parallel waves. Sharpness makes the slopes steep and cliffs quick; flow bends them.', uses: { repeat: true, angle: true, sharpness: true, flow: true } },
    ripple: { title: 'Ripple', desc: 'Concentric rings spreading from the centre of the wall.', uses: { repeat: true, angle: false, sharpness: true, flow: true } },
    swirl: { title: 'Swirl', desc: 'Spiral arms winding out from the centre.', uses: { repeat: true, angle: false, sharpness: true, flow: true } },
    ridges: { title: 'Ridges', desc: 'Sharp creased ridges instead of rounded waves. Flow makes them wander.', uses: { repeat: true, angle: true, sharpness: true, flow: true } },
    terrace: { title: 'Terrace', desc: 'Stepped plateaus with crisp drops between levels. Sharpness hardens the steps.', uses: { repeat: true, angle: true, sharpness: true, flow: true } },
    hills: { title: 'Rolling hills', desc: 'Organic seeded hillocks for irregular terrain. Flow warps the landscape.', uses: { repeat: true, angle: true, sharpness: true, flow: true } },
    gradient: { title: 'Depth ramp', desc: 'Broad deep-to-shallow ramp across the wall. Angle aims the ramp.', uses: { repeat: false, angle: true, sharpness: true, flow: false } }
  };
  var LAYER_BLENDS = { mix: 'Mix', add: 'Add', max: 'Max', ridge: 'Ridged', multiply: 'Multiply' };
  var LAYER_TYPE_ORDER = ['flutes', 'waves', 'ripple', 'swirl', 'ridges', 'terrace', 'hills', 'gradient'];
  function layerDefaults(type) {
    switch (type) {
      case 'flutes': return { amount: 1, blend: 'mix', repeat: 11, angle: 0, sharpness: 0.72, flow: 0.5, phase: 0 };
      case 'waves': return { amount: 0.55, blend: 'add', repeat: 3, angle: 90, sharpness: 0.25, flow: 0.35, phase: 0 };
      case 'ripple': return { amount: 0.8, blend: 'mix', repeat: 4.5, angle: 0, sharpness: 0.15, flow: 0.2, phase: 0 };
      case 'swirl': return { amount: 0.8, blend: 'mix', repeat: 3.5, angle: 0, sharpness: 0.2, flow: 0.25, phase: 0 };
      case 'ridges': return { amount: 1, blend: 'mix', repeat: 6, angle: 15, sharpness: 0.85, flow: 0.35, phase: 0 };
      case 'terrace': return { amount: 1, blend: 'mix', repeat: 2.5, angle: 30, sharpness: 0.7, flow: 0.4, phase: 0 };
      case 'hills': return { amount: 1, blend: 'mix', repeat: 4, angle: 0, sharpness: 0.25, flow: 0.35, phase: 0 };
      default: return { amount: 0.8, blend: 'mix', repeat: 1, angle: 0, sharpness: 0.25, flow: 0, phase: 0 };
    }
  }
  var LAYER_PRESETS = {
    kyma: {
      title: 'Kyma Flutes',
      layers: [
        { type: 'flutes', amount: 1, blend: 'mix', repeat: 11, angle: 0, sharpness: 0.78, flow: 0.58, phase: 0 },
        { type: 'waves', amount: 0.3, blend: 'add', repeat: 1.35, angle: 20, sharpness: 0.22, flow: 0.4, phase: 0.18 }
      ]
    },
    ripple: {
      title: 'Soft Ripple',
      layers: [
        { type: 'ripple', amount: 1, blend: 'mix', repeat: 4.5, angle: 0, sharpness: 0.16, flow: 0.22, phase: 0 },
        { type: 'waves', amount: 0.2, blend: 'add', repeat: 1.25, angle: 25, sharpness: 0.12, flow: 0.35, phase: 0.27 }
      ]
    },
    dunes: {
      title: 'Dunes',
      layers: [
        { type: 'waves', amount: 1, blend: 'mix', repeat: 3.2, angle: 84, sharpness: 0.36, flow: 0.58, phase: 0 },
        { type: 'ripple', amount: 0.2, blend: 'add', repeat: 1.4, angle: 0, sharpness: 0.1, flow: 0.2, phase: 0.31 }
      ]
    },
    ridges: {
      title: 'Sharp Ridges',
      layers: [
        { type: 'ridges', amount: 1, blend: 'mix', repeat: 6, angle: 15, sharpness: 0.92, flow: 0.34, phase: 0 },
        { type: 'waves', amount: 0.22, blend: 'add', repeat: 1.5, angle: 80, sharpness: 0.2, flow: 0.3, phase: 0.12 }
      ]
    },
    topo: {
      title: 'Topo Steps',
      layers: [
        { type: 'terrace', amount: 1, blend: 'mix', repeat: 2.6, angle: 30, sharpness: 0.78, flow: 0.46, phase: 0 },
        { type: 'hills', amount: 0.3, blend: 'add', repeat: 3, angle: 0, sharpness: 0.2, flow: 0.3, phase: 0.4 }
      ]
    },
    origami: {
      title: 'Origami Blocks',
      layers: [
        { type: 'waves', amount: 0.95, blend: 'mix', repeat: 2.2, angle: 45, sharpness: 0.22, flow: 0.35, phase: 0 },
        { type: 'waves', amount: 0.3, blend: 'add', repeat: 4.4, angle: -45, sharpness: 0.5, flow: 0.25, phase: 0.12 }
      ]
    }
  };
  var PALETTE = ['#e6cfa6', '#d9b987', '#caa46f', '#b98d59', '#a87645', '#8f5f36'];
  var PLAIN = '#c9a26e';
  // slightly deeper wood tones for the 3D view (the sheet keeps the lighter print tones)
  var RENDER_PALETTE = ['#d8b47e', '#c79e66', '#b48952', '#9f723f', '#885e31', '#6e4a25'];
  var RENDER_PLAIN = '#b58752';
  var PREVIEW_RGB = RENDER_PALETTE.map(function (h) {
    var n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  });

  // ------------------------------------------------------------------ state
  var PLY = {
    '0.25': '1/4 in  (6 mm)', '0.375': '3/8 in  (9.5 mm)', '0.5': '1/2 in  (12.7 mm)',
    '0.625': '5/8 in  (15.9 mm)', '0.75': '3/4 in  (19 mm)', '1': '1 in  (25.4 mm)', 'custom': 'Custom thickness…'
  };
  var state = {
    construct: 'blocks',
    units: 'in', wallW: 96, wallH: 96, align: 'center',
    lumber: '4x4', swapFace: false, postW: 3.5, postH: 3.5, gap: 0,
    plywood: '0.75', plyThk: 0.75, stripGap: 0, sheetLen: 96, sheetWid: 48,
    pattern: 'waves', seed: 1, minLen: 2, maxLen: 8, steps: 7, cycles: 2.5, waveAngle: 90, customJson: '',
    patternLayers: [], layerPreset: 'kyma',
    bevel: 'pixel', bevelAngle: 45, bevelWidth: 0.5,
    stockPreset: '96', stockLen: 96, kerf: 0.125, finish: 'natural',
    openings: [],
    sheetProject: 'Wall Mosaic', sheetTitle: 'Relief wall panel', sheetDwg: 'WM-001', sheetBy: '', paper: 'A3', sheetFill: 'tone',
    viewElev: true, viewPlan: true, viewSection: true, viewSchedule: true
  };
  var lastGoodModel = null;
  var lastGrid = null;

  function unitFactor() { return state.units === 'mm' ? 1 / MM : 1; } // display units → inches
  function toIn(v) { return v * unitFactor(); }
  function fromIn(v) { return state.units === 'mm' ? v * MM : v; }
  function fmt(v, d) {
    var f = Math.pow(10, d == null ? 3 : d);
    var r = Math.round(v * f) / f;
    return String(r);
  }

  // ------------------------------------------------------------------ rng
  function Rng(seed) {
    var s = (Math.imul((seed >>> 0) || 1, 0x9e3779b1) ^ 0x1234abcd) >>> 0;
    this.s = s || 0xdeadbeef;
  }
  Rng.prototype.next = function () {
    var x = this.s >>> 0;
    x ^= x >>> 13; x = Math.imul(x, 0x5bd1e995) >>> 0; x ^= x >>> 15;
    this.s = x >>> 0;
    return this.s;
  };
  Rng.prototype.f = function () { return (this.next() >>> 0) / 4294967296; };
  Rng.prototype.range = function (n) { return n <= 0 ? 0 : this.next() % n; };
  Rng.prototype.weighted = function (ws) {
    var tot = 0, i; for (i = 0; i < ws.length; i++) tot += ws[i];
    var x = this.f() * tot;
    for (i = 0; i < ws.length; i++) { x -= ws[i]; if (x <= 0) return i; }
    return ws.length - 1;
  };

  // ------------------------------------------------------------------ patterns
  function levelOf(t, steps) {
    t = Math.max(0, Math.min(1, t));
    return Math.round(t * (steps - 1));
  }

  // ------------------------------------------------------------------ layered pattern engine
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function numOr(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function clampNum(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function normalizeLayer(l) {
    l = l || {};
    var type = LAYER_TYPES[l.type] ? l.type : 'waves';
    var d = layerDefaults(type);
    return {
      type: type,
      enabled: l.enabled !== false,
      amount: clampNum(numOr(l.amount, d.amount), 0, 1),
      blend: LAYER_BLENDS[l.blend] ? l.blend : d.blend,
      repeat: clampNum(numOr(l.repeat, d.repeat), 0.25, 24),
      angle: clampNum(numOr(l.angle, d.angle), -180, 180),
      sharpness: clampNum(numOr(l.sharpness, d.sharpness), 0, 1),
      flow: clampNum(numOr(l.flow, d.flow), 0, 1),
      phase: clampNum(numOr(l.phase, d.phase), 0, 1)
    };
  }
  function presetLayerList(id) {
    var p = LAYER_PRESETS[id] || LAYER_PRESETS.kyma;
    return p.layers.map(function (l) { return normalizeLayer(l); });
  }
  function ensurePatternLayers(st) {
    if (!Array.isArray(st.patternLayers) || !st.patternLayers.length) {
      if (!LAYER_PRESETS[st.layerPreset]) st.layerPreset = 'kyma';
      st.patternLayers = presetLayerList(st.layerPreset);
    } else {
      // Normalise in place so editor card closures keep pointing at the live
      // layer objects (a fresh array here would orphan every slider handler).
      for (var i = 0; i < st.patternLayers.length; i++) {
        var n = normalizeLayer(st.patternLayers[i]);
        if (st.patternLayers[i] && typeof st.patternLayers[i] === 'object') {
          var o = st.patternLayers[i];
          for (var k in n) if (Object.prototype.hasOwnProperty.call(n, k)) o[k] = n[k];
        } else {
          st.patternLayers[i] = n;
        }
      }
    }
    return st.patternLayers;
  }
  function patternTitleOf(st) {
    if (st.pattern === 'layers') {
      var p = LAYER_PRESETS[st.layerPreset];
      return p ? p.title : 'Custom layered pattern';
    }
    return (PATTERN_NAMES[st.pattern] || {}).title || st.pattern;
  }

  // Deterministic value noise for the rolling-hills layer.
  function hash2(ix, iy, seed) {
    var h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function valueNoise2(x, y, seed) {
    var ix = Math.floor(x), iy = Math.floor(y);
    var fx = x - ix, fy = y - iy;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
    var c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
    return a * (1 - ux) * (1 - uy) + b * ux * (1 - uy) + c * (1 - ux) * uy + d * ux * uy;
  }
  function fbm2(x, y, seed) {
    return 0.55 * valueNoise2(x, y, seed) +
      0.30 * valueNoise2(x * 2.03 + 17.3, y * 2.03 + 9.1, seed + 101) +
      0.15 * valueNoise2(x * 4.1 + 5.2, y * 4.1 + 31.7, seed + 211);
  }
  // Turn a sine in -1..1 into a wave whose edges get steeper as sharpness rises.
  function sharpenSine(s, sharpness) {
    if (sharpness <= 0.0001) return 0.5 + 0.5 * s;
    // Keep the cliff readable at strip resolution: a very high gain turns the
    // wave binary, which a 0.75 in strip samples as a staircase.
    var k = 1 + sharpness * 2.6;
    return 0.5 + 0.5 * Math.tanh(k * s) / Math.tanh(k);
  }

  function makeLayerUnitFn(L, st, seedCycle, layerIndex) {
    var type = L.type;
    var repeat = L.repeat, sharp = L.sharpness, flow = L.flow;
    var a = L.angle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    var phaseNorm = L.phase + seedCycle;
    var phaseRad = phaseNorm * TAU;
    if (type === 'flutes') {
      return function (u, v) {
        // Ribs run mostly vertically; flow pushes each rib sideways along its height.
        var uu = u + flow * (
          0.075 * Math.sin(TAU * (v * 1.15 + phaseNorm * 0.23)) +
          0.026 * Math.sin(TAU * (v * 2.65 + 0.37 + phaseNorm)) +
          0.011 * Math.sin(TAU * (v * 4.9 + 0.71)));
        var s = Math.sin(TAU * (repeat * (uu * ca + v * sa) + phaseNorm));
        return sharpenSine(s, sharp);
      };
    }
    if (type === 'waves') {
      return function (u, v) {
        var uu = u, vv = v;
        if (flow > 0) {
          uu += flow * (0.07 * Math.sin(TAU * (v * 1.17 + phaseNorm * 0.31)) + 0.022 * Math.sin(TAU * (v * 2.5 + 0.37)));
          vv += flow * (0.07 * Math.sin(TAU * (u * 1.11 + phaseNorm * 0.43 + 0.5)) + 0.022 * Math.sin(TAU * (u * 2.3 + 0.61)));
        }
        var s = Math.sin(TAU * (repeat * (uu * ca + vv * sa) + phaseNorm));
        return sharpenSine(s, sharp);
      };
    }
    if (type === 'ripple') {
      return function (u, v) {
        var dx = u - 0.5, dy = v - 0.5;
        var r = Math.hypot(dx, dy) / 0.70710678;
        if (flow > 0) {
          var ang = Math.atan2(dy, dx);
          r += flow * (0.055 * Math.sin(3 * ang + phaseRad) + 0.025 * Math.sin(4 * ang - phaseNorm * TAU * 0.7));
        }
        return sharpenSine(Math.cos(TAU * (repeat * r + phaseNorm)), sharp);
      };
    }
    if (type === 'swirl') {
      return function (u, v) {
        var dx = u - 0.5, dy = v - 0.5;
        var r = Math.hypot(dx, dy) / 0.70710678;
        var ang = Math.atan2(dy, dx);
        if (flow > 0) r += flow * (0.055 * Math.sin(2 * ang + phaseRad * 0.5) + 0.025 * Math.sin(3 * ang - 1.3));
        var theta = TAU * (repeat * r + phaseNorm) + 1.35 * ang;
        return sharpenSine(Math.cos(theta), sharp);
      };
    }
    if (type === 'ridges') {
      return function (u, v) {
        var uu = u, vv = v;
        if (flow > 0) {
          uu += flow * (0.07 * Math.sin(TAU * (v * 1.17 + phaseNorm * 0.31)) + 0.022 * Math.sin(TAU * (v * 2.5 + 0.37)));
          vv += flow * (0.07 * Math.sin(TAU * (u * 1.11 + phaseNorm * 0.43 + 0.5)) + 0.022 * Math.sin(TAU * (u * 2.3 + 0.61)));
        }
        var t = repeat * (uu * ca + vv * sa) + phaseNorm;
        t -= Math.floor(t);
        var smooth = 0.5 - 0.5 * Math.cos(TAU * t); // peak at t = 1/2
        var ridge = 1 - Math.abs(2 * t - 1);
        return smooth * (1 - sharp) + ridge * sharp;
      };
    }
    if (type === 'terrace') {
      // Three smooth-step risers make four plateaus.  Unlike a hard floor()
      // quantise, each riser still has width, so a 0.75 in strip samples a
      // clean ledge instead of a one-strip staircase.
      var edgeW = 0.035 + (1 - sharp) * 0.16;
      function tstep(x, edge) {
        var t = clamp01((x - (edge - edgeW)) / (2 * edgeW));
        return t * t * (3 - 2 * t);
      }
      return function (u, v) {
        var uu = u, vv = v;
        if (flow > 0) {
          uu += flow * (0.07 * Math.sin(TAU * (v * 1.17 + phaseNorm * 0.31)) + 0.022 * Math.sin(TAU * (v * 2.5 + 0.37)));
          vv += flow * (0.07 * Math.sin(TAU * (u * 1.11 + phaseNorm * 0.43 + 0.5)) + 0.022 * Math.sin(TAU * (u * 2.3 + 0.61)));
        }
        var raw = 0.5 + 0.5 * Math.sin(TAU * (repeat * (uu * ca + vv * sa) + phaseNorm));
        return (tstep(raw, 1 / 6) + tstep(raw, 0.5) + tstep(raw, 5 / 6)) / 3;
      };
    }
    if (type === 'hills') {
      var noiseSeed = (((st.seed || 1) >>> 0) ^ Math.imul(layerIndex, 0x9e3779b1) ^ Math.round((L.phase || 0) * 99991)) >>> 0;
      return function (u, v) {
        var ux = u - 0.5, vy = v - 0.5;
        var rx = ux * ca + vy * sa + 0.5;
        var ry = -ux * sa + vy * ca + 0.5;
        if (flow > 0) {
          rx += flow * 0.085 * Math.sin(TAU * (ry * 1.3 + phaseNorm * 0.4));
          ry += flow * 0.085 * Math.sin(TAU * (rx * 1.2 + 0.57));
        }
        var nx = rx * repeat * 2.2, ny = ry * repeat * 2.2;
        var n = fbm2(nx + 11.7, ny + 7.3, noiseSeed);
        n = clamp01(0.5 + (n - 0.5) * 1.7);
        if (sharp > 0.001) {
          var k = 1 + sharp * 4;
          n = 0.5 + 0.5 * Math.tanh((n - 0.5) * 2 * k) / Math.tanh(k);
        }
        return clamp01(n);
      };
    }
    // depth ramp
    return function (u, v) {
      var coord = (u - 0.5) * ca + (v - 0.5) * sa;
      var span = Math.abs(ca) + Math.abs(sa);
      var t = span > 1e-9 ? (coord + span / 2) / span : 0.5;
      t = clamp01(t);
      if (sharp > 0.001) {
        var k = 1 + sharp * 4;
        t = 0.5 + 0.5 * Math.tanh((t - 0.5) * 2 * k) / Math.tanh(k);
      }
      return clamp01(t);
    };
  }

  // Evaluate the layer stack in normalised coordinates u,v in 0..1.
  function makeLayerUnitField(st) {
    var layers = (Array.isArray(st.patternLayers) && st.patternLayers.length)
      ? st.patternLayers.map(normalizeLayer)
      : presetLayerList(LAYER_PRESETS[st.layerPreset] ? st.layerPreset : 'kyma');
    var seedCycle = ((st.seed || 0) * 0.61803398875) % 1;
    var funcs = [];
    layers.forEach(function (L, idx) {
      if (!L.enabled || L.amount <= 0.00005) return;
      funcs.push({ layer: L, fn: makeLayerUnitFn(L, st, seedCycle, idx + 1) });
    });
    if (!funcs.length) return function () { return 0.5; };
    return function (u, v) {
      var val = 0.5;
      for (var i = 0; i < funcs.length; i++) {
        var f = funcs[i].fn(u, v);
        if (!isFinite(f)) continue;
        f = clamp01(f);
        var L = funcs[i].layer, amt = L.amount;
        switch (L.blend) {
          case 'add': val += (f - 0.5) * amt; break;
          case 'max': val = val * (1 - amt) + Math.max(val, f) * amt; break;
          case 'ridge': val = val * (1 - amt) + Math.max(val, 1 - Math.abs(f * 2 - 1)) * amt; break;
          case 'multiply': val = val * (1 - amt + amt * f); break;
          default: val = val * (1 - amt) + f * amt; break;
        }
        val = clamp01(val);
      }
      return val;
    };
  }
  function makeLayerField(st, W, H) {
    var unit = makeLayerUnitField(st);
    var invW = 1 / W, invH = 1 / H;
    return function (x, y) { return unit(x * invW, y * invH); };
  }

  function computeGrid(st, cols, rows, steps) {
    var cells, tvals, i, c, r;
    if (st.pattern === 'layers') {
      ensurePatternLayers(st);
      var lf = makeLayerUnitField(st);
      cells = new Array(cols * rows);
      tvals = new Array(cols * rows);
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        var cv = clamp01(lf(cols > 0 ? (c + 0.5) / cols : 0.5, rows > 0 ? (r + 0.5) / rows : 0.5));
        tvals[r * cols + c] = cv;
        cells[r * cols + c] = Math.round(cv * (steps - 1));
      }
      return { cols: cols, rows: rows, cells: cells, tvals: tvals };
    }
    if (st.pattern === 'custom') {
      var txt = (st.customJson || '').trim();
      if (!txt) throw new Error('Custom height map JSON is empty. Expected {"cols":27,"rows":27,"cells":[0,3,2,...]}.');
      var obj;
      try { obj = JSON.parse(txt); } catch (e) { throw new Error('Custom JSON is not valid JSON: ' + e.message); }
      if (!obj || typeof obj !== 'object') throw new Error('Custom JSON must be an object with cols, rows and cells.');
      var cc = obj.cols | 0, rr = obj.rows | 0;
      if (cc < 1 || rr < 1) throw new Error('Custom `cols` and `rows` must be at least 1.');
      if (!Array.isArray(obj.cells)) throw new Error('Custom `cells` must be an array of level numbers.');
      if (obj.cells.length !== cc * rr) throw new Error('Custom `cells` has ' + obj.cells.length + ' entries but a ' + cc + ' × ' + rr + ' grid needs ' + (cc * rr) + '.');
      var out = new Array(cc * rr);
      for (i = 0; i < obj.cells.length; i++) {
        var v = obj.cells[i];
        if (typeof v !== 'number' || v % 1 !== 0) throw new Error('cells[' + i + '] is not a whole number; use a level from 0 to ' + (steps - 1) + '.');
        if (v < 0 || v > steps - 1) throw new Error('cells[' + i + '] (column ' + (i % cc) + ', row ' + Math.floor(i / cc) + ') is ' + v + '; with ' + steps + ' cut lengths the level must be 0…' + (steps - 1) + '.');
        out[i] = v;
      }
      return { cols: cc, rows: rr, cells: out, tvals: out.map(function (x) { return steps > 1 ? x / (steps - 1) : 0.5; }) };
    }
    cells = new Array(cols * rows).fill(0);
    tvals = new Array(cols * rows).fill(0.5);
    function set(idx, t) {
      t = Math.max(0, Math.min(1, t));
      tvals[idx] = t;
      cells[idx] = Math.round(t * (steps - 1));
    }
    var cx = (cols - 1) / 2, cy = (rows - 1) / 2;
    var phase = (st.seed || 0) * 0.61803398875 * TAU;
    var cycles = st.cycles;
    var a = st.waveAngle * Math.PI / 180;
    var ca = Math.cos(a), sa = Math.sin(a);
    if (st.pattern === 'waves') {
      var span = Math.max((cols - 1) * Math.abs(ca) + (rows - 1) * Math.abs(sa), 1e-9);
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) set(r * cols + c, 0.5 + 0.5 * Math.sin(TAU * cycles * (c * ca + r * sa) / span + phase));
    } else if (st.pattern === 'ripple') {
      var dmax = Math.max(Math.hypot(cx, cy), 1e-9);
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) set(r * cols + c, 0.5 + 0.5 * Math.cos(TAU * cycles * Math.hypot(c - cx, r - cy) / dmax + phase * 0.25));
    } else if (st.pattern === 'swirl') {
      var dmax2 = Math.max(Math.hypot(cx, cy), 1e-9);
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        var dx2 = c - cx, dy2 = r - cy;
        set(r * cols + c, 0.5 + 0.5 * Math.cos(TAU * cycles * Math.hypot(dx2, dy2) / dmax2 + Math.atan2(dy2, dx2) + phase));
      }
    } else if (st.pattern === 'interference') {
      var cb = -sa, sb = ca;
      var spanA = Math.max((cols - 1) * Math.abs(ca) + (rows - 1) * Math.abs(sa), 1e-9);
      var spanB = Math.max((cols - 1) * Math.abs(cb) + (rows - 1) * Math.abs(sb), 1e-9);
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        var u = Math.sin(TAU * cycles * (c * ca + r * sa) / spanA + phase);
        var v2 = Math.sin(TAU * cycles * (c * cb + r * sb) / spanB + phase * 0.7);
        set(r * cols + c, 0.5 + 0.25 * u + 0.25 * v2);
      }
    } else if (st.pattern === 'bumps') {
      var cb2 = -sa, sb2 = ca;
      var spanA2 = Math.max((cols - 1) * Math.abs(ca) + (rows - 1) * Math.abs(sa), 1e-9);
      var spanB2 = Math.max((cols - 1) * Math.abs(cb2) + (rows - 1) * Math.abs(sb2), 1e-9);
      var cycB = Math.max(0.25, cycles * 0.75);
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        var u2 = Math.sin(TAU * cycles * (c * ca + r * sa) / spanA2 + phase);
        var v3 = Math.sin(TAU * cycB * (c * cb2 + r * sb2) / spanB2 + phase * 0.5);
        set(r * cols + c, 0.5 + 0.5 * u2 * v3);
      }
    } else if (st.pattern === 'hills') {
      var dm = Math.max(Math.hypot(cx, cy), 1e-9);
      var rng = new Rng((st.seed || 1) ^ 0x41115eed);
      var humps = Math.max(4, Math.min(80, Math.round(6 + cycles * 3)));
      var list = [];
      for (i = 0; i < humps; i++) {
        var ax = cols > 1 ? rng.f() * (cols - 1) : cx;
        var ay = rows > 1 ? rng.f() * (rows - 1) : cy;
        var base = (i % 3 === 0) ? 1.8 : 0.9;
        var rad = Math.max(1.0, base * (0.28 + 0.55 * rng.f()) * dm / (1 + 0.15 * cycles));
        var wgt = ((i % 2 === 0) ? 1.0 : -0.9) * (0.6 + 0.8 * rng.f());
        var om = 0.75 + 0.5 * rng.f();
        list.push([ax, ay, rad, wgt, om]);
      }
      var raw = new Array(cols * rows);
      var lo = Infinity, hi = -Infinity;
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
        var sv = 0;
        for (i = 0; i < list.length; i++) {
          var hx = list[i][0], hy = list[i][1], hr = list[i][2], hw = list[i][3], ho = list[i][4];
          var dd = Math.hypot(c - hx, r - hy);
          if (dd < hr) sv += hw * Math.pow(Math.cos(Math.PI / 2 * dd / hr), ho);
        }
        raw[r * cols + c] = sv;
        if (sv < lo) lo = sv; if (sv > hi) hi = sv;
      }
      var sp = Math.max(hi - lo, 1e-9);
      for (i = 0; i < raw.length; i++) set(i, (raw[i] - lo) / sp);
    } else if (st.pattern === 'pyramid') {
      var hx2 = Math.max(cx, 1e-9), hy2 = Math.max(cy, 1e-9);
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) set(r * cols + c, 1 - Math.max(Math.abs(c - cx) / hx2, Math.abs(r - cy) / hy2));
    } else if (st.pattern === 'diamond') {
      var hx3 = Math.max(cx, 1e-9), hy3 = Math.max(cy, 1e-9);
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) set(r * cols + c, 1 - (Math.abs(c - cx) / hx3 + Math.abs(r - cy) / hy3) / 2);
    } else if (st.pattern === 'checker') {
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) set(r * cols + c, ((c + r) % 2 === 0) ? 1 : 0);
    } else if (st.pattern === 'gradient') {
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) set(r * cols + c, cols > 1 ? c / (cols - 1) : 0.5);
    } else { // random
      var rrng = new Rng((st.seed || 1) ^ 0x7e111ef0);
      for (i = 0; i < cells.length; i++) { var lv = rrng.range(steps); cells[i] = lv; tvals[i] = steps > 1 ? lv / (steps - 1) : 0.5; }
    }
    return { cols: cols, rows: rows, cells: cells, tvals: tvals };
  }

  // ------------------------------------------------------------------ openings & bevel helpers
  function openingDefaults(type) {
    switch (type) {
      // all in inches
      case 'outlet': return { name: 'Outlet', w: 4.5, h: 2.75, clearance: 4, cap: 1 };
      case 'switch': return { name: 'Switch', w: 4.5, h: 4.5, clearance: 4, cap: 1 };
      case 'ac': return { name: 'Air con', w: 32, h: 11, clearance: 6, cap: 1 };
      case 'window': return { name: 'Window', w: 36, h: 48, clearance: 0, cap: null };
      case 'door': return { name: 'Door', w: 32, h: 80, clearance: 0, cap: null };
      default: return { name: 'Opening', w: 12, h: 12, clearance: 0, cap: null };
    }
  }
  function openTypeLabel(t) {
    return { outlet: 'Outlet', switch: 'Switch', ac: 'Air con', window: 'Window', door: 'Door', custom: 'Custom' }[t] || t;
  }

  var PLAN_NAMES = {
    0: 'square', 1: 'mitre slope -y', 2: 'mitre slope +y', 3: 'mitre slope -x', 4: 'mitre slope +x',
    5: 'full roof', 6: 'full pyramid', 7: 'full roof (ridge Y)', 9: 'roof chamfer', 10: 'picture frame',
    11: 'folded ridge ╱', 12: 'folded ridge ╲', 13: 'folded pyramid (inverted)'
  };
  var FULL_APEX_MARGIN = 0.0008; // inches ≈ 0.02 mm

  function planCut(code, pw, ph, bw, ang) {
    var tan = Math.tan(ang * Math.PI / 180);
    var narrow = Math.min(pw, ph);
    switch (code) {
      case 1: case 2: return { cut: ph * tan, dist: ph };
      case 3: case 4: return { cut: pw * tan, dist: pw };
      case 5: case 6: case 7: var d = Math.max(narrow / 2 - FULL_APEX_MARGIN, narrow * 0.25); return { cut: d * tan, dist: d };
      case 9: case 10: return { cut: bw * tan, dist: bw };
      default: return { cut: 0, dist: 0 };
    }
  }

  function planBevels(st, pieces, pw, ph, tvals, cols, rows) {
    var n = pieces.length, out = new Array(n), i, code;
    var ang = st.bevelAngle, tan = Math.tan(ang * Math.PI / 180);
    var narrow = Math.min(pw, ph);
    var thinnest = Infinity;
    for (i = 0; i < n; i++) thinnest = Math.min(thinnest, pieces[i].len);
    var warn = null;
    if (st.bevel === 'none') { for (i = 0; i < n; i++) out[i] = 0; return { plans: out, warn: warn }; }
    if (ang < 5 || ang > 85) throw new Error('Bevel angle must be between 5 and 85 degrees.');
    if (st.bevel === 'pixel') {
      // Rounded pixel: flat top plateau at full length, chamfered on all four sides by the
      // bevel width — the _/¯¯\_ profile. Width is clamped to just under half the face; the
      // chamfer depth is limited by each post's length (shorter posts get a gentler slope).
      if (!(st.bevelWidth > 0)) throw new Error('The pixel bevel width must be greater than zero.');
      for (i = 0; i < n; i++) out[i] = 10;
      return { plans: out, warn: warn };
    }
    if (st.bevel === 'complex') {
      // Complex multi-bevel blocks: each post gets its own seeded combination of a flat end,
      // one of four full mitre slopes, a pitched roof along X or Y, a full pyramid, or a
      // four-sided chamfer frame — the mixed block orientation look.
      if (!(st.bevelWidth > 0)) throw new Error('The complex bevel width must be greater than zero.');
      var copts = [0, 1, 2, 3, 4, 5, 7, 6, 10];
      var cws = [0.7, 1.0, 1.0, 1.0, 1.0, 1.2, 1.2, 1.3, 1.0];
      var crng = new Rng((st.seed || 1) ^ 0xc0ffee11);
      for (i = 0; i < n; i++) out[i] = copts[crng.weighted(cws)];
      return { plans: out, warn: warn };
    }
    if (st.bevel === 'roof' || st.bevel === 'picture') {
      if (!(st.bevelWidth > 0)) throw new Error('Bevel width must be greater than zero.');
      if (2 * st.bevelWidth >= narrow - 1e-6) throw new Error('Bevel width ' + fmt(st.bevelWidth) + ' is too wide: two bevels across a ' + fmt(narrow) + ' face would meet. Keep it under ' + fmt(narrow / 2) + '.');
      if (st.bevelWidth * tan >= thinnest - 1e-6) throw new Error('A bevel ' + fmt(st.bevelWidth) + ' wide at ' + fmt(ang, 1) + '° cuts ' + fmt(st.bevelWidth * tan) + ' deep — as deep as the shortest post (' + fmt(thinnest) + '). Reduce the angle/width or lengthen the shortest cut.');
      code = st.bevel === 'roof' ? 9 : 10;
      for (i = 0; i < n; i++) out[i] = code;
      return { plans: out, warn: warn };
    }
    if (st.bevel === 'slope' || st.bevel === 'facet') {
      // Pattern-aligned mitres: each wedge's high edge points UPHILL on the continuous
      // height field and its low edge downhill, so neighbouring wedges line up into one
      // smooth undulating surface instead of a random jumble of facets. Every post gets a
      // wedge: bevel_angle is the steepest angle and the depth is limited by the post's cut
      // length, so a short post simply takes a shallower mitre (down to a pointed wedge).
      var roofCut = Math.max(narrow / 2 - FULL_APEX_MARGIN, narrow * 0.25) * tan;
      var crests = 0, aligned = 0;
      var rnd = new Rng((st.seed || 1) ^ 0xbeefcafe);
      var at = function (cc, rr) {
        cc = Math.max(0, Math.min(cols - 1, cc));
        rr = Math.max(0, Math.min(rows - 1, rr));
        return tvals[rr * cols + cc];
      };
      for (i = 0; i < n; i++) {
        var p = pieces[i], c = p.c, r = p.r;
        var t = at(c, r);
        var gx = at(c + 1, r) - at(c - 1, r);
        var gy = at(c, r + 1) - at(c, r - 1);
        if (Math.hypot(gx, gy) < 1e-7) {
          // exact crest / valley line of the pattern
          if (st.bevel === 'facet' && t >= 0.5 && roofCut < p.len - 1e-6) {
            out[i] = 5; crests++; continue; // a full pitched roof rounds the crest
          }
          if (st.bevel === 'facet' && t < 0.5) { out[i] = 0; continue; } // valley floor stays flat
          // otherwise (and always for slope mode) let the steepest one-sided slope decide
          var fx = at(c + 1, r) - t, fy = at(c, r + 1) - t, bx = t - at(c - 1, r), by = t - at(c, r - 1);
          gx = Math.abs(fx) >= Math.abs(bx) ? fx : -bx;
          gy = Math.abs(fy) >= Math.abs(by) ? fy : -by;
          if (Math.hypot(gx, gy) < 1e-9) {
            out[i] = (st.bevel === 'facet' && t >= 0.5 && roofCut < p.len - 1e-6) ? 5 : (1 + rnd.range(4));
            continue;
          }
        }
        // high side toward the uphill direction → low edge on the opposite side:
        // 1 = low -y (high +y), 2 = low +y, 3 = low -x (high +x), 4 = low +x
        code = Math.abs(gx) >= Math.abs(gy) ? (gx > 0 ? 3 : 4) : (gy > 0 ? 1 : 2);
        out[i] = code; aligned++;
      }
      return { plans: out, warn: warn };
    }
    if (st.bevel === 'fold') {
      // Per-piece origami finish: a repeating 2 × 2 tile of folded facets —
      // tent ╱, tent ╲, folded bowl and pyramid.  Tiny architectural modules
      // read as a deliberate folded grid rather than random crumpling.
      for (i = 0; i < n; i++) {
        var fp = pieces[i];
        var tile = (fp.c & 1) + 2 * (fp.r & 1);
        out[i] = tile === 0 ? 11 : tile === 1 ? 12 : tile === 2 ? 13 : 6;
      }
      return { plans: out, warn: warn };
    }
    throw new Error('Unknown bevel mode ' + st.bevel);
  }

  // ------------------------------------------------------------------ continuous field & plywood strips
  // A continuous height field t(x,y) ∈ [0,1] in inches over the wall, shared by the strip
  // contour profiles. For grid-only patterns (custom / random / checker) it interpolates
  // the block grid bilinearly so the profiles stay smooth.
  function makeField(st, W, H, steps) {
    if (st.pattern === 'layers') {
      ensurePatternLayers(st);
      return makeLayerField(st, W, H);
    }
    var cx = W / 2, cy = H / 2;
    var dmax = Math.max(Math.hypot(cx, cy), 1e-9);
    var phase = (st.seed || 0) * 0.61803398875 * TAU;
    var cycles = st.cycles;
    var a = st.waveAngle * Math.PI / 180;
    var ca = Math.cos(a), sa = Math.sin(a);
    var mode = st.pattern;
    if (mode === 'custom' || mode === 'random' || mode === 'checker') {
      var cols, rows;
      if (mode === 'custom') {
        var g = computeGrid(st, 0, 0, steps);
        cols = g.cols; rows = g.rows;
        var tv = g.tvals;
        return function (x, y) {
          var u = Math.max(0, Math.min(cols - 1, x / W * cols - 0.5));
          var v = Math.max(0, Math.min(rows - 1, y / H * rows - 0.5));
          var c0 = Math.floor(u), r0 = Math.floor(v);
          var c1 = Math.min(cols - 1, c0 + 1), r1 = Math.min(rows - 1, r0 + 1);
          var fu = u - c0, fv = v - r0;
          var a00 = tv[r0 * cols + c0], a10 = tv[r0 * cols + c1], a01 = tv[r1 * cols + c0], a11 = tv[r1 * cols + c1];
          return (a00 * (1 - fu) + a10 * fu) * (1 - fv) + (a01 * (1 - fu) + a11 * fu) * fv;
        };
      }
      cols = Math.max(3, Math.min(90, Math.round(W / 5)));
      rows = Math.max(3, Math.min(90, Math.round(H / 5)));
      var g2 = computeGrid(st, cols, rows, steps);
      var tv2 = g2.tvals;
      return function (x, y) {
        var u = Math.max(0, Math.min(cols - 1, x / W * (cols - 1)));
        var v = Math.max(0, Math.min(rows - 1, y / H * (rows - 1)));
        var c0 = Math.floor(u), r0 = Math.floor(v);
        var c1 = Math.min(cols - 1, c0 + 1), r1 = Math.min(rows - 1, r0 + 1);
        var fu = u - c0, fv = v - r0;
        var a00 = tv2[r0 * cols + c0], a10 = tv2[r0 * cols + c1], a01 = tv2[r1 * cols + c0], a11 = tv2[r1 * cols + c1];
        return (a00 * (1 - fu) + a10 * fu) * (1 - fv) + (a01 * (1 - fu) + a11 * fu) * fv;
      };
    }
    if (mode === 'waves') {
      var span = Math.max(W * Math.abs(ca) + H * Math.abs(sa), 1e-9);
      return function (x, y) { return 0.5 + 0.5 * Math.sin(TAU * cycles * (x * ca + y * sa) / span + phase); };
    }
    if (mode === 'ripple') {
      return function (x, y) { return 0.5 + 0.5 * Math.cos(TAU * cycles * Math.hypot(x - cx, y - cy) / dmax + phase * 0.25); };
    }
    if (mode === 'swirl') {
      return function (x, y) {
        var dx = x - cx, dy = y - cy;
        return 0.5 + 0.5 * Math.cos(TAU * cycles * Math.hypot(dx, dy) / dmax + Math.atan2(dy, dx) + phase);
      };
    }
    if (mode === 'interference') {
      var cb = -sa, sb = ca;
      var spanA = Math.max(W * Math.abs(ca) + H * Math.abs(sa), 1e-9);
      var spanB = Math.max(W * Math.abs(cb) + H * Math.abs(sb), 1e-9);
      return function (x, y) {
        var u = Math.sin(TAU * cycles * (x * ca + y * sa) / spanA + phase);
        var v = Math.sin(TAU * cycles * (x * cb + y * sb) / spanB + phase * 0.7);
        return 0.5 + 0.25 * u + 0.25 * v;
      };
    }
    if (mode === 'bumps') {
      var cb2 = -sa, sb2 = ca;
      var spanA2 = Math.max(W * Math.abs(ca) + H * Math.abs(sa), 1e-9);
      var spanB2 = Math.max(W * Math.abs(cb2) + H * Math.abs(sb2), 1e-9);
      var cycB = Math.max(0.25, cycles * 0.75);
      return function (x, y) {
        var u = Math.sin(TAU * cycles * (x * ca + y * sa) / spanA2 + phase);
        var v = Math.sin(TAU * cycB * (x * cb2 + y * sb2) / spanB2 + phase * 0.5);
        return 0.5 + 0.5 * u * v;
      };
    }
    if (mode === 'hills') {
      var rng = new Rng((st.seed || 1) ^ 0x41115eed);
      var humps = Math.max(4, Math.min(80, Math.round(6 + cycles * 3)));
      var list = [];
      for (var i = 0; i < humps; i++) {
        var ax = rng.f() * W, ay = rng.f() * H;
        var base = (i % 3 === 0) ? 1.8 : 0.9;
        var rad = Math.max(0.5, base * (0.28 + 0.55 * rng.f()) * dmax / (1 + 0.15 * cycles));
        var wgt = ((i % 2 === 0) ? 1.0 : -0.9) * (0.6 + 0.8 * rng.f());
        var om = 0.75 + 0.5 * rng.f();
        list.push([ax, ay, rad, wgt, om]);
      }
      function rawAt(x, y) {
        var acc = 0;
        for (var k = 0; k < list.length; k++) {
          var h = list[k];
          var dd = Math.hypot(x - h[0], y - h[1]);
          if (dd < h[2]) acc += h[3] * Math.pow(Math.cos(Math.PI / 2 * dd / h[2]), h[4]);
        }
        return acc;
      }
      var lo = Infinity, hi = -Infinity;
      for (var sy = 0; sy <= 30; sy++) for (var sx = 0; sx <= 30; sx++) {
        var val = rawAt(W * sx / 30, H * sy / 30);
        if (val < lo) lo = val; if (val > hi) hi = val;
      }
      var spanH = Math.max(hi - lo, 1e-9);
      return function (x, y) { return Math.max(0, Math.min(1, (rawAt(x, y) - lo) / spanH)); };
    }
    if (mode === 'pyramid') {
      return function (x, y) { return 1 - Math.max(Math.abs(x - cx) / (W / 2), Math.abs(y - cy) / (H / 2)); };
    }
    if (mode === 'diamond') {
      return function (x, y) { return 1 - (Math.abs(x - cx) / (W / 2) + Math.abs(y - cy) / (H / 2)) / 2; };
    }
    // gradient
    return function (x, y) { return x / W; };
  }

  function parseOpeningsFor(st, W, H) {
    var openings = [];
    (st.openings || []).forEach(function (o) {
      var x = toIn(o.x || 0), y = toIn(o.y || 0), w = toIn(o.w || 0), h = toIn(o.h || 0);
      if (!(w > 0) || !(h > 0)) return;
      var type = o.type || 'custom';
      var pass = (type === 'window' || type === 'door' || type === 'custom');
      var cl = (o.clearance === null || o.clearance === undefined || o.clearance === '') ? (pass ? 0 : toIn(4)) : toIn(o.clearance);
      var cap = (o.cap === null || o.cap === undefined || o.cap === '') ? (pass ? null : toIn(1)) : toIn(o.cap);
      openings.push({ name: o.name || openTypeLabel(type), type: type, x: x, y: y, w: w, h: h, clearance: Math.max(0, cl), cap: (cap != null && cap > 0) ? cap : null, clippedX: Math.max(0, x), clippedY: Math.max(0, y), clippedW: Math.max(0, Math.min(W, x + w) - Math.max(0, x)), clippedH: Math.max(0, Math.min(H, y + h) - Math.max(0, y)) });
    });
    return openings;
  }

  function nestingSheets(parts, sheetL, sheetW, gap) {
    if (!(sheetL > 0) || !(sheetW > 0)) throw new Error('Plywood sheet length and width must be greater than zero.');
    var sheets = [];
    var EPS = 1e-9;
    // Pack the ribs (profile outlines) onto as many plywood sheets as needed.
    // Each sheet is divided into columns (lanes) across its width; parts lie lengthwise
    // along the sheet length and shorter parts stack end-to-end inside a lane.
    // Widest parts first (first-fit decreasing), then longest first, so long ribs form
    // lanes and offcuts are filled with the short parts created by openings.
    var order = parts.slice().sort(function (a, b) {
      if (Math.abs(b.maxD - a.maxD) > EPS) return b.maxD - a.maxD;
      return b.len - a.len;
    });
    order.forEach(function (part) {
      if (part.len > sheetL + 1e-6) throw new Error('Strip ' + part.strip + ' part ' + part.id + ' is ' + fmt(part.len, 2) + ' long — longer than the plywood sheet length (' + fmt(sheetL, 2) + '). Increase the sheet length.');
      var w = part.maxD + gap;
      if (w > sheetW + 1e-6) throw new Error('A strip profile is ' + fmt(part.maxD, 2) + ' deep — wider than the plywood sheet width (' + fmt(sheetW, 2) + '). Increase the sheet width or reduce the profile max depth.');
      var placed = false, si, li;
      // 1) stack end-to-end in an existing lane (prefer tightest lane width fit)
      var bestLane = null, bestSheet = null, bestWaste = Infinity;
      for (si = 0; si < sheets.length; si++) {
        var sh = sheets[si];
        for (li = 0; li < sh.lanes.length; li++) {
          var ln = sh.lanes[li];
          if (ln.w + 1e-9 >= part.maxD && ln.y + part.len <= sheetL + 1e-9) {
            var waste = ln.w - part.maxD;
            if (waste < bestWaste - 1e-9) { bestWaste = waste; bestLane = ln; bestSheet = sh; }
          }
        }
      }
      if (bestLane) {
        part.sx = bestLane.x;
        part.sy = bestLane.y;
        bestLane.y += part.len + gap;
        bestSheet.parts.push(part);
        bestSheet.lanes[bestSheet.lanes.indexOf(bestLane)].y = bestLane.y;
        part.sheet = sheets.indexOf(bestSheet) + 1;
        placed = true;
      }
      // 2) otherwise open a new lane on the first sheet with enough width left
      if (!placed) {
        for (si = 0; si < sheets.length; si++) {
          var sh2 = sheets[si];
          if (sh2.usedW + w <= sheetW + 1e-9) {
            var lane2 = { x: sh2.usedW, w: part.maxD, y: part.len + gap };
            sh2.lanes.push(lane2);
            sh2.usedW = lane2.x + w;
            part.sx = lane2.x;
            part.sy = 0;
            sh2.parts.push(part);
            part.sheet = si + 1;
            placed = true;
            break;
          }
        }
      }
      // 3) otherwise start a new sheet
      if (!placed) {
        var sh3 = { parts: [], lanes: [], usedW: 0 };
        var lane3 = { x: 0, w: part.maxD, y: part.len + gap };
        sh3.lanes.push(lane3);
        sh3.usedW = w;
        sh3.parts.push(part);
        sheets.push(sh3);
        part.sx = 0;
        part.sy = 0;
        part.sheet = sheets.length;
      }
    });
    return { sheets: sheets, gap: gap };
  }

  function buildStripsModel(st) {
    var W = toIn(st.wallW), H = toIn(st.wallH);
    var thickness = toIn(st.plyThk);
    var spacing = toIn(st.stripGap || 0);
    var minLen = toIn(st.minLen), maxLen = toIn(st.maxLen);
    var sheetL = toIn(st.sheetLen), sheetW = toIn(st.sheetWid);
    var kerf = toIn(st.kerf);
    if (!(W > 0) || !(H > 0)) throw new Error('Wall width and height must be greater than zero.');
    if (!(thickness > 0)) throw new Error('Plywood thickness must be greater than zero.');
    if (!(spacing >= 0)) throw new Error('Space between strips cannot be negative.');
    if (!(minLen > 0)) throw new Error('Profile minimum depth must be greater than zero.');
    if (!(maxLen >= minLen)) throw new Error('Profile maximum depth must be at least the minimum depth.');
    if (st.pattern !== 'custom' && st.pattern !== 'layers' && (st.cycles < 0.25 || st.cycles > 20)) throw new Error('Wave / undulation cycles must be between 0.25 and 20.');
    var steps = 13;
    var pitch = thickness + spacing;
    var N = Math.floor((W + spacing) / pitch + 1e-9);
    if (N < 1) throw new Error('The wall width is too small for one plywood strip (thickness ' + fmt(fromIn(thickness), 3) + (spacing > 0 ? ' + spacing ' + fmt(fromIn(spacing), 3) : '') + ').');
    if (N > 400) throw new Error('The wall needs ' + N + ' plywood strips; this app handles at most 400. Use a thicker plywood, more spacing or a smaller wall.');
    var spanW = N * thickness + (N - 1) * spacing;
    var marginX = Math.max(0, W - spanW);
    var ox = st.align === 'start' ? 0 : st.align === 'end' ? marginX : marginX / 2;
    var openings = parseOpeningsFor(st, W, H);
    var field = makeField(st, W, H, steps);
    // Layered patterns can contain sharp cliffs + wandering flow, so sample
    // their strip profiles a little more finely to keep the preview smooth.
    var dy = Math.max(0.2, Math.min(0.65, H / (st.pattern === 'layers' ? 320 : 180)));
    var strips = [], parts = [];
    var cappedParts = 0;
    for (var i = 0; i < N; i++) {
      var x0 = ox + i * pitch, x1 = x0 + thickness, xc = x0 + thickness / 2;
      var ySet = [];
      for (var yy = 0; yy < H - 1e-9; yy += dy) ySet.push(yy);
      ySet.push(H);
      openings.forEach(function (k) {
        [k.y, k.y + k.h, k.y - k.clearance, k.y + k.h + k.clearance].forEach(function (v) { if (v > 1e-7 && v < H - 1e-7) ySet.push(v); });
      });
      ySet.sort(function (a, b) { return a - b; });
      var ys = [];
      for (var q = 0; q < ySet.length; q++) {
        var v = Math.max(0, Math.min(H, ySet[q]));
        if (!ys.length || Math.abs(v - ys[ys.length - 1]) > 1e-5) ys.push(v);
      }
      if (ys[0] > 1e-9) ys.unshift(0);
      if (H - ys[ys.length - 1] > 1e-9) ys.push(H);
      // sample presence & depth along this strip
      var samp = ys.map(function (y) {
        var blocked = false, cap = null;
        for (var k = 0; k < openings.length; k++) {
          var op = openings[k];
          var overlapsX = op.x < x1 - 1e-9 && op.x + op.w > x0 + 1e-9;
          if (overlapsX && y > op.y - 1e-9 && y < op.y + op.h + 1e-9) { blocked = true; break; }
          if (op.cap != null) {
            var dx = op.x > x1 ? op.x - x1 : (x0 > op.x + op.w ? x0 - (op.x + op.w) : 0);
            var dy2 = y < op.y ? op.y - y : (y > op.y + op.h ? y - (op.y + op.h) : 0);
            if (Math.hypot(dx, dy2) <= op.clearance + 1e-9) cap = cap == null ? op.cap : Math.min(cap, op.cap);
          }
        }
        if (blocked) return { y: y, present: false, z: 0, capped: false };
        var t = Math.max(0, Math.min(1, field(xc, y)));
        var z = minLen + (maxLen - minLen) * t;
        var capped = false;
        if (cap != null && cap < z - 1e-9) { z = cap; capped = true; }
        return { y: y, present: true, z: z, capped: capped };
      });
      // split into contiguous present runs = parts
      var run = [];
      var stripParts = 0;
      function flush() {
        if (run.length >= 2) {
          stripParts++;
          var p = {
            id: 'S' + String(i + 1).padStart(2, '0') + '-' + stripParts,
            strip: i + 1, x0: x0, x1: x1,
            ys: run.map(function (s) { return s.y; }),
            zs: run.map(function (s) { return s.z; })
          };
          p.y0 = p.ys[0]; p.yEnd = p.ys[p.ys.length - 1]; p.len = p.yEnd - p.y0;
          p.minD = Math.min.apply(null, p.zs); p.maxD = Math.max.apply(null, p.zs);
          p.area = 0;
          for (var k = 1; k < p.ys.length; k++) p.area += (p.zs[k] + p.zs[k - 1]) / 2 * (p.ys[k] - p.ys[k - 1]);
          p.capped = run.some(function (s) { return s.capped; });
          if (p.capped) cappedParts++;
          parts.push(p);
        }
        run = [];
      }
      for (var s = 0; s < samp.length; s++) {
        if (samp[s].present) run.push(samp[s]); else flush();
      }
      flush();
      strips.push({ i: i + 1, x0: x0, x1: x1, parts: stripParts });
    }
    if (!parts.length) throw new Error('The openings cover every strip; there is nothing left to build.');
    var gap = kerf;
    var nest = nestingSheets(parts, sheetL, sheetW, gap);
    var sheets = nest.sheets;
    // colour by mean depth (same render palette as blocks)
    parts.forEach(function (p) {
      p.meanD = p.zs.reduce(function (a, b) { return a + b; }, 0) / p.zs.length;
      var frac = Math.max(0, Math.min(1, (p.meanD - minLen) / Math.max(maxLen - minLen, 1e-9)));
      p.paletteIdx = Math.round((1 - frac) * (PALETTE.length - 1));
      p.color = st.finish === 'plain' ? PLAIN : PALETTE[p.paletteIdx];
      p.renderColor = st.finish === 'plain' ? RENDER_PLAIN : RENDER_PALETTE[p.paletteIdx];
    });
    var volume = 0, totalProfileLen = 0, bboxArea = 0;
    var minZ = Infinity, maxZ = 0;
    parts.forEach(function (p) {
      volume += p.area * thickness;
      totalProfileLen += p.len;
      bboxArea += p.len * p.maxD;
      p.zs.forEach(function (z) { if (z < minZ) minZ = z; if (z > maxZ) maxZ = z; });
    });
    var sheetArea = sheets.length * sheetL * sheetW;
    var schedule = parts.filter(function (p) { return p.len > 0; });
    var model = {
      mode: 'strips', units: st.units, pattern: st.pattern,
      patternTitle: patternTitleOf(st), seed: st.seed,
      wallW: W, wallH: H, gap: spacing, cols: N, rows: 1,
      fieldW: spanW, fieldH: H, marginX: marginX, marginY: 0, ox: ox, oy: 0, align: st.align,
      thickness: thickness, spacing: spacing, strips: strips, parts: parts, sheets: sheets, sheetLen: sheetL, sheetWid: sheetW, kerf: kerf,
      openings: openings, schedule: schedule, field: field,
      minLen: minLen, maxLen: maxLen, steps: steps,
      bevel: 'none', bevelAngle: 0, bevelWidth: 0, finish: st.finish,
      totals: {
        pieces: N, strips: N, parts: parts.length, cells: N,
        totalLen: totalProfileLen, volume: volume,
        boardFeet: volume / 144, cubicFeet: volume / 1728,
        boards: sheets.length, sheets: sheets.length, stockTotal: sheetArea, offcut: Math.max(0, sheetArea - bboxArea),
        waste: Math.max(0, sheetArea - bboxArea),
        wastePct: sheetArea > 0 ? Math.max(0, sheetArea - bboxArea) / sheetArea * 100 : 0,
        coveragePct: W * H > 0 ? (N * thickness) * H / (W * H) * 100 : 0,
        uniqueLengths: 0, capped: cappedParts, beveled: 0, keptOut: strips.filter(function (s) { return s.parts === 0; }).length,
        minPiece: minZ, maxPiece: maxZ, profileLenFt: totalProfileLen / 12, sheetUtilPct: sheetArea > 0 ? bboxArea / sheetArea * 100 : 0
      },
      warn: null
    };
    return model;
  }

  // ------------------------------------------------------------------ the model
  function buildModel(st) {
    if (st.construct === 'strips') return buildStripsModel(st);
    var f = 1;
    var f = 1;
    var wallW = toIn(st.wallW), wallH = toIn(st.wallH);
    var pw = toIn(st.postW), ph = toIn(st.postH), gap = toIn(st.gap);
    var minLen = toIn(st.minLen), maxLen = toIn(st.maxLen);
    var bw = toIn(st.bevelWidth), stockLen = toIn(st.stockLen), kerf = toIn(st.kerf);
    if (!(wallW > 0) || !(wallH > 0)) throw new Error('Wall width and height must be greater than zero.');
    if (!(pw > 0) || !(ph > 0)) throw new Error('Post face width and height must be greater than zero.');
    if (gap < 0) throw new Error('The gap between posts cannot be negative.');
    if (!(minLen > 0)) throw new Error('The shortest cut must be greater than zero.');
    if (!(maxLen >= minLen)) throw new Error('The longest cut must be at least the shortest cut.');
    var steps = Math.round(st.steps);
    if (!(steps >= 2 && steps <= 12)) throw new Error('Cut lengths (levels) must be a whole number from 2 to 12.');
    if (!(stockLen > 0)) throw new Error('Stock board length must be greater than zero.');
    if (kerf < 0) throw new Error('Saw kerf cannot be negative.');
    if (st.pattern !== 'custom' && st.pattern !== 'layers' && (st.cycles < 0.25 || st.cycles > 20)) throw new Error('Wave / undulation cycles must be between 0.25 and 20.');
    if (st.pattern !== 'custom' && st.pattern !== 'layers' && st.pattern !== 'waves' && st.pattern !== 'ripple' && st.pattern !== 'swirl' && st.pattern !== 'interference' && st.pattern !== 'bumps' && st.pattern !== 'hills' && st.pattern !== 'pyramid' && st.pattern !== 'diamond' && st.pattern !== 'checker' && st.pattern !== 'gradient' && st.pattern !== 'random') throw new Error('Unknown pattern.');

    var px = pw + gap, py = ph + gap;
    var cols = Math.floor((wallW + gap) / px + 1e-9);
    var rows = Math.floor((wallH + gap) / py + 1e-9);
    if (st.pattern === 'custom') {
      var tmp = computeGrid(st, 0, 0, steps);
      cols = tmp.cols; rows = tmp.rows;
      if (cols > 250 || rows > 250 || cols * rows > 8000) throw new Error('The custom grid is ' + cols + ' × ' + rows + '; this app handles at most 8000 posts.');
    } else {
      if (cols < 1) throw new Error('The wall width is smaller than one post wide.');
      if (rows < 1) throw new Error('The wall height is smaller than one post high.');
      if (cols > 250 || rows > 250 || cols * rows > 8000) throw new Error('The wall needs ' + cols + ' × ' + rows + ' = ' + (cols * rows) + ' posts; this app handles at most 8000.');
    }
    var fieldW = cols * pw + Math.max(0, cols - 1) * gap;
    var fieldH = rows * ph + Math.max(0, rows - 1) * gap;
    if (fieldW > wallW + 1e-6) throw new Error('The pattern is ' + fmt(fromIn(fieldW)) + ' wide, wider than the wall.');
    if (fieldH > wallH + 1e-6) throw new Error('The pattern is ' + fmt(fromIn(fieldH)) + ' tall, taller than the wall.');
    var marginX = Math.max(0, wallW - fieldW), marginY = Math.max(0, wallH - fieldH);
    var ox = st.align === 'start' ? 0 : st.align === 'end' ? marginX : marginX / 2;
    var oy = st.align === 'start' ? 0 : st.align === 'end' ? marginY : marginY / 2;

    var grid = computeGrid(st, cols, rows, steps);
    var levels = [];
    for (var li = 0; li < steps; li++) levels.push(minLen + (maxLen - minLen) * li / (steps - 1));

    // openings in inches
    var openings = [];
    (st.openings || []).forEach(function (o) {
      var x = toIn(o.x || 0), y = toIn(o.y || 0), w = toIn(o.w || 0), h = toIn(o.h || 0);
      if (!(w > 0) || !(h > 0)) return;
      var type = o.type || 'custom';
      var pass = (type === 'window' || type === 'door' || type === 'custom');
      var cl = (o.clearance === null || o.clearance === undefined || o.clearance === '') ? (pass ? 0 : toIn(4)) : toIn(o.clearance);
      var cap = (o.cap === null || o.cap === undefined || o.cap === '') ? (pass ? null : toIn(1)) : toIn(o.cap);
      openings.push({ name: o.name || openTypeLabel(type), type: type, x: x, y: y, w: w, h: h, clearance: Math.max(0, cl), cap: (cap != null && cap > 0) ? cap : null, clippedX: Math.max(0, x), clippedY: Math.max(0, y), clippedW: Math.max(0, Math.min(wallW, x + w) - Math.max(0, x)), clippedH: Math.max(0, Math.min(wallH, y + h) - Math.max(0, y)) });
    });

    var total = cols * rows;
    var blocked = new Uint8Array(total);
    var capArr = new Float64Array(total); // 0 = no cap
    var eps = 1e-6;
    openings.forEach(function (k) {
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        var at = r * cols + c;
        if (blocked[at]) continue;
        var cx = ox + c * px, cy = oy + r * py;
        var overlap = cx < k.x + k.w - eps && cx + pw > k.x + eps && cy < k.y + k.h - eps && cy + ph > k.y + eps;
        if (overlap) { blocked[at] = 1; capArr[at] = 0; continue; }
        var dx = k.x > cx + pw ? k.x - (cx + pw) : (cx > k.x + k.w ? cx - (k.x + k.w) : 0);
        var dy = k.y > cy + ph ? k.y - (cy + ph) : (cy > k.y + k.h ? cy - (k.y + k.h) : 0);
        if (Math.hypot(dx, dy) <= k.clearance + 1e-9 && k.cap != null) {
          capArr[at] = capArr[at] > 0 ? Math.min(capArr[at], k.cap) : k.cap;
        }
      }
    });

    var pieces = [];
    var cappedCount = 0;
    for (var r2 = 0; r2 < rows; r2++) for (var c2 = 0; c2 < cols; c2++) {
      var at2 = r2 * cols + c2;
      if (blocked[at2]) continue;
      var lvl = grid.cells[at2];
      var len = levels[lvl];
      var capped = false;
      if (capArr[at2] > 0 && capArr[at2] < len - 1e-9) { len = capArr[at2]; capped = true; cappedCount++; }
      pieces.push({ c: c2, r: r2, x: ox + c2 * px, y: oy + r2 * py, w: pw, h: ph, len: len, level: lvl, capped: capped });
    }
    if (!pieces.length) throw new Error('The openings cover every post cell of the wall; there is nothing left to build.');

    var bv = planBevels(st, pieces, pw, ph, grid.tvals, cols, rows);
    for (var pi = 0; pi < pieces.length; pi++) pieces[pi].plan = bv.plans[pi];

    // colours by piece (natural: longest palest; short/capped darkest)
    function colorOf(p) {
      if (st.finish === 'plain') return PLAIN;
      var frac = Math.max(0, Math.min(1, (p.len - minLen) / Math.max(maxLen - minLen, 1e-9)));
      return PALETTE[Math.round((1 - frac) * (PALETTE.length - 1))];
    }
    pieces.forEach(function (p) {
      p.color = colorOf(p);
      if (st.finish === 'plain') p.renderColor = RENDER_PLAIN;
      else {
        var frac = Math.max(0, Math.min(1, (p.len - minLen) / Math.max(maxLen - minLen, 1e-9)));
        p.renderColor = RENDER_PALETTE[Math.round((1 - frac) * (RENDER_PALETTE.length - 1))];
      }
    });

    // cut list
    var groups = {};
    pieces.forEach(function (p) {
      var key = Math.round(p.len * 1e4);
      if (!groups[key]) groups[key] = { len: p.len, qty: 0 };
      groups[key].qty++;
    });
    var cutlist = Object.keys(groups).map(function (k) { return groups[k]; }).sort(function (a, b) { return b.len - a.len; });
    cutlist.forEach(function (row, i) {
      row.code = i < 26 ? String.fromCharCode(65 + i) : 'L' + (i + 1);
      row.total = row.len * row.qty;
    });

    // stock plan: best-fit decreasing, each cut consumes len + kerf
    var order = pieces.map(function (p, i) { return i; }).sort(function (a, b) { return pieces[b].len - pieces[a].len || a - b; });
    var boards = [], remaining = [];
    order.forEach(function (idx) {
      var len = pieces[idx].len, need = len + kerf;
      var best = -1, bestAfter = Infinity;
      for (var bi = 0; bi < remaining.length; bi++) {
        if (remaining[bi] + 1e-9 >= need) {
          var after = remaining[bi] - need;
          if (after < bestAfter - 1e-12) { bestAfter = after; best = bi; }
        }
      }
      if (best < 0) { boards.push({ cuts: [], used: 0, kerf: 0, offcut: 0 }); remaining.push(Math.max(0, stockLen - need)); best = boards.length - 1; }
      else remaining[best] -= need;
      boards[best].cuts.push(len);
    });
    boards.forEach(function (b) {
      b.used = b.cuts.reduce(function (a, v) { return a + v; }, 0);
      b.kerf = b.cuts.length * kerf;
      b.offcut = Math.max(0, stockLen - b.used - b.kerf);
    });

    var totalLen = pieces.reduce(function (a, p) { return a + p.len; }, 0);
    var volume = totalLen * pw * ph;
    var stockTotal = boards.length * stockLen;
    var offcut = boards.reduce(function (a, b) { return a + b.offcut; }, 0);
    var waste = Math.max(0, stockTotal - totalLen);
    var woodArea = pieces.length * pw * ph;
    var beveled = 0; pieces.forEach(function (p) { if (p.plan !== 0) beveled++; });
    var actualMin = Infinity, actualMax = 0; pieces.forEach(function (p) { actualMin = Math.min(actualMin, p.len); actualMax = Math.max(actualMax, p.len); });

    return {
      mode: 'blocks', units: st.units, pattern: st.pattern, patternTitle: patternTitleOf(st),
      seed: st.seed, wallW: wallW, wallH: wallH, pw: pw, ph: ph, gap: gap, cols: cols, rows: rows,
      fieldW: fieldW, fieldH: fieldH, marginX: marginX, marginY: marginY, ox: ox, oy: oy, align: st.align,
      pieces: pieces, levels: levels, steps: steps, minLen: minLen, maxLen: maxLen,
      openings: openings, blocked: blocked, grid: grid,
      cutlist: cutlist, boards: boards, stockLen: stockLen, kerf: kerf,
      totals: {
        pieces: pieces.length, cells: total, totalLen: totalLen, volume: volume,
        boardFeet: volume / 144, cubicFeet: volume / 1728,
        boards: boards.length, stockTotal: stockTotal, offcut: offcut, waste: waste,
        wastePct: stockTotal > 0 ? waste / stockTotal * 100 : 0,
        coveragePct: wallW * wallH > 0 ? woodArea / (wallW * wallH) * 100 : 0,
        uniqueLengths: cutlist.length, capped: cappedCount, beveled: beveled,
        minPiece: actualMin, maxPiece: actualMax, keptOut: total - pieces.length
      },
      warn: bv.warn, finish: st.finish, bevel: st.bevel, bevelAngle: st.bevelAngle, bevelWidth: bw
    };
  }

  // ------------------------------------------------------------------ 3D geometry (inches, X across, Y up the wall, Z out)
  function GeometryBuilder() {
    this.pos = []; this.nor = []; this.col = [];
    this._c = [1, 1, 1];
  }
  GeometryBuilder.prototype.setColorHex = function (hex, shade) {
    var c = new THREE.Color(hex);
    var k = shade == null ? 1 : shade;
    this._c = [Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k)];
  };
  GeometryBuilder.prototype.vertex = function (p, n, c) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2]);
  };
  GeometryBuilder.prototype.poly = function (pts, center) {
    // fan triangulate; auto-orient normal away from the post centre
    if (pts.length < 3) return;
    var a = pts[0], b = pts[1], c = pts[2];
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    var l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) return;
    nx /= l; ny /= l; nz /= l;
    var cx = 0, cy = 0, cz = 0, i;
    for (i = 0; i < pts.length; i++) { cx += pts[i][0]; cy += pts[i][1]; cz += pts[i][2]; }
    cx = cx / pts.length - center[0]; cy = cy / pts.length - center[1]; cz = cz / pts.length - center[2];
    var flip = (nx * cx + ny * cy + nz * cz) < 0;
    if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    for (i = 1; i < pts.length - 1; i++) {
      var p0 = pts[0], p1 = pts[i], p2 = pts[i + 1];
      var tri = flip ? [p0, p2, p1] : [p0, p1, p2];
      for (var k = 0; k < 3; k++) {
        this.pos.push(tri[k][0], tri[k][1], tri[k][2]);
        this.nor.push(nx, ny, nz);
        this.col.push(this._c[0], this._c[1], this._c[2]);
      }
    }
  };

  // Like poly() but the outward direction is given explicitly (needed for long, wavy strips).
  GeometryBuilder.prototype.polyDir = function (pts, dir) {
    if (pts.length < 3) return;
    var a = pts[0], b = pts[1], c = pts[2];
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    var l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) return;
    nx /= l; ny /= l; nz /= l;
    var flip = (nx * dir[0] + ny * dir[1] + nz * dir[2]) < 0;
    if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    for (var i = 1; i < pts.length - 1; i++) {
      var p0 = pts[0], p1 = pts[i], p2 = pts[i + 1];
      var tri = flip ? [p0, p2, p1] : [p0, p1, p2];
      for (var k = 0; k < 3; k++) {
        this.pos.push(tri[k][0], tri[k][1], tri[k][2]);
        this.nor.push(nx, ny, nz);
        this.col.push(this._c[0], this._c[1], this._c[2]);
      }
    }
  };

  function addStripsGeometry(gb, model, preview) {
    // The 3D preview should read as one sculpted plywood surface.  Sampling the
    // profile with flat per-quad normals and per-strip mean colours produced a
    // dense comb of light/dark hairlines on curved patterns, so the viewer uses:
    //   - smooth normals along each profile;
    //   - depth-coloured vertices (continuous across strips);
    //   - when strips touch (spacing 0), shared edge heights between neighbours
    //     so the front face is a continuous skin with no internal step walls.
    // With a real gap between strips, each ribbon keeps its own thickness and
    // shows its side walls, which is the useful look for spaced slats.
    var stripPal = (model.finish === 'plain')
      ? [new THREE.Color(RENDER_PLAIN)]
      : RENDER_PALETTE.map(function (h) { return new THREE.Color(h); });
    var depthSpan = Math.max(model.maxLen - model.minLen, 1e-9);
    var touching = !!preview && (model.spacing || 0) < 1e-6;
    var nStrips = model.strips.length;
    function depthColor(z) {
      if (stripPal.length === 1) {
        var pc = stripPal[0];
        return [pc.r, pc.g, pc.b];
      }
      var f = (1 - Math.max(0, Math.min(1, (z - model.minLen) / depthSpan))) * (stripPal.length - 1);
      var lo = Math.floor(f), hi = Math.min(stripPal.length - 1, lo + 1), w = f - lo;
      var a = stripPal[lo], b = stripPal[hi];
      return [a.r + (b.r - a.r) * w, a.g + (b.g - a.g) * w, a.b + (b.b - a.b) * w];
    }
    function makeNormal(sx, sy) {
      var inv = 1 / Math.hypot(sx, sy, 1);
      return [-sx * inv, -sy * inv, inv];
    }
    // index every strip's profile by height so touching neighbours can share
    // their edge height (rounded key keeps sample lookup exact enough).
    var zMaps = [];
    if (touching) {
      for (var si = 0; si < nStrips; si++) zMaps.push(new Map());
      model.parts.forEach(function (part) {
        var mp = zMaps[part.strip - 1];
        for (var q = 0; q < part.ys.length; q++) mp.set(Math.round(part.ys[q] * 1e6), part.zs[q]);
      });
    }
    for (var pi = 0; pi < model.parts.length; pi++) {
      var part = model.parts[pi];
      var ys = part.ys, zs = part.zs, n = ys.length;
      var x0 = part.x0, x1 = part.x1;
      var leftMap = touching && part.strip > 1 ? zMaps[part.strip - 2] : null;
      var rightMap = touching && part.strip < nStrips ? zMaps[part.strip] : null;
      var thr = Math.max(model.thickness, 1e-9);
      var zL = [], zR = [];
      var k;
      for (k = 0; k < n; k++) {
        var key = Math.round(ys[k] * 1e6);
        var zl = zs[k], zr = zs[k];
        if (leftMap && leftMap.has(key)) zl = (zs[k] + leftMap.get(key)) * 0.5;
        if (rightMap && rightMap.has(key)) zr = (zs[k] + rightMap.get(key)) * 0.5;
        zL.push(zl); zR.push(zr);
      }
      var sx = [], syL = [], syR = [];
      for (k = 0; k < n; k++) {
        var k0 = Math.max(0, k - 1), k1 = Math.min(n - 1, k + 1);
        var dySpan = Math.max(ys[k1] - ys[k0], 1e-9);
        sx.push(touching ? (zR[k] - zL[k]) / thr : 0);
        syL.push((zL[k1] - zL[k0]) / dySpan);
        syR.push((zR[k1] - zR[k0]) / dySpan);
      }
      // front contoured face: smooth normals + continuous depth colour
      for (k = 0; k < n - 1; k++) {
        var A = [x0, ys[k], zL[k]], B = [x1, ys[k], zR[k]];
        var C = [x1, ys[k + 1], zR[k + 1]], D = [x0, ys[k + 1], zL[k + 1]];
        var nA = makeNormal(sx[k], syL[k]);
        var nB = makeNormal(sx[k], syR[k]);
        var nC = makeNormal(sx[k + 1], syR[k + 1]);
        var nD = makeNormal(sx[k + 1], syL[k + 1]);
        var cA = depthColor(zL[k]), cB = depthColor(zR[k]);
        var cC = depthColor(zR[k + 1]), cD = depthColor(zL[k + 1]);
        gb.vertex(A, nA, cA); gb.vertex(B, nB, cB); gb.vertex(C, nC, cC);
        gb.vertex(A, nA, cA); gb.vertex(C, nC, cC); gb.vertex(D, nD, cD);
      }
      // side / back / end faces keep the strip's solid wood tone
      gb.setColorHex(part.renderColor, 0.92);
      // back face (flat on the wall)
      gb.polyDir([[x0, ys[0], 0], [x1, ys[0], 0], [x1, ys[n - 1], 0], [x0, ys[n - 1], 0]], [0, 0, -1]);
      // Outer sides (and all sides when separated): never internal step walls
      // between touching strips, which is what caused the hairline noise.
      if (!touching || part.strip === 1) {
        var left = [];
        for (k = 0; k < n; k++) left.push([x0, ys[k], zL[k]]);
        left.push([x0, ys[n - 1], 0]); left.push([x0, ys[0], 0]);
        gb.polyDir(left, [-1, 0, 0]);
      }
      if (!touching || part.strip === nStrips) {
        var right = [];
        for (k = 0; k < n; k++) right.push([x1, ys[k], zR[k]]);
        right.push([x1, ys[n - 1], 0]); right.push([x1, ys[0], 0]);
        gb.polyDir(right, [1, 0, 0]);
      }
      // end caps follow the shared edge heights so the wall has no edge gaps
      gb.polyDir([[x0, ys[0], 0], [x1, ys[0], 0], [x1, ys[0], zR[0]], [x0, ys[0], zL[0]]], [0, -1, 0]);
      gb.polyDir([[x0, ys[n - 1], 0], [x1, ys[n - 1], 0], [x1, ys[n - 1], zR[n - 1]], [x0, ys[n - 1], zL[n - 1]]], [0, 1, 0]);
    }
  }

  function buildGeometry(model, preview) {
    var gb = new GeometryBuilder();
    if (model.mode === 'strips') addStripsGeometry(gb, model, preview);
    else for (var i = 0; i < model.pieces.length; i++) addPostGeometry(gb, model.pieces[i], model.bevelWidth, model.bevelAngle);
    return gb;
  }

  function addPostGeometry(gb, p, bwSetting, angleDeg) {
    var x0 = p.x, y0 = p.y, x1 = p.x + p.w, y1 = p.y + p.h, w = p.w, h = p.h, L = p.len;
    var plan = p.plan;
    var center = [x0 + w / 2, y0 + h / 2, L / 2];
    // subtle per-block tone variation so individual blocks read as separate pieces
    var hsh = ((p.c * 73856093) ^ (p.r * 19349663)) >>> 0;
    var jit = 0.94 + 0.12 * ((hsh % 1000) / 1000);
    gb.setColorHex(p.renderColor, jit);
    var tan = Math.tan(angleDeg * Math.PI / 180);
    var b0 = [x0, y0, 0], b1 = [x1, y0, 0], b2 = [x1, y1, 0], b3 = [x0, y1, 0];
    gb.poly([b0, b3, b2, b1], center); // bottom

    if (plan === 0) {
      var t0 = [x0, y0, L], t1 = [x1, y0, L], t2 = [x1, y1, L], t3 = [x0, y1, L];
      gb.poly([b0, b1, t1, t0], center); gb.poly([b1, b2, t2, t1], center);
      gb.poly([b2, b3, t3, t2], center); gb.poly([b3, b0, t0, t3], center);
      gb.poly([t0, t1, t2, t3], center);
      return;
    }
    if (plan >= 1 && plan <= 4) {
      var span = (plan <= 2) ? h : w;
      var cut = Math.min(span * tan, L - 0.002);
      var zlow = L - cut;
      var top = [[x0, y0, L], [x1, y0, L], [x1, y1, L], [x0, y1, L]];
      if (plan === 1) { top[0][2] = zlow; top[1][2] = zlow; }
      if (plan === 2) { top[2][2] = zlow; top[3][2] = zlow; }
      if (plan === 3) { top[0][2] = zlow; top[3][2] = zlow; }
      if (plan === 4) { top[1][2] = zlow; top[2][2] = zlow; }
      gb.poly([b0, b1, top[1], top[0]], center);
      gb.poly([b1, b2, top[2], top[1]], center);
      gb.poly([b2, b3, top[3], top[2]], center);
      gb.poly([b3, b0, top[0], top[3]], center);
      gb.poly([top[0], top[1], top[2], top[3]], center);
      return;
    }
    if (plan === 5 || plan === 7 || plan === 9) {
      // pitched ridge (5 = full along the long axis, 7 = full ridge along Y, 9 = chamfer band)
      var axisX = plan === 7 ? false : (w >= h);
      var across = axisX ? h : w;
      var along = axisX ? w : h;
      // profile across u ∈ [0, across], with height z
      var prof = [];
      if (plan === 5 || plan === 7) {
        var c5 = Math.max(across / 2 - FULL_APEX_MARGIN, across * 0.25) * tan;
        c5 = Math.min(c5, L - 0.002);
        prof.push([0, L - c5], [across / 2, L], [across, L - c5]);
      } else {
        var bw = Math.min(bwSetting, across / 2 - 1e-5);
        var c9 = Math.min(bw * tan, L - 0.002);
        prof.push([0, L - c9], [bw, L], [across - bw, L], [across, L - c9]);
      }
      function P(alongPos, u, z) { return axisX ? [x0 + alongPos, y0 + u, z] : [x0 + u, y0 + alongPos, z]; }
      // two end polygons
      var endA = [P(0, 0, 0), P(0, across, 0)];
      var endB = [P(along, 0, 0), P(along, across, 0)];
      for (var i = prof.length - 1; i >= 0; i--) endA.push(P(0, prof[i][0], prof[i][1]));
      for (var j = 0; j < prof.length; j++) endB.push(P(along, prof[j][0], prof[j][1]));
      gb.poly(endA, center); gb.poly(endB, center);
      for (var k = 0; k < prof.length - 1; k++) {
        gb.poly([P(0, prof[k][0], prof[k][1]), P(0, prof[k + 1][0], prof[k + 1][1]), P(along, prof[k + 1][0], prof[k + 1][1]), P(along, prof[k][0], prof[k][1])], center);
      }
      gb.poly([P(0, 0, 0), P(along, 0, 0), P(along, across, 0), P(0, across, 0)], center);
      return;
    }
    if (plan === 11 || plan === 12 || plan === 13) {
      // Origami folded end: 11/12 are diagonal tent ridges (two triangular
      // facets), 13 is an inverted pyramid (a shallow folded bowl).
      var foldSpan = Math.min(w, h);
      var foldDrop = Math.min(Math.max(foldSpan / 2 - FULL_APEX_MARGIN, foldSpan * 0.25) * tan, L * 0.82);
      var Bs = [b0, b1, b2, b3];
      if (plan === 13) {
        var T13 = [[x0, y0, L], [x1, y0, L], [x1, y1, L], [x0, y1, L]];
        var Cp = [x0 + w / 2, y0 + h / 2, L - foldDrop];
        for (var s13 = 0; s13 < 4; s13++) {
          var sn13 = (s13 + 1) % 4;
          gb.poly([Bs[s13], Bs[sn13], T13[sn13], T13[s13]], center);
          gb.poly([T13[s13], T13[sn13], Cp], center);
        }
        return;
      }
      var zlowF = L - foldDrop;
      var TF = plan === 11
        ? [[x0, y0, L], [x1, y0, zlowF], [x1, y1, L], [x0, y1, zlowF]]
        : [[x0, y0, zlowF], [x1, y0, L], [x1, y1, zlowF], [x0, y1, L]];
      for (var sF = 0; sF < 4; sF++) {
        var snF = (sF + 1) % 4;
        gb.poly([Bs[sF], Bs[snF], TF[snF], TF[sF]], center);
      }
      if (plan === 11) {
        gb.poly([TF[0], TF[1], TF[2]], center);
        gb.poly([TF[0], TF[2], TF[3]], center);
      } else {
        gb.poly([TF[0], TF[1], TF[3]], center);
        gb.poly([TF[1], TF[2], TF[3]], center);
      }
      return;
    }
    if (plan === 6 || plan === 10) {
      // hip / pyramid: outer top corners at L-cut, inner top rectangle at L
      var narrow = Math.min(w, h);
      var inset;
      if (plan === 6) {
        inset = Math.max(narrow / 2 - FULL_APEX_MARGIN, narrow * 0.25);
        var cc = Math.min(inset * tan, L - 0.002);
        inset = cc / Math.max(tan, 1e-9); // keep the slope at the requested angle if clamped
        if (inset > narrow / 2) inset = narrow / 2 - 1e-5;
      } else {
        inset = Math.min(bwSetting, narrow / 2 - 1e-5);
      }
      var cut = Math.min(inset * tan, L - 0.002);
      var zo = L - cut;
      var zi = L;
      var insX = inset, insY = inset;
      if (insX > w / 2) insX = w / 2 - 1e-5;
      if (insY > h / 2) insY = h / 2 - 1e-5;
      var O = [[x0, y0, zo], [x1, y0, zo], [x1, y1, zo], [x0, y1, zo]];
      var I = [[x0 + insX, y0 + insY, zi], [x1 - insX, y0 + insY, zi], [x1 - insX, y1 - insY, zi], [x0 + insX, y1 - insY, zi]];
      var B = [b0, b1, b2, b3];
      for (var s = 0; s < 4; s++) {
        var sn = (s + 1) % 4;
        gb.poly([B[s], B[sn], O[sn], O[s]], center);        // side
        gb.poly([O[s], O[sn], I[sn], I[s]], center);        // hip / chamfer face
      }
      if (x1 - x0 - 2 * insX > 1e-5 && y1 - y0 - 2 * insY > 1e-5) gb.poly([I[0], I[1], I[2], I[3]], center);
      return;
    }
    // fallback flat
    var ft = [[x0, y0, L], [x1, y0, L], [x1, y1, L], [x0, y1, L]];
    gb.poly([b0, b1, ft[1], ft[0]], center); gb.poly([b1, b2, ft[2], ft[1]], center);
    gb.poly([b2, b3, ft[3], ft[2]], center); gb.poly([b3, b0, ft[0], ft[3]], center);
    gb.poly(ft, center);
  }

  // ------------------------------------------------------------------ three.js scene
  var scene, camera, renderer, controls, reliefGroup, wallGroup, spin = false;
  var canvasEl;

  function initThree() {
    canvasEl = document.createElement('canvas');
    $('viewport').appendChild(canvasEl);
    renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    if (THREE.sRGBEncoding !== undefined) renderer.outputEncoding = THREE.sRGBEncoding;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1e24);
    camera = new THREE.PerspectiveCamera(36, 1, 0.5, 5000);
    controls = new THREE.OrbitControls(camera, canvasEl);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.autoRotateSpeed = 1.0;
    controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    var hemi = new THREE.HemisphereLight(0xffffff, 0x2a2d33, 0.52);
    scene.add(hemi);
    var key = new THREE.DirectionalLight(0xfff4e2, 0.9);
    key.position.set(0.7, 1.1, 1.6);
    scene.add(key);
    var fill = new THREE.DirectionalLight(0xbcd6ff, 0.30);
    fill.position.set(-1.1, 0.4, 0.9);
    scene.add(fill);
    var rim = new THREE.DirectionalLight(0xffffff, 0.14);
    rim.position.set(0.0, -0.8, -1.5);
    scene.add(rim);
    reliefGroup = new THREE.Group();
    wallGroup = new THREE.Group();
    scene.add(wallGroup);
    scene.add(reliefGroup);
    window.addEventListener('resize', resizeRenderer);
    resizeRenderer();
    animate();
  }
  function resizeRenderer() {
    if (!renderer) return;
    var vp = $('viewport');
    var w = Math.max(100, vp.clientWidth), h = Math.max(100, vp.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function animate() {
    requestAnimationFrame(animate);
    controls.autoRotate = spin;
    controls.update();
    renderer.render(scene, camera);
  }
  function fitView(model) {
    var m = model || lastGoodModel;
    if (!m) return;
    var W = m.wallW, H = m.wallH, D = m.totals.maxPiece || 8;
    var cx = W / 2, cy = H / 2, cz = Math.min(D * 0.35, 3);
    controls.target.set(cx, cy, cz);
    var diag = Math.sqrt(W * W + H * H);
    var dist = diag * 1.12 + D * 1.2;
    camera.position.set(cx + dist * 0.48, cy + dist * 0.16, cz + dist * 0.95);
    camera.near = Math.max(0.1, diag / 500);
    camera.far = diag * 12 + 200;
    camera.updateProjectionMatrix();
    controls.update();
  }

  function clearGroup(g) {
    while (g.children.length) {
      var ch = g.children.pop();
      if (ch.geometry) ch.geometry.dispose();
    }
  }

  function rebuildScene(model) {
    clearGroup(reliefGroup);
    clearGroup(wallGroup);
    // wall slab behind the posts
    var slabT = Math.max(0.12, Math.min(model.pw, model.ph) * 0.08);
    var slabGeo = new THREE.BoxGeometry(model.wallW, model.wallH, slabT);
    var slabMat = new THREE.MeshStandardMaterial({ color: 0x2f353f, roughness: 0.9, metalness: 0.0 });
    var slab = new THREE.Mesh(slabGeo, slabMat);
    slab.position.set(model.wallW / 2, model.wallH / 2, -slabT / 2 - 0.002);
    wallGroup.add(slab);
    var edges = new THREE.LineSegments(new THREE.EdgesGeometry(slabGeo), new THREE.LineBasicMaterial({ color: 0x66707e }));
    edges.position.copy(slab.position);
    wallGroup.add(edges);
    // openings: dark inset patches + dashed-ish outline on the wall face
    model.openings.forEach(function (k) {
      if (!(k.clippedW > 0 && k.clippedH > 0)) return;
      var og = new THREE.PlaneGeometry(k.clippedW, k.clippedH);
      var om = new THREE.MeshBasicMaterial({ color: 0x080a0d });
      var mesh = new THREE.Mesh(og, om);
      mesh.position.set(k.clippedX + k.clippedW / 2, k.clippedY + k.clippedH / 2, 0.01);
      wallGroup.add(mesh);
      var pts = [
        new THREE.Vector3(k.clippedX, k.clippedY, 0.02), new THREE.Vector3(k.clippedX + k.clippedW, k.clippedY, 0.02),
        new THREE.Vector3(k.clippedX + k.clippedW, k.clippedY + k.clippedH, 0.02), new THREE.Vector3(k.clippedX, k.clippedY + k.clippedH, 0.02),
        new THREE.Vector3(k.clippedX, k.clippedY, 0.02)
      ];
      var line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x9fb0c4 }));
      wallGroup.add(line);
      // clearance band outline
      if (k.clearance > 1e-6) {
        var x0 = Math.max(0, k.x - k.clearance), y0 = Math.max(0, k.y - k.clearance);
        var x1 = Math.min(model.wallW, k.x + k.w + k.clearance), y1 = Math.min(model.wallH, k.y + k.h + k.clearance);
        var bp = [new THREE.Vector3(x0, y0, 0.015), new THREE.Vector3(x1, y0, 0.015), new THREE.Vector3(x1, y1, 0.015), new THREE.Vector3(x0, y1, 0.015), new THREE.Vector3(x0, y0, 0.015)];
        wallGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(bp), new THREE.LineBasicMaterial({ color: 0x6f7d8f })));
      }
    });

    // selected opening: bright outline + soft fill so the drag target is obvious
    if (selectedOpening >= 0 && model.openings[selectedOpening]) {
      var sk = model.openings[selectedOpening];
      var sx0 = Math.max(0, sk.x), sy0 = Math.max(0, sk.y);
      var sx1 = Math.min(model.wallW, sk.x + sk.w), sy1 = Math.min(model.wallH, sk.y + sk.h);
      if (sx1 > sx0 && sy1 > sy0) {
        var fill = new THREE.Mesh(new THREE.PlaneGeometry(sx1 - sx0, sy1 - sy0), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.18, depthWrite: false }));
        fill.position.set((sx0 + sx1) / 2, (sy0 + sy1) / 2, 0.04);
        wallGroup.add(fill);
        var sp = [new THREE.Vector3(sx0, sy0, 0.05), new THREE.Vector3(sx1, sy0, 0.05), new THREE.Vector3(sx1, sy1, 0.05), new THREE.Vector3(sx0, sy1, 0.05), new THREE.Vector3(sx0, sy0, 0.05)];
        wallGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(sp), new THREE.LineBasicMaterial({ color: 0xffb347 })));
      }
    }
    // posts / strips as one merged mesh with vertex colours and flat normals
    var gb = buildGeometry(model, true);
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(gb.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(gb.nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(gb.col, 3));
    var mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.0, side: THREE.DoubleSide });
    var mesh = new THREE.Mesh(geo, mat);
    reliefGroup.add(mesh);
  }

  // ------------------------------------------------------------------ STL export (mm, Z-up like CAD: X across, Y out of wall, Z up the wall)
  function buildSTL(model) {
    var gb = buildGeometry(model, false);
    var tris = gb.pos.length / 9;
    var buf = new ArrayBuffer(84 + tris * 50);
    var dv = new DataView(buf);
    var head = 'Wall Mosaic Studio relief wall (mm, Z up)';
    for (var h = 0; h < head.length && h < 80; h++) dv.setUint8(h, head.charCodeAt(h));
    dv.setUint32(80, tris, true);
    var off = 84;
    for (var t = 0; t < tris; t++) {
      var base = t * 9;
      var ax = gb.pos[base] * MM, ay = gb.pos[base + 2] * MM, az = gb.pos[base + 1] * MM;
      var bx = gb.pos[base + 3] * MM, by = gb.pos[base + 5] * MM, bz = gb.pos[base + 4] * MM;
      var cx = gb.pos[base + 6] * MM, cy = gb.pos[base + 8] * MM, cz = gb.pos[base + 7] * MM;
      var ux = bx - ax, uy = by - ay, uz = bz - az;
      var vx = cx - ax, vy = cy - ay, vz = cz - az;
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      var l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      dv.setFloat32(off, nx, true); dv.setFloat32(off + 4, ny, true); dv.setFloat32(off + 8, nz, true); off += 12;
      dv.setFloat32(off, ax, true); dv.setFloat32(off + 4, ay, true); dv.setFloat32(off + 8, az, true); off += 12;
      dv.setFloat32(off, bx, true); dv.setFloat32(off + 4, by, true); dv.setFloat32(off + 8, bz, true); off += 12;
      dv.setFloat32(off, cx, true); dv.setFloat32(off + 4, cy, true); dv.setFloat32(off + 8, cz, true); off += 12;
      dv.setUint16(off, 0, true); off += 2;
    }
    return new Blob([buf], { type: 'model/stl' });
  }

  // ------------------------------------------------------------------ SVG layout sheet (A3 mm, one square per post)
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function txt(x, y, size, weight, fill, anchor, s) { return '<text x="' + x.toFixed(2) + '" y="' + y.toFixed(2) + '" font-size="' + size.toFixed(2) + '" font-weight="' + weight + '" fill="' + fill + '" text-anchor="' + anchor + '">' + esc(s) + '</text>'; }
  function buildLegacySheetSvg(model) {
    var u = model.units;
    function pn(inches, d) { var v = u === 'mm' ? inches * MM : inches; return fmt(v, d == null ? 2 : d); }
    function pl(inches, d) { return pn(inches, d) + (u === 'mm' ? ' mm' : ' in'); }
    var o = [];
    o.push('<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297" font-family="Helvetica, Arial, sans-serif"><title>Wall mosaic layout sheet</title>');
    o.push('<rect width="420" height="297" fill="#fff"/><rect x="6" y="6" width="408" height="285" fill="none" stroke="#111827" stroke-width="0.6"/>');
    o.push(txt(12, 16.2, 6.2, 'bold', '#111827', 'start', 'WALL MOSAIC — LAYOUT SHEET'));
    o.push(txt(12, 21.8, 2.9, 'normal', '#4b5563', 'start', 'Wall ' + pl(model.wallW) + ' × ' + pl(model.wallH) + '  ·  post end faces ' + pl(model.pw) + ' × ' + pl(model.ph) + '  ·  cut lengths ' + pl(model.minLen) + ' to ' + pl(model.maxLen) + '  ·  ' + model.patternTitle + ' · seed ' + model.seed));
    o.push('<line x1="12" y1="25.2" x2="408" y2="25.2" stroke="#9ca3af" stroke-width="0.3"/><line x1="211" y1="29" x2="211" y2="286" stroke="#d1d5db" stroke-width="0.3"/>');
    var rx = 15, ry = 33, rw = 188, rh = 240;
    var scale = Math.min(rw / model.wallW, rh / model.wallH);
    var wpx = model.wallW * scale, hpx = model.wallH * scale;
    var ex = rx + (rw - wpx) / 2, ey = ry + (rh - hpx) / 2;
    o.push('<rect x="' + (ex.toFixed(2)) + '" y="' + (ey.toFixed(2)) + '" width="' + wpx.toFixed(2) + '" height="' + hpx.toFixed(2) + '" fill="#f7f3ec" stroke="#111827" stroke-width="0.45"/>');
    model.pieces.forEach(function (p) {
      var x = ex + p.x * scale, y = ey + (model.wallH - (p.y + p.h)) * scale, w = p.w * scale, h = p.h * scale;
      o.push('<rect x="' + x.toFixed(2) + '" y="' + y.toFixed(2) + '" width="' + w.toFixed(2) + '" height="' + h.toFixed(2) + '" fill="' + p.color + '" stroke="#3a2a1a" stroke-width="0.16"/>');
      var label = u === 'mm' ? fmt(p.len * MM, 0) : fmt(p.len, 2);
      var fs = Math.max(0.9, Math.min(2.7, Math.min(w, h) * 0.44));
      if (Math.min(w, h) >= 2.0 && label.length * fs * 0.56 <= w - 0.4) {
        o.push('<text x="' + (x + w / 2).toFixed(2) + '" y="' + (y + h / 2 + fs * 0.35).toFixed(2) + '" font-size="' + fs.toFixed(2) + '" fill="#2b1c0c" fill-opacity="0.82" text-anchor="middle">' + esc(label) + '</text>');
      }
    });
    model.openings.forEach(function (k) {
      if (!(k.clippedW > 0 && k.clippedH > 0)) return;
      var kx = ex + k.clippedX * scale, ky = ey + (model.wallH - (k.clippedY + k.clippedH)) * scale, kw = k.clippedW * scale, kh = k.clippedH * scale;
      if (k.clearance > 0) {
        var cx0 = Math.max(0, k.x - k.clearance), cy0 = Math.max(0, k.y - k.clearance), cx1 = Math.min(model.wallW, k.x + k.w + k.clearance), cy1 = Math.min(model.wallH, k.y + k.h + k.clearance);
        o.push('<rect x="' + (ex + cx0 * scale).toFixed(2) + '" y="' + (ey + (model.wallH - cy1) * scale).toFixed(2) + '" width="' + ((cx1 - cx0) * scale).toFixed(2) + '" height="' + ((cy1 - cy0) * scale).toFixed(2) + '" fill="none" stroke="#4b5563" stroke-width="0.22" stroke-dasharray="1.1 0.7"/>');
      }
      o.push('<rect x="' + kx.toFixed(2) + '" y="' + ky.toFixed(2) + '" width="' + kw.toFixed(2) + '" height="' + kh.toFixed(2) + '" fill="#d1d5db" stroke="#374151" stroke-width="0.35"/>');
      var fs = Math.max(1.2, Math.min(2.3, kh * 0.55));
      if (k.name.length * fs * 0.54 <= kw - 0.4 && fs <= kh - 0.2) o.push(txt(kx + kw / 2, ky + kh / 2 + fs * 0.35, fs, 'bold', '#1f2937', 'middle', k.name));
    });
    o.push('<rect x="' + ex.toFixed(2) + '" y="' + ey.toFixed(2) + '" width="' + wpx.toFixed(2) + '" height="' + hpx.toFixed(2) + '" fill="none" stroke="#111827" stroke-width="0.5"/>');
    // dimensions
    var ytop = ey - 4.6;
    o.push('<line x1="' + ex + '" y1="' + ey + '" x2="' + ex + '" y2="' + ytop + '" stroke="#111827" stroke-width="0.25"/><line x1="' + (ex + wpx) + '" y1="' + ey + '" x2="' + (ex + wpx) + '" y2="' + ytop + '" stroke="#111827" stroke-width="0.25"/><line x1="' + ex + '" y1="' + ytop + '" x2="' + (ex + wpx) + '" y2="' + ytop + '" stroke="#111827" stroke-width="0.25"/>');
    o.push(txt(ex + wpx / 2, ytop - 1.4, 2.9, 'normal', '#111827', 'middle', pl(model.wallW, 1)));
    var xdim = ex - 4.6;
    o.push('<line x1="' + ex + '" y1="' + ey + '" x2="' + xdim + '" y2="' + ey + '" stroke="#111827" stroke-width="0.25"/><line x1="' + ex + '" y1="' + (ey + hpx) + '" x2="' + xdim + '" y2="' + (ey + hpx) + '" stroke="#111827" stroke-width="0.25"/><line x1="' + xdim + '" y1="' + ey + '" x2="' + xdim + '" y2="' + (ey + hpx) + '" stroke="#111827" stroke-width="0.25"/>');
    o.push('<text x="' + (xdim - 1.4).toFixed(2) + '" y="' + (ey + hpx / 2).toFixed(2) + '" font-size="2.9" fill="#111827" text-anchor="middle" transform="rotate(-90 ' + (xdim - 1.4).toFixed(2) + ' ' + (ey + hpx / 2).toFixed(2) + ')">' + esc(pl(model.wallH, 1)) + '</text>');
    var note = 'Mosaic field ' + pl(model.fieldW) + ' × ' + pl(model.fieldH) + '  ·  ' + model.cols + ' × ' + model.rows + ' post cells  ·  margin ' + pl(model.marginX) + ' across, ' + pl(model.marginY) + ' up  ·  numbers = cut length (' + (u === 'mm' ? 'mm' : 'in') + ')';
    o.push(txt(ex + wpx / 2, ey + hpx + 4.4, 2.45, 'normal', '#4b5563', 'middle', note));
    // right column
    var xr = 218, y = 35;
    var T = model.totals;
    function heading(yy, s) { o.push(txt(xr, yy, 4, 'bold', '#111827', 'start', s)); o.push('<line x1="' + xr + '" y1="' + (yy + 1.5) + '" x2="406" y2="' + (yy + 1.5) + '" stroke="#111827" stroke-width="0.45"/>'); }
    function row(k, v) { o.push(txt(xr, y, 2.55, 'normal', '#6b7280', 'start', k)); o.push(txt(xr + 30, y, 2.55, 'normal', '#111827', 'start', v)); y += 3.9; }
    heading(y, 'SUMMARY'); y += 5.3;
    row('Pattern', model.patternTitle + '  ·  seed ' + model.seed);
    row('Wall', pl(model.wallW, 1) + ' × ' + pl(model.wallH, 1));
    row('Posts', pl(model.pw, 2) + ' × ' + pl(model.ph, 2) + ' end face');
    row('Field', pl(model.fieldW, 2) + ' × ' + pl(model.fieldH, 2) + '  (' + model.cols + ' × ' + model.rows + ' cells, 1 post each)');
    row('Lengths', pl(model.minLen) + ' to ' + pl(model.maxLen) + '  ·  ' + model.steps + ' levels' + (T.capped ? '  ·  ' + T.capped + ' posts cut shorter (down to ' + pl(T.minPiece) + ')' : ''));
    row('Posts built', T.pieces + ' posts  ·  ' + T.uniqueLengths + ' cut lengths' + (T.keptOut ? '  ·  ' + T.keptOut + ' cells opened' : ''));
    row('Cut length', fmt(T.totalLen / 12, 1) + ' ft  (' + fmt(T.totalLen * 0.0254, 2) + ' m)  ·  ' + pl(T.totalLen));
    row('Wood', fmt(T.boardFeet, 2) + ' board ft  ·  ' + fmt(T.cubicFeet, 3) + ' ft³  (' + fmt(T.volume * 0.0000163871, 4) + ' m³)');
    row('Stock', T.boards + ' boards × ' + pl(model.stockLen) + '  ·  waste ' + fmt(T.wastePct, 2) + ' % (kerf + off cuts)');
    row('Wall face', fmt(T.coveragePct, 1) + ' % covered by the posts');
    if (model.bevel !== 'none') row('Bevel', model.bevel + ' at ' + fmt(model.bevelAngle, 1) + '°  ·  ' + T.beveled + ' of ' + T.pieces + ' posts bevelled');
    y += 2.2;
    heading(y, 'CUT LIST'); y += 4.6;
    var cols = [xr, xr + 9, xr + 126, xr + 188];
    o.push(txt(cols[0], y, 2.35, 'bold', '#374151', 'start', 'Code')); o.push(txt(cols[1], y, 2.35, 'bold', '#374151', 'start', 'Cut length')); o.push(txt(cols[2], y, 2.35, 'bold', '#374151', 'end', 'Qty')); o.push(txt(cols[3], y, 2.35, 'bold', '#374151', 'end', 'Total length'));
    y += 1.2; o.push('<line x1="' + xr + '" y1="' + y + '" x2="406" y2="' + y + '" stroke="#9ca3af" stroke-width="0.25"/>'); y += 3.4;
    var maxCut = Math.max(1, Math.floor((281 - y) / 4.1 - 8));
    model.cutlist.slice(0, maxCut).forEach(function (r2) {
      o.push(txt(cols[0], y, 2.5, 'bold', '#111827', 'start', r2.code));
      o.push(txt(cols[1], y, 2.5, 'normal', '#111827', 'start', pl(r2.len) + '  (' + (u === 'mm' ? fmt(r2.len * MM, 0) : fmt(r2.len / MM * 0 + r2.len * MM, 1) + ' mm') + ')'));
      o.push(txt(cols[2], y, 2.5, 'normal', '#111827', 'end', String(r2.qty)));
      o.push(txt(cols[3], y, 2.5, 'normal', '#111827', 'end', pl(r2.total)));
      y += 4.1;
    });
    if (model.cutlist.length > maxCut) { o.push(txt(cols[1], y, 2.3, 'normal', '#6b7280', 'start', '+ ' + (model.cutlist.length - maxCut) + ' more cut lengths — see cutlist.csv')); y += 4; }
    y += 3.0;
    heading(y, 'STOCK CUTTING PLAN'); y += 4.4;
    o.push(txt(xr, y, 2.35, 'bold', '#374151', 'start', T.boards + ' boards of ' + pl(model.stockLen) + ', saw kerf ' + pl(model.kerf) + ' per cut — cut lengths in ' + (u === 'mm' ? 'millimetres' : 'inches')));
    y += 1.4; o.push('<line x1="' + xr + '" y1="' + y + '" x2="406" y2="' + y + '" stroke="#9ca3af" stroke-width="0.25"/>'); y += 3.4;
    var lineH = 3.25, room = Math.max(0, Math.floor((282 - y) / lineH));
    if (room >= 2) {
      var shown = model.boards.length <= room ? model.boards.length : room - 1;
      model.boards.slice(0, shown).forEach(function (b, i) {
        var cuts = b.cuts.map(function (l) { return pn(l, 2); });
        if (cuts.length > 14) { var extra = cuts.length - 13; cuts = cuts.slice(0, 13); cuts.push('+' + extra + ' more'); }
        o.push(txt(xr, y, 2.3, 'bold', '#111827', 'start', 'B' + String(i + 1).padStart(2, '0')));
        o.push(txt(xr + 9, y, 2.3, 'normal', '#111827', 'start', cuts.join(' + ') + '  [' + b.cuts.length + ' pcs]'));
        o.push(txt(cols[3], y, 2.3, 'normal', '#374151', 'end', 'off cut ' + pl(b.offcut, 2)));
        y += lineH;
      });
      if (shown < model.boards.length) o.push(txt(xr, y, 2.3, 'normal', '#6b7280', 'start', '+ ' + (model.boards.length - shown) + ' more boards — see stock-plan.csv'));
    }
    o.push(txt(12, 289, 2.15, 'normal', '#6b7280', 'start', 'Each square is one post; the number in it is its cut length (how far it stands off the wall). Generated by Wall Mosaic Studio · ' + new Date().toISOString().slice(0, 10)));
    o.push('</svg>');
    return o.join('');
  }

  // ------------------------------------------------------------------ engineering drafting sheet
  function buildDraftingSvg(model) {
    var strips = model.mode === 'strips';
    var A4 = state.paper === 'A4';
    var Wp = A4 ? 297 : 420, Hp = A4 ? 210 : 297;
    var m = 8;
    var ink = '#111111', thin = '#3a3a3a', muted = '#666666';
    var tone = state.sheetFill !== 'line';
    var unit = model.units === 'mm' ? 'mm' : 'in';
    function mmOf(inches) { return model.units === 'mm' ? inches * MM : inches; }
    function D(inches, d) { return fmt(mmOf(inches), d == null ? 1 : d) + (model.units === 'mm' ? ' mm' : '"'); }
    function n(v) { return (Math.round(v * 100) / 100).toString(); }
    function line(x1, y1, x2, y2, w, col, dash) {
      return '<line x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '" stroke="' + (col || ink) + '" stroke-width="' + (w || 0.2) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>';
    }
    function rect(x, y, w, h, fill, stroke, sw, extra) {
      return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(Math.max(0.01, w)) + '" height="' + n(Math.max(0.01, h)) + '" fill="' + (fill || 'none') + '" stroke="' + (stroke || 'none') + '" stroke-width="' + (sw || 0.2) + '"' + (extra || '') + '/>';
    }
    function text(x, y, size, s, opt) {
      opt = opt || {};
      return '<text x="' + n(x) + '" y="' + n(y) + '" font-size="' + size + '" font-family="Helvetica,Arial,sans-serif" fill="' + (opt.fill || ink) + '"' + (opt.weight ? ' font-weight="' + opt.weight + '"' : '') + (opt.anchor ? ' text-anchor="' + opt.anchor + '"' : '') + (opt.rotate ? ' transform="rotate(' + opt.rotate + ' ' + n(x) + ' ' + n(y) + ')"' : '') + (opt.ls ? ' letter-spacing="' + opt.ls + '"' : '') + '>' + esc(s) + '</text>';
    }
    function arrow(x1, y1, x2, y2, size) { // arrowhead at (x2,y2)
      var a = Math.atan2(y2 - y1, x2 - x1); size = size || 1.6;
      var p1 = [x2 - size * Math.cos(a - 0.35), y2 - size * Math.sin(a - 0.35)], p2 = [x2 - size * Math.cos(a + 0.35), y2 - size * Math.sin(a + 0.35)];
      return '<path d="M' + n(x2) + ',' + n(y2) + 'L' + n(p1[0]) + ',' + n(p1[1]) + 'M' + n(x2) + ',' + n(y2) + 'L' + n(p2[0]) + ',' + n(p2[1]) + '" stroke="' + ink + '" stroke-width="0.18" fill="none"/>';
    }
    function dimH(x1, x2, y, label, size) { // horizontal dimension with ticks
      var mid = (x1 + x2) / 2;
      return line(x1, y - 1.5, x1, y + 1.5, 0.18) + line(x2, y - 1.5, x2, y + 1.5, 0.18) + line(x1, y, x2, y, 0.18) + arrow(x1 + 3, y, x1, y) + arrow(x2 - 3, y, x2, y) + text(mid, y - 1.2, size || 2.8, label, { anchor: 'middle' });
    }
    function dimV(y1, y2, x, label, size) {
      var mid = (y1 + y2) / 2;
      return line(x - 1.5, y1, x + 1.5, y1, 0.18) + line(x - 1.5, y2, x + 1.5, y2, 0.18) + line(x, y1, x, y2, 0.18) + arrow(x, y1 + 3, x, y1) + arrow(x, y2 - 3, x, y2) + text(x - 1.4, mid, size || 2.8, label, { anchor: 'middle', rotate: -90 });
    }
    function boxLabel(x, y, title, sub) {
      return text(x, y, 3.4, title, { weight: 'bold', ls: 0.3 }) + (sub ? text(x, y + 4.3, 2.6, sub, { fill: muted }) : '');
    }
    var o = [];
    o.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + Wp + 'mm" height="' + Hp + 'mm" viewBox="0 0 ' + Wp + ' ' + Hp + '">');
    o.push('<defs><pattern id="hatch" width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="2.2" stroke="#555" stroke-width="0.35"/></pattern>' +
      '<pattern id="hatchL" width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="1.6" stroke="#999" stroke-width="0.25"/></pattern></defs>');
    o.push(rect(0, 0, Wp, Hp, '#ffffff', 'none'));
    // ---------- frame & zone ticks ----------
    o.push(rect(m - 3, m - 3, Wp - 2 * m + 6, Hp - 2 * m + 6, 'none', ink, 0.5));
    o.push(rect(m, m, Wp - 2 * m, Hp - 2 * m, 'none', ink, 0.25));
    var nx = 6, ny = 4;
    for (var i = 0; i <= nx; i++) {
      var zx = m + (Wp - 2 * m) * i / nx;
      if (i > 0 && i < nx) { o.push(line(zx, m - 3, zx, m, 0.25)); o.push(line(zx, Hp - m, zx, Hp - m + 3, 0.25)); }
      if (i < nx) { o.push(text(m + (Wp - 2 * m) * (i + 0.5) / nx, m - 0.9, 2.1, String(i + 1), { anchor: 'middle', fill: muted })); o.push(text(m + (Wp - 2 * m) * (i + 0.5) / nx, Hp - m + 2.6, 2.1, String(i + 1), { anchor: 'middle', fill: muted })); }
    }
    for (var j = 0; j <= ny; j++) {
      var zy = m + (Hp - 2 * m) * j / ny;
      if (j > 0 && j < ny) { o.push(line(m - 3, zy, m, zy, 0.25)); o.push(line(Wp - m, zy, Wp - m + 3, zy, 0.25)); }
      if (j < ny) { o.push(text(m - 1.6, m + (Hp - 2 * m) * (j + 0.5) / ny, 2.1, String.fromCharCode(65 + j), { anchor: 'middle', fill: muted })); o.push(text(Wp - m + 1.6, m + (Hp - 2 * m) * (j + 0.5) / ny, 2.1, String.fromCharCode(65 + j), { anchor: 'middle', fill: muted })); }
    }
    var tbW = Math.min(Wp * 0.52, A4 ? 150 : 190), tbH = 30;
    var tbX = Wp - m - tbW, tbY = Hp - m - tbH;
    var dwgTop = m + 1, dwgBottom = tbY - 2;
    var dwgL = m + 1, dwgR = Wp - m - 1;
    var aw = dwgR - dwgL;
    // ---------- view regions ----------
    var gap = 4;
    var elevOn = !!state.viewElev;
    var planOn = !!state.viewPlan;
    var sectOn = !!state.viewSection;
    var schedOn = !!state.viewSchedule;
    var rightW = aw * 0.37;
    var leftW = aw - rightW - gap;
    var schedH = schedOn ? Math.min(A4 ? 44 : 56, (dwgBottom - dwgTop) * 0.27) : 0;
    var topH = dwgBottom - dwgTop - (schedH ? schedH + gap : 0);
    var elevBox = { x: dwgL, y: dwgTop, w: elevOn ? leftW : 0, h: topH };
    var planBox = { x: dwgL + leftW + gap, y: dwgTop, w: rightW, h: (sectOn && planOn) ? (topH - gap) / 2 : topH };
    var sectBox = { x: dwgL + leftW + gap, y: planOn && sectOn ? dwgTop + (topH - gap) / 2 + gap : dwgTop, w: rightW, h: (sectOn && planOn) ? (topH - gap) / 2 : topH };
    var schedBox = { x: dwgL, y: dwgBottom - schedH, w: aw, h: schedH };
    if (!elevOn && (planOn || sectOn)) { planBox.x = dwgL; planBox.w = aw * 0.48; sectBox.x = dwgL + aw * 0.5; sectBox.w = aw * 0.5; }
    var views = [];
    // ---------- helper: openings overlay on an elevation rect ----------
    function drawOpenings(o2, ox, oy, s, clipW, clipH, withBand) {
      model.openings.forEach(function (k) {
        var x0 = Math.max(0, k.x), y0 = Math.max(0, k.y), x1 = Math.min(model.wallW, k.x + k.w), y1 = Math.min(model.wallH, k.y + k.h);
        if (x1 <= x0 || y1 <= y0) return;
        if (withBand && k.clearance > 0) {
          var bx0 = Math.max(0, k.x - k.clearance), by0 = Math.max(0, k.y - k.clearance), bx1 = Math.min(model.wallW, k.x + k.w + k.clearance), by1 = Math.min(model.wallH, k.y + k.h + k.clearance);
          o2.push(rect(ox + bx0 * s, oy + (model.wallH - by1) * s, (bx1 - bx0) * s, (by1 - by0) * s, 'none', '#777', 0.15, ' stroke-dasharray="1.2 1"'));
        }
        o2.push(rect(ox + x0 * s, oy + (model.wallH - y1) * s, (x1 - x0) * s, (y1 - y0) * s, 'url(#hatch)', ink, 0.25));
        if ((x1 - x0) * s > 10) o2.push(text(ox + (x0 + x1) / 2 * s, oy + (model.wallH - (y0 + y1) / 2) * s + 1, 2.2, k.name || 'OPENING', { anchor: 'middle' }));
      });
    }
    // ---------- 1. FRONT ELEVATION ----------
    if (elevOn) {
      var bx = elevBox.x, by = elevBox.y, bw = elevBox.w, bh = elevBox.h;
      o.push(boxLabel(bx, by + 3, 'FRONT ELEVATION', strips ? 'Depth-shaded elevation of the finished strip surface' : 'Each square is one post; label = cut length off wall (' + unit + ')'));
      var padL = 10, padR = 4, padT = 9, padB = 8;
      var s = Math.min((bw - padL - padR) / model.wallW, (bh - padT - padB) / model.wallH);
      var ox = bx + padL + (bw - padL - padR - model.wallW * s) / 2, oy = by + padT + (bh - padT - padB - model.wallH * s) / 2;
      o.push(rect(ox, oy, model.wallW * s, model.wallH * s, '#fbfaf7', ink, 0.35));
      if (!strips) {
        model.pieces.forEach(function (p) {
          var col = tone ? p.color : '#ffffff';
          var rx = ox + p.x * s, ry = oy + (model.wallH - p.y - p.h) * s, rw = p.w * s, rh = p.h * s;
          o.push(rect(rx, ry, rw, rh, col, '#555', 0.18));
          var lab = fmt(mmOf(p.len), model.units === 'mm' ? 1 : 2);
          if (rw >= lab.length * 1.45 && rh >= 2.4) o.push(text(rx + rw / 2, ry + rh / 2 + 0.9, Math.min(2.5, rw * 0.32), lab, { anchor: 'middle', fill: '#1d1d1d' }));
        });
        drawOpenings(o, ox, oy, s, false);
      } else {
        // depth shaded raster over the strip fields
        var cols = Math.min(64, Math.max(36, Math.round(bw / 3.2))), rows = Math.min(80, Math.max(24, Math.round(bh / 2.6)));
        var sx = model.wallW / cols, sy = model.wallH / rows;
        var fld = model.field;
        for (var rr = 0; rr < rows; rr++) {
          for (var cc = 0; cc < cols; cc++) {
            var tx = cc * sx + sx / 2, ty = rr * sy + sy / 2;
            var tt = Math.max(0, Math.min(1, fld ? fld(tx, ty) : 0.5));
            var colr;
            if (tone) { var idx = Math.round((1 - tt) * (PALETTE.length - 1)); colr = PALETTE[idx]; }
            else { var g = Math.round(245 - tt * 105); colr = 'rgb(' + g + ',' + g + ',' + g + ')'; }
            o.push(rect(ox + cc * sx * s, oy + (model.wallH - (rr + 1) * sy) * s, sx * s + 0.05, sy * s + 0.05, colr, 'none'));
          }
        }
        // reveal the wall face in the gaps between strips and in the side margins
        function reveal(x0r, x1r) {
          if (x1r - x0r > 1e-6) o.push(rect(ox + x0r * s, oy, (x1r - x0r) * s, model.wallH * s, tone ? '#f1ebdf' : '#ffffff', 'none'));
        }
        if (model.strips.length) {
          reveal(0, model.strips[0].x0);
          for (var gs = 0; gs < model.strips.length - 1; gs++) reveal(model.strips[gs].x1, model.strips[gs + 1].x0);
          reveal(model.strips[model.strips.length - 1].x1, model.wallW);
        }
        // vertical strip joints
        model.strips.forEach(function (st) {
          o.push(line(ox + st.x0 * s, oy, ox + st.x0 * s, oy + model.wallH * s, 0.08, '#00000018'));
        });
        o.push(rect(ox, oy, model.wallW * s, model.wallH * s, 'none', ink, 0.35));
        // field margin outline if any
        if (model.marginX > 1e-6) {
          var fx0 = strips && model.ox ? model.ox : 0;
          var oxf = ox + (model.ox || 0) * s;
          o.push(rect(oxf, oy, model.fieldW * s, model.wallH * s, 'none', '#777', 0.15, ' stroke-dasharray="1.2 1"'));
        }
        drawOpenings(o, ox, oy, s, false);
      }
      o.push(dimH(ox, ox + model.wallW * s, oy - 3.4, D(model.wallW, 2)));
      o.push(dimV(oy, oy + model.wallH * s, ox - 4.2, D(model.wallH, 2)));
      var scLabel = 'SCALE 1:' + Math.max(1, Math.round(25.4 / s));
      o.push(text(ox + model.wallW * s, oy + model.wallH * s + 4.2, 2.4, scLabel, { anchor: 'end', fill: muted }));
    }
    // ---------- 2. HORIZONTAL SECTION (PLAN) A–A ----------
    if (planOn) {
      var p = planBox;
      o.push(boxLabel(p.x, p.y + 3, 'HORIZONTAL SECTION A–A (PLAN)', strips ? 'Cut at mid height: strip thickness × profile depth off wall' : 'Cut at mid height: each post width × cut length off wall'));
      var padL2 = 8, padR2 = 4, padT2 = 8, padB2 = 7;
      var maxD = strips ? model.maxLen : (model.totals.maxPiece || model.maxLen);
      var s2 = Math.min((p.w - padL2 - padR2) / model.wallW, (p.h - padT2 - padB2) / Math.max(maxD, 1e-6));
      var ox2 = p.x + padL2 + (p.w - padL2 - padR2 - model.wallW * s2) / 2;
      var baseY = p.y + padT2 + Math.max(0, (p.h - padT2 - padB2 - maxD * s2) / 2) + maxD * s2;
      // wall backing strip
      o.push(rect(ox2, baseY, model.wallW * s2, Math.max(1.4, 0.25 * s2 * 4), '#d9d9d9', ink, 0.25));
      if (!strips) {
        var midR = Math.floor(model.rows / 2);
        model.pieces.forEach(function (pc) {
          if (pc.r !== midR) return;
          var x = ox2 + pc.x * s2, w = pc.w * s2, h = pc.len * s2;
          o.push(rect(x, baseY - h, w, h, tone ? pc.color : '#fff', ink, 0.25));
          if (w > 4.5 && h > 3) o.push(text(x + w / 2, baseY - h / 2 + 0.8, Math.min(2.2, w * 0.3), fmt(mmOf(pc.len), model.units === 'mm' ? 0 : 1), { anchor: 'middle', fill: '#1d1d1d', rotate: -90 }));
        });
      } else {
        var yMid = model.wallH / 2;
        model.strips.forEach(function (st) {
          // depth at yMid from its part profile
          var z = null;
          model.parts.forEach(function (pt) { if (pt.strip === st.i && yMid >= pt.ys[0] && yMid <= pt.ys[pt.ys.length - 1]) { z = interpZ(pt, yMid); } });
          if (z == null) return;
          var x = ox2 + st.x0 * s2, w = model.thickness * s2, h = z * s2;
          o.push(rect(x, baseY - h, w, h, tone ? partTone(model, z) : '#fff', '#222', 0.12));
        });
      }
      o.push(line(ox2 - 2, baseY, ox2 + model.wallW * s2 + 2, baseY, 0.3, ink));
      o.push(dimH(ox2, ox2 + model.wallW * s2, p.y + p.h - 2.2, D(model.wallW, 2)));
      // depth dimension arrow at right
      var dmax2 = maxD * s2;
      o.push(dimV(baseY - dmax2, baseY, Math.min(p.x + p.w - 2, ox2 + model.wallW * s2 + 5), 'max ' + D(maxD, 2)));
      o.push(text(ox2, baseY + 3.5, 2.2, 'wall face', { fill: muted }));
      o.push(text(p.x + p.w - 1, p.y + p.h - 1, 2.2, 'SCALE 1:' + Math.max(1, Math.round(25.4 / s2)), { anchor: 'end', fill: muted }));
    }
    // ---------- 3. VERTICAL SECTION B–B ----------
    if (sectOn) {
      var q = sectBox;
      o.push(boxLabel(q.x, q.y + 3, 'VERTICAL SECTION B–B', strips ? 'One strip profile at mid width (depth off wall vs height)' : 'Cut at mid width: post heights × cut length off wall'));
      var padL3 = 8, padR3 = 5, padT3 = 8, padB3 = 7;
      var maxD3 = strips ? model.maxLen : (model.totals.maxPiece || model.maxLen);
      var s3 = Math.min((q.w - padL3 - padR3) / Math.max(maxD3, 1e-6), (q.h - padT3 - padB3) / model.wallH);
      var ox3 = q.x + padL3 + Math.max(0, (q.w - padL3 - padR3 - maxD3 * s3) / 2);
      var topY = q.y + padT3 + Math.max(0, (q.h - padT3 - padB3 - model.wallH * s3) / 2);
      o.push(rect(ox3, topY, Math.max(1.4, 0.25 * model.pw * s3), model.wallH * s3, '#d9d9d9', ink, 0.25)); // wall backing
      if (!strips) {
        var midC = Math.floor(model.cols / 2);
        model.pieces.forEach(function (pc) {
          if (pc.c !== midC) return;
          var yy = topY + (model.wallH - pc.y - pc.h) * s3, hh = pc.h * s3, ww = pc.len * s3;
          o.push(rect(ox3, yy, ww, hh, tone ? pc.color : '#fff', ink, 0.25));
          if (hh > 3.5 && ww > 5) o.push(text(ox3 + ww / 2, yy + hh / 2 + 0.8, Math.min(2.2, hh * 0.3), fmt(mmOf(pc.len), model.units === 'mm' ? 0 : 1), { anchor: 'middle', fill: '#1d1d1d' }));
        });
      } else {
        // choose the part nearest the centre strip
        var centre = model.thickness * Math.floor(model.strips.length / 2) + model.ox;
        var best = null, bd = 1e9;
        model.parts.forEach(function (pt) { var d = Math.abs((pt.x0 + pt.x1) / 2 - centre); if (d < bd) { bd = d; best = pt; } });
        if (best) {
          var pts = [[ox3, topY + model.wallH * s3]];
          best.ys.forEach(function (y, k) { pts.push([ox3 + best.zs[k] * s3, topY + (model.wallH - (y - 0)) * s3]); });
          pts.push([ox3, topY + model.wallH * s3]);
          // profile as polygon from bottom to top along the front curve, back along the wall
          var d3 = 'M' + n(ox3) + ',' + n(topY + model.wallH * s3);
          best.ys.forEach(function (y, k) { d3 += 'L' + n(ox3 + best.zs[k] * s3) + ',' + n(topY + (model.wallH - (best.ys[k] + (model.wallH - best.yEnd) * 0)) * s3); });
          // simpler explicit local y mapping: absolute y in wall coordinates
          d3 = 'M' + n(ox3) + ',' + n(topY + model.wallH * s3);
          var poly3 = [];
          for (var kk = 0; kk < best.ys.length; kk++) poly3.push([ox3 + best.zs[kk] * s3, topY + (model.wallH - best.ys[kk]) * s3]);
          for (var k2 = poly3.length - 1; k2 >= 0; k2--) d3 += 'L' + n(poly3[k2][0]) + ',' + n(poly3[k2][1]);
          d3 += 'Z';
          o.push('<path d="' + d3 + '" fill="' + (tone ? partTone(model, best.meanD) : '#ffffff') + '" stroke="' + ink + '" stroke-width="0.3"/>');
          o.push(text(q.x + q.w - 1, q.y + 6, 2.3, 'Strip ' + best.strip + ' · part ' + best.id, { anchor: 'end', fill: ink }));
        }
      }
      o.push(line(ox3, topY, ox3, topY + model.wallH * s3, 0.35, ink));
      o.push(dimV(topY, topY + model.wallH * s3, Math.max(q.x + 3.5, ox3 - 4), D(model.wallH, 1)));
      o.push(text(q.x + q.w - 1, q.y + q.h - 1, 2.2, 'depth →', { anchor: 'end', fill: muted }));
    }
    // ---------- 4. SCHEDULE / CUT LIST ----------
    if (schedOn) {
      var sB = schedBox;
      var rowH = 3.5;
      o.push(boxLabel(sB.x, sB.y + 3, strips ? 'STRIP & PANEL SCHEDULE' : 'CUT LIST SCHEDULE', strips ? (model.parts.length + ' parts · ' + model.sheets.length + ' plywood sheets (' + D(model.sheetLen, 0) + ' × ' + D(model.sheetWid, 0) + ')') : (model.totals.pieces + ' posts · ' + model.cutlist.length + ' cut lengths · levels in ' + unit)));
      var ty0 = sB.y + 7.5;
      var maxLines = Math.max(1, Math.floor((sB.h - 10) / rowH));
      if (!strips) {
        var colsB = [sB.x, sB.x + 22, sB.x + 75, sB.x + 92, sB.x + 128, sB.x + sB.w];
        var head = ['CODE', 'CUT LENGTH (' + unit.toUpperCase() + ') (OFF WALL)', 'QTY', 'TOTAL LENGTH (' + unit.toUpperCase() + ')'];
        o.push(rect(sB.x, ty0, sB.w, rowH + 0.4, '#ededed', ink, 0.2));
        o.push(text(colsB[0] + 2, ty0 + 2.6, 2.4, head[0], { weight: 'bold' })); o.push(text(colsB[1] + 2, ty0 + 2.6, 2.4, head[1], { weight: 'bold' }));
        o.push(text(colsB[2] + 2, ty0 + 2.6, 2.4, head[2], { weight: 'bold' })); o.push(text(colsB[3] + 2, ty0 + 2.6, 2.4, head[3], { weight: 'bold' }));
        var rowsShow = Math.min(model.cutlist.length, maxLines - 2);
        for (var r2 = 0; r2 < rowsShow; r2++) {
          var cr = model.cutlist[r2], yy2 = ty0 + (r2 + 1) * rowH;
          o.push(line(sB.x, yy2 + rowH, sB.x + sB.w, yy2 + rowH, 0.12, '#bbb'));
          o.push(text(colsB[0] + 2, yy2 + 2.6, 2.5, cr.code)); o.push(text(colsB[1] + 2, yy2 + 2.6, 2.5, fmt(mmOf(cr.len), 3) + ' (' + D(cr.len, 2) + ')'));
          o.push(text(colsB[2] + 2, yy2 + 2.6, 2.5, String(cr.qty))); o.push(text(colsB[3] + 2, yy2 + 2.6, 2.5, fmt(mmOf(cr.total), 2) + ' ' + unit));
        }
        var tyy = ty0 + (rowsShow + 1) * rowH + 3.2;
        if (tyy < sB.y + sB.h - 2) {
          o.push(text(sB.x + 2, tyy, 2.5, 'TOTALS:  ' + model.totals.pieces + ' posts  ·  cut length ' + fmt(mmOf(model.totals.totalLen), 2) + ' ' + unit + ' (' + fmt(mmOf(model.totals.totalLen) / 12, 1) + ' ft)  ·  wood ' + fmt(model.totals.boardFeet, 1) + ' bf  ·  stock ' + model.totals.boards + ' × ' + D(model.stockLen, 0) + '  ·  waste ' + fmt(model.totals.wastePct, 1) + ' %', { fill: ink }));
        }
        o.push(text(sB.x + sB.w - 1, sB.y + sB.h - 1, 2.1, 'All lengths in ' + unit + ' unless noted', { anchor: 'end', fill: muted }));
      } else {
        var colsS = [sB.x, sB.x + 24, sB.x + 38, sB.x + 58, sB.x + 80, sB.x + 104, sB.x + 128, sB.x + sB.w];
        var hd = ['PART', 'STRIP', 'SHEET', 'LENGTH (' + unit + ')', 'MIN DEPTH', 'MAX DEPTH', 'STATUS'];
        o.push(rect(sB.x, ty0, sB.w, rowH + 0.4, '#ededed', ink, 0.2));
        hd.forEach(function (h, hi) { o.push(text(colsS[hi] + 1.5, ty0 + 2.6, 2.3, h, { weight: 'bold' })); });
        var rowsS = Math.min(model.parts.length, maxLines - 2);
        var sortedP = model.parts.slice().sort(function (a, b) { return a.sheet - b.sheet || a.sx - b.sx || (a.sy || 0) - (b.sy || 0); });
        for (var rs = 0; rs < rowsS; rs++) {
          var pt2 = sortedP[rs], yy3 = ty0 + (rs + 1) * rowH;
          o.push(line(sB.x, yy3 + rowH, sB.x + sB.w, yy3 + rowH, 0.12, '#bbb'));
          var vals = [pt2.id, String(pt2.strip), String(pt2.sheet), D(pt2.len, 2), D(pt2.minD, 2), D(pt2.maxD, 2), pt2.capped ? 'depth capped' : 'full'];
          vals.forEach(function (v, vi) { o.push(text(colsS[vi] + 1.5, yy3 + 2.6, 2.35, v)); });
        }
        var tyy2 = ty0 + (rowsS + 1) * rowH + 3.2;
        if (rowsS < model.parts.length && tyy2 < sB.y + sB.h - 2) o.push(text(sB.x + 1.5, tyy2, 2.4, '… and ' + (model.parts.length - rowsS) + ' more parts (see CSV / DXF exports)', { fill: muted }));
        if (tyy2 + 2.8 < sB.y + sB.h - 1) o.push(text(sB.x + 1.5, tyy2 + (rowsS < model.parts.length ? 3.6 : 0), 2.45, 'TOTALS:  ' + model.totals.strips + ' strips · ' + model.totals.parts + ' parts · ' + fmt(mmOf(model.totals.totalLen), 1) + ' ' + unit + ' (' + fmt(model.totals.profileLenFt, 1) + ' ft) · ' + model.totals.boardFeet.toFixed(1) + ' bf · ' + model.totals.sheets + ' sheets · nesting ' + fmt(model.totals.sheetUtilPct, 1) + ' %', { weight: 'bold' }));
        o.push(text(sB.x + sB.w - 1, sB.y + sB.h - 1, 2.1, 'Profiles are 1:1 in the DXF export (mm) for CNC cutting', { anchor: 'end', fill: muted }));
        // sheet nesting thumbnails: every part's position on each plywood sheet
        var nX = sB.x + 140, nW = sB.x + sB.w - nX - 1;
        var nY = ty0 + rowH + 1.4, nH = sB.h - (ty0 - sB.y) - rowH - 4.6;
        if (nW > 60 && nH > 10) {
          var nRows = Math.max(1, Math.min(3, Math.floor((nH - 4.2) / 11)));
          var nCols = Math.max(1, Math.floor(nW / 29));
          var cellW = nW / nCols, cellH = (nH - 4.2) / nRows;
          o.push(text(nX, ty0 + 2.3, 2.4, 'SHEET NESTING — ' + model.sheets.length + ' sheet' + (model.sheets.length > 1 ? 's' : '') + ' · ' + fmt(model.totals.sheetUtilPct, 1) + ' % area used', { weight: 'bold' }));
          var maxShow = nCols * nRows, shown = 0;
          for (var ns = 0; ns < model.sheets.length && shown < maxShow; ns++) {
            var shN = model.sheets[ns];
            var colN = shown % nCols, rowN = Math.floor(shown / nCols);
            var cxN = nX + colN * cellW, cyN = nY + rowN * cellH;
            var scN = Math.min((cellW - 2.5) / model.sheetLen, (cellH - 2.5) / model.sheetWid);
            var swN = model.sheetLen * scN, shN2 = model.sheetWid * scN;
            var rxN = cxN + (cellW - swN) / 2, ryN = cyN + (cellH - shN2) / 2;
            var usedA = 0;
            shN.parts.forEach(function (pp) { usedA += pp.len * pp.maxD; });
            o.push(rect(rxN, ryN, swN, shN2, '#fff', ink, 0.18));
            shN.parts.forEach(function (pp) {
              var poly = [];
              var sy0N = pp.sy || 0;
              for (var kk = 0; kk < pp.ys.length; kk++) poly.push([rxN + (sy0N + pp.ys[kk] - pp.y0) * scN, ryN + (pp.sx + pp.zs[kk]) * scN]);
              poly.push([rxN + (sy0N + pp.len) * scN, ryN + pp.sx * scN]);
              poly.push([rxN + sy0N * scN, ryN + pp.sx * scN]);
              o.push('<polygon points="' + poly.map(function (q) { return n(q[0]) + ',' + n(q[1]); }).join(' ') + '" fill="' + (tone ? '#ead9b8' : '#fff') + '" stroke="#333" stroke-width="0.06" stroke-linejoin="round"/>');
            });
            var utilN = model.sheetLen * model.sheetWid > 0 ? usedA / (model.sheetLen * model.sheetWid) * 100 : 0;
            o.push(text(rxN + swN / 2, ryN + shN2 + 2.2, 1.75, 'S' + (ns + 1) + ' · ' + shN.parts.length + ' pt · ' + fmt(utilN, 0) + '%', { anchor: 'middle', fill: muted }));
            shown++;
          }
          if (model.sheets.length > shown) o.push(text(nX + nW - 0.5, ty0 + 2.3, 2.0, '+' + (model.sheets.length - shown) + ' more sheets in DXF files', { anchor: 'end', fill: muted }));
        }
      }
    }
    // ---------- notes & title block (boilerplate) ----------
    var notesX = m + 3, notesY = Hp - m - tbH + 1;
    o.push(line(notesX, notesY, tbX - 3, notesY, 0.25, ink));
    o.push(text(notesX, notesY + 4, 2.9, 'NOTES:', { weight: 'bold', ls: 0.3 }));
    var notes = strips ? [
      '1. All dimensions in ' + (model.units === 'mm' ? 'millimetres' : 'inches') + ' unless noted. Do not scale drawing.',
      '2. Plywood strips: ' + D(model.thickness, 3) + ' thick × ' + D(model.wallH, 1) + ' nominal height' + ((model.spacing || 0) > 1e-9 ? ', ' + D(model.spacing, 3) + ' space between strips' : '') + '; profile depth ' + D(model.minLen, 2) + ' to ' + D(model.maxLen, 2) + ' off wall.',
      '3. Strip profiles: ' + model.parts.length + ' parts nested on ' + model.sheets.length + ' ' + D(model.sheetLen, 0) + ' × ' + D(model.sheetWid, 0) + ' plywood sheets — see DXF export (mm, 1:1, one file per sheet) and schedule above.',
      '4. Section A–A is taken at mid height; section B–B shows one strip profile at mid width.',
      '5. 1:1 paper templates: print at actual size (100%) on letter landscape, tile marks align adjacent pages.'
    ] : [
      '1. All dimensions in ' + (model.units === 'mm' ? 'millimetres' : 'inches') + ' unless noted. Do not scale drawing.',
      '2. Front elevation labels are cut lengths off the wall for each ' + D(model.pw, 3) + ' × ' + D(model.ph, 3) + ' post.',
      '3. Horizontal section A–A is taken at mid height; vertical section B–B at mid width.',
      '4. Hatched rectangles are openings / keep-outs; dashed outlines show clearance bands where post length is capped.',
      '5. Verify all dimensions on site and check stock, kerf and cut list before fabrication.'
    ];
    notes.forEach(function (t, k) { o.push(text(notesX, notesY + 7.8 + k * 3.7, 2.45, t, { fill: '#222' })); });
    // title block
    o.push(rect(tbX, tbY, tbW, tbH, '#ffffff', ink, 0.5));
    // rows: 0-8 project/dwg, 8-16 title/date, 16-23 drawn/scale/units, 23-30 sheet/rev
    [8, 16, 23].forEach(function (dy) { o.push(line(tbX, tbY + dy, tbX + tbW, tbY + dy, 0.25, ink)); });
    var c1 = tbX + tbW * 0.56;
    o.push(line(c1, tbY, c1, tbY + 16, 0.25, ink));
    o.push(line(c1, tbY + 23, tbX + tbW, tbY + 23, 0, ink));
    var c2 = c1 + (tbX + tbW - c1) * 0.5;
    o.push(line(c2, tbY + 16, c2, tbY + tbH, 0.25, ink));
    var c3 = tbX + tbW * 0.28;
    o.push(line(c1, tbY + 23, c1, tbY + tbH, 0.25, ink));
    function tbField(x, y, w, label, val, big) {
      o.push(text(x + 1.4, y + 2.4, 1.9, label, { fill: muted, ls: 0.2 }));
      o.push(text(x + 1.4, y + (big ? 6.6 : 6.1), big ? 3.6 : 2.75, String(val || ' '), { weight: big ? 'bold' : 'normal' }));
    }
    tbField(tbX, tbY, c1 - tbX, 'PROJECT', state.sheetProject || '—', true);
    tbField(c1, tbY, c2 - c1, 'DRAWING NO.', state.sheetDwg || '—');
    tbField(c2, tbY, tbX + tbW - c2, 'DATE', new Date().toISOString().slice(0, 10));
    tbField(tbX, tbY + 8, c1 - tbX, 'TITLE', state.sheetTitle || '—', true);
    tbField(c1, tbY + 8, c2 - c1, 'UNITS', model.units === 'mm' ? 'MILLIMETRES' : 'INCHES');
    tbField(c2, tbY + 8, tbX + tbW - c2, 'SHEET', '1 OF 1');
    tbField(tbX, tbY + 16, c3 - tbX, 'DRAWN BY', state.sheetBy || '—');
    tbField(c3, tbY + 16, c2 - c3, 'SCALE', 'AS SHOWN');
    tbField(c2, tbY + 16, tbX + tbW - c2, 'STATUS', 'FOR FABRICATION');
    tbField(tbX, tbY + 23, tbW * 0.56, 'METHOD', strips ? 'PLYWOOD CONTOUR STRIPS' : (state.bevel === 'none' ? 'POST MOSAIC — STRAIGHT' : state.bevel === 'pixel' ? 'POST MOSAIC — ROUNDED' : 'POST MOSAIC — BEVELLED'), false);
    tbField(c1, tbY + 23, tbX + tbW - c1, 'REV', 'A');
    o.push(text(Wp / 2, Hp - m - 1.2, 1.8, 'WALL MOSAIC STUDIO · ENGINEERING LAYOUT · GENERATED ' + new Date().toISOString().slice(0, 10), { anchor: 'middle', fill: muted, ls: 0.25 }));
    o.push('</svg>');
    return o.join('\n');
  }
  function interpZ(part, y) {
    var ys = part.ys, zs = part.zs;
    for (var i = 1; i < ys.length; i++) {
      if (y <= ys[i]) {
        var f = (y - ys[i - 1]) / Math.max(1e-9, ys[i] - ys[i - 1]);
        return zs[i - 1] + (zs[i] - zs[i - 1]) * Math.max(0, Math.min(1, f));
      }
    }
    return zs[zs.length - 1];
  }
  function partTone(model, z) {
    var f = Math.max(0, Math.min(1, (z - model.minLen) / Math.max(model.maxLen - model.minLen, 1e-9)));
    return PALETTE[Math.round((1 - f) * (PALETTE.length - 1))];
  }
  function buildSheetSvg(model) { return buildDraftingSvg(model); }

  // ------------------------------------------------------------------ strip DXF export & tiled 1:1 templates
  // Minimal DXF (AC1015, mm, layers OUTLINE / SHEET / LABELS) of the nested strip profiles.
  function dxfNum(v) { return (Math.round(v * 1000) / 1000).toString(); }
  function dxfPoly(layer, pts, closed) {
    var o = ['0', 'LWPOLYLINE', '8', layer, '90', String(pts.length), '70', closed ? '1' : '0', '43', '0'];
    pts.forEach(function (p) { o.push('10', dxfNum(p[0]), '20', dxfNum(p[1])); });
    return o;
  }
  function dxfText(layer, x, y, h, text) {
    return ['0', 'TEXT', '8', layer, '10', dxfNum(x), '20', dxfNum(y), '40', dxfNum(h), '1', text];
  }
  function buildDxfFiles(model) {
    if (model.mode !== 'strips') return [];
    var K = MM; // DXF in millimetres for CNC
    var SL = model.sheetLen * K, SW = model.sheetWid * K;
    var files = [];
    model.sheets.forEach(function (sh, si) {
      var e = [];
      // sheet boundary
      e = e.concat(dxfPoly('SHEET', [[0, 0], [SW, 0], [SW, SL], [0, SL]], true));
      e = e.concat(dxfText('LABELS', 10, SL - 18, 8, model.sheetProject + ' — ' + model.sheetTitle + ' — sheet ' + (si + 1) + '/' + model.sheets.length + ' — plywood ' + fmt(model.thickness * K, 1) + ' mm — parts ' + sh.parts.length));
      // frame ticks
      for (var tx = 0; tx <= SW + 1e-6; tx += 100) e = e.concat(dxfPoly('SHEET', [[tx, 0], [tx, 8]], false));
      for (var ty = 0; ty <= SL + 1e-6; ty += 100) e = e.concat(dxfPoly('SHEET', [[0, ty], [8, ty]], false));
      sh.parts.forEach(function (p) {
        var sy0 = p.sy || 0;
        var pts = [[p.sx * K, sy0 * K]];
        for (var k = 0; k < p.ys.length; k++) pts.push([(p.sx + p.zs[k]) * K, (sy0 + p.ys[k] - p.y0) * K]);
        pts.push([p.sx * K, (sy0 + p.len) * K]);
        e = e.concat(dxfPoly('OUTLINE', pts, true));
        var lx = (p.sx + p.maxD / 2) * K, ly = Math.min((sy0 + p.len) * K - 25, (sy0 + p.len * 0.5) * K);
        e = e.concat(dxfText('LABELS', lx - 18, ly, 9, p.id));
        e = e.concat(dxfText('LABELS', lx - 22, ly - 14, 6, 'L=' + fmt(p.len * K, 0) + ' D=' + fmt(p.minD * K, 0) + '-' + fmt(p.maxD * K, 0)));
      });
      var txt = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1015', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'].concat(e).concat(['0', 'ENDSEC', '0', 'EOF']).join('\r\n') + '\r\n';
      files.push({ name: 'wall-mosaic-strips-sheet-' + String(si + 1).padStart(2, '0') + '.dxf', text: txt, parts: sh.parts.length });
    });
    return files;
  }
  function downloadDxfs() {
    if (!requireModel()) return;
    var files;
    try { files = buildDxfFiles(lastGoodModel); } catch (e) { banner(e.message, 'err'); return; }
    if (!files.length) { banner('DXF export is for plywood strips: switch Construction to “Plywood contour strips”.', 'warn'); return; }
    banner('Downloading ' + files.length + ' DXF file' + (files.length > 1 ? 's' : '') + ' — one per plywood sheet (' + fmt(lastGoodModel.thickness * MM, 1) + ' mm parts, sheet ' + fmt(lastGoodModel.sheetLen * MM, 0) + ' × ' + fmt(lastGoodModel.sheetWid * MM, 0) + ' mm).', 'info');
    files.forEach(function (f, i) {
      setTimeout(function () { download(f.name, f.text, 'application/dxf'); }, i * 420);
    });
  }

  // Print-ready 1:1 tiled templates: strip profiles packed across page width, tiled down the
  // height on letter-landscape pages with alignment marks at every tile boundary.
  function buildTemplatesHtml(model) {
    if (model.mode !== 'strips') throw new Error('Templates are for plywood strips.');
    function inch(v) { return (Math.round(v * 1000) / 1000) + 'in'; }
    var PW = 10.5, PH = 7.2, gap = 0.2;
    // group parts into page-width columns
    var groups = [], cur = { parts: [], w: 0 };
    model.parts.forEach(function (p) {
      var need = p.maxD + gap;
      if (cur.parts.length && cur.w + need > PW) { groups.push(cur); cur = { parts: [], w: 0 }; }
      p.gx = cur.w; cur.parts.push(p); cur.w += need;
    });
    if (cur.parts.length) groups.push(cur);
    var pages = [];
    pages.push('<!doctype html><html><head><meta charset="utf-8"><title>Wall Mosaic Studio — 1:1 strip templates</title><style>' +
      '@page{size:letter landscape;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Helvetica,Arial,sans-serif;color:#111}' +
      '.page{width:11in;height:8.5in;position:relative;page-break-after:always;overflow:hidden;background:#fff}' +
      '.hdr{position:absolute;left:.25in;top:.14in;font-size:9pt;line-height:1.3}.hdr b{font-size:10pt}' +
      'svg{position:absolute;left:.25in;top:.62in}' +
      '</style></head><body>');
    var totalPages = 0;
    groups.forEach(function (g, gi) {
      var maxLen = 0;
      g.parts.forEach(function (p) { maxLen = Math.max(maxLen, p.len); });
      var nTiles = Math.max(1, Math.ceil(maxLen / PH - 1e-9));
      for (var t = 0; t < nTiles; t++) {
        totalPages++;
        var y0 = t * PH, y1 = y0 + PH;
        var ids = g.parts.map(function (p) { return p.id + ' (strip ' + p.strip + ')'; }).join(', ');
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + PW + 'in" height="' + PH + 'in" viewBox="0 0 ' + PW + ' ' + PH + '">';
        svg += '<defs><clipPath id="cp"><rect x="0" y="0" width="' + PW + '" height="' + PH + '"/></clipPath></defs>';
        var defs = '';
        g.parts.forEach(function (p, pi) {
          var cid = 'c' + gi + '_' + pi;
          svg += '<clipPath id="' + cid + '"><rect x="' + (p.gx - 0.12) + '" y="0" width="' + (p.maxD + 0.24) + '" height="' + PH + '"/></clipPath>';
          var pts = [[p.gx, -y0]];
          for (var k = 0; k < p.ys.length; k++) pts.push([p.gx + p.zs[k], (p.ys[k] - p.y0) - y0]);
          pts.push([p.gx, p.len - y0]);
          svg += '<g clip-path="url(#' + cid + ')"><polygon points="' + pts.map(function (q) { return q[0].toFixed(4) + ',' + q[1].toFixed(4); }).join(' ') + '" fill="#f3e7d0" stroke="#000" stroke-width="0.012"/></g>';
          // alignment ticks at top and bottom page edges for this part
          [0, PH].forEach(function (yy) {
            svg += '<line x1="' + (p.gx - 0.06) + '" y1="' + yy + '" x2="' + (p.gx + p.maxD + 0.06) + '" y2="' + yy + '" stroke="#000" stroke-width="0.008" stroke-dasharray="0.08 0.05"/>';
          });
          svg += '<text x="' + (p.gx + 0.02) + '" y="' + (PH - 0.08) + '" font-size="0.11" fill="#000">' + esc(p.id) + (t + 1 > 1 ? ' ▲ match above' : '') + (t + 1 < nTiles ? ' ▼ match below' : ' END') + '</text>';
        });
        // registration crosses + 6 inch scale bar
        [[0.12, 0.12], [PW - 0.12, 0.12], [0.12, PH - 0.12], [PW - 0.12, PH - 0.12]].forEach(function (c) {
          svg += '<path d="M' + (c[0] - 0.08) + ',' + c[1] + 'H' + (c[0] + 0.08) + 'M' + c[0] + ',' + (c[1] - 0.08) + 'V' + (c[1] + 0.08) + '" stroke="#000" stroke-width="0.01"/>';
        });
        svg += '<text x="' + (PW - 0.3) + '" y="' + (PH - 0.06) + '" font-size="0.11" text-anchor="end">1 in scale bar:</text>';
        for (var si = 0; si < 6; si++) svg += '<rect x="' + (PW - 1.25 + si * 0.25) + '" y="' + (PH - 0.14) + '" width="0.25" height="0.05" fill="' + (si % 2 ? '#fff' : '#000') + '" stroke="#000" stroke-width="0.008"/>';
        svg += '</svg>';
        pages.push('<div class="page"><div class="hdr"><b>WALL MOSAIC STUDIO — 1:1 STRIP PROFILE TEMPLATE</b> &nbsp; ' + esc(model.sheetProject) + ' · ' + esc(model.sheetTitle) + '<br>' +
          'Parts on this page: <b>' + esc(ids) + '</b> &nbsp; · &nbsp; tile ' + (t + 1) + ' of ' + nTiles + ' &nbsp; · &nbsp; covers length ' + fmt(y0, 2) + ' to ' + fmt(Math.min(y1, maxLen), 2) + ' ' + model.units + ' from the bottom of each part<br>' +
          'PRINT AT 100% / ACTUAL SIZE (no scaling) · ' + fmt(model.thickness, 3) + ' ' + model.units + ' plywood · cut on the solid black profile line · tile height ' + fmt(PH, 2) + ' ' + model.units + '</div>' + svg + '</div>');
      }
    });
    pages.push('</body></html>');
    return { html: pages.join('\n'), pages: totalPages };
  }
  function openTemplates() {
    if (!requireModel()) return;
    try {
      var out = buildTemplatesHtml(lastGoodModel);
      var url = URL.createObjectURL(new Blob([out.html], { type: 'text/html' }));
      var w = window.open(url, '_blank');
      if (!w) { banner('Allow pop-ups to open the printable templates.', 'warn'); return; }
      banner('Opened ' + out.pages + ' printable 1:1 template pages in a new tab — use the browser print dialog (100% scale, letter landscape).', 'info');
    } catch (e) { banner(e.message, 'err'); }
  }

  // ------------------------------------------------------------------ exports
  function download(name, blobOrText, mime) {
    var blob = (blobOrText instanceof Blob) ? blobOrText : new Blob([blobOrText], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 500);
  }
  function csvField(s) { s = String(s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function cutlistCSV(m) {
    if (m.mode === 'strips') {
      var rs = ['part,strip,sheet,length_in,length_mm,min_depth_in,min_depth_mm,max_depth_in,max_depth_mm,capped'];
      m.parts.forEach(function (p) {
        rs.push([p.id, p.strip, p.sheet, fmt(p.len, 4), fmt(p.len * MM, 3), fmt(p.minD, 4), fmt(p.minD * MM, 3), fmt(p.maxD, 4), fmt(p.maxD * MM, 3), p.capped ? 'yes' : 'no'].join(','));
      });
      return rs.join('\n') + '\n';
    }
    var rows = ['code,length_in,length_mm,qty,total_in,total_mm'];
    m.cutlist.forEach(function (r) { rows.push([r.code, fmt(r.len, 4), fmt(r.len * MM, 3), r.qty, fmt(r.total, 4), fmt(r.total * MM, 3)].join(',')); });
    return rows.join('\n') + '\n';
  }
  function stockCSV(m) {
    if (m.mode === 'strips') {
      var rs2 = ['sheet,part,strip,x_in,x_mm,y_in,y_mm,length_in,length_mm,max_depth_in,max_depth_mm,thickness_in,thickness_mm'];
      m.parts.forEach(function (p) {
        rs2.push([p.sheet, p.id, p.strip, fmt(p.sx, 4), fmt(p.sx * MM, 3), fmt(p.sy || 0, 4), fmt((p.sy || 0) * MM, 3), fmt(p.len, 4), fmt(p.len * MM, 3), fmt(p.maxD, 4), fmt(p.maxD * MM, 3), fmt(m.thickness, 4), fmt(m.thickness * MM, 3)].join(','));
      });
      return rs2.join('\n') + '\n';
    }
    var rows = ['board,cuts_in,cuts_mm,pieces,used_in,kerf_in,offcut_in,offcut_mm'];
    m.boards.forEach(function (b, i) {
      rows.push(['B' + String(i + 1).padStart(2, '0'), csvField(b.cuts.map(function (l) { return fmt(l, 4); }).join('+')), csvField(b.cuts.map(function (l) { return fmt(l * MM, 3); }).join('+')), b.cuts.length, fmt(b.used, 4), fmt(b.kerf, 4), fmt(b.offcut, 4), fmt(b.offcut * MM, 3)].join(','));
    });
    return rows.join('\n') + '\n';
  }
  function piecesCSV(m) {
    if (m.mode === 'strips') {
      var rs3 = ['id,strip,part,x_in,x_mm,length_in,length_mm,min_depth_in,min_depth_mm,max_depth_in,max_depth_mm,mean_depth_in,mean_depth_mm,notes'];
      m.parts.forEach(function (p, i) {
        rs3.push([p.id, p.strip, i + 1, fmt(p.x0, 4), fmt(p.x0 * MM, 3), fmt(p.len, 4), fmt(p.len * MM, 3), fmt(p.minD, 4), fmt(p.minD * MM, 3), fmt(p.maxD, 4), fmt(p.maxD * MM, 3), fmt(p.meanD, 4), fmt(p.meanD * MM, 3), p.capped ? 'depth capped near opening' : ''].join(','));
      });
      return rs3.join('\n') + '\n';
    }
    var rows = ['id,length_in,length_mm,level,col,row,x_in,y_in,bevel,capped'];
    m.pieces.forEach(function (p, i) {
      rows.push(['P' + String(i + 1).padStart(3, '0'), fmt(p.len, 4), fmt(p.len * MM, 3), p.level, p.c + 1, p.r + 1, fmt(p.x, 4), fmt(p.y, 4), csvField(PLAN_NAMES[p.plan] || p.plan), p.capped ? 'yes' : 'no'].join(','));
    });
    return rows.join('\n') + '\n';
  }

  // ------------------------------------------------------------------ stats & legend UI
  function updateStats(m) {
    var T = m.totals;
    var u = m.units;
    function len(inches, d) { return fmt(u === 'mm' ? inches * MM : inches, d == null ? 1 : d) + (u === 'mm' ? ' mm' : ' in'); }
    if (m.mode === 'strips') {
      var c2 = [
        ['Strips', T.strips], ['Parts', T.parts],
        ['Width × height', len(m.fieldW, 1) + ' × ' + len(m.fieldH, 1)],
        ['Plywood', len(m.thickness, 3)],
        ['Depth range', len(T.minPiece, 2) + ' – ' + len(T.maxPiece, 2)],
        ['Profile length', fmt(T.profileLenFt, 1) + ' ft'],
        ['Wood', fmt(T.boardFeet, 1) + ' bf'],
        ['Plywood sheets', T.sheets + ' × ' + len(m.sheetLen, 0) + '×' + len(m.sheetWid, 0)],
        ['Nesting use', fmt(T.sheetUtilPct, 1) + ' %']
      ];
      if ((m.spacing || 0) > 1e-9) c2.splice(3, 0, ['Space', len(m.spacing, 3)]);
      if (T.keptOut) c2.push(['Cut-out strips', T.keptOut]);
      if (T.capped) c2.push(['Depth-capped parts', T.capped]);
      $('stats').innerHTML = c2.map(function (c) { return '<span class="chip">' + esc(c[0]) + ' <b>' + esc(String(c[1])) + '</b></span>'; }).join('');
      var leg2 = '<span>depth:</span>';
      var vals = [0.98, 0.75, 0.5, 0.25, 0.02];
      vals.forEach(function (f) {
        var idx = Math.round((1 - f) * (RENDER_PALETTE.length - 1));
        var dep = m.minLen + (m.maxLen - m.minLen) * f;
        leg2 += '<span style="display:inline-flex;align-items:center;gap:3px"><i style="background:' + RENDER_PALETTE[idx] + '"></i>' + esc(len(dep, 2)) + '</span>';
      });
      $('toneLegend').innerHTML = leg2;
      return;
    }
    var chips = [
      ['Posts', T.pieces],
      ['Field', m.cols + ' × ' + m.rows],
      ['Cut lengths', T.uniqueLengths],
      ['Total cut', fmt(T.totalLen / 12, 1) + ' ft'],
      ['Wood', fmt(T.boardFeet, 1) + ' bf'],
      ['Boards', T.boards + ' × ' + len(m.stockLen, 0)],
      ['Waste', fmt(T.wastePct, 1) + ' %'],
      ['Coverage', fmt(T.coveragePct, 1) + ' %']
    ];
    if (T.capped) chips.push(['Short posts', T.capped]);
    if (T.beveled) chips.push(['Bevelled', T.beveled]);
    $('stats').innerHTML = chips.map(function (c) { return '<span class="chip">' + esc(c[0]) + ' <b>' + esc(String(c[1])) + '</b></span>'; }).join('');
    var leg = '<span>cut length:</span>';
    var uniq = m.cutlist.slice().sort(function (a, b) { return a.len - b.len; });
    uniq.forEach(function (r) {
      var col = m.pieces.find(function (p) { return Math.abs(p.len - r.len) < 1e-6; });
      leg += '<span style="display:inline-flex;align-items:center;gap:3px"><i style="background:' + (col ? col.renderColor : '#ccc') + '"></i>' + esc(len(r.len, 2)) + '</span>';
    });
    $('toneLegend').innerHTML = leg;
  }
  function banner(msg, cls) {
    var b = $('banner');
    if (!msg) { b.className = ''; b.style.display = 'none'; b.textContent = ''; return; }
    b.className = cls || 'warn';
    b.style.display = 'block';
    b.textContent = msg;
  }

  // ------------------------------------------------------------------ controls binding
  function fillSelects() {
    var lb = $('lumber'); lb.innerHTML = '';
    Object.keys(LUMBER_LABEL).forEach(function (k) { var op = document.createElement('option'); op.value = k; op.textContent = LUMBER_LABEL[k]; lb.appendChild(op); });
    var pb = $('pattern'); pb.innerHTML = '';
    PATTERNS.forEach(function (p) { var op = document.createElement('option'); op.value = p.id; op.textContent = p.title; pb.appendChild(op); });
    var pb2 = $('plywood'); pb2.innerHTML = '';
    Object.keys(PLY).forEach(function (k) { var op = document.createElement('option'); op.value = k; op.textContent = PLY[k]; pb2.appendChild(op); });
    var sb = $('stockPreset'); sb.innerHTML = '';
    Object.keys(STOCK).forEach(function (k) { var op = document.createElement('option'); op.value = k; op.textContent = STOCK[k]; sb.appendChild(op); });
  }

  // ------------------------------------------------------------------ pattern editor panel
  var editorOpen = false;
  var pePreviewRaf = 0;

  function layerTypeInfo(type) { return LAYER_TYPES[type] || LAYER_TYPES.waves; }

  function updatePatternSummary() {
    var btn = $('btn-open-editor');
    if (btn) btn.textContent = state.pattern === 'layers' ? 'Edit pattern…' : 'Open pattern editor…';
    var sum = $('patternSummary');
    if (!sum) return;
    if (state.pattern !== 'layers') { sum.textContent = ''; return; }
    var layers = ensurePatternLayers(state);
    var active = layers.filter(function (l) { return l.enabled; }).length;
    var p = LAYER_PRESETS[state.layerPreset];
    sum.textContent = (p ? p.title : 'Custom layers') + ' · ' + active + ' active layer' + (active === 1 ? '' : 's');
  }

  function updateEditorPresetButtons() {
    var box = $('pePresets'); if (!box) return;
    Array.prototype.forEach.call(box.children, function (b) {
      b.classList.toggle('active', b.getAttribute('data-preset') === state.layerPreset);
    });
  }

  function updateEditorLabels() {
    var layers = ensurePatternLayers(state);
    var active = layers.filter(function (l) { return l.enabled; }).length;
    var p = LAYER_PRESETS[state.layerPreset];
    var lab = $('pePresetLabel');
    if (lab) lab.textContent = (p ? p.title : 'Custom layered pattern') + ' · ' + active + ' of ' + layers.length + ' active';
    updatePatternSummary();
  }

  function updatePieceStyleUI() {
    var piece = $('pePiece');
    if (!piece) return;
    var blocks = state.construct !== 'strips';
    piece.hidden = false;
    var pbs = $('peBevel');
    if (pbs) { pbs.value = state.bevel; pbs.disabled = !blocks; }
    var pl = pbs ? pbs.closest('label') : null;
    if (pl) pl.style.display = blocks ? '' : 'none';
    var hint = $('pePieceHint');
    if (!hint) return;
    var foldHint = 'Folded facets turn each post end into triangular planes: alternating diagonal ridges, peaks and shallow bowls — the folded-wood modular look. “Shallow folded blocks” sets a low 3/4–3 in depth range.';
    hint.textContent = !blocks
      ? 'Per-piece folded end faces belong to wooden blocks. “Shallow folded blocks” switches to Blocks with folded facets and a low 3/4–3 in depth range.'
      : (state.bevel === 'fold' ? foldHint : ($('bevelHint') ? $('bevelHint').textContent : ''));
  }

  function applyOrigamiStyle() {
    state.construct = 'blocks';
    state.bevel = 'fold';
    state.bevelAngle = 45;
    state.bevelWidth = 0.5;
    state.minLen = Math.round(fromIn(0.75) * 1e4) / 1e4;
    state.maxLen = Math.round(fromIn(3) * 1e4) / 1e4;
    state.steps = 5;
    state.pattern = 'layers';
    state.patternLayers = presetLayerList('origami');
    state.layerPreset = 'origami';
    renderControls();
    setTimeout(function () { if (lastGoodModel) fitView(); }, 80);
    scheduleUpdate();
  }

  function initPatternEditorUI() {
    var pb = $('pePresets');
    if (!pb) return;
    pb.innerHTML = '';
    Object.keys(LAYER_PRESETS).forEach(function (id) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'small'; b.textContent = LAYER_PRESETS[id].title;
      b.setAttribute('data-preset', id);
      b.title = id === 'origami'
        ? 'Switch to Blocks with folded origami facets and a shallow 0.75–3 in equivalent depth range'
        : 'Load the ' + LAYER_PRESETS[id].title + ' layer preset';
      b.addEventListener('click', function () {
        // Origami Blocks is a combined layer + per-piece style preset.
        if (id === 'origami') applyOrigamiStyle();
        else applyLayerPreset(id);
      });
      pb.appendChild(b);
    });
    var bs = $('bevel'), pbs = $('peBevel');
    if (bs && pbs) {
      pbs.innerHTML = bs.innerHTML;
      pbs.addEventListener('change', function () {
        state.bevel = pbs.value;
        if (bs) bs.value = state.bevel;
        setVisible();
        scheduleUpdate();
      });
    }
    $('pe-close').addEventListener('click', closePatternEditor);
    $('pe-add').addEventListener('click', addPatternLayer);
    $('pe-randomize').addEventListener('click', randomizePatternLayers);
    $('btn-open-editor').addEventListener('click', openPatternEditor);
    $('pe-origami').addEventListener('click', applyOrigamiStyle);
  }

  function openPatternEditor() {
    ensurePatternLayers(state);
    state.pattern = 'layers';
    editorOpen = true;
    $('patternEditorScreen').hidden = false;
    var aside = document.querySelector('aside');
    if (aside) aside.classList.add('editing');
    renderControls();
    scheduleUpdate();
  }

  function closePatternEditor() {
    editorOpen = false;
    $('patternEditorScreen').hidden = true;
    var aside = document.querySelector('aside');
    if (aside) aside.classList.remove('editing');
    renderControls();
    scheduleUpdate();
  }

  function applyLayerPreset(id) {
    if (!LAYER_PRESETS[id]) return;
    state.patternLayers = presetLayerList(id);
    state.layerPreset = id;
    if (editorOpen) renderPatternEditor();
    else updatePatternSummary();
    scheduleUpdate();
  }

  function markEditorCustom() {
    state.layerPreset = 'custom';
    updateEditorPresetButtons();
    updateEditorLabels();
    requestEditorPreview();
    scheduleUpdate();
  }

  function addPatternLayer() {
    var layers = ensurePatternLayers(state);
    layers.push(normalizeLayer({ type: 'waves', amount: 0.45, blend: 'add', repeat: 3, angle: 90, sharpness: 0.3, flow: 0.35, phase: 0.1 }));
    state.layerPreset = 'custom';
    renderPatternEditor();
    scheduleUpdate();
  }

  function randomizePatternLayers() {
    state.seed = Math.floor(Math.random() * 900000 + 1);
    if ($('seed')) $('seed').value = state.seed;
    ensurePatternLayers(state).forEach(function (L) {
      L.phase = Math.round(Math.random() * 100) / 100;
    });
    state.layerPreset = 'custom';
    renderPatternEditor();
    scheduleUpdate();
  }

  function requestEditorPreview() {
    if (!editorOpen || pePreviewRaf) return;
    pePreviewRaf = requestAnimationFrame(function () {
      pePreviewRaf = 0;
      drawEditorPreview();
    });
  }

  function drawEditorPreview() {
    if (!editorOpen) return;
    var canvas = $('pePreview');
    if (!canvas) return;
    var W = Math.max(0.1, state.wallW || 1), H = Math.max(0.1, state.wallH || 1);
    canvas.style.aspectRatio = String(W) + ' / ' + String(H);
    var cssW = canvas.clientWidth || 340;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pw = Math.max(120, Math.min(440, Math.round(cssW * dpr)));
    var ph = Math.max(50, Math.min(520, Math.round(pw * H / W)));
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var unit = makeLayerUnitField(state);
    var vals = new Float32Array(pw * ph);
    var minT = 1, maxT = 0;
    for (var py = 0; py < ph; py++) {
      var v = 1 - (py + 0.5) / ph;
      for (var px = 0; px < pw; px++) {
        var t = clamp01(unit((px + 0.5) / pw, v));
        vals[py * pw + px] = t;
        if (t < minT) minT = t;
        if (t > maxT) maxT = t;
      }
    }
    var img = ctx.createImageData(pw, ph);
    var data = img.data;
    var pal = PREVIEW_RGB, nPal = pal.length - 1;
    for (var yy = 0; yy < ph; yy++) {
      for (var xx = 0; xx < pw; xx++) {
        var idx = yy * pw + xx;
        var t2 = vals[idx];
        var pos = (1 - t2) * nPal;
        var i0 = Math.floor(pos);
        if (i0 < 0) i0 = 0; else if (i0 > nPal - 1) i0 = nPal - 1;
        var i1 = i0 + 1;
        var f = pos - i0;
        var r = pal[i0][0] + (pal[i1][0] - pal[i0][0]) * f;
        var g = pal[i0][1] + (pal[i1][1] - pal[i0][1]) * f;
        var b = pal[i0][2] + (pal[i1][2] - pal[i0][2]) * f;
        // faint contour lines every 10% of the depth range help read the shape
        var band = Math.floor(t2 * 10);
        if ((xx + 1 < pw && Math.floor(vals[idx + 1] * 10) !== band) ||
            (yy + 1 < ph && Math.floor(vals[idx + pw] * 10) !== band)) {
          r *= 0.86; g *= 0.86; b *= 0.86;
        }
        var o = idx * 4;
        data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    var stats = $('peStats');
    if (stats) {
      stats.textContent = (maxT - minT < 0.005)
        ? 'flat (' + Math.round(minT * 100) + '%)'
        : 'relief range ' + Math.round(minT * 100) + '–' + Math.round(maxT * 100) + '%';
    }
  }

  function buildLayerCards() {
    var box = $('peLayers');
    if (!box) return;
    box.innerHTML = '';
    var layers = ensurePatternLayers(state);
    layers.forEach(function (L, idx) {
      var info = layerTypeInfo(L.type);
      var card = document.createElement('div');
      card.className = 'pe-layer' + (L.enabled ? '' : ' disabled');
      var head = document.createElement('div');
      head.className = 'pe-lhead';
      var num = document.createElement('span');
      num.className = 'pe-num'; num.textContent = String(idx + 1);
      head.appendChild(num);
      var typeSel = document.createElement('select');
      typeSel.className = 'pe-type'; typeSel.title = 'Layer type';
      LAYER_TYPE_ORDER.forEach(function (t) {
        var op = document.createElement('option'); op.value = t; op.textContent = LAYER_TYPES[t].title; typeSel.appendChild(op);
      });
      typeSel.value = L.type;
      typeSel.addEventListener('change', function () {
        var d = layerDefaults(typeSel.value);
        L.type = typeSel.value;
        L.blend = d.blend; L.repeat = d.repeat; L.angle = d.angle;
        L.sharpness = d.sharpness; L.flow = d.flow;
        // keep weight, phase and enabled state
        state.layerPreset = 'custom';
        renderPatternEditor();
        scheduleUpdate();
      });
      head.appendChild(typeSel);
      var on = document.createElement('button');
      on.type = 'button'; on.className = 'small pe-on' + (L.enabled ? '' : ' off');
      on.textContent = L.enabled ? 'On' : 'Off'; on.title = 'Mute or enable this layer';
      on.addEventListener('click', function () {
        L.enabled = !L.enabled;
        card.classList.toggle('disabled', !L.enabled);
        on.textContent = L.enabled ? 'On' : 'Off';
        on.classList.toggle('off', !L.enabled);
        markEditorCustom();
      });
      head.appendChild(on);
      function iconBtn(label, title, disabled, handler) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'small'; b.textContent = label; b.title = title;
        b.disabled = !!disabled;
        if (!disabled) b.addEventListener('click', handler);
        head.appendChild(b);
      }
      iconBtn('↑', 'Move layer up', idx === 0, function () {
        var arr = state.patternLayers, t = arr[idx - 1]; arr[idx - 1] = arr[idx]; arr[idx] = t;
        state.layerPreset = 'custom'; renderPatternEditor(); scheduleUpdate();
      });
      iconBtn('↓', 'Move layer down', idx === layers.length - 1, function () {
        var arr = state.patternLayers, t = arr[idx + 1]; arr[idx + 1] = arr[idx]; arr[idx] = t;
        state.layerPreset = 'custom'; renderPatternEditor(); scheduleUpdate();
      });
      iconBtn('⧉', 'Duplicate layer', false, function () {
        var copy = normalizeLayer(JSON.parse(JSON.stringify(L)));
        copy.phase = (copy.phase + 0.13) % 1;
        state.patternLayers.splice(idx + 1, 0, copy);
        state.layerPreset = 'custom'; renderPatternEditor(); scheduleUpdate();
      });
      iconBtn('✕', layers.length <= 1 ? 'Keep at least one layer' : 'Remove layer', layers.length <= 1, function () {
        state.patternLayers.splice(idx, 1);
        state.layerPreset = 'custom'; renderPatternEditor(); scheduleUpdate();
      });
      card.appendChild(head);
      var grid = document.createElement('div');
      grid.className = 'pe-grid';
      function pct(v) { return Math.round(v * 100) + '%'; }
      function dec2(v) { return fmt(v, 2); }
      function deg(v) { return Math.round(v) + '°'; }
      function addRange(labelText, key, min, max, step, fmtFn) {
        if (info.uses[key] === false) return;
        var wrap = document.createElement('label');
        var top = document.createElement('span');
        top.className = 'pe-lab';
        var lab = document.createElement('span'); lab.textContent = labelText;
        var val = document.createElement('span'); val.className = 'pe-val'; val.textContent = fmtFn(L[key]);
        top.appendChild(lab); top.appendChild(val); wrap.appendChild(top);
        var inp = document.createElement('input');
        inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = L[key];
        inp.title = labelText + ' — drag to adjust';
        inp.addEventListener('input', function () {
          var v = parseFloat(inp.value);
          if (!isFinite(v)) return;
          L[key] = v; val.textContent = fmtFn(v);
          markEditorCustom();
        });
        wrap.appendChild(inp); grid.appendChild(wrap);
      }
      addRange('Weight', 'amount', 0, 1, 0.01, pct);
      // blend mode
      var blendWrap = document.createElement('label');
      var blendTop = document.createElement('span'); blendTop.className = 'pe-lab'; blendTop.textContent = 'Blend';
      blendWrap.appendChild(blendTop);
      var blendSel = document.createElement('select');
      blendSel.title = 'Mix = fade toward this layer · Add = add relief · Max = keep higher · Ridged = crease and keep higher · Multiply = carve';
      Object.keys(LAYER_BLENDS).forEach(function (k) {
        var op = document.createElement('option'); op.value = k; op.textContent = LAYER_BLENDS[k]; blendSel.appendChild(op);
      });
      blendSel.value = L.blend;
      blendSel.addEventListener('change', function () { L.blend = blendSel.value; markEditorCustom(); });
      blendWrap.appendChild(blendSel); grid.appendChild(blendWrap);
      addRange('Repeat', 'repeat', 0.25, 24, 0.05, dec2);
      addRange('Angle', 'angle', -180, 180, 1, deg);
      addRange('Sharpness', 'sharpness', 0, 1, 0.01, pct);
      addRange('Flow', 'flow', 0, 1, 0.01, pct);
      if (L.type !== 'gradient') addRange('Phase', 'phase', 0, 1, 0.01, pct);
      card.appendChild(grid);
      var desc = document.createElement('p');
      desc.className = 'pe-desc'; desc.textContent = info.desc;
      card.appendChild(desc);
      box.appendChild(card);
    });
  }

  function renderPatternEditor() {
    if (!editorOpen) return;
    ensurePatternLayers(state);
    updateEditorPresetButtons();
    updateEditorLabels();
    updatePieceStyleUI();
    buildLayerCards();
    requestEditorPreview();
  }

  function setVisible() {
    var strips = state.construct === 'strips';
    var pat = PATTERN_NAMES[state.pattern] || {};
    $('waveParams').style.display = pat.cycles ? 'grid' : 'none';
    $('angleWrap').style.display = pat.angle ? 'block' : 'none';
    $('customWrap').style.display = state.pattern === 'custom' ? 'block' : 'none';
    $('blockLumber').style.display = strips ? 'none' : 'block';
    $('stripLumber').style.display = strips ? 'block' : 'none';
    $('blockStock').style.display = strips ? 'none' : 'grid';
    $('stripStock').style.display = strips ? 'grid' : 'none';
    $('bevelSection').style.display = strips ? 'none' : 'block';
    $('btn-dxf').style.display = strips ? '' : 'none';
    $('btn-tpl').style.display = strips ? '' : 'none';
    $('minLenLabel').textContent = strips ? 'Profile min depth' : 'Shortest cut';
    $('stepsLabel').textContent = strips ? 'Depth levels (grid patterns)' : 'Cut lengths (levels)';
    $('maxLenLabel').textContent = strips ? 'Profile max depth' : 'Longest cut';
    var custom = state.lumber === 'custom';
    $('customLumber').style.display = (!strips && custom) ? 'grid' : 'none';
    $('plyThk').closest('.row').style.display = (strips && state.plywood === 'custom') ? 'grid' : 'none';
    if (strips) {
      $('lumberNote').textContent = 'Plywood contour strips: strips are full wall height (' + fmt(state.wallH, 2) + ' ' + state.units + ') and ' + fmt(state.plyThk, 2) + ' ' + state.units + ' thick, standing side by side' + ((state.stripGap || 0) > 0 ? ' with ' + fmt(state.stripGap, 2) + ' ' + state.units + ' space between them (light or wall face shows through)' : '') + '. Each strip\'s front edge is cut to the smooth contour profile, so the pattern is a continuous 3D surface. DXF files contain all rib profiles nested on as many ' + fmt(state.sheetLen, 0) + ' × ' + fmt(state.sheetWid, 0) + ' ' + state.units + ' plywood sheets as required for CNC.';
    } else {
      $('lumberNote').textContent = custom ? 'Custom end-face size: width across the wall, height up the wall.' : 'Actual (surfaced) dimensions of ' + state.lumber + ' — a nominal ' + state.lumber.replace('x', '×') + ' is not 4×4. Tick “Rotate end face” to stand the board the other way.';
    }
    $('stockNote').textContent = strips ? 'Sheet size drives automatic nesting: ribs are packed side by side across the sheet and shorter parts stack end-to-end, using as many sheets as needed. Kerf / part gap separates profiles in both directions; one DXF file per sheet and a nesting layout on the drafting sheet.' : 'Stock board length & saw kerf drive the cut list and stock plan.';
    var bch = state.bevel === 'roof' || state.bevel === 'picture' || state.bevel === 'pixel' || state.bevel === 'complex';
    $('bwWrap').style.display = bch ? 'block' : 'none';
    $('bevelAngle').disabled = state.bevel === 'none';
    var hints = {
      pixel: 'Rounded pixels (the _/¯¯\\_ look): every post keeps a flat top at its cut length and is chamfered on all four sides by the bevel width — each block is a soft-edged pixel. A small width (0.4–0.6 in) gives flat-topped blocks with rounded edges and a smooth stepped silhouette; a larger width (1–1.5 in) pillows each pixel into a dome. More cut lengths = finer curve.',
      none: 'Straight block version: flat square ends at each block\'s cut length, no bevels at all. The relief is the stepping of the block depths (the pixelated heightfield).',
      complex: 'Complex multi-bevels: each post gets its own seeded mix of full mitre slopes (four directions), pitched roofs (both ridge directions), pyramids and four-sided chamfer frames — the varied block-orientation look of the reference photo. Uses the bevel width for the chamfer frames and the mitre angle for all slopes.',
      facet: 'Aligned wedges: every wedge points uphill on the pattern (high edge toward the crest, low edge downhill). Smooth continuous waves, but each block is a single wedge.',
      slope: 'Every post is one full mitre plane aimed up the pattern slope, so the facets follow the waves. Short posts take a shallower angle.',
      fold: 'Folded facets: each post end is cut as two or four triangular planes — alternating diagonal tent ridges, plus occasional pyramids and shallow folded bowls. The folded-wood modular look; great on shallow blocks.',
      roof: 'Small chamfer of the bevel width on the two long edges of each end face.',
      picture: 'Small chamfer of the bevel width on all four edges of each end face.'
    };
    $('bevelHint').textContent = hints[state.bevel] || '';
    updatePieceStyleUI();
    updatePatternSummary();
  }
  function renderControls() {
    $('construct').value = state.construct;
    $('units').value = state.units; $('align').value = state.align;
    $('wallW').value = state.wallW; $('wallH').value = state.wallH;
    $('lumber').value = state.lumber; $('swapFace').checked = !!state.swapFace;
    $('postW').value = state.postW; $('postH').value = state.postH;
    $('gap').value = state.gap;
    $('plywood').value = state.plywood; $('plyThk').value = state.plyThk; $('stripGap').value = state.stripGap || 0;
    $('sheetLen').value = state.sheetLen; $('sheetWid').value = state.sheetWid;
    $('kerf2').value = state.kerf; $('finish2').value = state.finish;
    $('pattern').value = state.pattern; $('seed').value = state.seed;
    $('minLen').value = state.minLen; $('maxLen').value = state.maxLen; $('steps').value = state.steps;
    $('cycles').value = state.cycles; $('waveAngle').value = state.waveAngle; $('customJson').value = state.customJson;
    $('bevel').value = state.bevel; $('bevelAngle').value = state.bevelAngle; $('bevelWidth').value = state.bevelWidth;
    $('stockPreset').value = state.stockPreset; $('stockLen').value = state.stockLen; $('kerf').value = state.kerf; $('finish').value = state.finish;
    $('sheetProject').value = state.sheetProject; $('sheetTitle').value = state.sheetTitle; $('sheetDwg').value = state.sheetDwg;
    $('sheetBy').value = state.sheetBy; $('paper').value = state.paper; $('sheetFill').value = state.sheetFill;
    $('viewElev').checked = !!state.viewElev; $('viewPlan').checked = !!state.viewPlan;
    $('viewSection').checked = !!state.viewSection; $('viewSchedule').checked = !!state.viewSchedule;
    setVisible();
    if (editorOpen) renderPatternEditor();
  }

  function applyLumberPreset() {
    if (state.lumber === 'custom') return;
    var dims = LUMBER[state.lumber];
    if (!dims) return;
    var w = Math.round(fromIn(dims[0]) * 1e4) / 1e4, h = Math.round(fromIn(dims[1]) * 1e4) / 1e4;
    if (state.swapFace) { state.postW = h; state.postH = w; } else { state.postW = w; state.postH = h; }
  }

  var openingNodes = [];
  var selectedOpening = -1;
  var dragState = null;
  var dragRaf = 0;

  function selectOpening(i) {
    if (selectedOpening === i) return;
    selectedOpening = i;
    var cards = document.querySelectorAll('.ocard');
    for (var k = 0; k < cards.length; k++) cards[k].classList.toggle('selected', k === i);
    if (lastGoodModel) rebuildScene(lastGoodModel);
  }

  function renderOpenings() {
    var box = $('openingsList');
    box.innerHTML = '';
    openingNodes = [];
    if (!state.openings.length) {
      var empty = document.createElement('p');
      empty.className = 'hint';
      empty.textContent = 'No openings yet — add an outlet, switch, air con, window or door with the buttons above.';
      box.appendChild(empty);
    }
    state.openings.forEach(function (o, i) {
      var card = document.createElement('div');
      card.className = 'ocard' + (i === selectedOpening ? ' selected' : '');
      var top = document.createElement('div');
      top.className = 'otop';
      var name = document.createElement('input');
      name.type = 'text'; name.className = 'oname'; name.value = o.name || ''; name.title = 'Name';
      name.addEventListener('input', function () { o.name = name.value; scheduleUpdate(); });
      var sel = document.createElement('select');
      sel.className = 'otype'; sel.title = 'Opening type';
      ['outlet', 'switch', 'ac', 'window', 'door', 'custom'].forEach(function (t) { var op = document.createElement('option'); op.value = t; op.textContent = openTypeLabel(t); sel.appendChild(op); });
      sel.value = o.type || 'custom';
      sel.addEventListener('change', function () { o.type = sel.value; scheduleUpdate(); });
      var del = document.createElement('button');
      del.className = 'small danger'; del.textContent = '✕'; del.title = 'Remove this opening';
      del.addEventListener('click', function () {
        state.openings.splice(i, 1);
        if (selectedOpening === i) selectedOpening = -1;
        else if (selectedOpening > i) selectedOpening--;
        renderOpenings(); scheduleUpdate();
      });
      top.appendChild(name); top.appendChild(sel); top.appendChild(del);
      card.appendChild(top);
      var grid = document.createElement('div');
      grid.className = 'ogrid';
      var nodes = { name: name, type: sel };
      var fields = [['x', 'X'], ['y', 'Y'], ['w', 'W'], ['h', 'H'], ['clearance', 'Clearance'], ['cap', 'Max cut']];
      fields.forEach(function (f) {
        var lab = document.createElement('label');
        lab.textContent = f[1];
        var inp = document.createElement('input');
        inp.type = 'number'; inp.step = 'any';
        inp.value = (o[f[0]] === null || o[f[0]] === undefined) ? '' : o[f[0]];
        if (f[0] === 'cap') { inp.placeholder = 'full'; inp.title = 'Longest post allowed in the clearance band; empty = full-length posts'; }
        if (f[0] === 'clearance') inp.title = 'Band around the opening where posts are cut shorter';
        inp.addEventListener('input', function () {
          var raw = inp.value.trim();
          if (raw === '') {
            if (f[0] === 'cap') o.cap = null;
            else if (f[0] === 'clearance') o.clearance = 0;
            else o[f[0]] = 0;
          } else {
            var v = parseFloat(raw);
            if (isFinite(v)) o[f[0]] = v;
          }
          scheduleUpdate();
        });
        lab.appendChild(inp);
        grid.appendChild(lab);
        nodes[f[0]] = inp;
      });
      card.appendChild(grid);
      card.addEventListener('pointerdown', function (ev) {
        var tag = ev.target && ev.target.tagName;
        if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'BUTTON') selectOpening(i);
      });
      card.addEventListener('focusin', function () { selectOpening(i); });
      openingNodes.push(nodes);
      box.appendChild(card);
    });
  }

  var updateTimer = null;
  function scheduleUpdate() {
    if (dragState) {
      if (!dragRaf) dragRaf = requestAnimationFrame(function () { dragRaf = 0; updateAll(); });
      return;
    }
    if (updateTimer) clearTimeout(updateTimer);
    updateTimer = setTimeout(updateAll, 45);
  }

  function updateAll() {
    setVisible();
    var model;
    try {
      model = buildModel(state);
    } catch (e) {
      banner(e.message || String(e), 'err');
      return;
    }
    lastGoodModel = model;
    lastGrid = model.grid;
    updateStats(model);
    try { rebuildScene(model); } catch (e) { banner('3D render error: ' + e.message, 'err'); return; }
    if (model.warn) banner(model.warn, 'warn'); else banner('', '');
    // remember cell grid for filling custom later (blocks mode only)
    if (model.mode === 'blocks' && state.pattern !== 'custom' && model.grid) {
      lastGrid = { cols: model.cols, rows: model.rows, cells: model.grid.cells.slice(), steps: model.steps };
    }
  }

  function bindInputs() {
    function num(id, key, after) {
      var el = $(id);
      el.addEventListener('input', function () {
        var v = parseFloat(el.value);
        if (!isFinite(v)) return;
        state[key] = Math.round(v * 1e4) / 1e4;
        if (after) after();
        scheduleUpdate();
      });
    }
    $('units').addEventListener('change', function () {
      var old = state.units, nu = $('units').value;
      if (old === nu) return;
      var k = nu === 'mm' ? MM : 1 / MM;
      ['wallW', 'wallH', 'postW', 'postH', 'gap', 'minLen', 'maxLen', 'bevelWidth', 'stockLen', 'kerf', 'plyThk', 'stripGap', 'sheetLen', 'sheetWid'].forEach(function (f) { state[f] = Math.round((state[f] || 0) * k * 1e4) / 1e4; });
      state.openings.forEach(function (o) {
        ['x', 'y', 'w', 'h'].forEach(function (f) { o[f] = Math.round((o[f] || 0) * k * 1e4) / 1e4; });
        if (o.clearance !== null && o.clearance !== undefined) o.clearance = Math.round(o.clearance * k * 1e4) / 1e4;
        if (o.cap !== null && o.cap !== undefined) o.cap = Math.round(o.cap * k * 1e4) / 1e4;
      });
      state.units = nu;
      if (state.stockPreset !== 'custom') {
        // preset keys are inch lengths; keep the same stock but the field shows converted value
      }
      renderControls(); renderOpenings(); scheduleUpdate();
    });
    num('wallW', 'wallW'); num('wallH', 'wallH'); num('gap', 'gap');
    num('postW', 'postW'); num('postH', 'postH');
    num('minLen', 'minLen'); num('maxLen', 'maxLen'); num('steps', 'steps'); num('seed', 'seed');
    num('cycles', 'cycles'); num('waveAngle', 'waveAngle');
    num('bevelAngle', 'bevelAngle'); num('bevelWidth', 'bevelWidth');
    num('stockLen', 'stockLen', function () { state.stockPreset = 'custom'; });
    num('kerf', 'kerf');
    $('align').addEventListener('change', function () { state.align = $('align').value; scheduleUpdate(); });
    $('lumber').addEventListener('change', function () { state.lumber = $('lumber').value; applyLumberPreset(); renderControls(); scheduleUpdate(); });
    $('swapFace').addEventListener('change', function () {
      state.swapFace = $('swapFace').checked;
      if (state.lumber === 'custom') { var t = state.postW; state.postW = state.postH; state.postH = t; }
      else applyLumberPreset();
      renderControls(); scheduleUpdate();
    });
    $('construct').addEventListener('change', function () {
      state.construct = $('construct').value;
      renderControls(); renderOpenings(); scheduleUpdate();
      setTimeout(function () { if (lastGoodModel) fitView(); }, 80);
    });
    $('plywood').addEventListener('change', function () {
      state.plywood = $('plywood').value;
      if (state.plywood !== 'custom') { state.plyThk = Math.round(fromIn(parseFloat(state.plywood)) * 1e4) / 1e4; $('plyThk').value = state.plyThk; }
      setVisible(); scheduleUpdate();
    });
    num('plyThk', 'plyThk', function () { state.plywood = 'custom'; $('plywood').value = 'custom'; setVisible(); });
    num('stripGap', 'stripGap', function () { setVisible(); });
    num('sheetLen', 'sheetLen'); num('sheetWid', 'sheetWid');
    $('kerf2').addEventListener('input', function () { var v = parseFloat($('kerf2').value); if (isFinite(v) && v >= 0) { state.kerf = v; $('kerf').value = v; scheduleUpdate(); } });
    $('finish2').addEventListener('change', function () { state.finish = $('finish2').value; $('finish').value = state.finish; scheduleUpdate(); });
    function bindText(id, key) { $(id).addEventListener('input', function () { state[key] = $(id).value; }); }
    bindText('sheetProject', 'sheetProject'); bindText('sheetTitle', 'sheetTitle');
    bindText('sheetDwg', 'sheetDwg'); bindText('sheetBy', 'sheetBy');
    $('paper').addEventListener('change', function () { state.paper = $('paper').value; });
    $('sheetFill').addEventListener('change', function () { state.sheetFill = $('sheetFill').value; });
    [['viewElev', 'viewElev'], ['viewPlan', 'viewPlan'], ['viewSection', 'viewSection'], ['viewSchedule', 'viewSchedule']].forEach(function (p) {
      $(p[0]).addEventListener('change', function () { state[p[1]] = $(p[0]).checked; });
    });
    $('pattern').addEventListener('change', function () {
      state.pattern = $('pattern').value;
      if (state.pattern === 'custom' && !state.customJson.trim()) {
        if (lastGrid) state.customJson = JSON.stringify({ cols: lastGrid.cols, rows: lastGrid.rows, cells: lastGrid.cells });
        else applyFillCustom(true);
      }
      if (state.pattern === 'layers') {
        ensurePatternLayers(state);
        openPatternEditor();
        return;
      }
      renderControls(); scheduleUpdate();
    });
    $('customJson').addEventListener('input', function () { state.customJson = $('customJson').value; scheduleUpdate(); });
    $('bevel').addEventListener('change', function () { state.bevel = $('bevel').value; setVisible(); scheduleUpdate(); });
    $('finish').addEventListener('change', function () { state.finish = $('finish').value; $('finish2').value = state.finish; scheduleUpdate(); });
    $('stockPreset').addEventListener('change', function () {
      state.stockPreset = $('stockPreset').value;
      if (state.stockPreset !== 'custom') { state.stockLen = Math.round(fromIn(parseFloat(state.stockPreset)) * 1e4) / 1e4; $('stockLen').value = state.stockLen; }
      scheduleUpdate();
    });
    $('btn-rand-seed').addEventListener('click', function () { state.seed = Math.floor(Math.random() * 900000 + 1); $('seed').value = state.seed; scheduleUpdate(); });
    $('btn-fill-custom').addEventListener('click', function () { applyFillCustom(true); });
    document.querySelectorAll('[data-add]').forEach(function (b) {
      b.addEventListener('click', function () {
        var type = b.getAttribute('data-add');
        var d = openingDefaults(type);
        var w = state.wallW, h = state.wallH;
        // openingDefaults() is in inches; convert to the dialog's current unit
        var dw = fromIn(d.w), dh = fromIn(d.h);
        var o = { name: d.name, type: type, w: dw, h: dh, clearance: fromIn(d.clearance), cap: (d.cap == null ? null : fromIn(d.cap)), x: 0, y: 0 };
        if (type === 'outlet') { o.x = w * 0.35; o.y = h * 0.12; }
        else if (type === 'switch') { o.x = w * 0.18; o.y = h * 0.45; }
        else if (type === 'ac') { o.x = Math.max(0, w - dw - fromIn(6)); o.y = Math.max(0, h - dh - fromIn(8)); }
        else if (type === 'window') { o.x = Math.max(0, w - dw - fromIn(8)); o.y = Math.max(0, h * 0.35); }
        else if (type === 'door') { o.x = fromIn(6); o.y = 0; }
        else { o.x = w * 0.3; o.y = h * 0.3; }
        state.openings.push(o);
        selectedOpening = state.openings.length - 1;
        renderOpenings(); scheduleUpdate();
      });
    });
  }

  function applyFillCustom(fillBox) {
    var g = lastGrid;
    if (!g) { banner('No generated pattern yet to copy.', 'warn'); return; }
    state.customJson = JSON.stringify({ cols: g.cols, rows: g.rows, cells: g.cells });
    if (fillBox) $('customJson').value = state.customJson;
    if (state.pattern === 'custom') scheduleUpdate();
  }

  function bindActions() {
    $('btn-fit').addEventListener('click', function () { fitView(); });
    $('btn-spin').addEventListener('click', function () { spin = !spin; $('btn-spin').classList.toggle('primary', spin); });
    $('btn-stl').addEventListener('click', function () { if (requireModel()) download('wall-mosaic.stl', buildSTL(lastGoodModel)); });
    $('btn-svg').addEventListener('click', function () { if (requireModel()) download('wall-mosaic-drafting-sheet.svg', buildDraftingSvg(lastGoodModel), 'image/svg+xml'); });
    $('btn-dxf').addEventListener('click', downloadDxfs);
    $('btn-tpl').addEventListener('click', openTemplates);
    $('btn-cut').addEventListener('click', function () { if (requireModel()) download('cutlist.csv', cutlistCSV(lastGoodModel), 'text/csv'); });
    $('btn-stock').addEventListener('click', function () { if (requireModel()) download('stock-plan.csv', stockCSV(lastGoodModel), 'text/csv'); });
    $('btn-pieces').addEventListener('click', function () { if (requireModel()) download('pieces.csv', piecesCSV(lastGoodModel), 'text/csv'); });
    $('btn-json').addEventListener('click', function () {
      var cfg = JSON.parse(JSON.stringify(state));
      download('wall-mosaic-setup.json', JSON.stringify(cfg, null, 1), 'application/json');
    });
    $('file-json').addEventListener('change', function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var obj = JSON.parse(rd.result);
          Object.keys(state).forEach(function (k) { if (k in obj) state[k] = obj[k]; });
          state.openings = Array.isArray(state.openings) ? state.openings : [];
          state.patternLayers = Array.isArray(obj.patternLayers) ? obj.patternLayers.map(normalizeLayer) : [];
          if (state.pattern === 'layers') {
            ensurePatternLayers(state);
          } else if (state.patternLayers.length && !(obj.layerPreset && LAYER_PRESETS[state.layerPreset])) {
            state.layerPreset = 'custom';
          }
          if (editorOpen) {
            editorOpen = false;
            $('patternEditorScreen').hidden = true;
            var asideEl = document.querySelector('aside');
            if (asideEl) asideEl.classList.remove('editing');
          }
          selectedOpening = -1;
          renderControls(); renderOpenings(); scheduleUpdate();
        } catch (e) { banner('Could not load setup: ' + e.message, 'err'); }
      };
      rd.readAsText(f);
      ev.target.value = '';
    });
  }
  function requireModel() {
    if (!lastGoodModel) { banner('Fix the input errors first — there is no model to export.', 'err'); return false; }
    return true;
  }

  // initial demo opening? Start clean but keep an outlet + window example out of the way.
  // Click an opening on the wall to select it, drag it across the wall to move it.
  function setupOpeningDrag() {
    var dom = renderer.domElement;
    var raycaster = new THREE.Raycaster();
    var plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    var hit = new THREE.Vector3();
    function wallHit(ev) {
      var rect = dom.getBoundingClientRect();
      var nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      var ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
      var out = raycaster.ray.intersectPlane(plane, hit);
      return out ? { x: hit.x, y: hit.y } : null;
    }
    function findOpening(pt) {
      if (!lastGoodModel) return -1;
      for (var i = lastGoodModel.openings.length - 1; i >= 0; i--) {
        var k = lastGoodModel.openings[i];
        var x0 = Math.max(0, k.x), y0 = Math.max(0, k.y);
        var x1 = Math.min(lastGoodModel.wallW, k.x + k.w), y1 = Math.min(lastGoodModel.wallH, k.y + k.h);
        if (pt.x >= x0 && pt.x <= x1 && pt.y >= y0 && pt.y <= y1) return i;
      }
      return -1;
    }
    dom.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      var pt = wallHit(ev);
      if (!pt) return;
      var idx = findOpening(pt);
      if (idx >= 0) {
        selectOpening(idx);
        var o = state.openings[idx];
        dragState = { i: idx, grabX: pt.x - toIn(o.x || 0), grabY: pt.y - toIn(o.y || 0), pointerId: ev.pointerId };
        controls.enabled = false;
        dom.style.cursor = 'grabbing';
        try { dom.setPointerCapture(ev.pointerId); } catch (e) { }
        ev.stopImmediatePropagation();
        ev.preventDefault();
      } else if (selectedOpening !== -1) {
        selectedOpening = -1;
        var cards = document.querySelectorAll('.ocard');
        for (var k = 0; k < cards.length; k++) cards[k].classList.remove('selected');
        if (lastGoodModel) rebuildScene(lastGoodModel);
      }
    }, true);
    dom.addEventListener('pointermove', function (ev) {
      if (!dragState) {
        var pt0 = wallHit(ev);
        if (pt0) dom.style.cursor = findOpening(pt0) >= 0 ? 'grab' : '';
        return;
      }
      var pt = wallHit(ev);
      if (!pt) return;
      var o = state.openings[dragState.i];
      var nx = pt.x - dragState.grabX, ny = pt.y - dragState.grabY;
      o.x = Math.round(fromIn(nx) * 100) / 100;
      o.y = Math.round(fromIn(ny) * 100) / 100;
      var nodes = openingNodes[dragState.i];
      if (nodes) { if (nodes.x) nodes.x.value = o.x; if (nodes.y) nodes.y.value = o.y; }
      scheduleUpdate();
      ev.stopImmediatePropagation();
      ev.preventDefault();
    }, true);
    function endDrag(ev) {
      if (!dragState) return;
      try { dom.releasePointerCapture(ev.pointerId); } catch (e) { }
      dragState = null;
      controls.enabled = true;
      dom.style.cursor = '';
    }
    dom.addEventListener('pointerup', endDrag, true);
    dom.addEventListener('pointercancel', endDrag, true);
  }

  function init() {
    fillSelects();
    initPatternEditorUI();
    bindInputs();
    bindActions();
    renderControls();
    renderOpenings();
    initThree();
    setupOpeningDrag();
    updateAll();
    fitView();
  }
  // Small scripting hook for power users / automated checks.
  window.WallMosaicStudio = {
    state: state,
    model: function () { return lastGoodModel; },
    sheetSvg: function () { return lastGoodModel ? buildDraftingSvg(lastGoodModel) : null; },
    stl: function () { return lastGoodModel ? buildSTL(lastGoodModel) : null; },
    dxfFiles: function () { return lastGoodModel ? buildDxfFiles(lastGoodModel) : []; },
    templatesHtml: function () { return lastGoodModel ? buildTemplatesHtml(lastGoodModel) : null; },
    csv: function () { return lastGoodModel ? { cutlist: cutlistCSV(lastGoodModel), stock: stockCSV(lastGoodModel), pieces: piecesCSV(lastGoodModel) } : null; },
    redraw: function () { renderControls(); renderOpenings(); updateAll(); },
    camera: function () { return camera; },
    renderer: function () { return renderer; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
