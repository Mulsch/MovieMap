/* 3D space view – loaded on demand by index.html */
window.__sp3d = function(ctx){
const {$, ND, SDESC, SPACE, SPGAME, SP_CATS, bodyVis, closeSheet, esc, ficItem, isZ, mapItem, norm, openSpaceBody} = ctx;
/* ---------- 3D space view ---------- */
var S3 = null;
function load3D(){ if (window.THREE) return Promise.resolve(); return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/three.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
function h3(str){ let h = 2166136261; for (let i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h>>>0) % 100000) / 100000; }
function glowTex(){ const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64,64,0,64,64,64); r.addColorStop(0,'rgba(255,255,255,1)'); r.addColorStop(.25,'rgba(255,255,255,.55)'); r.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0,0,128,128); const t = new THREE.CanvasTexture(c); return t; }
/* procedural planet textures (3D value noise sampled on the sphere, so no seams) */
const PN = (() => { const P = new Uint8Array(512); let r = 1337; for (let i=0;i<256;i++) P[i] = i; for (let i=255;i>0;i--){ r = (r*16807) % 2147483647; const j = r % (i+1); [P[i], P[j]] = [P[j], P[i]]; } for (let i=0;i<256;i++) P[i+256] = P[i];
  const f = t => t*t*(3-2*t), h = (x,y,z) => P[P[P[x&255]+(y&255)]+(z&255)] / 255;
  const n = (x,y,z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f(x-X), v = f(y-Y), w = f(z-Z), L = (a,b,t) => a+(b-a)*t;
    return L(L(L(h(X,Y,Z),h(X+1,Y,Z),u),L(h(X,Y+1,Z),h(X+1,Y+1,Z),u),v),L(L(h(X,Y,Z+1),h(X+1,Y,Z+1),u),L(h(X,Y+1,Z+1),h(X+1,Y+1,Z+1),u),v),w); };
  const fbm = (x,y,z,o=5) => { let a = 0, s = .5, q = 1; for (let i=0;i<o;i++){ a += s*n(x*q,y*q,z*q); s *= .5; q *= 2.03; } return a / (1 - Math.pow(.5, o)); };
  return {n, fbm}; })();
const TEXC = new Map();
function hexRGB(c){ const v = new THREE.Color(c); return [v.r*255, v.g*255, v.b*255]; }
const mixC = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
const clamp01 = t => t < 0 ? 0 : t > 1 ? 1 : t;
function makeTex(key, w, fn, alpha){ if (TEXC.has(key)) return TEXC.get(key); const h = w/2, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y=0;y<h;y++){ const lat = (.5 - (y+.5)/h) * Math.PI, cl = Math.cos(lat), sy = Math.sin(lat);
    for (let x=0;x<w;x++){ const lon = (x+.5)/w * Math.PI*2, px = cl*Math.cos(lon), pz = cl*Math.sin(lon), o = (y*w+x)*4, r = fn(px, sy, pz, lat, lon); d[o] = r[0]; d[o+1] = r[1]; d[o+2] = r[2]; d[o+3] = alpha ? r[3] : 255; } }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; TEXC.set(key, t); return t; }
const craters = (x,y,z,s,k=3) => { let v = 0; for (let i=0;i<k;i++){ const q = PN.n(x*s*(i+1)*2.1+9, y*s*(i+1)*2.1+3, z*s*(i+1)*2.1+5); v += Math.max(0, q - .72) * 3.5 / (i+1); } return v; };
const TEX = {
  rock: (seed, a, b, cr=1) => (x,y,z) => { const n = PN.fbm(x*3+seed, y*3, z*3), m = PN.fbm(x*9, y*9+seed, z*9, 3), c = craters(x+seed, y, z, 5) * cr; let col = mixC(a, b, clamp01(n*1.3-.2)); const s = .75 + m*.4 - c*.35; return [col[0]*s, col[1]*s, col[2]*s]; },
  gas: (seed, cols, turb=.35, spot=null, nb=7) => (x,y,z,lat,lon) => { const t = PN.fbm(x*2+seed, y*2, z*2, 4), w = PN.fbm(x*6, y*3+seed, z*6, 3), band = lat/(Math.PI/2)*nb + (t-.5)*turb*3 + (w-.5)*turb;
    let f = (band + 1000) % cols.length, i = Math.floor(f), col = mixC(cols[i], cols[(i+1)%cols.length], f-i);
    if (spot){ const dl = lon - spot[1], dp = lat - spot[0], e = (dl*dl)/(spot[2]*spot[2]*4) + (dp*dp)/(spot[2]*spot[2]); if (e < 1) col = mixC(col, spot[3], (1-e)*.9); }
    const s = .94 + PN.fbm(x*2.5, y*70+seed, z*2.5, 3)*.12; return [col[0]*s, col[1]*s, col[2]*s]; },
  terra: (seed, ocean, land1, land2, ice=.78) => (x,y,z,lat) => { const n = PN.fbm(x*2.2+seed, y*2.2, z*2.2, 6), m = PN.fbm(x*7, y*7+seed, z*7, 4), al = Math.abs(lat)/(Math.PI/2);
    if (al + (m-.5)*.15 > ice) return [236, 240, 245];
    const shore = mixC(ocean, [170,210,220], .4);
    if (n < .52){ const d = clamp01((.52-n)*5); return mixC(mixC(mixC(ocean, [255,255,255], .12), shore, 1 - clamp01((.52-n)*30)), ocean.map(v=>v*.55), d); }
    const t = clamp01((n-.52)*4), col = mixC(shore, mixC(land1, land2, clamp01(m*1.2-.1 + t*.5)), clamp01((n-.52)*120)); const dry = clamp01(1 - Math.abs(Math.abs(lat)-.4)*3.2) * clamp01((m-.45)*3); return mixC(col, [196,170,120], dry*.55); },
  clouds: seed => (x,y,z,lat) => { const w = GN.fbm(x*1.2+seed, y*1.2, z*1.2, 3) - .5, n = GN.fbm(x*2.6 + w*2.2 + seed, y*4.2 + w*1.5, z*2.6 - w*2, 6), b = GN.fbm(x*.9, y*.9+seed, z*.9, 2); const a = clamp01((n*.75 + b*.45 - .6) * 4.5) * (1 - Math.pow(Math.abs(lat)/(Math.PI/2), 6)*.5); return [255,255,255, a*235]; },
  ice: (seed, a, b, crack) => (x,y,z) => { const n = PN.fbm(x*3+seed, y*3, z*3), l = Math.abs(PN.fbm(x*6, y*6+seed, z*6, 4) - .5); let col = mixC(a, b, clamp01(n*1.4-.3)); if (l < .025) col = mixC(col, crack, 1 - l/.025); return col; },
  lava: seed => (x,y,z) => { const n = PN.fbm(x*3+seed, y*3, z*3), s = PN.n(x*14+seed, y*14, z*14); let col = mixC([226,206,90], [200,140,50], clamp01(n*1.5-.3)); if (s > .78) col = mixC(col, [60,30,20], (s-.78)*4); if (s < .12) col = mixC(col, [240,90,30], (.12-s)*6); return col; },
  sun: (c) => (x,y,z) => { const n = PN.fbm(x*14, y*14, z*14, 4), m = PN.fbm(x*3, y*3, z*3, 3); const k = .78 + n*.3 + m*.12; return [Math.min(255, c[0]*k*1.05), Math.min(255, c[1]*k), Math.min(255, c[2]*k*.9)]; },
  venus: () => (x,y,z,lat) => { const n = PN.fbm(x*2+Math.sin(lat*3), y*4, z*2, 5); return mixC([214,180,120], [246,228,186], clamp01(n*1.6-.3)); },
};
const SOLAR = { // name: [AU, radius, texture]
  Mercury: [.39, 3.8, ['mercury', 512, TEX.rock(3, [120,112,104], [168,160,150], 1.6)]],
  Venus: [.72, 9.5, ['venus', 512, TEX.venus()]],
  Earth: [1, 10, ['earth', 1024, TEX.terra(7, [24,62,130], [58,110,52], [118,104,66])]],
  Mars: [1.52, 5.6, ['mars', 512, (x,y,z,lat) => { const al = Math.abs(lat)/(Math.PI/2), m = PN.fbm(x*8, y*8, z*8, 3); if (al + (m-.5)*.1 > .88) return [240,236,230]; return TEX.rock(11, [110,50,30], [198,104,60], .8)(x,y,z); }]],
  Ceres: [2.77, 1.8, ['ceres', 256, TEX.rock(21, [110,108,104], [150,146,140], 1.4)]],
  Jupiter: [5.2, 58, ['jupiter', 1024, TEX.gas(2, [[226,214,196],[196,150,110],[232,222,206],[176,120,86],[220,196,170],[150,110,90]], .45, [-.38, 2.2, .14, [196,96,60]], 8)]],
  Saturn: [9.5, 50, ['saturn', 1024, TEX.gas(5, [[232,214,170],[214,190,140],[236,222,186],[200,170,120],[226,206,160]], .03, null, 11)]],
  Uranus: [19.2, 26, ['uranus', 512, TEX.gas(8, [[170,222,226],[160,214,222],[182,230,232]], .06, null, 4)]],
  Neptune: [30, 25, ['neptune', 512, TEX.gas(9, [[62,98,196],[52,84,180],[80,120,214],[60,90,190]], .25, [-.35, 4, .1, [30,40,110]])]],
  Pluto: [39.5, 2.2, ['pluto', 512, (x,y,z,lat,lon) => { const dl = lon-3.4, e = (dl*dl)/.25 + ((lat+.25)*(lat+.25))/.12; const c = TEX.rock(31, [140,100,70], [214,190,160], .6)(x,y,z); return e < 1 ? mixC(c, [244,236,222], (1-e)*.9) : c; }]],
};
const MOONS = { // name: [parent, distance in parent radii, radius, texture]
  Moon: ['Earth', 4.5, 2.7, ['moon', 512, (x,y,z) => { const m = PN.fbm(x*2.3+40, y*2.3, z*2.3, 4); const c = TEX.rock(41, [126,124,120], [178,176,172], 1.5)(x,y,z); return m < .45 ? c.map(v => v*.62) : c; }]],
  'Kingdom of the Selenites': ['Moon', 1.3, 0, null],
  Phobos: ['Mars', 2.2, 1.1, ['phobos', 256, TEX.rock(51, [90,80,72], [130,118,104], 2)]],
  Deimos: ['Mars', 3.4, .9, ['deimos', 256, TEX.rock(52, [110,100,90], [150,138,124], 1.6)]],
  Io: ['Jupiter', 1.7, 2.9, ['io', 512, TEX.lava(61)]],
  Europa: ['Jupiter', 2.2, 2.5, ['europa', 512, TEX.ice(62, [214,200,176], [240,232,216], [150,92,60])]],
  Ganymede: ['Jupiter', 2.8, 4.1, ['ganymede', 512, TEX.rock(63, [96,88,80], [176,166,150], 1)]],
  Callisto: ['Jupiter', 3.5, 3.8, ['callisto', 512, TEX.rock(64, [70,64,58], [120,110,96], 2.2)]],
  'K-23': ['Jupiter', 4.2, 2.2, null],
  'Titan (Saturn)': ['Saturn', 3.3, 4, ['titan', 512, (x,y,z) => mixC([196,140,60], [226,176,90], PN.fbm(x*3, y*6, z*3, 4))]],
  Enceladus: ['Saturn', 2.6, 1.3, ['enceladus', 256, TEX.ice(71, [228,234,240], [250,252,255], [170,190,210])]],
  'The Sprawl': ['Titan (Saturn)', 1.6, 0, null],
  Triton: ['Neptune', 2.4, 2.1, ['triton', 256, TEX.ice(81, [206,180,170], [236,220,210], [150,120,110])]],
  Charon: ['Pluto', 3, 1.2, ['charon', 256, TEX.rock(82, [110,104,100], [160,154,148], 1.2)]],
};
const ATMO = {Earth: '#7ab8ff', Venus: '#ffe0a0', Mars: '#ffae80', 'Titan (Saturn)': '#ffb050', Jupiter: '#ffe6c0', Saturn: '#ffe8b0', Uranus: '#b0f0ff', Neptune: '#80a8ff'};
const TEX2 = {
  ocean: (seed, deep, shal, land) => (x,y,z,lat) => { const w = PN.fbm(x*1.5+seed, y*1.5, z*1.5, 3), n = PN.fbm(x*3+w*1.5+seed, y*3+w, z*3, 6), m = PN.fbm(x*12, y*12+seed, z*12, 3);
    if (n > .66) return mixC(land, land.map(q=>q*.6), clamp01((n-.66)*6) * m);
    if (n > .63) return mixC(shal, [235,230,210], .5);
    const sw = Math.sin((y*14 + w*8 + seed)*1.0)*.5+.5; return mixC(deep, shal, clamp01((n-.25)*2.2) * (.75 + sw*.25)); },
  jungle: (seed, c, d, water) => (x,y,z) => { const w = PN.fbm(x*2+seed, y*2, z*2, 3), n = PN.fbm(x*4+w*2, y*4, z*4+seed, 6), r = Math.abs(PN.fbm(x*5, y*5+seed, z*5, 4) - .5);
    if (r < .018) return water.map(q=>q*.8); if (n < .32) return water; return mixC(d, c, clamp01(n*1.6-.25)).map(q => q*(.85 + PN.n(x*30, y*30, z*30)*.25)); },
  marble: (seed, a, b, vein) => (x,y,z) => { const q1 = PN.fbm(x*2+seed, y*2, z*2, 4), q2 = PN.fbm(x*2+4*q1, y*2+4*q1+seed, z*2+4*q1, 5); const v = Math.abs(Math.sin(q2*14 + q1*5));
    return mixC(mixC(a, b, clamp01(q2*1.6-.3)), vein, Math.pow(1-v, 6)*.8); },
  crystal: (seed, dark, glow) => (x,y,z) => { const n = PN.fbm(x*3+seed, y*3, z*3, 5), r = 1 - Math.abs(2*PN.fbm(x*5, y*5+seed, z*5, 4) - 1); return mixC(dark.map(q=>q*(.7+n*.6)), glow, Math.pow(r, 7)); },
  canyon: (seed, a, b) => (x,y,z) => { const n = PN.fbm(x*3+seed, y*3, z*3, 6), r = Math.abs(PN.fbm(x*4, y*4+seed, z*4, 5) - .5); const t = Math.floor(n*9)/9; let col = mixC(a, b, t); if (r < .03) col = col.map(q=>q*.45); return col; },
  city: (seed, base) => (x,y,z) => { const g1 = Math.abs(Math.sin(x*60+seed)) < .06 || Math.abs(Math.sin(z*60)) < .06 || Math.abs(Math.sin(y*60)) < .06; const n = PN.fbm(x*8+seed, y*8, z*8, 3);
    return g1 ? [255, 214, 140] : base.map(q => q*(.55 + n*.6)); },
};
const texSpec = (k, w, fn, al) => [k, w, fn, al];
const GN = (() => { const P = new Uint8Array(512); let r = 4242; for (let i=0;i<256;i++) P[i] = i; for (let i=255;i>0;i--){ r = (r*16807) % 2147483647; const j = r % (i+1); [P[i], P[j]] = [P[j], P[i]]; } for (let i=0;i<256;i++) P[i+256] = P[i];
  const fd = t => t*t*t*(t*(t*6-15)+10), L = (a,b,t) => a+(b-a)*t, g = (h,x,y,z) => { h &= 15; const u = h<8 ? x : y, v = h<4 ? y : (h===12||h===14) ? x : z; return ((h&1) ? -u : u) + ((h&2) ? -v : v); };
  const n = (x,y,z) => { const X0 = Math.floor(x), Y0 = Math.floor(y), Z0 = Math.floor(z); x -= X0; y -= Y0; z -= Z0; const X = X0&255, Y = Y0&255, Z = Z0&255, u = fd(x), v = fd(y), w = fd(z), A = P[X]+Y, AA = P[A]+Z, AB = P[A+1]+Z, B = P[X+1]+Y, BA = P[B]+Z, BB = P[B+1]+Z;
    return L(L(L(g(P[AA],x,y,z),g(P[BA],x-1,y,z),u),L(g(P[AB],x,y-1,z),g(P[BB],x-1,y-1,z),u),v),L(L(g(P[AA+1],x,y,z-1),g(P[BA+1],x-1,y,z-1),u),L(g(P[AB+1],x,y-1,z-1),g(P[BB+1],x-1,y-1,z-1),u),v),w); };
  const fbm = (x,y,z,o=5) => { let a = 0, s = .5, q = 1, t = 0; for (let i=0;i<o;i++){ a += s*n(x*q,y*q,z*q); t += s; s *= .5; q *= 2.02; } return .5 + a/t*.95; };
  return {n, fbm}; })();
const rampC = (st, t) => { if (t <= st[0][0]) return st[0][1]; for (let i=1;i<st.length;i++) if (t <= st[i][0]){ const k = (t - st[i-1][0]) / (st[i][0] - st[i-1][0]); return mixC(st[i-1][1], st[i][1], k*k*(3-2*k)); } return st[st.length-1][1]; };
/* natural-looking worlds: warped height field -> sea / land colour ramps, moisture variation, mountains */
const world = o => (x,y,z,lat) => { const ws = o.ws, sd = o.sd;
  const wx = GN.fbm(x*ws+sd, y*ws, z*ws, 3) - .5, wy = GN.fbm(x*ws+31.7, y*ws+sd, z*ws+11.3, 3) - .5, wz = GN.fbm(x*ws+5.1, y*ws+17.9, z*ws+sd, 3) - .5;
  const X = x*o.fs + wx*o.wa + sd, Y = y*o.fs + wy*o.wa, Z = z*o.fs + wz*o.wa; let h = GN.fbm(X, Y, Z, 6);
  if (o.ridge){ const rd = 1 - Math.abs(2*GN.fbm(X*1.7+9, Y*1.7, Z*1.7, 4) - 1); h += o.ridge * (rd*rd - .3) * clamp01((h - Math.max(o.sea, .3))*4 + .3); }
  if (o.streak) h += o.streak * (GN.fbm(x*3 + wx*2, y*18, z*3 + wz*2, 3) - .5);
  const m = GN.fbm(x*o.fs*1.3 + 50 + sd + wy, y*o.fs*1.3, z*o.fs*1.3 + wx, 4), d = GN.fbm(x*24 + sd, y*24, z*24, 2); let col;
  if (h < o.sea){ const dp = clamp01((o.sea - h) / .16); col = mixC(o.shal, o.deep, Math.pow(dp, .65)); }
  else { const lo = Math.max(o.sea, .26), t = clamp01((h - lo) / (.8 - lo)); col = mixC(rampC(o.rampA, t), rampC(o.rampB, t), clamp01((m - .38) * 4)); const k = .9 + d*.2; col = [col[0]*k, col[1]*k, col[2]*k];
    if (o.sea > 0 && o.sand) col = mixC(o.sand, col, clamp01((h - o.sea) * 55));
    if (o.crack){ const c = Math.abs(GN.fbm(x*5 + sd, y*5, z*5, 4) - .5); if (c < .02) col = mixC(col, o.crack, (1 - c/.02) * .55); }
    if (o.lava && t < .12) col = mixC(o.lava, col, clamp01(t / .12 + d*.6 - .2)); }
  if (o.pl){ const pk = clamp01((Math.abs(lat)/(Math.PI/2) - o.pl) * 5 + (m - .5)*.5); if (pk > 0) col = mixC(col, o.pole, pk); }
  return col; };
const cloudy = o => (x,y,z,lat) => { const sd = o.sd, wx = GN.fbm(x*1.1+sd, y*1.1, z*1.1, 4) - .5, wz = GN.fbm(x*1.1+9, y*1.1+sd, z*1.1, 4) - .5;
  const b = GN.fbm(x*.9 + wx*o.turb, y*o.bands + wx*o.turb*.6 + sd, z*.9 + wz*o.turb, 5), f = GN.fbm(x*5 + wz*3, y*9 + sd, z*5 + wx*3, 3);
  const col = rampC(o.ramp, clamp01((b - .28) / .44)); const k = .92 + f*.16; return [col[0]*k, col[1]*k, col[2]*k]; };
function genericTex(n, c, t){ const sp = genericTex0(n, c, t), fn = sp[2], k0 = sp[0][0]; if (k0 === 'g' || k0 === 'e' || k0 === 'c' || k0 === 'L' || k0 === 'v') return sp;
  const caps = /[tjdy]/.test(k0) && h3(n+'caps') < .45 ? .72 + h3(n+'cl2')*.2 : 0, crat = k0 === 'r' || (/[dya]/.test(k0) && h3(n+'crt') < .15), br = .9 + h3(n+'br')*.2, sd2 = h3(n+'s2')*500;
  return [sp[0], sp[1], (x,y,z,lat,lon) => { let col = fn(x, y, z, lat, lon); col = [col[0]*br, col[1]*br, col[2]*br];
    if (crat){ const cr = craters(x+sd2, y, z, 4); const k = 1 - Math.min(.45, cr*.3); col = [col[0]*k, col[1]*k, col[2]*k]; }
    if (caps){ const pk = clamp01((Math.abs(lat)/(Math.PI/2) + (GN.fbm(x*5+sd2, y*5, z*5, 3) - .5)*.25 - caps) * 9); if (pk > 0) col = mixC(col, [240,244,248], pk*.92); }
    return [Math.min(255, col[0]), Math.min(255, col[1]), Math.min(255, col[2])]; }, sp[3]]; }
function genericTex0(n, c, t){ const rgb = hexRGB(c), hsl = {}; new THREE.Color(c).getHSL(hsl); const hv = h3(n), v = Math.floor(hv*5), sd = h3(n+'seed')*900 + 1;
  const sh = (dh, ds, dl) => { const q = new THREE.Color().setHSL((hsl.h + dh + 1) % 1, clamp01(hsl.s + ds), clamp01(hsl.l + dl)); return [q.r*255, q.g*255, q.b*255]; };
  const dark = sh(0, 0, -.25), lite = sh(0, -.1, .2), acc = sh(.09, .1, .05), key = n, J = (k, a, b) => a + h3(n+k)*(b-a);
  if (t === 'g') return texSpec('g'+key, 512, TEX.gas(sd, [lite, rgb, sh(.03,0,.1), dark, sh(-.04,.1,-.1)], .3 + hv*.5, hv > .6 ? [(hv-.8)*2, hv*6, .12, acc] : null, 5 + v*2));
  if (/^Earth|Terra|New Earth/i.test(n)){ const j = k => [24,62,130].map((q,i) => q + (h3(n+k+i)-.5)*40); return texSpec('e'+key, 1024, TEX.terra(sd, j('o'), [58,110,52].map((q,i) => q + (h3(n+'l'+i)-.5)*50), [118,104,66].map((q,i) => q + (h3(n+'m'+i)-.5)*50), .72 + h3(n+'ic')*.15)); }
  if (/Coruscant|Ecumen|Trantor|Capital|City$/i.test(n)) return texSpec('c'+key, 512, TEX2.city(sd, sh(0, -.3, -.1)));
  if (/Mustafar|Lava|Vulcan|Inferno|Hell|Gehenna|Sullust/i.test(n)) return texSpec('L'+key, 512, (x,y,z) => { const n1 = PN.fbm(x*3+sd, y*3, z*3, 5), r = Math.abs(PN.fbm(x*4, y*4+sd, z*4, 5) - .5), r2 = Math.abs(PN.fbm(x*9+3, y*9, z*9, 4) - .5); let col = [40+n1*30, 30+n1*20, 28+n1*16]; const v1 = Math.max(clamp01(1 - r/.035), clamp01(1 - r2/.02)*.7); return mixC(col, [255, 120 + v1*90, 30], v1); });
  if (/^Aladna$/.test(n)) return texSpec('o'+key, 1024, world({sd, ws: 1.1, wa: 1.2, fs: 3.2, ridge: 0, streak: 0, sea: .8, pl: 0, deep: [14,52,128], shal: [70,170,220], sand: [226,214,176], rampA: [[0, [70,150,90]], [.5, [48,118,72]], [1, [140,150,120]]], rampB: [[0, [96,168,104]], [1, [170,176,140]]]}));
  const base = {sd, ws: J('ws', .7, 1.5), wa: J('wa', .5, 1.5), fs: J('fs', 1.3, 2.6), ridge: J('rg', 0, .3), streak: 0, sea: -1, pl: 0};
  const mk = (k, o) => texSpec(k+key, 512, world(Object.assign({}, base, o))), lh = J('lh', .18, .5), hj = J('hj', -.05, .05), sand = [214,198,160];
  const S = {
    ocean: () => mk('o', {sea: J('sea', .58, .68), deep: sh(hj, .05, -.32), shal: sh(hj, -.05, .08), sand, rampA: [[0, sh(lh, -.2, -.08)], [.5, sh(lh - .04, -.25, -.16)], [1, sh(lh - .08, -.4, .12)]], rampB: [[0, sh(lh - .1, -.2, .02)], [1, sh(lh - .12, -.35, .18)]]}),
    terra: () => mk('t', {sea: J('sea', .43, .53), deep: sh(hj, 0, -.3), shal: sh(hj, -.05, -.02), sand: J('sd', 0, 1) < .6 ? sand : null, rampA: [[0, sh(lh, -.1, -.1)], [.5, sh(lh - .04, -.2, -.17)], [.85, sh(lh - .1, -.35, 0)], [1, sh(lh - .1, -.5, .28)]], rampB: [[0, sh(lh - .13, -.15, .0)], [.6, sh(lh - .16, -.25, .08)], [1, sh(lh - .15, -.45, .28)]]}),
    jungle: () => mk('j', {sea: J('sea', .34, .43), deep: sh(.2 + hj, -.1, -.3), shal: sh(.16 + hj, -.05, -.12), rampA: [[0, dark], [.5, rgb], [1, lite]], rampB: [[0, sh(-.06, 0, -.22)], [.6, sh(-.08, .05, -.06)], [1, sh(.07, -.2, .16)]], wa: J('wa', 1, 1.8)}),
    desert: () => mk('d', {streak: J('st', .04, .1), rampA: [[0, sh(-.02 + hj*.4, 0, -.24)], [.45, rgb], [1, lite]], rampB: [[0, sh(-.03, -.15, -.32)], [.5, sh(-.03 + hj*.4, -.1, -.08)], [1, sh(-.01, -.3, .22)]], ridge: J('rg', 0, .2)}),
    highlands: () => mk('y', {ridge: J('rg', .22, .45), rampA: [[0, sh(hj*.4, 0, -.32)], [.4, sh(hj*.4, -.15, -.12)], [.75, rgb], [1, lite]], rampB: [[0, sh(-.04, -.2, -.3)], [.6, sh(-.03, -.25, -.06)], [1, sh(0, -.4, .26)]]}),
    ice: () => mk('i', {ridge: J('rg', .05, .2), crack: mixC(rgb, [70,95,135], .7), rampA: [[0, mixC(rgb, [120,150,190], .6)], [.35, mixC(rgb, [225,232,240], .55)], [1, [250,252,255]]], rampB: [[0, mixC(rgb, [92,112,152], .6)], [.5, mixC(rgb, [200,215,230], .5)], [1, [240,246,252]]]}),
    ash: () => mk('a', {ridge: J('rg', .25, .4), lava: h3(n+'lv') < .5 ? sh(0, .3, .12) : null, rampA: [[0, [30,27,29]], [.5, mixC(rgb, [62,57,57], .75)], [1, mixC(rgb, [135,128,122], .6)]], rampB: [[0, [42,32,30]], [1, mixC(rgb, [92,82,78], .5)]]}),
    rock: () => mk('r', {ridge: J('rg', .1, .3), rampA: [[0, dark], [.6, sh(0, -.15, 0)], [1, lite]], rampB: [[0, sh(.04, -.2, -.3)], [1, sh(-.03, -.3, .12)]]}),
    cloudy: () => texSpec('v'+key, 512, cloudy({sd, bands: J('bd', 2.2, 5), turb: J('tb', .8, 2.2), ramp: [[0, sh(hj, 0, -.22)], [.35, rgb], [.7, sh(.04 + hj, -.15, .14)], [1, sh(.06, -.3, .3)]]})) };
  const h = hsl.h, opts = hsl.l > .82 ? ['ice','ice','rock','cloudy'] : hsl.s < .15 ? ['rock','highlands','ash','ice'] : t === 'm' ? ['rock','ice','highlands','desert','rock'] :
    h >= .45 && h < .72 ? ['ocean','terra','ice','ocean','cloudy','terra'] : h >= .2 && h < .45 ? ['jungle','terra','jungle','highlands'] :
    h >= .72 && h < .95 ? ['terra','cloudy','highlands','ocean','ash'] : h >= .04 && h < .2 ? ['desert','highlands','desert','ash'] : ['highlands','ash','desert'];
  return S[opts[Math.floor(h3(n+'style')*opts.length)]](); }
/* ---------- procedural spacecraft v2: 24 original generic hull types + real spacecraft modelled after their public shapes ---------- */
const SHIPSZ = {fighter: 8, interceptor: 7, bomber: 9, racer: 7, freighter: 12, hauler: 22, corvette: 14, cruiser: 28, battleship: 40, carrier: 34, explorer: 20, ringship: 14, saucer: 10, mother: 46, crescent: 46, organic: 12, seed: 10, cube: 9,
  ring: 22, modst: 16, sphere: 20, spire: 22, colony: 34, rockbase: 20, pod: 5, dart: 7, manta: 10, gunship: 10, lander: 6, yacht: 13, tanker: 20, dreadnought: 38, arkship: 34, probe: 4, dock: 26, lattice: 20, halo: 40, iss: 12, hubble: 6, jwst: 7, voyager: 7, sputnik: 3, mir: 10, skylab: 9, tiangong: 9, apollo: 5, gemini: 4, shuttle: 8, roadster: 4};
const SHIPMAP = [
  [/^ISS$/, 'iss'], [/^Hubble$/, 'hubble'], [/^James Webb$/, 'jwst'], [/^Voyager 1$/, 'voyager'], [/^Sputnik 1$/, 'sputnik'], [/^Mir$/, 'mir'], [/^Skylab$/, 'skylab'], [/^Tiangong$/, 'tiangong'],
  [/^Apollo 11$/, 'apollo'], [/^Gemini 8$/, 'gemini'], [/^Explorer$/, 'shuttle'], [/Tesla Roadster/, 'roadster'],
  [/Installation 04/, 'halo'], [/Axiom|Statesman|Hope$/, 'arkship'], [/Sanctuary|Dark Aster/, 'dreadnought'], [/Normandy|Space Cruiser/, 'yacht'], [/Repair Satellite|Bird 1|Transmitter/, 'probe'], [/Death Star|Kyln|The Sphere/, 'sphere'], [/Deep Space Nine|Citadel|Watchtower|Spider Rose|Mar-Vell/, 'spire'], [/Knowhere|Omega|Blarg|Gemlik|Space Rig|The Outpost|Sevastopol|Renaissance/, 'rockbase'],
  [/Heighliner|The Ark|Groundbreaker|Installation 04|Nexus|Worldship|Comet Observatory/, 'colony'], [/Station V|Cooper Station|Gateway|Helios|Drax|Diamond Satellite|Galactic Federation Prison|Blips/, 'ring'],
  [/Supremacy|Sanctuary|Galaxy One|Others|Andromeda Mothership/, 'crescent'], [/Mothership|Harvester|Droid Control/, 'mother'], [/Executor|Juggernaut|Statesman/, 'battleship'], [/Sulaco|Valor|Rodger Young|Pillar of Autumn|Eclector/, 'carrier'],
  [/Ishimura|Nostromo|Kellion|Hope$|Lupo/, 'hauler'], [/Enterprise|Venture Star|Discovery One|Event Horizon|Hermes|Hail Mary|USM Auriga|Covenant|Excelsior/, 'explorer'], [/Endurance|Aether|Axiom/, 'ringship'],
  [/Heptapod|Shells|Prometheus|Predator|Domo|Whitespike|Knight|Skrull/, 'organic'], [/Brightburn|Pod|Beyond the Sea|Repair Satellite|Bird 1/, 'pod'], [/TARDIS/, 'pod'], [/Signs|Transmitter|Thing/, 'cube'],
  [/Saucer|E\.T\.|Gallaxhar|Kang|Klowns|Zinyak|Crypto|Tripods|Paul|Blip-A|Spaceship 7|Asteroid City|Martian/, 'saucer'], [/Millennium Falcon|Planet Express|Space Cruiser|Blue Goose|Benatar/, 'freighter'],
  [/Milano|Normandy|Stinger Mantis|Zigerion/, 'corvette'], [/Galactic Federation Ship|Mondoshawan/, 'seed'], [/Brainiac/, 'sphere']];
function shipKind(n, t){ for (const [re, k] of SHIPMAP) if (re.test(n)) return k;
  const pool = t === 's' ? ['ring','modst','spire','rockbase','colony','dock','lattice'] : ['fighter','interceptor','bomber','racer','freighter','corvette','cruiser','hauler','explorer','organic','seed','dart','manta','gunship','lander','yacht','tanker','arkship','dreadnought'];
  return pool[Math.floor(h3(n+'k')*pool.length)]; }
let _shipMat = null;
function shipMat(){ if (_shipMat) return _shipMat; const T = THREE; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 256, 256);
  let r = 7; const R = () => (r = (r*16807) % 2147483647) / 2147483647; for (let i=0;i<70;i++){ const x = Math.floor(R()*8)*32, y = Math.floor(R()*8)*32, w = (1 + Math.floor(R()*3))*32, h = (1 + Math.floor(R()*2))*32; const v = 200 + Math.floor(R()*55); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, w, h); }
  g.strokeStyle = '#8a8a8a'; g.lineWidth = 1.2; for (let i=0;i<=8;i++){ g.beginPath(); g.moveTo(i*32, 0); g.lineTo(i*32, 256); g.stroke(); g.beginPath(); g.moveTo(0, i*32); g.lineTo(256, i*32); g.stroke(); }
  for (let i=0;i<40;i++){ g.fillStyle = '#9a9a9a'; g.fillRect(Math.floor(R()*256), Math.floor(R()*256), 3 + R()*10, 2); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  const c2 = document.createElement('canvas'); c2.width = c2.height = 256; const g2 = c2.getContext('2d'); g2.fillStyle = '#808080'; g2.fillRect(0, 0, 256, 256);
  for (let i=0;i<90;i++){ const x = Math.floor(R()*16)*16, y = Math.floor(R()*16)*16, w = (1 + Math.floor(R()*4))*16, h = (1 + Math.floor(R()*3))*16, v = 110 + Math.floor(R()*60); g2.fillStyle = `rgb(${v},${v},${v})`; g2.fillRect(x+1, y+1, w-2, h-2); }
  g2.strokeStyle = '#303030'; g2.lineWidth = 1.5; for (let i=0;i<=8;i++){ g2.beginPath(); g2.moveTo(i*32, 0); g2.lineTo(i*32, 256); g2.stroke(); g2.beginPath(); g2.moveTo(0, i*32); g2.lineTo(256, i*32); g2.stroke(); }
  for (let i=0;i<60;i++){ g2.fillStyle = R() < .5 ? '#c0c0c0' : '#404040'; g2.fillRect(Math.floor(R()*250), Math.floor(R()*250), 2 + R()*5, 2 + R()*5); }
  const tb = new T.CanvasTexture(c2); tb.wrapS = tb.wrapT = T.RepeatWrapping; tb.anisotropy = 4;
  _shipMat = new T.MeshStandardMaterial({vertexColors: true, map: t, bumpMap: tb, bumpScale: .012, roughnessMap: tb, metalness: .62, roughness: .62, envMap: S3.env || null, envMapIntensity: 1.35}); return _shipMat; }
let _plumeMat = null;
function makeShip(kind, col, n){
  const T = THREE, parts = [], E = new T.Euler(), Q = new T.Quaternion(), M = new T.Matrix4(); let rs = 1; const R = () => h3(n + 'g' + (rs++));
  const base = new T.Color(col), hsl = {}; base.getHSL(hsl); base.setHSL(hsl.h, Math.min(hsl.s, .55), Math.max(.3, Math.min(.72, hsl.l)));
  const hull = base.clone().lerp(new T.Color('#c4cad2'), .55), dark = hull.clone().multiplyScalar(.5), mid = hull.clone().multiplyScalar(.78), lite = hull.clone().lerp(new T.Color('#ffffff'), .35), acc = base.clone();
  const P = (geo, p, r, s, c, glow) => { E.set(r[0], r[1], r[2]); Q.setFromEuler(E); M.compose(new T.Vector3(...p), Q, new T.Vector3(...s)); parts.push({g: geo, m: M.clone(), c: new T.Color(c), glow}); return parts[parts.length-1]; };
  const box = new T.BoxGeometry(1,1,1), cyl = new T.CylinderGeometry(1,1,1,24), cyl8 = new T.CylinderGeometry(1,1,1,8), cyl6 = new T.CylinderGeometry(1,1,1,6), cone = new T.ConeGeometry(1,1,24), cone4 = new T.ConeGeometry(1,1,4),
    sph = new T.SphereGeometry(1,24,16), tor = new T.TorusGeometry(1,.08,10,64), torT = new T.TorusGeometry(1,.22,12,64), ico = new T.IcosahedronGeometry(1, 1), dod = new T.DodecahedronGeometry(1, 0);
  const W = '#ffe6a0', GB = '#86ccff', GO = '#ffb36b';
  const panel = (p, r, w, h, c = '#1c3466') => { P(box, p, r, [w, .05, h], c); P(box, p, r, [w*1.04, .03, h*1.06], '#b8bec8'); P(box, p, r, [.04, .07, h*1.02], '#b8bec8'); };
  const engine = (p, rad, gl = GB, len = 1.6) => { P(cyl, p, [Math.PI/2,0,0], [rad, rad*len, rad], dark); P(cyl, [p[0], p[1], p[2]-rad*len*.5], [Math.PI/2,0,0], [rad*1.08, rad*.3, rad*1.08], mid); P(cyl, [p[0], p[1], p[2]-rad*len*.5-.02], [Math.PI/2,0,0], [rad*.78, .08, rad*.78], gl, true); };
  const greeble = (c, s, k, faces = 'tbsl') => { for (let i=0;i<k;i++){ const f = faces[Math.floor(R()*faces.length)], gw = (.08 + R()*.25)*Math.min(s[0], s[2]) + .05, gh = .04 + R()*.18, gd = (.1 + R()*.4)*s[2]*.25 + .06;
      let p = [c[0] + (R()-.5)*s[0]*.9, c[1], c[2] + (R()-.5)*s[2]*.92], sc = [gw, gh, gd];
      if (f === 't') p[1] = c[1] + s[1]/2 + gh/2; else if (f === 'b') p[1] = c[1] - s[1]/2 - gh/2; else { const sd = f === 's' ? 1 : -1; p = [c[0] + sd*(s[0]/2 + gh/2), c[1] + (R()-.5)*s[1]*.8, p[2]]; sc = [gh, gw*.7, gd]; }
      P(box, p, [0,0,0], sc, R() < .5 ? mid : R() < .5 ? lite : dark); } };
  const windows = (x, y, z0, z1, k, side = 1) => { for (let i=0;i<k;i++) P(box, [x, y, z0 + (z1-z0)*i/(k-1 || 1)], [0,0,0], [.02, .1, (z1-z0)/k*.55], W, true); };
  const stripe = (p, s) => P(box, p, [0,0,0], s, acc);
  const lathe = (pts, seg = 32) => { const g = new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(Math.max(0, r), y)), seg); g.rotateX(Math.PI/2); return g; };
  const shp = pts => { const sh2 = new T.Shape(); pts.forEach(([x, y], i) => i ? sh2.lineTo(x, y) : sh2.moveTo(x, y)); sh2.closePath(); return sh2; };
  const wing = (pts, th, bev = .035) => { const g = new T.ExtrudeGeometry(shp(pts), {depth: Math.max(.005, th - bev*2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 8}); g.rotateX(Math.PI/2); g.translate(0, (th - bev*2)/2, 0); return g; };
  const prof = (pts, wd, bev = .1) => { const g = new T.ExtrudeGeometry(shp(pts), {depth: Math.max(.01, wd - bev*2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 8}); g.rotateY(-Math.PI/2); g.translate((wd - bev*2)/2, 0, 0); return g; };
  const rbox = (w, h, d, r) => { r = Math.min(r, w/2 - .001, h/2 - .001); const x = w/2 - r, y = h/2 - r, sh2 = new T.Shape(); sh2.moveTo(-x, -h/2); sh2.lineTo(x, -h/2); sh2.absarc(x, -y, r, -Math.PI/2, 0); sh2.lineTo(w/2, y); sh2.absarc(x, y, r, 0, Math.PI/2); sh2.lineTo(-x, h/2); sh2.absarc(-x, y, r, Math.PI/2, Math.PI); sh2.lineTo(-w/2, -y); sh2.absarc(-x, -y, r, Math.PI, Math.PI*1.5);
    const b = Math.min(r, d/2 - .001) * .8, g = new T.ExtrudeGeometry(sh2, {depth: Math.max(.002, d - b*2), bevelEnabled: true, bevelThickness: b, bevelSize: b*.4, bevelSegments: 2, curveSegments: 4}); g.translate(0, 0, -(d - b*2)/2); return g; };
  const tube = (pts, r) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q => new T.Vector3(...q))), 24, r, 8, false);
  const rock = sd => { const g = new T.IcosahedronGeometry(1, 3), pa = g.attributes.position; for (let i=0;i<pa.count;i++){ const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), k = .75 + PN.fbm(x*1.6+sd, y*1.6, z*1.6, 4)*.5; pa.setXYZ(i, x*k, y*k, z*k); } g.computeVertexNormals(); return g; };
  const greebleR = greeble;
  switch (kind){
    case 'fighter': {
      P(lathe([[0,3.3],[.16,2.9],[.36,2.1],[.5,1.1],[.56,0],[.56,-1.5],[.46,-2.2],[.3,-2.45],[0,-2.45]]), [0,0,0], [0,0,0], [1,.82,1], hull);
      P(lathe([[0,1.65],[.17,1.5],[.27,1.05],[.29,.45],[.24,0],[0,-.25]]), [0,.36,0], [0,0,0], [1,.75,1], '#16304e');
      [-1,1].forEach(s => { P(wing([[.35,.7],[2.9,-1.15],[3.05,-1.85],[.35,-1.95]].map(([x,z]) => [x*s,z]), .09), [0,-.05,0], [0,0,0], [1,1,1], lite);
        P(wing([[1.3,-.55],[2.75,-1.3],[2.85,-1.6],[1.3,-1.1]].map(([x,z]) => [x*s,z]), .1), [0,-.04,0], [0,0,0], [1,1,1], acc);
        P(lathe([[0,.75],[.07,.5],[.09,0],[.09,-.7],[0,-.8]], 12), [s*3.02,-.04,-1.35], [0,0,0], [1,1,1], dark);
        P(wing([[0,-.7],[0,-2.25],[.85,-2.4],[.62,-1.35]], .07), [s*.33,.25,0], [0,0,s*-1.15], [1,1,1], mid);
        P(lathe([[0,-.6],[.2,-.8],[.27,-1.4],[.26,-2.3],[.22,-2.55],[0,-2.55]], 20), [s*.42,-.12,0], [0,0,0], [1,1,1], dark);
        P(cyl, [s*.42,-.12,-2.56], [Math.PI/2,0,0], [.18,.04,.18], GB, true); }); break; }
    case 'interceptor': {
      P(lathe([[0,3],[.2,2.4],[.38,1.4],[.46,.2],[.46,-1.4],[.36,-2.1],[0,-2.2]]), [0,0,0], [0,0,0], [1,.8,1], hull); P(lathe([[0,1.4],[.16,1.2],[.24,.7],[.22,.1],[0,-.2]]), [0,.33,0], [0,0,0], [1,.7,1], '#16304e');
      [-1,1].forEach(s => { P(wing([[.3,-1.6],[2.5,.35],[2.75,.05],[.35,-2.1]].map(([x,z]) => [x*s,z]), .08), [0,0,0], [0,0,0], [1,1,1], lite); P(wing([[.25,1.4],[1.05,1.0],[1.1,.8],[.25,.9]].map(([x,z]) => [x*s,z]), .06), [0,.05,0], [0,0,0], [1,1,1], acc);
        P(wing([[0,-1.2],[0,-2.1],[.7,-2.3],[.5,-1.5]], .06), [s*.3,.22,0], [0,0,s*-.9], [1,1,1], mid); });
      P(lathe([[0,-1.5],[.36,-1.7],[.42,-2.2],[.38,-2.6],[0,-2.6]]), [0,-.05,0], [0,0,0], [1,1,1], dark); P(cyl, [0,-.05,-2.61], [Math.PI/2,0,0], [.3,.04,.3], '#ff7ad9', true); break; }
    case 'bomber': {
      P(wing([[0,2.6],[3.7,-.7],[3.5,-1.4],[1.3,-1.0],[0,-1.7],[-1.3,-1.0],[-3.5,-1.4],[-3.7,-.7]], .38, .14), [0,0,0], [0,0,0], [1,1,1], hull);
      P(wing([[0,2.2],[1.6,.2],[1.5,-.2],[0,.6],[-1.5,-.2],[-1.6,.2]], .44, .12), [0,0,0], [0,0,0], [1,1,1], mid);
      P(lathe([[0,1.9],[.3,1.6],[.45,1.0],[.42,.3],[0,0]]), [0,.24,0], [0,0,0], [1,.55,1], '#16304e');
      [-2.4,-1.2,1.2,2.4].forEach(x => { P(rbox(.5,.22,.6,.08), [x,0,-1.05 - Math.abs(x)*.12], [0,0,0], [1,1,1], dark); P(box, [x,0,-1.37 - Math.abs(x)*.12], [0,0,0], [.38,.12,.02], GO, true); });
      P(wing([[0,-.4],[0,-1.6],[.9,-1.8],[.6,-.8]], .06), [.0,.18,0], [0,0,-1.57], [1,1,1], acc); break; }
    case 'racer': {
      P(lathe([[0,4],[.12,3.2],[.28,1.6],[.34,0],[.3,-1.6],[.18,-2.4],[0,-2.5]]), [0,0,0], [0,0,0], [1,.75,1], acc); P(lathe([[0,1.2],[.12,1.0],[.17,.5],[.15,0],[0,-.2]]), [0,.24,0], [0,0,0], [1,.7,1], '#16304e');
      [-1,1].forEach(s => { P(lathe([[0,1.2],[.18,.9],[.3,0],[.3,-1.5],[.24,-1.9],[0,-1.9]], 20), [s*1.25,0,-.9], [0,0,0], [1,1,1], lite); P(cyl, [s*1.25,0,-2.82], [Math.PI/2,0,0], [.22,.04,.22], GO, true);
        P(wing([[.2,-.4],[1.2,-.6],[1.2,-1.4],[.2,-1.2]].map(([x,z]) => [x*s,z]), .05), [0,0,0], [0,0,0], [1,1,1], dark); P(wing([[0,-1.6],[0,-2.4],[.6,-2.6],[.45,-1.9]], .05), [s*1.25,.25,0], [0,0,s*-.5], [1,1,1], acc); }); break; }
    case 'freighter': {
      P(rbox(2.3,1.15,5.2,.32), [0,0,0], [0,0,0], [1,1,1], hull); P(rbox(1.5,.42,2.8,.18), [0,.72,-.4], [0,0,0], [1,1,1], mid);
      P(lathe([[0,1.1],[.3,.9],[.45,.4],[.45,-.8],[0,-.9]]), [1.45,.1,2.0], [0,0,0], [1,1,1], lite); P(lathe([[0,.6],[.25,.45],[.32,.1],[0,0]]), [1.45,.1,2.75], [0,0,0], [1,1,1], '#16304e');
      [-1,1].forEach(s => [-.9,.6].forEach(z => { P(lathe([[0,.75],[.32,.62],[.42,.3],[.42,-.3],[.32,-.62],[0,-.75]], 18), [s*1.48,-.15,z - 1.1 + (s > 0 ? 0 : .3)], [0,0,0], [1,1,1], R() < .5 ? acc : mid); }));
      [-1,1].forEach(s => { P(lathe([[0,0],[.42,-.1],[.46,-.6],[.4,-1.1],[0,-1.1]]), [s*.62,-.05,-2.6], [0,0,0], [1,1,1], dark); P(cyl, [s*.62,-.05,-3.71], [Math.PI/2,0,0], [.34,.04,.34], GO, true); P(box, [s*1.2,.35,-1.6], [0,0,s*.4], [.9,.04,1.4], '#d9dde3'); });
      P(cyl8, [-.4,1.05,.8], [0,0,0], [.04,.5,.04], dark); P(lathe([[0,0],[.34,.06],[.38,.12]], 16), [-.4,1.3,.8], [-Math.PI/2.4,0,0], [1,1,1], lite);
      windows(1.16, .25, -1.8, 1.8, 9); windows(-1.16, .25, -1.8, 1.8, 9); greebleR([0,0,0], [2.3,1.15,5.2], 18, 'tb'); break; }
    case 'hauler': {
      P(rbox(1.8,1.5,3,.3), [0,0,3], [0,0,0], [1,1,1], hull); P(rbox(1.2,.5,1.5,.15), [0,.95,3.3], [0,0,0], [1,1,1], mid); P(box, [0,.98,4.06], [0,0,0], [1,.22,.03], W, true);
      P(cyl, [0,0,-1.5], [Math.PI/2,0,0], [.28,8.2,.28], dark);
      for (let i=0;i<5;i++) [-1,1].forEach(s => [-1,1].forEach(u => P(rbox(.74,.74,1.3,.08), [s*.62,u*.62,-4.4+i*1.48], [0,0,0], [1,1,1], [acc, lite, mid, '#b88a4a', '#5f7f9a'][Math.floor(R()*5)])));
      P(rbox(2.4,2,1.6,.3), [0,0,-6.2], [0,0,0], [1,1,1], hull); [-.7,0,.7].forEach(x => { P(lathe([[0,0],[.3,-.1],[.5,-.7],[.56,-1.1],[0,-1.1]]), [x,0,-7], [0,0,0], [1,1,1], dark); P(cyl, [x,0,-8.11], [Math.PI/2,0,0], [.46,.04,.46], GO, true); });
      [-1,1].forEach(s => P(box, [s*1.7,0,-6.2], [0,0,0], [1.1,.04,1.3], '#d9dde3')); windows(.91, .25, 1.8, 4.2, 9); windows(-.91, .25, 1.8, 4.2, 9); greebleR([0,0,3], [1.8,1.5,3], 12); break; }
    case 'corvette': {
      P(prof([[4.2,0],[2.6,.45],[-.8,.62],[-2.6,.52],[-3,.1],[-3,-.42],[-1,-.55],[2.6,-.3]], 1.5, .14), [0,0,0], [0,0,0], [1,1,1], hull);
      P(prof([[2,.3],[.4,.75],[-1.8,.75],[-2.2,.5],[-.6,.5]], .9, .08), [0,.12,0], [0,0,0], [1,1,1], mid); P(box, [0,.86,.55], [0,0,0], [.7,.14,.04], W, true);
      [-1,1].forEach(s => { P(wing([[.6,.2],[2.2,-1.2],[2.3,-1.8],[.6,-1.6]].map(([x,z]) => [x*s,z]), .08), [0,-.1,0], [0,0,0], [1,1,1], lite); P(lathe([[0,1],[.2,.7],[.3,0],[.3,-1.6],[.24,-2],[0,-2]], 20), [s*2.25,-.12,-1.2], [0,0,0], [1,1,1], dark); P(cyl, [s*2.25,-.12,-3.21], [Math.PI/2,0,0], [.24,.04,.24], GB, true); P(box, [s*.76,.1,0], [0,0,0], [.02,.06,4.2], acc, false); windows(s*.76, -.1, -2.2, 2.2, 14); });
      P(lathe([[0,0],[.4,-.1],[.5,-.6],[0,-.6]]), [0,0,-3.05], [0,0,0], [1,1,1], dark); P(cyl, [0,0,-3.66], [Math.PI/2,0,0], [.42,.04,.42], GB, true); greebleR([0,.3,-.5], [1.2,.6,4], 12, 't'); break; }
    case 'cruiser': {
      P(prof([[7.4,0],[4.4,.6],[-2,.92],[-5,.82],[-5.6,.3],[-5.6,-.62],[-2,-.84],[5,-.32]], 2.6, .16), [0,0,0], [0,0,0], [1,1,1], hull);
      P(prof([[3.6,.55],[1,.98],[-3.8,.98],[-4.4,.7],[-1,.7]], 1.8, .1), [0,.15,0], [0,0,0], [1,1,1], mid);
      P(rbox(1.1,.7,1.6,.15), [0,1.35,-2.6], [0,0,0], [1,1,1], hull); P(rbox(1.9,.28,.7,.1), [0,1.78,-2.7], [0,0,0], [1,1,1], dark); P(box, [0,1.8,-2.34], [0,0,0], [1.5,.08,.03], W, true);
      [-1,1].forEach(s => { P(rbox(.6,.75,6.6,.18), [s*1.45,-.15,-1.2], [0,0,0], [1,1,1], dark); windows(s*1.76, .08, -4.4, 3.2, 18); P(rbox(1.2,.24,2.6,.1), [s*2.05,-.1,-3.6], [0,0,0], [1,1,1], acc); P(box, [s*1.32,.62,0], [0,0,0], [.03,.03,7], '#7fc8ff', true); });
      [-.8,0,.8].forEach(x => { P(lathe([[0,0],[.34,-.08],[.44,-.55],[.48,-.8],[0,-.8]]), [x,-.05,-5.6], [0,0,0], [1,1,1], dark); P(cyl, [x,-.05,-6.41], [Math.PI/2,0,0], [.4,.04,.4], GB, true); });
      greebleR([0,.95,-.5], [1.6,.2,6], 26, 't'); greebleR([0,-.7,0], [2,.2,8], 16, 'b'); break; }
    case 'battleship': {
      P(prof([[9,0],[6,.75],[-3,1.15],[-7.5,1.0],[-8.2,.4],[-8.2,-.7],[-3,-1.05],[7,-.4]], 3.4, .2), [0,0,0], [0,0,0], [1,1,1], hull);
      P(prof([[5.5,.7],[2,1.25],[-5.5,1.25],[-6.3,.9],[-1,.9]], 2.4, .12), [0,.2,0], [0,0,0], [1,1,1], mid);
      P(rbox(1.4,1.5,2.4,.25), [0,2.05,-3.2], [0,0,0], [1,1,1], hull); P(rbox(2.6,.32,.8,.12), [0,2.95,-3.1], [0,0,0], [1,1,1], dark); P(box, [0,2.97,-2.68], [0,0,0], [2.1,.09,.03], W, true); P(cyl8, [0,3.4,-3.3], [0,0,0], [.05,.9,.05], dark);
      [3.6,1.8,-.4,-5.4].forEach(z => { P(lathe([[0,.3],[.42,.24],[.55,0]], 18), [0,1.42,z], [-Math.PI/2,0,0], [1,1,1], dark); [-.13,.13].forEach(x => P(cyl8, [x,1.55,z+.65], [Math.PI/2,0,0], [.06,1.2,.06], mid)); });
      [-1,1].forEach(s => { P(rbox(.8,.9,9,.2), [s*1.95,-.3,-1.6], [0,0,0], [1,1,1], dark); windows(s*2.36, .05, -7, 5.5, 26); P(box, [s*1.72,.9,0], [0,0,0], [.03,.03,10], '#7fc8ff', true); });
      for (let i=0;i<6;i++) { const x = (i%3-1)*1, y = i < 3 ? .4 : -.45; P(lathe([[0,0],[.32,-.08],[.42,-.6],[0,-.6]]), [x,y,-8.15], [0,0,0], [1,1,1], dark); P(cyl, [x,y,-8.76], [Math.PI/2,0,0], [.36,.04,.36], GB, true); }
      greebleR([0,1.2,0], [2,.2,9], 40, 't'); break; }
    case 'carrier': {
      P(prof([[6.6,-.1],[5,.6],[-5.6,.7],[-6.4,.2],[-6.4,-.75],[4.6,-.75]], 3.4, .18), [0,0,0], [0,0,0], [1,1,1], hull);
      P(rbox(4,.18,11.4,.08), [0,.82,-.3], [0,0,0], [1,1,1], mid); P(box, [0,.92,-.3], [0,0,0], [.06,.01,10.6], W, true); for (let i=0;i<9;i++) [-1,1].forEach(s => P(box, [s*1.85,.92,-5.2+i*1.2], [0,0,0], [.1,.01,.1], i%2 ? '#ff6a5a' : '#9affc8', true));
      P(rbox(.8,1.5,2.2,.18), [1.5,1.65,-2.6], [0,0,0], [1,1,1], hull); P(box, [1.5,2.1,-1.48], [0,0,0], [.6,.12,.02], W, true); P(cyl8, [1.5,2.7,-2.9], [0,0,0], [.04,.8,.04], dark);
      [-1,1].forEach(s => { P(box, [s*1.71,0,4.4], [0,0,0], [.03,.8,1.8], '#060910'); P(box, [s*1.72,0,4.4], [0,0,0], [.01,.65,1.6], '#ffd9a0', true); windows(s*1.72, -.35, -5, 3, 20); });
      for (let i=0;i<4;i++){ const x = (i-1.5)*.8; P(lathe([[0,0],[.3,-.08],[.38,-.5],[0,-.5]]), [x,-.1,-6.4], [0,0,0], [1,1,1], dark); P(cyl, [x,-.1,-6.91], [Math.PI/2,0,0], [.32,.04,.32], GB, true); } greebleR([0,0,0], [3.4,1.4,11], 20, 'sl'); break; }
    case 'explorer': {
      P(lathe([[0,1.6],[.6,1.4],[1,.9],[1.15,.2],[1.1,-.5],[.8,-1],[.4,-1.2],[0,-1.2]]), [0,0,4.6], [0,0,0], [1,1,1], hull); P(lathe([[0,.5],[.4,.35],[.5,0],[0,-.1]]), [0,.55,5.6], [0,0,0], [1,.5,1], '#16304e');
      P(cyl, [0,0,1], [Math.PI/2,0,0], [.26,7,.26], mid); for (let i=0;i<14;i++) P(box, [0,0,-2.2+i*.48], [0,0,i*.6], [.7,.04,.04], dark);
      P(torT, [0,0,2.3], [0,0,0], [2.3,2.3,1.8], lite); for (let i=0;i<8;i++){ const a = i/8*Math.PI*2; P(rbox(.7,.45,.9,.12), [Math.cos(a)*2.3,Math.sin(a)*2.3,2.3], [0,0,a], [1,1,1], i%2 ? mid : acc); P(box, [Math.cos(a)*2.58,Math.sin(a)*2.58,2.3], [0,0,a], [.4,.02,.5], W, true); P(cyl8, [Math.cos(a)*1.15,Math.sin(a)*1.15,2.3], [0,0,a + Math.PI/2], [.05,2.1,.05], dark); }
      [-1,1].forEach(s => { P(box, [s*1.9,0,-1.2], [0,0,0], [2.6,.03,1.3], '#1c3466'); P(box, [s*1.9,.02,-1.2], [0,0,0], [2.62,.01,.04], '#c9a24a'); P(box, [0,s*1.4,-.2], [0,0,0], [.03,1.6,1.2], '#e8ecf0'); });
      P(rbox(1,1,1.8,.2), [0,0,-2.2], [0,0,0], [1,1,1], hull); P(lathe([[0,0],[.35,-.1],[.8,-1.1],[.95,-1.6],[0,-1.6]]), [0,0,-3.1], [0,0,0], [1,1,1], dark); P(cyl, [0,0,-4.71], [Math.PI/2,0,0], [.85,.04,.85], '#c7a6ff', true); break; }
    case 'ringship': {
      P(torT, [0,0,0], [0,0,0], [3,3,3], hull); for (let i=0;i<12;i++){ const a = i/12*Math.PI*2; P(lathe([[0,.5],[.3,.4],[.36,0],[.3,-.4],[0,-.5]], 16), [Math.cos(a)*3,Math.sin(a)*3,0], [0,0,a], [1,1,1], i%3 ? lite : acc); P(cyl8, [Math.cos(a)*1.6,Math.sin(a)*1.6,0], [0,0,a + Math.PI/2], [.05,2.6,.05], dark); P(box, [Math.cos(a)*3.36,Math.sin(a)*3.36,0], [0,0,a], [.04,.02,.4], W, true); }
      P(lathe([[0,1.2],[.4,.9],[.55,0],[.5,-.9],[0,-1.1]]), [0,0,0], [0,0,0], [1,1,1], hull); P(cyl, [0,0,-1.11], [Math.PI/2,0,0], [.4,.04,.4], GB, true); break; }
    case 'saucer': {
      P(lathe([[0,.95],[.85,.88],[1.5,.58],[2.6,.28],[4,.07],[4.12,0],[4,-.1],[2.4,-.32],[1.6,-.5],[1,-.62],[0,-.64]], 48), [0,0,0], [-Math.PI/2,0,0], [1,1,1], hull);
      P(lathe([[0,.85],[.6,.75],[1.05,.45],[1.25,0]], 32), [0,.72,0], [-Math.PI/2,0,0], [1,1,1], '#7fc8ff', true); P(tor, [0,.18,0], [Math.PI/2,0,0], [2.9,2.9,1.6], mid); P(tor, [0,-.2,0], [Math.PI/2,0,0], [2.2,2.2,1.3], dark);
      for (let i=0;i<24;i++){ const a = i/24*Math.PI*2; P(sph, [Math.cos(a)*3.95,0,Math.sin(a)*3.95], [0,0,0], [.12,.08,.12], i%3 === 0 ? '#ff6a5a' : i%3 === 1 ? '#9affc8' : '#ffe6a0', true); if (i%2 === 0) P(box, [Math.cos(a)*2.4,.32,Math.sin(a)*2.4], [0,-a,0], [1.6,.04,.1], dark); }
      P(lathe([[0,0],[.75,-.05],[.6,-.18],[0,-.2]], 32), [0,-.62,0], [-Math.PI/2,0,0], [1,1,1], '#fff1b8', true); break; }
    case 'mother': {
      P(lathe([[0,2.4],[2.4,2.2],[3.6,1.4],[5,1.2],[7.5,.6],[10,.15],[10.2,0],[10,-.2],[7,-.8],[4,-1.1],[0,-1.25]], 64), [0,0,0], [-Math.PI/2,0,0], [1,1,1], dark);
      P(lathe([[0,2.6],[1.6,2.5],[2.4,2.2],[2.6,1.8]], 32), [0,0,0], [-Math.PI/2,0,0], [1,1,1], hull);
      for (let k=0;k<4;k++) P(tor, [0,-.9 + k*.05,0], [Math.PI/2,0,0], [2.4+k*2.2, 2.4+k*2.2, 2.6], W, true);
      for (let i=0;i<16;i++){ const a = i/16*Math.PI*2; P(rbox(3.4,.45,.5,.12), [Math.cos(a)*6.5,1.0,Math.sin(a)*6.5], [0,-a,0], [1,1,1], i%2 ? mid : hull); P(sph, [Math.cos(a)*10,0,Math.sin(a)*10], [0,0,0], [.28,.2,.28], '#ff8060', true); }
      for (let i=0;i<80;i++){ const a = R()*Math.PI*2, rr = 2.6 + R()*6.5; P(rbox(.3+R()*.6, .15+R()*.35, .3+R()*.6, .05), [Math.cos(a)*rr, 1.2 + (1 - rr/10)*.9, Math.sin(a)*rr], [0,-a,0], [1,1,1], R() < .5 ? mid : hull); }
      P(lathe([[0,0],[1.6,-.05],[1.2,-.4],[0,-.5]], 32), [0,-1.2,0], [-Math.PI/2,0,0], [1,1,1], '#ffd9a0', true); break; }
    case 'crescent': {
      const pts = []; for (let i=0;i<=24;i++){ const a = -1.25 + i/24*2.5; pts.push([Math.sin(a)*9, Math.cos(a)*9 - 9]); } for (let i=24;i>=0;i--){ const a = -1.25 + i/24*2.5, w = 1 - Math.pow(Math.abs(a)/1.25, 2); pts.push([Math.sin(a)*(9 - 3.2*w - .3), Math.cos(a)*(9 - 3.2*w - .3) - 9]); }
      P(wing(pts, .9, .3), [0,0,0], [0,0,0], [1,1,1], hull); P(wing(pts.map(([x,z]) => [x*.97, z*.97 - .1]), .4, .12), [0,.45,0], [0,0,0], [1,1,1], mid);
      for (let i=0;i<=20;i++){ const a = -1.2 + i/20*2.4; P(box, [Math.sin(a)*9.05, 0, Math.cos(a)*9.05 - 9], [0,a,0], [.5,.08,.06], W, true); }
      P(rbox(1.6,1.1,1.6,.25), [0,1,-.4], [0,0,0], [1,1,1], hull); P(box, [0,1.4,.42], [0,0,0], [1.2,.14,.03], '#ff5a4a', true); greebleR([0,.6,-2.5], [8,.2,3], 40, 't'); break; }
    case 'organic': {
      P(lathe([[0,3.2],[.5,2.7],[1.05,1.8],[1.3,.8],[1.15,0],[1.35,-.9],[1.1,-1.9],[.6,-2.7],[.2,-3.1],[0,-3.1]], 32), [0,0,0], [0,0,0], [1,.82,1], dark);
      P(lathe([[0,2.4],[.5,1.9],[.9,.9],[.9,-.4],[0,-.6]], 24), [0,.35,.3], [0,0,0], [1,.7,1], hull); P(lathe([[0,.6],[.3,.4],[.36,0],[0,-.1]], 16), [0,.62,2.2], [0,0,0], [1,.6,1], '#d6ff9a', true);
      for (let i=0;i<7;i++){ const a = i/7*Math.PI*2; const pts = [[Math.cos(a)*.9, Math.sin(a)*.75, -2.2], [Math.cos(a)*1.6, Math.sin(a)*1.3, -3.2], [Math.cos(a)*1.2, Math.sin(a)*1.6, -4.4], [Math.cos(a)*1.9, Math.sin(a)*1.1, -5.4]]; P(tube(pts, .12 - i*.004), [0,0,0], [0,0,0], [1,1,1], i%2 ? dark : mid); }
      for (let i=0;i<9;i++) P(torT, [0,0,-1.8+i*.45], [0,0,0], [1.28 - Math.abs(i-4)*.07, 1.0 - Math.abs(i-4)*.05, .35], mid);
      for (let i=0;i<6;i++) P(lathe([[0,.2],[.08,.1],[.06,-.1],[0,-.15]], 10), [Math.cos(i)*.9, .7 + Math.sin(i)*.2, -1.4 + i*.6], [0,0,0], [1,1,1], acc, true); break; }
    case 'seed': {
      P(lathe([[0,2.8],[.5,2.2],[1.1,1],[1.25,0],[1.05,-1.1],[.6,-2],[0,-2.4]], 32), [0,0,0], [0,0,0], [1,1,1], hull);
      for (let i=0;i<6;i++){ const a = i/6*Math.PI*2; P(lathe([[0,2],[.25,1.4],[.32,0],[.2,-1.4],[0,-1.8]], 16), [Math.cos(a)*1.05, Math.sin(a)*1.05, -.3], [0,0,0], [1,1,1], i%2 ? lite : mid); P(box, [Math.cos(a)*1.38, Math.sin(a)*1.38, -.3], [0,0,a], [.02,.08,2.4], acc, true); }
      P(lathe([[0,.6],[.4,.3],[.5,0],[0,-.1]], 20), [0,0,2.4], [0,0,0], [1,1,1], acc, true); P(cyl, [0,0,-2.42], [Math.PI/2,0,0], [.45,.04,.45], '#c8f0ff', true); break; }
    case 'cube': {
      P(rbox(2,2,2,.18), [0,0,0], [0,0,0], [1,1,1], hull);
      for (let i=0;i<3;i++) [-1,1].forEach(s => { const p = [0,0,0]; p[i] = s*1.02; const sc = [1.3,1.3,1.3]; sc[i] = .03; P(rbox(sc[0],sc[1],sc[2],.02), p, [0,0,0], [1,1,1], mid); const q = [0,0,0]; q[i] = s*1.04; const sq = [.85,.85,.85]; sq[i] = .01; P(box, q, [0,0,0], sq, i === 1 ? '#ffe6a0' : '#86ccff', true); });
      greebleR([0,0,0], [2,2,2], 24); break; }
    case 'ring': {
      P(torT, [0,0,0], [Math.PI/2,0,0], [6,6,3.4], hull); P(tor, [0,.0,0], [Math.PI/2,0,0], [6.05,6.05,2.6], W, true);
      for (let i=0;i<32;i++){ const a = i/32*Math.PI*2; P(rbox(.55,1.6,1.05,.12), [Math.cos(a)*6,0,Math.sin(a)*6], [0,-a,0], [1,1,1], i%4 ? mid : lite); if (i%2) P(box, [Math.cos(a)*6.3,.4,Math.sin(a)*6.3], [0,-a,0], [.02,.3,.5], W, true); }
      for (let i=0;i<6;i++){ P(cyl8, [3,0,0], [0,0,Math.PI/2], [.12,6,.12], dark); parts[parts.length-1].m.premultiply(new T.Matrix4().makeRotationY(i/6*Math.PI*2)); }
      P(lathe([[0,1.8],[.8,1.6],[1.2,.8],[1.25,-.8],[.8,-1.6],[0,-1.8]], 32), [0,0,0], [-Math.PI/2,0,0], [1,1,1], lite); P(sph, [0,1.75,0], [0,0,0], [.6,.35,.6], GB, true);
      [-1,1].forEach(s => { P(box, [0,s*2.6,0], [0,0,0], [4.2,.04,1.3], '#1c3466'); P(box, [0,s*2.6,0], [0,0,0], [4.25,.02,.05], '#c9a24a'); P(cyl8, [0,s*2.1,0], [0,0,0], [.06,1,.06], dark); }); break; }
    case 'modst': {
      P(lathe([[0,3.8],[.5,3.6],[.8,3.2],[.8,-3.2],[.5,-3.6],[0,-3.8]], 24), [0,0,0], [0,0,0], [1,1,1], hull); P(lathe([[0,2.6],[.45,2.4],[.65,2],[.65,-2],[.45,-2.4],[0,-2.6]], 24), [0,0,0], [0,Math.PI/2,0], [1,1,1], lite); P(sph, [0,0,0], [0,0,0], [1.15,1.15,1.15], hull);
      [-1,1].forEach(s => { [0,1,2].forEach(k => { P(box, [s*(2.2+k*1.3),0,0], [0,0,0], [1.2,.04,1.7], '#1c3466'); P(box, [s*(2.2+k*1.3),.02,0], [0,0,0], [1.22,.01,.04], '#c9a24a'); }); P(cyl8, [s*3.4,0,0], [0,0,Math.PI/2], [.05,3.8,.05], dark);
        P(box, [s*1.7,1.05,0], [0,0,0], [1.5,.03,.9], '#eef1f4'); P(lathe([[0,.6],[.6,.4],[.7,0],[.6,-.4],[0,-.6]], 20), [0,0,s*3.9], [0,0,0], [1,1,1], mid); });
      windows(.81, 0, -2.8, 2.8, 12); windows(-.81, 0, -2.8, 2.8, 12); greebleR([0,0,0], [1.6,1.6,6.4], 16); break; }
    case 'sphere': {
      P(sph, [0,0,0], [0,0,0], [6,6,6], hull); P(torT, [0,0,0], [Math.PI/2,0,0], [6.1,6.1,.8], dark); P(tor, [0,0,0], [Math.PI/2,.45,0], [7.8,7.8,2], mid); P(tor, [0,0,0], [Math.PI/2,-.6,0], [8.5,8.5,2], mid);
      for (let i=0;i<140;i++){ const a = R()*Math.PI*2, b2 = (R()-.5)*2.9, rr = 6.02; P(box, [Math.cos(a)*Math.cos(b2)*rr, Math.sin(b2)*rr, Math.sin(a)*Math.cos(b2)*rr], [0,-a,b2], [.05,.12+R()*.2,.25+R()*.5], i%3 ? W : mid, i%3 > 0); }
      for (let k=-2;k<=2;k++) if (k) P(tor, [0,k*1.9,0], [Math.PI/2,0,0], [Math.sqrt(36-k*k*3.61), Math.sqrt(36-k*k*3.61), 1], dark); break; }
    case 'spire': {
      P(lathe([[0,9],[.25,8],[.55,5],[.75,2],[.85,0],[.75,-2],[.55,-5],[.25,-8],[0,-9]], 32), [0,0,0], [-Math.PI/2,0,0], [1,1,1], hull);
      P(torT, [0,0,0], [Math.PI/2,0,0], [4.6,4.6,2.6], hull); P(lathe([[0,.7],[1.8,.6],[2.6,.2],[2.6,-.2],[1.8,-.6],[0,-.7]], 32), [0,0,0], [-Math.PI/2,0,0], [1,1,1], mid);
      for (let i=0;i<3;i++){ P(rbox(4,.3,.3,.1), [2.4,0,0], [0,0,0], [1,1,1], dark); parts[parts.length-1].m.premultiply(new T.Matrix4().makeRotationY(i/3*Math.PI*2)); }
      [-3.2,3.2].forEach(y => { P(tor, [0,y,0], [Math.PI/2,0,0], [2.4,2.4,4], mid); for (let i=0;i<3;i++){ P(rbox(2.4,.14,.14,.05), [1.2,y,0], [0,0,0], [1,1,1], dark); parts[parts.length-1].m.premultiply(new T.Matrix4().makeRotationY(i/3*Math.PI*2 + .5)); } });
      for (let i=0;i<28;i++) P(box, [Math.cos(i/28*Math.PI*2)*4.64, 0, Math.sin(i/28*Math.PI*2)*4.64], [0,-i/28*Math.PI*2,0], [.02,.22,.4], W, true); break; }
    case 'colony': {
      P(lathe([[0,7.6],[1.4,7.4],[2,6.8],[2,-6.8],[1.4,-7.4],[0,-7.6]], 40), [0,0,0], [0,0,0], [1,1,1], hull);
      for (let i=0;i<3;i++){ const a = i/3*Math.PI*2; P(box, [Math.cos(a)*2.02, Math.sin(a)*2.02, 0], [0,0,a + Math.PI/2], [.95,.02,12.6], '#9ec7ff', true); P(box, [Math.cos(a + Math.PI/3)*2.9, Math.sin(a + Math.PI/3)*2.9, -1], [0,0,a + Math.PI/3 + Math.PI/2], [1.8,.03,12], '#cfd8e6'); }
      [-1,1].forEach(s => P(torT, [0,0,s*6.4], [0,0,0], [2.15,2.15,1.2], mid)); P(torT, [0,0,-8], [0,0,0], [3.2,3.2,2], mid); for (let i=0;i<6;i++){ const a = i/6*Math.PI*2; P(lathe([[0,.5],[.3,.3],[.35,-.3],[0,-.5]], 12), [Math.cos(a)*3.2,Math.sin(a)*3.2,-8], [0,0,0], [1,1,1], lite); } break; }
    case 'rockbase': {
      P(rock(1.0), [0,0,0], [.3,.5,.1], [4,3.2,3.6], '#6c6258'); P(rock(2.0), [2.2,1,1], [0,0,0], [2,1.6,2], '#5a524a');
      for (let i=0;i<30;i++){ const a = R()*Math.PI*2, b2 = (R()-.3)*1.2; const pp = [Math.cos(a)*Math.cos(b2)*3.5, Math.sin(b2)*2.9 + .4, Math.sin(a)*Math.cos(b2)*3.3]; P(rbox(.3+R()*.8, .3+R()*1, .3+R()*.8, .06), pp, [0,-a,0], [1,1,1], R() < .5 ? hull : mid); if (R() < .6) P(box, pp.map((v,j) => v + (j === 1 ? .55 : 0)), [0,-a,0], [.4, .04, .1], W, true); }
      P(cyl8, [0,3.4,0], [0,0,0], [.08,2.4,.08], dark); P(sph, [0,4.7,0], [0,0,0], [.2,.2,.2], '#ff6a5a', true); P(lathe([[0,0],[.9,.15],[1,.3]], 20), [-1.6,3,.8], [-1,0,0], [1,1,1], lite); break; }
    case 'pod': {
      P(lathe([[0,1.5],[.4,1.2],[.85,.4],[.95,-.3],[.9,-.8],[.5,-1.1],[0,-1.1]], 28), [0,0,0], [0,0,0], [1,1,1], hull); P(lathe([[0,.5],[.3,.35],[.38,0],[0,-.1]], 16), [0,.5,.6], [0,0,0], [1,.7,1], '#16304e');
      P(tor, [0,0,-.2], [0,0,0], [.96,.96,1.6], acc); for (let i=0;i<3;i++){ const a = i/3*Math.PI*2; P(wing([[0,-.4],[0,-1.2],[.6,-1.3],[.4,-.6]], .05), [Math.cos(a)*.8, Math.sin(a)*.8, 0], [0,0,a - Math.PI/2], [1,1,1], dark); }
      P(cyl, [0,0,-1.12], [Math.PI/2,0,0], [.4,.04,.4], GO, true); break; }
    case 'roadster': {
      const body = [[2.22,.02],[2.25,.2],[2.05,.36],[1.4,.46],[.5,.5],[-.9,.52],[-1.7,.5],[-2.15,.42],[-2.24,.22],[-2.2,.02],[-1.75,-.06],[1.75,-.06]];
      P(prof(body, 1.8, .2), [0,.18,0], [0,0,0], [1,1,1], '#c8102e'); P(prof([[.5,.5],[-.95,.52],[-.95,.38],[.5,.36]], 1.42, .04), [0,.2,0], [0,0,0], [1,1,1], '#111317');
      [[-.83,1.42],[.83,1.42],[-.83,-1.38],[.83,-1.38]].forEach(([x,z]) => { P(lathe([[0,.15],[.37,.15],[.4,.09],[.4,-.09],[.37,-.15],[0,-.15]], 28), [x,.05,z], [0,Math.PI/2,0], [1,1,1], '#131313'); P(cyl, [x + (x > 0 ? .13 : -.13),.05,z], [0,0,Math.PI/2], [.25,.03,.25], '#c9ccd2'); for (let k=0;k<5;k++) P(box, [x + (x > 0 ? .15 : -.15),.05,z], [k*Math.PI/5,0,0], [.02,.42,.05], '#9a9ea6'); });
      P(rbox(1.5,.5,.05,.02), [0,.88,.42], [-1.0,0,0], [1,1,1], '#9fc8ee'); P(rbox(1.56,.06,.08,.02), [0,1.08,.28], [-1.0,0,0], [1,1,1], '#111317');
      [-.38,.38].forEach(x => { P(rbox(.5,.5,.14,.08), [x,.75,-.62], [-.25,0,0], [1,1,1], '#1a1c22'); P(rbox(.5,.12,.5,.06), [x,.56,-.38], [0,0,0], [1,1,1], '#1a1c22'); });
      [-.55,.55].forEach(x => { P(rbox(.36,.08,.1,.03), [x,.5,2.23], [0,0,0], [1,1,1], '#fff6d8', true); P(rbox(.34,.06,.05,.02), [x,.57,-2.22], [0,0,0], [1,1,1], '#ff2a2a', true); });
      P(rbox(.42,.5,.32,.12), [-.38,.92,-.5], [-.15,0,0], [1,1,1], '#f2f2f2'); P(sph, [-.38,1.33,-.48], [0,0,0], [.21,.23,.21], '#f2f2f2'); P(sph, [-.38,1.34,-.3], [0,0,0], [.15,.13,.06], '#1a2230');
      P(rbox(.12,.12,.55,.05), [-.12,.92,-.15], [-.3,0,.2], [1,1,1], '#f2f2f2'); P(rbox(.12,.12,.55,.05), [-.66,.82,-.3], [-.2,0,-.5], [1,1,1], '#f2f2f2'); P(rbox(.22,.12,.18,.04), [-.38,.75,-.85], [0,0,0], [1,1,1], '#d8d8d8'); break; }
    case 'dart': {
      P(lathe([[0,4.2],[.1,3.4],[.26,1.8],[.34,0],[.3,-1.6],[.2,-2.2],[0,-2.2]]), [0,0,0], [0,0,0], [1,.9,1], hull); P(lathe([[0,1],[.13,.8],[.19,.3],[.16,-.2],[0,-.4]], 16), [0,.22,.9], [0,0,0], [1,.7,1], '#16304e');
      P(tor, [0,0,1.9], [0,0,0], [.27,.25,1.5], acc); P(tor, [0,0,-1.2], [0,0,0], [.33,.3,1.5], acc);
      for (let i=0;i<3;i++){ const a = i/3*Math.PI*2 + Math.PI/2; P(wing([[.2,-.7],[.2,-2.1],[1.15,-2.5],[.9,-1.5]], .05), [0,0,0], [0,0,a], [1,1,1], i ? lite : mid); }
      P(cyl, [0,0,-2.21], [Math.PI/2,0,0], [.18,.04,.18], GB, true); break; }
    case 'manta': {
      P(wing([[0,2.4],[1.2,.8],[3.6,-.6],[3.9,-1.3],[2.2,-1.1],[.9,-1.7],[0,-1.4],[-.9,-1.7],[-2.2,-1.1],[-3.9,-1.3],[-3.6,-.6],[-1.2,.8]], .34, .15), [0,0,0], [0,0,0], [1,1,1], hull);
      P(lathe([[0,2],[.35,1.4],[.5,.2],[.4,-1],[0,-1.4]]), [0,.16,0], [0,0,0], [1,.5,1], mid); P(lathe([[0,.9],[.2,.7],[.28,.2],[0,-.1]], 16), [0,.34,.9], [0,0,0], [1,.6,1], '#16304e');
      [-1,1].forEach(s => { P(wing([[1.3,.5],[3.4,-.7],[3.5,-.95],[1.3,-.2]].map(([x,z]) => [x*s,z]), .36, .02), [0,0,0], [0,0,0], [1,1,1], acc); P(lathe([[0,.5],[.2,.3],[.26,-.4],[.22,-.9],[0,-.9]], 16), [s*.6,.05,-.8], [0,0,0], [1,1,1], dark); P(cyl, [s*.6,.05,-1.71], [Math.PI/2,0,0], [.2,.04,.2], GO, true);
        P(wing([[0,-.6],[0,-1.3],[.5,-1.5],[.4,-.9]], .05), [s*2.6,.1,0], [0,0,s*-1.2], [1,1,1], dark); P(sph, [s*3.85,0,-1.2], [0,0,0], [.07,.07,.07], s < 0 ? '#ff5050' : '#50ff80', true); }); break; }
    case 'gunship': {
      P(lathe([[0,2.2],[.3,1.8],[.55,.9],[.6,-.4],[.45,-1.2],[0,-1.4]]), [0,.1,.6], [0,0,0], [1,.85,1], hull); P(lathe([[0,.9],[.22,.7],[.3,.2],[0,-.1]], 16), [0,.5,1.5], [0,0,0], [1,.7,1], '#16304e');
      [-1,1].forEach(s => { P(rbox(.5,.55,4.6,.16), [s*1.35,0,-.6], [0,0,0], [1,1,1], mid); P(lathe([[0,.5],[.2,.3],[.25,0]], 14), [s*1.35,0,1.7], [0,0,0], [1,1,1], lite); P(cyl8, [s*1.35,-.2,2.2], [Math.PI/2,0,0], [.05,1.4,.05], dark); P(cyl8, [s*1.55,-.2,2.0], [Math.PI/2,0,0], [.04,1,.04], dark);
        P(wing([[.4,.6],[1.2,.3],[1.2,-.9],[.4,-.6]].map(([x,z]) => [x*s,z]), .12), [0,0,0], [0,0,0], [1,1,1], lite); P(wing([[0,-2],[0,-2.9],[.8,-3.1],[.6,-2.3]], .06), [s*1.35,.25,0], [0,0,-Math.PI/2], [1,1,1], acc); P(cyl, [s*1.35,0,-2.92], [Math.PI/2,0,0], [.2,.04,.2], GO, true);
        P(rbox(.3,.3,.9,.08), [s*1.9,-.1,-.2], [0,0,0], [1,1,1], dark); });
      P(wing([[-1.35,-2.3],[1.35,-2.3],[1.35,-2.8],[-1.35,-2.8]], .07), [0,.55,0], [0,0,0], [1,1,1], hull); break; }
    case 'lander': {
      P(rbox(2,1.3,3,.32), [0,0,0], [0,0,0], [1,1,1], hull); P(rbox(1.6,.5,1,.2), [0,.25,1.35], [.25,0,0], [1,1,1], '#16304e'); P(box, [0,.3,1.86], [.25,0,0], [1.3,.06,.02], W, true);
      [[-1,1],[1,1],[-1,-1],[1,-1]].forEach(([sx,sz]) => { P(cyl8, [sx*1.15,-.85,sz*1.15], [sz*-.35,0,sx*.35], [.06,1.1,.06], dark); P(cyl, [sx*1.33,-1.35,sz*1.33], [0,0,0], [.26,.06,.26], mid); P(rbox(.4,.5,.8,.12), [sx*1.12,.15,sz*.7], [0,0,0], [1,1,1], sz > 0 ? acc : mid); });
      P(cyl8, [.5,.9,-.6], [0,0,0], [.04,.6,.04], dark); P(lathe([[0,0],[.34,.06],[.38,.13]], 16), [.5,1.2,-.6], [-Math.PI/2.3,0,0], [1,1,1], lite); P(lathe([[0,.1],[.3,0],[.5,-.5],[0,-.5]], 18), [0,-.7,0], [Math.PI/2,0,0], [1,1,1], dark);
      [-.5,.5].forEach(x => { P(lathe([[0,0],[.26,-.06],[.32,-.4],[0,-.4]], 16), [x,0,-1.5], [0,0,0], [1,1,1], dark); P(cyl, [x,0,-1.91], [Math.PI/2,0,0], [.26,.04,.26], GO, true); }); greebleR([0,0,0], [2,1.3,3], 10, 'ts'); break; }
    case 'yacht': {
      P(prof([[5.2,0],[3.4,.36],[0,.56],[-3,.46],[-3.7,.1],[-3.7,-.3],[0,-.46],[3.4,-.2]], 1.3, .3), [0,0,0], [0,0,0], [1,1,1], lite);
      P(prof([[1.8,.5],[.3,.95],[-1.5,.95],[-2.3,.5]], .8, .18), [0,.03,0], [0,0,0], [1,1,1], '#16304e'); P(prof([[5.2,-.02],[3.4,.1],[-3.7,.02],[-3.7,-.08],[3.4,-.06]], 1.36, .02), [0,0,0], [0,0,0], [1,1,1], '#c9a24a');
      [-1,1].forEach(s => { P(wing([[.5,.4],[2.4,-2.2],[2.5,-2.9],[.5,-2.4]].map(([x,z]) => [x*s,z]), .07), [0,-.05,0], [0,0,0], [1,1,1], hull); P(lathe([[0,.9],[.16,.6],[.22,0],[.22,-1.2],[.18,-1.5],[0,-1.5]], 18), [s*.75,-.1,-2.6], [0,0,0], [1,1,1], mid); P(cyl, [s*.75,-.1,-4.11], [Math.PI/2,0,0], [.17,.04,.17], GB, true); windows(s*.66, .12, -2.4, 2.4, 10); });
      P(wing([[0,-1.8],[0,-3.4],[1.3,-3.9],[1,-2.6]], .06), [0,.45,0], [0,0,-Math.PI/2], [1,1,1], acc); break; }
    case 'tanker': {
      P(cyl, [0,0,-.5], [Math.PI/2,0,0], [.3,11,.3], dark); for (let i=0;i<4;i++){ P(sph, [0,0,-3.6+i*2.2], [0,0,0], [1.15,1.15,1.05], i%2 ? lite : hull); P(tor, [0,0,-3.6+i*2.2], [0,0,0], [1.17,1.17,1.4], acc); P(torT, [0,0,-2.5+i*2.2], [0,0,0], [.5,.5,.6], mid); }
      [-1,1].forEach(s => { P(cyl8, [s*1.25,0,-.3], [Math.PI/2,0,0], [.07,8.6,.07], mid); P(cyl8, [0,s*1.25,-.3], [Math.PI/2,0,0], [.07,8.6,.07], mid); });
      P(rbox(1.5,1.1,1.8,.3), [0,.1,5.4], [0,0,0], [1,1,1], hull); P(box, [0,.35,6.31], [0,0,0], [1.1,.2,.02], W, true); P(rbox(1.8,1.6,1.4,.3), [0,0,-6.2], [0,0,0], [1,1,1], mid);
      [[-.5,.4],[.5,.4],[0,-.4]].forEach(([x,y]) => { P(lathe([[0,0],[.3,-.06],[.4,-.5],[0,-.5]], 16), [x,y,-6.9], [0,0,0], [1,1,1], dark); P(cyl, [x,y,-7.41], [Math.PI/2,0,0], [.32,.04,.32], GO, true); }); break; }
    case 'dreadnought': {
      [-1,1].forEach(s => { P(prof([[8.5,0],[5.5,.62],[-6,.85],[-7.2,.3],[-7.2,-.6],[5,-.42]], 1.7, .22), [s*1.75,0,0], [0,0,0], [1,1,1], hull); P(prof([[4,.6],[1,.95],[-5,.95],[-5.6,.7]], 1.1, .1), [s*1.75,.12,0], [0,0,0], [1,1,1], mid); windows(s*2.62, .1, -6, 5, 22); windows(s*.88, .1, -6, 5, 22);
        [3,0,-3].forEach(z => { P(lathe([[0,.28],[.36,.22],[.46,0]], 16), [s*1.75,1.1,z], [-Math.PI/2,0,0], [1,1,1], dark); P(cyl8, [s*1.75,1.24,z+.6], [Math.PI/2,0,0], [.06,1.1,.06], mid); });
        [.35,-.3].forEach(y => { P(lathe([[0,0],[.3,-.06],[.4,-.5],[0,-.5]], 16), [s*1.75,y,-7.2], [0,0,0], [1,1,1], dark); P(cyl, [s*1.75,y,-7.71], [Math.PI/2,0,0], [.33,.04,.33], GB, true); }); });
      P(rbox(2.2,.5,9,.15), [0,.15,-1.5], [0,0,0], [1,1,1], dark); P(rbox(1.3,1.6,2.2,.25), [0,1.2,-2.6], [0,0,0], [1,1,1], hull); P(rbox(2.4,.3,.8,.1), [0,2.1,-2.5], [0,0,0], [1,1,1], mid); P(box, [0,2.12,-2.08], [0,0,0], [1.9,.09,.03], W, true);
      P(box, [0,.42,-1.5], [0,0,0], [.05,.02,8.4], '#7fc8ff', true); greebleR([0,.4,-1.5], [2,.2,8.5], 30, 't'); break; }
    case 'arkship': {
      P(lathe([[0,7.2],[.9,6.5],[1.3,5],[1.3,-5.5],[1,-6.2],[0,-6.4]], 36), [0,0,0], [0,0,0], [1,1,1], hull); P(rbox(1.4,.5,9,.2), [0,-1.3,-.3], [0,0,0], [1,1,1], mid);
      [-3.2,0,3.2].forEach(z => { P(sph, [0,1.05,z], [0,0,0], [1.05,.75,1.35], '#8fd6ff', true); P(tor, [0,1.05,z], [Math.PI/2,0,0], [1.07,1.38,1.2], lite); P(sph, [0,1.0,z], [0,0,0], [.8,.5,1.05], '#4fa86a', true); });
      [-4.8,4.8].forEach(z => P(torT, [0,0,z], [0,0,0], [1.45,1.45,1], mid)); [-1,1].forEach(s => { windows(s*1.31, -.2, -5, 4.6, 26); windows(s*1.25, -.6, -5, 4.6, 26); P(box, [s*2.4,0,-3.5], [0,0,0], [2.2,.04,2.4], '#1c3466'); P(box, [s*2.4,.02,-3.5], [0,0,0], [2.22,.01,.05], '#c9a24a'); });
      [[-.5,.5],[.5,.5],[-.5,-.5],[.5,-.5]].forEach(([x,y]) => { P(lathe([[0,0],[.3,-.06],[.42,-.6],[0,-.6]], 16), [x,y,-6.3], [0,0,0], [1,1,1], dark); P(cyl, [x,y,-6.91], [Math.PI/2,0,0], [.35,.04,.35], GB, true); }); break; }
    case 'probe': {
      P(rbox(.9,.9,1.1,.14), [0,0,0], [0,0,0], [1,1,1], '#c9a24a'); P(lathe([[0,0],[.5,.1],[.7,.3]], 24), [0,0,.6], [0,0,0], [1,1,1], lite); P(cyl8, [0,0,.95], [Math.PI/2,0,0], [.03,.7,.03], dark);
      [-1,1].forEach(s => { P(cyl8, [s*.7,0,0], [0,0,Math.PI/2], [.04,.6,.04], dark); P(box, [s*1.9,0,0], [0,0,0], [1.9,.04,.9], '#1c3466'); P(box, [s*1.9,.02,0], [0,0,0], [1.92,.01,.04], '#c9a24a'); P(box, [s*1.9,.02,0], [0,0,0], [.04,.01,.92], '#c9a24a'); });
      P(cyl8, [.3,.8,-.3], [0,0,0], [.02,.8,.02], dark); P(sph, [.3,1.2,-.3], [0,0,0], [.06,.06,.06], '#ff5050', true); P(sph, [0,-.47,.2], [0,0,0], [.14,.06,.14], GB, true); break; }
    case 'dock': {
      [[-2.4,1.8],[2.4,1.8],[-2.4,-1.8],[2.4,-1.8]].forEach(([x,y]) => { P(rbox(.32,.32,11,.08), [x,y,0], [0,0,0], [1,1,1], hull); for (let i=0;i<10;i++) P(box, [x*.93,y*.93,-4.6+i*1.02], [0,0,0], [.04,.04,.3], W, true); });
      for (let i=0;i<5;i++){ const z = -5+i*2.5; [-1,1].forEach(s => { P(rbox(.22,3.6,.22,.05), [s*2.4,0,z], [0,0,0], [1,1,1], mid); P(rbox(4.8,.22,.22,.05), [0,s*1.8,z], [0,0,0], [1,1,1], mid); }); }
      P(prof([[3.8,0],[2.4,.5],[-3,.62],[-3.4,.2],[-3.4,-.5],[2.2,-.3]], 1.4, .15), [0,-.2,-.5], [0,0,0], [1,1,1], dark); greebleR([0,.4,-1], [1.2,.2,4], 12, 't');
      P(rbox(1.6,.9,2,.2), [0,2.5,1], [0,0,0], [1,1,1], lite); P(box, [0,2.6,2.01], [0,0,0], [1.2,.2,.02], W, true); [-1,1].forEach(s => { P(cyl8, [s*1.4,.9,-2+s], [0,0,s*.6], [.05,2.2,.05], '#e0b040'); P(sph, [s*.8,.1,-2+s], [0,0,0], [.1,.1,.1], '#ffd070', true); P(box, [s*3.6,1.8,0], [0,0,0], [2,.04,3], '#1c3466'); }); break; }
    case 'lattice': {
      P(lathe([[0,1.2],[.9,1],[1.1,.4],[1.1,-.4],[.9,-1],[0,-1.2]], 28), [0,0,0], [-Math.PI/2,0,0], [1,1,1], hull); P(tor, [0,0,0], [Math.PI/2,0,0], [1.14,1.14,2], W, true);
      for (let i=0;i<4;i++){ const a = i/4*Math.PI*2, cx = Math.cos(a), cz = Math.sin(a); P(box, [cx*3.6,0,cz*3.6], [0,-a,0], [5.4,.16,.16], mid); for (let k=0;k<9;k++) P(box, [cx*(1.3+k*.6),0,cz*(1.3+k*.6)], [0,-a,(k%2 ? .78 : -.78)], [.03,.45,.03], dark);
        [-1,1].forEach(s => { P(box, [cx*4.6 - cz*s*1.3, 0, cz*4.6 + cx*s*1.3], [0,-a,0], [2.6,.04,2], '#1c3466'); P(box, [cx*4.6 - cz*s*1.3, .02, cz*4.6 + cx*s*1.3], [0,-a,0], [2.62,.01,.05], '#c9a24a'); }); P(sph, [cx*6.35,0,cz*6.35], [0,0,0], [.1,.1,.1], i%2 ? '#ff5050' : '#50ff80', true); }
      P(cyl8, [0,2.6,0], [0,0,0], [.06,3,.06], dark); P(lathe([[0,0],[.7,.12],[.8,.3]], 20), [0,1.5,0], [-Math.PI/2,0,0], [1,1,1], lite); P(cyl8, [0,-2.2,0], [0,0,0], [.1,2.2,.1], dark); P(rbox(.9,.7,.9,.15), [0,-3.4,0], [0,0,0], [1,1,1], acc); break; }
    case 'halo': {
      P(torT, [0,0,0], [Math.PI/2,0,0], [8,8,5], hull); P(tor, [0,.62,0], [Math.PI/2,0,0], [8.9,8.9,1], mid); P(tor, [0,-.62,0], [Math.PI/2,0,0], [8.9,8.9,1], mid);
      for (let i=0;i<72;i++){ const a = i/72*Math.PI*2, q = h3(n+'hl'+Math.floor(i/3)); P(box, [Math.cos(a)*6.22,0,Math.sin(a)*6.22], [0,-a,0], [.03,1.5,.58], q < .45 ? '#2f6fb0' : q < .85 ? '#3f8f5a' : '#c9b98a', true); }
      for (let i=0;i<24;i++){ const a = i/24*Math.PI*2; P(rbox(.5,2.3,.5,.1), [Math.cos(a)*9.6,0,Math.sin(a)*9.6], [0,-a,0], [1,1,1], i%3 ? dark : lite); } break; }
    // ---- real spacecraft ----
    case 'iss':
      P(box, [0,0,0], [0,0,0], [12,.32,.32], '#d8dade'); for (let i=0;i<24;i++) P(box, [-5.75+i*.5,0,0], [0,0,0], [.03,.36,.36], '#a6a9ae');
      [-5.2,-3.6,3.6,5.2].forEach(x => [-1,1].forEach(s => { P(box, [x,0,s*2.15], [0,0,0], [1.05,.04,3.9], '#283a6e'); for (let k=0;k<8;k++) P(box, [x,.025,s*(.3+k*.48)], [0,0,0], [1.06,.01,.02], '#c9a24a'); P(cyl8, [x,0,s*.25], [Math.PI/2,0,0], [.08,.5,.08], '#999'); }));
      P(cyl, [0,0,0], [Math.PI/2,0,0], [.45,5.2,.45], '#e6e6e6'); P(cyl, [0,-.9,-.6], [0,0,0], [.42,1.6,.42], '#dcdcdc'); P(cyl, [-.95,0,1.7], [0,0,Math.PI/2], [.42,1.9,.42], '#e2e2e2'); P(cyl, [.95,0,1.7], [0,0,Math.PI/2], [.38,1.6,.38], '#e9e9e9');
      P(cyl, [0,0,-3.1], [Math.PI/2,0,0], [.4,1.2,.4], '#d9d9d9'); [-1,1].forEach(s => P(box, [s*1.7,0,-3.1], [0,0,0], [2.2,.04,.7], '#283a6e'));
      [-1.6,1.6].forEach(x => P(box, [x,.65,0], [0,0,0], [.95,.03,2.4], '#f4f4f4')); P(cyl8, [0,.6,1], [0,0,0], [.05,.8,.05], '#888'); break;
    case 'hubble':
      P(cyl, [0,0,.3], [Math.PI/2,0,0], [.75,3.4,.75], '#cfd3d8'); for (let i=0;i<6;i++) P(cyl, [0,0,-1+i*.55], [Math.PI/2,0,0], [.765,.03,.765], '#9a9ea4'); P(cyl, [0,0,-1.9], [Math.PI/2,0,0], [.86,.8,.86], '#8c9198'); P(cyl, [0,0,2.05], [Math.PI/2,0,0], [.76,.12,.76], '#2a2a2a');
      P(box, [0,.82,2.15], [.55,0,0], [1.45,.04,1.3], '#d8dce0'); [-1,1].forEach(s => { panel([s*2,0,-.5], [0,0,0], 2.2, 1.2, '#3b2c62'); P(cyl8, [s*.95,0,-.5], [0,0,Math.PI/2], [.04,.6,.04], '#999'); }); P(cyl8, [.5,-.8,-1], [0,0,0], [.03,.6,.03], '#888'); break;
    case 'jwst':
      for (let i=0;i<5;i++) P(box, [0,-.6-i*.12,0], [0,Math.PI/4,0], [5.4-i*.28,.025,3.3-i*.16], i%2 ? '#b6a6d8' : '#dccfec');
      for (let i=0;i<18;i++){ const q = [[0,0],[1,0],[-1,0],[.5,.866],[-.5,.866],[.5,-.866],[-.5,-.866],[2,0],[-2,0],[1.5,.866],[-1.5,.866],[1.5,-.866],[-1.5,-.866],[1,1.732],[-1,1.732],[0,1.732],[1,-1.732],[-1,-1.732]][i]; if (i === 0) continue; P(cyl6, [q[0]*.52, 1.4 + q[1]*.52*Math.cos(.35), .4 - q[1]*.52*Math.sin(.35)], [Math.PI/2 - .35,0,0], [.29,.05,.29], '#f0c040', true); }
      P(cyl8, [0,2.4,1.7], [-.2,0,0], [.04,1.8,.04], '#888'); P(sph, [0,3.2,1.6], [0,0,0], [.16,.16,.16], '#d8d8d8'); P(box, [0,-1.3,0], [0,0,0], [.8,.5,.8], '#3a3a3a'); P(box, [0,-.1,0], [0,0,0], [.8,1.1,.7], '#202020'); break;
    case 'voyager':
      P(cone, [0,.35,0], [Math.PI,0,0], [1.8,.5,1.8], '#f2f2ec'); P(cyl, [0,.62,0], [0,0,0], [.06,.4,.06], '#ddd'); P(cyl6, [0,-.25,0], [0,0,0], [.75,.45,.75], '#c9a24a');
      P(cyl8, [2.6,-.3,0], [0,0,Math.PI/2], [.03,5,.03], '#999'); P(box, [4.9,-.3,0], [0,0,0], [.4,.25,.25], '#666'); P(cyl8, [-1.6,-.3,0], [0,0,Math.PI/2], [.05,2.4,.05], '#999');
      for (let i=0;i<3;i++) P(cyl, [-2.4-i*.35,-.3,0], [0,0,Math.PI/2], [.18,.3,.18], '#5a5a5a'); P(cyl8, [.3,-.3,1.8], [Math.PI/2,0,0], [.02,3,.02], '#aaa'); P(cyl8, [-.3,-.3,-1.6], [Math.PI/2,0,0], [.02,2.6,.02], '#aaa'); break;
    case 'sputnik':
      P(sph, [0,0,0], [0,0,0], [.6,.6,.6], '#eeeeee'); P(tor, [0,0,0], [0,0,0], [.6,.6,1], '#bbbbbb'); [[.32,.32],[-.32,.32],[.32,-.32],[-.32,-.32]].forEach(([y,x]) => P(cyl8, [x*1.25,y*1.25,-1.5], [Math.PI/2 + y*.28, x*.28, 0], [.02,3,.02], '#c8c8c8')); break;
    case 'mir':
      P(cyl, [0,0,0], [Math.PI/2,0,0], [.5,4,.5], '#e4e4e0'); P(sph, [0,0,2.2], [0,0,0], [.6,.6,.6], '#dcdcd8');
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(([x,y], i) => { P(cyl, [x*1.6,y*1.6,2.2], [0,0,x ? Math.PI/2 : 0], [.42,2.6 - i*.2,.42], '#dcdcd8'); panel([x*2.2 + y*.9,y*2.2 + x*.9,2.2], [0,0,x ? 0 : Math.PI/2], 1.6, .8, '#283a6e'); });
      panel([0,.6,-.6], [0,0,0], 4.6, .9, '#283a6e'); P(cyl, [0,0,-2.4], [Math.PI/2,0,0], [.35,.8,.35], '#d0d0cc'); break;
    case 'skylab':
      P(cyl, [0,0,0], [Math.PI/2,0,0], [.9,4,.9], '#e8e2d2'); P(box, [0,.9,0], [0,0,0], [1.2,.06,3.8], '#c9a24a'); P(cyl, [0,0,2.6], [Math.PI/2,0,0], [.45,1.4,.45], '#d0d0d0'); P(box, [1.75,0,0], [0,0,0], [2.6,.05,1.6], '#283a6e');
      for (let i=0;i<4;i++){ const a = i/4*Math.PI*2+Math.PI/4; P(box, [Math.cos(a)*1.7, Math.sin(a)*1.7, 3.3], [0,0,a], [2,.04,.9], '#283a6e'); } P(cyl, [0,0,3.3], [Math.PI/2,0,0], [.6,.6,.6], '#c8c8c8'); break;
    case 'tiangong':
      P(cyl, [0,0,0], [Math.PI/2,0,0], [.6,5,.6], '#ececec'); P(cyl, [0,0,2.8], [0,0,Math.PI/2], [.55,4.4,.55], '#e6e6e6'); P(sph, [0,0,2.8], [0,0,0], [.72,.72,.72], '#e0e0e0'); P(cyl, [0,0,-3], [Math.PI/2,0,0], [.5,1,.5], '#d8d8d8');
      [-1,1].forEach(s => { panel([s*4,0,2.8], [0,0,0], 3.2, 1.5, '#38284a'); panel([s*1.7,0,-1.6], [0,0,0], 2.4, 1, '#38284a'); }); break;
    case 'apollo':
      P(cone, [0,0,1.4], [Math.PI/2,0,0], [.8,1.2,.8], '#e8e4da'); P(cyl, [0,0,0], [Math.PI/2,0,0], [.8,1.7,.8], '#d8dcdf'); for (let i=0;i<6;i++) P(box, [Math.cos(i)*.81,Math.sin(i)*.81,0], [0,0,i], [.02,.2,1.6], '#b8bcc0');
      P(cone, [0,0,-1.25], [-Math.PI/2,0,0], [.5,.9,.5], '#5a5a5a'); P(box, [.62,.5,.3], [0,0,0], [.3,.3,.3], '#c9a24a'); P(cyl8, [-.4,.7,.2], [0,0,0], [.05,.5,.05], '#999'); P(sph, [-.4,1,.2], [0,0,0], [.25,.05,.25], '#ccc'); break;
    case 'gemini':
      P(cone, [0,0,.9], [Math.PI/2,0,0], [.6,1.2,.6], '#26262a'); P(cyl, [0,0,-.2], [Math.PI/2,0,0], [.6,1,.6], '#ececec'); P(cone, [0,0,-.9], [-Math.PI/2,0,0], [.72,.42,.72], '#dcdcdc'); P(box, [0,.45,.6], [.4,0,0], [.3,.05,.25], '#0b0f18'); break;
    case 'shuttle':
      P(cyl, [0,0,0], [Math.PI/2,0,0], [.55,5,.55], '#f0f0ee'); P(cone, [0,0,2.9], [Math.PI/2,0,0], [.55,.9,.55], '#f0f0ee'); P(sph, [0,0,3.2], [0,0,0], [.3,.3,.4], '#2a2a2a'); P(box, [0,.35,2.2], [0,0,0], [.6,.15,.4], '#1a1a1a');
      P(box, [0,-.32,-.6], [0,0,0], [3.6,.12,2.4], '#2a2a2a'); P(box, [0,-.24,.4], [0,Math.PI/4,0], [1.4,.1,1.4], '#2a2a2a'); P(box, [0,.9,-2.1], [-.3,0,0], [.08,1.6,1], '#f0f0ee'); P(box, [0,.56,-.2], [0,0,0], [.9,.02,3.4], '#e0e0dc');
      [[-.3,-.05],[.3,-.05],[0,.3]].forEach(([x,y]) => engine([x, y, -2.6], .2, '#fff3c0')); break;

  }
  const build = glow => { const pos = [], nor = [], colA = [], uvA = []; parts.filter(p => (p.glow || false) === glow).forEach(p => { const g = (p.g.index ? p.g.toNonIndexed() : p.g.clone()); g.applyMatrix4(p.m); const a = g.attributes.position, nn = g.attributes.normal, uu = g.attributes.uv;
      const us = Math.max(.6, p.m.getMaxScaleOnAxis()) * (p.g.type === 'ExtrudeGeometry' ? .35 : 1.2);
      const sh = glow ? 1 : .92 + h3(n + pos.length)*.16, la = p.g.attributes.position, pl = glow === 'plume'; const src = p.g.index ? null : la; for (let i=0;i<a.count;i++){ const ao = glow ? (pl ? Math.pow(clamp01(.5 - (p.g.index ? 0 : src.getY(i))), 1.6) : 1) : .74 + .26 * (nn.getY(i)*.5 + .5); pos.push(a.getX(i), a.getY(i), a.getZ(i)); nor.push(nn.getX(i), nn.getY(i), nn.getZ(i)); colA.push(p.c.r*sh*ao, p.c.g*sh*ao, p.c.b*sh*ao); uvA.push(uu ? uu.getX(i)*us : 0, uu ? uu.getY(i)*us : 0); } });
    if (!pos.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(colA, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvA, 2)); return g; };
  if (!/iss|hubble|jwst|voyager|sputnik|mir|skylab|tiangong|apollo|gemini|shuttle|roadster|ring$|modst|sphere|spire|colony|rockbase|saucer|mother|cube|probe|dock|lattice|halo/.test(kind)){ const pc = new T.ConeGeometry(1, 1, 20, 6, true).toNonIndexed(), dp = new T.Vector3(), dq = new T.Quaternion(), ds = new T.Vector3(), ax = new T.Vector3();
    parts.filter(p => p.glow === true && p.g === cyl).forEach(p => { p.m.decompose(dp, dq, ds); ax.set(0, 1, 0).applyQuaternion(dq); if (ds.y > .1 || Math.abs(ax.z) < .9) return; const len = ds.x * 4.5;
      [[1, 1, .9], [.55, .6, 1.6]].forEach(([w, l, b]) => { E.set(-Math.PI/2, 0, 0); Q.setFromEuler(E); M.compose(new T.Vector3(dp.x, dp.y, dp.z - len*l/2), Q, new T.Vector3(ds.x*.95*w, len*l, ds.x*.95*w)); parts.push({g: pc, m: M.clone(), c: p.c.clone().multiplyScalar(b), glow: 'plume'}); }); }); }
  const grp = new T.Group(), gh = build(false), gg = build(true), gp = build('plume');
  if (gh) grp.add(new T.Mesh(gh, kind === 'roadster' ? new THREE.MeshPhysicalMaterial({vertexColors: true, metalness: .35, roughness: .28, clearcoat: 1, clearcoatRoughness: .08, envMap: S3.env || null, envMapIntensity: 1.3}) : shipMat()));
  if (gg) grp.add(new T.Mesh(gg, new T.MeshBasicMaterial({vertexColors: true})));
  const bb = new T.Box3().setFromObject(grp), sz = new T.Vector3(); bb.getSize(sz); const k = 1 / Math.max(sz.x, sz.y, sz.z); const ctr = new T.Vector3(); bb.getCenter(ctr); grp.children.forEach(m => { m.geometry.translate(-ctr.x, -ctr.y, -ctr.z); m.geometry.scale(k, k, k); });
  if (gp){ gp.translate(-ctr.x, -ctr.y, -ctr.z); gp.scale(k, k, k); if (!_plumeMat) _plumeMat = new T.MeshBasicMaterial({vertexColors: true, transparent: true, opacity: .6, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide}); const pm = new T.Mesh(gp, _plumeMat); pm.userData.plume = true; grp.add(pm); }
  return grp;
}

const PLV = `varying vec3 vN; varying vec3 vP; varying vec2 vUv; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PLF = `uniform sampler2D map; uniform vec3 lightPos; uniform vec3 atmo; uniform float atmoK; uniform float alphaK; uniform float bumpK; uniform float specK; uniform sampler2D night; uniform float nightK; uniform float nightSelf; uniform float ringOn; uniform vec3 ringC; uniform vec3 ringN; uniform vec2 ringR; uniform float flow; uniform float time; varying vec3 vN; varying vec3 vP; varying vec2 vUv;
vec3 bumpN(vec3 N, float h){ vec3 dpx = dFdx(vP), dpy = dFdy(vP); float dhx = dFdx(h), dhy = dFdy(h); vec3 r1 = cross(dpy, N), r2 = cross(N, dpx); float det = dot(dpx, r1); if (abs(det) < 1e-9) return N; vec3 g = sign(det) * (dhx * r1 + dhy * r2); return normalize(abs(det) * N - bumpK * g); }
void main(){ vec2 uv = vUv; if (flow > 0.0) uv.x += time * flow * (0.55 + 0.45 * sin(vUv.y * 37.0) + 0.25 * sin(vUv.y * 91.0)) * 0.004; vec4 tx = texture2D(map, uv); vec3 N0 = normalize(vN); float h = dot(tx.rgb, vec3(.3, .5, .2)); float wm = smoothstep(0.05, 0.2, tx.b - max(tx.r, tx.g) * 0.9); vec3 N = bumpK > 0.0 ? bumpN(N0, h * (1.0 - wm)) : N0; vec3 L = normalize(lightPos - vP), V = normalize(cameraPosition - vP);
  float d = dot(N, L), d0 = dot(N0, L); float lit = smoothstep(-0.06, 0.3, d0) * (0.3 + 0.7 * max(d, 0.0)) + 0.028;
  if (ringOn > 0.0){ float dn = dot(L, ringN); if (abs(dn) > 1e-4){ float tt = dot(ringC - vP, ringN) / dn; if (tt > 0.0){ float rr = length(vP + L * tt - ringC); if (rr > ringR.x && rr < ringR.y){ float q = (rr - ringR.x) / (ringR.y - ringR.x); lit *= 1.0 - ringOn * 0.6 * (0.8 + 0.2 * sin(q * 9.0)) * smoothstep(0.0, 0.08, q) * smoothstep(1.0, 0.85, q) * (1.0 - 0.8 * smoothstep(.52, .56, q) * smoothstep(.6, .56, q)); } } } } float rim = pow(1.0 - max(dot(N0, V), 0.0), 2.6);
  float water = specK * wm; vec3 Hh = normalize(L + V); float sp = water * pow(max(dot(N0, Hh), 0.0), 60.0) * step(0.0, d0);
  vec3 col = tx.rgb * lit + vec3(1.0, .95, .85) * sp * 0.8 + atmo * rim * atmoK * smoothstep(-0.25, 0.4, d0);
  if (nightK > 0.0){ vec3 nl = nightSelf > 0.5 ? max(tx.rgb - vec3(.6), vec3(0.0)) * 2.5 : texture2D(night, vUv).rgb; col += nl * nightK * (1.0 - smoothstep(-0.12, 0.12, d0)); }
  gl_FragColor = vec4(col, tx.a * alphaK); }`;
const RNGV = `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const RNGF = `uniform sampler2D map; uniform vec3 tint; uniform vec3 lightPos; uniform vec3 pc; uniform float pr; uniform float op; varying vec2 vUv; varying vec3 vP;
void main(){ vec4 tx = texture2D(map, vUv); vec3 L = normalize(lightPos - vP); vec3 oc = pc - vP; float tb = dot(oc, L); float sh = 1.0; if (tb > 0.0){ float d2 = dot(oc, oc) - tb*tb; sh = smoothstep(pr*pr*0.92, pr*pr*1.08, d2) * 0.88 + 0.12; }
  gl_FragColor = vec4(tx.rgb * tint * sh, tx.a * op); }`;
const ATV = `varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const ATF = `uniform vec3 col; uniform vec3 lightPos; uniform float k; varying vec3 vN; varying vec3 vP; void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vP), L = normalize(lightPos - vP);
  float f = pow(clamp(-dot(N, V) / 0.3, 0.0, 1.0), 2.2); float day = smoothstep(-0.35, 0.35, dot(-N, L) * -1.0); gl_FragColor = vec4(col * f * k * (0.15 + 0.85 * day), 1.0); }`;
const SUNV = `varying vec3 vO; varying vec3 vN; varying vec3 vP; void main(){ vO = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SUNF = `uniform float time; uniform vec3 c1; uniform vec3 c2; varying vec3 vO; varying vec3 vN; varying vec3 vP;
float hh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(mix(mix(hh(i), hh(i+vec3(1,0,0)), f.x), mix(hh(i+vec3(0,1,0)), hh(i+vec3(1,1,0)), f.x), f.y), mix(mix(hh(i+vec3(0,0,1)), hh(i+vec3(1,0,1)), f.x), mix(hh(i+vec3(0,1,1)), hh(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p){ float a = 0.0, s = .5; for (int i=0;i<5;i++){ a += s * vn(p); p *= 2.07; s *= .5; } return a; }
void main(){ vec3 p = normalize(vO) * 6.0; float t = time * .08; float n = fb(p + vec3(t, -t*.6, t*.3) + fb(p*1.7 - t) * 1.5); float g = fb(p*4.0 + t*2.0);
  float limb = pow(max(dot(normalize(vN), normalize(cameraPosition - vP)), 0.0), .45); vec3 col = mix(c1, c2, smoothstep(.3, .75, n)) * (.75 + g*.45) * (.55 + .6*limb); gl_FragColor = vec4(col, 1.0); }`;
const TEXJOBS = [];
function texJob(spec, w, onDone){ const key = spec[0] + '_' + w; if (TEXC.has(key)) return onDone(TEXC.get(key)); const h = w/2, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, fn = spec[2], alpha = spec[3]; let y = 0;
  TEXJOBS.push({step(budget){ const t0 = performance.now(); while (y < h && performance.now() - t0 < budget){ const lat = (.5 - (y+.5)/h) * Math.PI, cl = Math.cos(lat), sy = Math.sin(lat);
      for (let x=0;x<w;x++){ const lon = (x+.5)/w * Math.PI*2, o = (y*w+x)*4, r = fn(cl*Math.cos(lon), sy, cl*Math.sin(lon), lat, lon); d[o] = r[0]; d[o+1] = r[1]; d[o+2] = r[2]; d[o+3] = alpha ? r[3] : 255; } y++; }
    if (y < h) return false; g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; TEXC.set(key, t); onDone(t); return true; }}); }
const lowTex = spec => makeTex(spec[0] + '_lo', 256, spec[2], spec[3]);

function build3D(){
  const T = THREE, host = $('#fp-3d'), cv = $('#sp3-cv'), K = 3.2, KB = 1.6;
  if (!S3){
    const renderer = new T.WebGLRenderer({canvas: cv, antialias: true});
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const scene = new T.Scene(); scene.background = new T.Color('#03050a');
    const cam = new T.PerspectiveCamera(55, 1, 1, 260000);
    const light = new T.DirectionalLight(0xffffff, .72); light.position.set(.6, .8, 1); cam.add(light); scene.add(cam);
    scene.add(new T.AmbientLight(0xffffff, .32));
    S3 = {renderer, scene, cam, root: null, items: [], sysLabels: [], glow: glowTex(), hi: new T.SphereGeometry(1, 64, 40), lo: new T.SphereGeometry(1, 28, 18), mode: 'orbit',
      target: new T.Vector3(), th: .6, ph: 1.05, dist: 15000, yaw: 0, pitch: 0, move: {x:0, y:0}, keys: new Set(), boost: false, fly: null, last: 0, running: false, sysH: new Map(), camLight: {value: new T.Vector3()}, time: {value: 0}}; S3.black = new T.DataTexture(new Uint8Array([0,0,0,255]), 1, 1); S3.black.needsUpdate = true;
    { const es = new T.Scene(); es.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.ShaderMaterial({side: T.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = mix(vec3(.05,.06,.09), vec3(.28,.33,.45), smoothstep(-.2, 1.0, y)) + vec3(.35,.26,.16) * pow(max(0.0, dot(normalize(vP), normalize(vec3(.8,.2,.4)))), 6.0) * 2.0; gl_FragColor = vec4(c, 1.0); }'})));
      [[0,8,0,6,'#ffffff',1.6],[7,1,3,3,'#9fc8ff',1.2],[-6,-2,-4,2.5,'#ffd8a8',1]].forEach(([x,y,z,sz,c2,k]) => { const m = new T.Mesh(new T.PlaneGeometry(sz, sz), new T.MeshBasicMaterial({color: new T.Color(c2).multiplyScalar(k), side: T.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); });
      const pm = new T.PMREMGenerator(renderer); S3.env = pm.fromScene(es, .03).texture; pm.dispose(); } S3.dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const r = g.createRadialGradient(16,16,0,16,16,16); r.addColorStop(0,'#fff'); r.addColorStop(.5,'rgba(255,255,255,.8)'); r.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0,0,32,32); return new T.CanvasTexture(c); })();
    const stars = new T.BufferGeometry(), P = [], C = []; let rnd = 11; const R = () => (rnd = (rnd*16807) % 2147483647) / 2147483647;
    for (let i=0;i<7000;i++){ const u = R()*2-1, a = R()*Math.PI*2, rr = 60000 + R()*40000, s = Math.sqrt(1-u*u); P.push(6000 + rr*s*Math.cos(a), rr*u, 5000 + rr*s*Math.sin(a)); const k = R(); const col = k < .1 ? [1,.8,.6] : k < .2 ? [.7,.8,1] : [1,1,1]; const b = .4 + R()*.6; C.push(col[0]*b, col[1]*b, col[2]*b); }
    stars.setAttribute('position', new T.Float32BufferAttribute(P, 3)); stars.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    scene.add(new T.Points(stars, new T.PointsMaterial({size: 1.7, sizeAttenuation: false, vertexColors: true})));
    const skyMat = new T.MeshBasicMaterial({color: 0x000000, side: T.BackSide, depthWrite: false}); const sky = new T.Mesh(new T.SphereGeometry(150000, 48, 24), skyMat); sky.position.set(6000, 0, 5000); sky.renderOrder = -1; scene.add(sky);
    const GN = new T.Vector3(.35, .88, .32).normalize(), CORE = new T.Vector3(.8, -.1, -.58).normalize();
    texJob(['sky', 2048, (x,y,z) => { const g = x*GN.x + y*GN.y + z*GN.z, band = Math.exp(-g*g/.018), core = Math.pow(Math.max(0, x*CORE.x + y*CORE.y + z*CORE.z), 6);
      const n = PN.fbm(x*3, y*3, z*3, 5), dust = clamp01((PN.fbm(x*6+5, y*6, z*6, 5) - .45) * 3) * band, neb = PN.fbm(x*1.6+9, y*1.6, z*1.6, 4), neb2 = PN.fbm(x*2.2, y*2.2+20, z*2.2, 4);
      let L = band * (.35 + n*.65) * (1 + core*2.2) * (1 - dust*.75); let col = [L*70 + core*60*band, L*64 + core*40*band, L*72];
      const a = clamp01((neb - .55) * 3) * .5, b2 = clamp01((neb2 - .58) * 3) * .45; col = [col[0] + a*40 + b2*10, col[1] + a*10 + b2*34, col[2] + a*52 + b2*40]; return col.map(q => Math.min(255, q + 3)); }], 2048, t => { skyMat.map = t; skyMat.color.set(0xffffff); skyMat.needsUpdate = true; });
    const dust = new T.BufferGeometry(), D = [];
    for (let i=0;i<3500;i++) D.push(-3000 + R()*18000, (R()-.5)*4000, -1500 + R()*11000);
    dust.setAttribute('position', new T.Float32BufferAttribute(D, 3));
    scene.add(new T.Points(dust, new T.PointsMaterial({color: 0x9fb4ff, map: S3.dot, size: 4, sizeAttenuation: true, transparent: true, opacity: .3, depthWrite: false})));
    bind3D(host, cv);
  }
  const {scene} = S3; if (S3.root) scene.remove(S3.root);
  const ROOT = new T.Group(); S3.root = ROOT; scene.add(ROOT); S3.sysG = new Map(); S3.items = []; S3.sysLabels = []; S3.motion = []; S3.comets = []; S3.flyers = [];
  const glowMat = (c, o) => new T.SpriteMaterial({map: S3.glow, color: new T.Color(c), transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending});
  const labels = $('#sp3-lbl'); labels.innerHTML = '';
  const planetMat = (tex, lightU, atmo, k, alpha, bump = 0, spec = 0) => new T.ShaderMaterial({uniforms: {map: {value: tex}, lightPos: lightU, atmo: {value: new T.Color(atmo || '#000')}, atmoK: {value: atmo ? (k || .9) : .25}, alphaK: {value: 1}, bumpK: {value: bump}, specK: {value: spec}, night: {value: S3.black}, nightK: {value: 0}, nightSelf: {value: 0}, ringOn: {value: 0}, ringC: {value: new T.Vector3()}, ringN: {value: new T.Vector3(0,1,0)}, ringR: {value: new T.Vector2()}, flow: {value: 0}, time: S3.time}, vertexShader: PLV, fragmentShader: PLF, transparent: !!alpha, depthWrite: !alpha, extensions: {derivatives: true}});
  const vis = SPACE.filter(S => !S.realm && S.b.some(bodyVis)); let bx = [1e9, -1e9, 1e9, -1e9];
  vis.forEach(S => { const root = new T.Group(); ROOT.add(root); S3.sysG.set(S, root);
    const sh = (h3(S.n) - .5) * 1800, cx = S.x*K, cz = S.y*K; S3.sysH.set(S, sh); const C0 = new T.Vector3(cx, sh, cz);
    const solar = S.n === 'Sonnensystem';
    const ext = solar ? 1750 : (Math.max(...S.b.map(b => Math.hypot(b[1], b[2]))) + 120) * KB;
    bx = [Math.min(bx[0], cx-ext), Math.max(bx[1], cx+ext), Math.min(bx[2], cz-ext), Math.max(bx[3], cz+ext)];
    if (!solar){ const neb = new T.Sprite(glowMat(S.c, .08)); neb.position.copy(C0); neb.scale.set(ext*2.4, ext*2.4, 1); root.add(neb);
      if (!S3.puffs){ S3.puffs = [0,1,2,3].map(v => { const c = document.createElement('canvas'); c.width = c.height = 256; const g2 = c.getContext('2d'), im = g2.createImageData(256, 256);
        for (let y=0;y<256;y++) for (let x=0;x<256;x++){ const dx = x/128-1, dy = y/128-1, rr = Math.hypot(dx, dy), n = PN.fbm(dx*2.2+v*7, dy*2.2, v*3.1, 5), a = clamp01((1 - rr) * 1.6) * clamp01(n*1.8 - .55); const o = (y*256+x)*4; im.data[o] = im.data[o+1] = im.data[o+2] = 255; im.data[o+3] = a*255; }
        g2.putImageData(im, 0, 0); return new T.CanvasTexture(c); }); }
      const hc = {}; new T.Color(S.c).getHSL(hc); const np = 7 + Math.floor(h3(S.n+'np')*5);
      for (let i=0;i<np;i++){ const q = h3(S.n+'p'+i), a = q*Math.PI*2, rr = ext*(.15 + h3(S.n+'r'+i)*.75); const col = new T.Color().setHSL((hc.h + (h3(S.n+'h'+i)-.5)*.18 + 1) % 1, .55 + h3(S.n+'s'+i)*.3, .45 + h3(S.n+'l'+i)*.15);
        const sp = new T.Sprite(new T.SpriteMaterial({map: S3.puffs[i%4], color: col, transparent: true, opacity: .1 + h3(S.n+'o'+i)*.12, depthWrite: false, blending: T.AdditiveBlending, rotation: q*6}));
        const sz = ext*(.6 + h3(S.n+'z'+i)*.9); sp.scale.set(sz, sz, 1); sp.position.set(cx + Math.cos(a)*rr, sh + (h3(S.n+'y'+i)-.5)*ext*.5, cz + Math.sin(a)*rr); root.add(sp); } }
    // light source of the system
    let lightU = S3.camLight, sunPos = null;
    if (S.sun){ const [sx, sy] = S.sunAt || [0,0]; sunPos = new T.Vector3(cx + sx*KB, sh, cz + sy*KB); }
    else { const st = S.b.find(b => b[4] === 'star' || b[4] === 'sunb'); if (st) sunPos = new T.Vector3(cx + st[1]*KB, sh, cz + st[2]*KB); }
    if (sunPos) lightU = {value: sunPos};
    // positions
    const P = new Map(), solarR = au => 220 + 360*Math.log(1 + au*1.4), sizeOf = new Map(), MOT = new Map(), C3 = new T.Vector3(cx, sh, cz);
    if (solar){
      const sun = S.b.find(b => b[0] === 'Sun'), E2 = S.b.find(b => b[0] === 'Earth');
      const tab = []; S.b.forEach(b => { const s = SOLAR[b[0]]; if (!s) return; const a = Math.atan2(b[2], b[1]), r3 = solarR(s[0]); P.set(b, new T.Vector3(cx + Math.cos(a)*r3, sh + (h3(b[0])-.5)*12, cz + Math.sin(a)*r3)); MOT.set(b, {c: C3, w: Math.PI*2 / (600 * Math.pow(s[0], 1.5))}); sizeOf.set(b, s[1]); tab.push([Math.hypot(b[1], b[2]), r3]); });
      tab.sort((a,b) => a[0]-b[0]); const interp = r => { if (r <= tab[0][0]) return r/tab[0][0]*tab[0][1]; for (let i=1;i<tab.length;i++) if (r <= tab[i][0]) return tab[i-1][1] + (r-tab[i-1][0])/(tab[i][0]-tab[i-1][0])*(tab[i][1]-tab[i-1][1]); return tab[tab.length-1][1] + (r - tab[tab.length-1][0]) * 1.5; };
      const byName = n => S.b.find(b => b[0] === n);
      for (let pass=0; pass<2; pass++) S.b.forEach(b => { const m = MOONS[b[0]]; if (!m || P.has(b)) return; const pb = byName(m[0]); if (!pb || !P.has(pb)) return; const pr = sizeOf.get(pb) || 3, a = h3(b[0])*Math.PI*2, d = m[2] ? pr*m[1] + m[2]*1.5 : pr*1.03;
        P.set(b, P.get(pb).clone().add(new T.Vector3(Math.cos(a)*d, (h3(b[0]+'i')-.5)*pr*.4, Math.sin(a)*d))); MOT.set(b, {p: pb, w: m[2] ? Math.PI*2 / (25 * m[1]) : 0}); if (m[2]) sizeOf.set(b, m[2]); });
      const eP = E2 && P.get(E2);
      S.b.forEach(b => { if (P.has(b)) return; if (b[0] === 'Sun'){ P.set(b, new T.Vector3(cx, sh, cz)); return; }
        if (isZ(S, b) && eP){ const off = new T.Vector3(b[1]-E2[1], (h3(b[0]+'z')-.5)*40, b[2]-E2[2]); off.multiplyScalar(.32); if (off.length() < 24) off.setLength(24 + h3(b[0])*20); P.set(b, eP.clone().add(off)); MOT.set(b, {p: E2, w: Math.PI*2 / (60 + h3(b[0]+'per')*120)}); return; }
        // anchor to the nearest real planet if close in 2D, else map radially
        let best = null, bd = 1e9; S.b.forEach(q => { if (!SOLAR[q[0]]) return; const d = Math.hypot(q[1]-b[1], q[2]-b[2]); if (d < bd){ bd = d; best = q; } });
        if (best && bd < 70 && b[4] !== 'r'){ const pr = sizeOf.get(best); const off = new T.Vector3(b[1]-best[1], (h3(b[0]+'y')-.5)*20, b[2]-best[2]); off.setLength(pr*2.2 + 14 + off.length()*.5); P.set(b, P.get(best).clone().add(off)); MOT.set(b, {p: best, w: Math.PI*2 / (120 + h3(b[0]+'per')*120)}); return; }
        const r2 = Math.hypot(b[1], b[2]), a = Math.atan2(b[2], b[1]), r3 = b[0] === 'Asteroid Belt' ? solarR(2.7) : b[0] === 'Kuiper Belt' ? solarR(44) : interp(r2); P.set(b, new T.Vector3(cx + Math.cos(a)*r3, sh + (h3(b[0]+'y')-.5)*60, cz + Math.sin(a)*r3)); if (b[4] !== 'r') MOT.set(b, {c: C3, w: Math.PI*2 / (600 * Math.pow(Math.max(.3, r3/515), 1.5))}); });
      // orbit rings for the planets
      S.b.forEach(b => { const s = SOLAR[b[0]]; if (!s || !bodyVis(b)) return; const r = solarR(s[0]), pts = []; for (let i=0;i<=160;i++){ const a = i/160*Math.PI*2; pts.push(new T.Vector3(cx + Math.cos(a)*r, sh, cz + Math.sin(a)*r)); }
        root.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({color: 0x8fa6d8, transparent: true, opacity: .16}))); });
    } else {
      S.b.forEach(b => { P.set(b, new T.Vector3(cx + b[1]*KB, sh + (h3(b[0]+'y')-.5)*70, cz + b[2]*KB)); const R0 = Math.hypot(b[1], b[2])*KB; if (R0 > 20 && b[4] !== 'r' && b[4] !== 'realm') MOT.set(b, {c: C3, w: Math.PI*2 / (900 * Math.pow(R0/300, 1.5)) * (S.sun || S.b.some(q => q[4] === 'star' || q[4] === 'sunb') ? 1 : .5)}); });
      (S.orbits||[]).forEach(o => { const pts = []; for (let i=0;i<=96;i++){ const a = i/96*Math.PI*2; pts.push(new T.Vector3(cx + Math.cos(a)*o*KB, sh, cz + Math.sin(a)*o*KB)); }
        root.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: .1}))); });
    }
    if (S.sun){ const r = solar ? 110 : S.sunAt ? 26 : 48, sc = new T.Color(S.sun); const m = new T.Mesh(S3.hi, new T.ShaderMaterial({uniforms: {time: S3.time, c1: {value: sc.clone().multiplyScalar(.75).lerp(new T.Color('#b33a00'), .45)}, c2: {value: sc.clone().lerp(new T.Color('#fff2c8'), .35)}}, vertexShader: SUNV, fragmentShader: SUNF})); m.scale.setScalar(r); m.position.copy(sunPos); root.add(m);
      [[r*2.6, .85], [r*5, .4], [r*11, .16], [r*24, .06]].forEach(([s, o]) => { const g = new T.Sprite(glowMat(S.sun, o)); g.scale.set(s, s, 1); g.position.copy(sunPos); root.add(g); }); }
    let top = -1e9; S.b.forEach(b => { const p = P.get(b); if (p && bodyVis(b)) top = Math.max(top, cz - p.z); });
    const el = document.createElement('div'); el.className = 'sp3-sys'; el.textContent = S.n; el.style.color = S.c; labels.appendChild(el);
    S3.sysLabels.push({S, el, pos: new T.Vector3(cx + (S.tx||0)*KB, sh + 60, cz - Math.max(top, 200) - 120 + (S.ty||0)*KB), center: C0, ext});
    S.b.forEach(b => {
      if (!bodyVis(b) || !b[0]) return;
      const [n, , , c0, t, f] = b, c = c0 === '#000' ? '#2b2b33' : c0, k = f.filter(q => !SPGAME.has(q)).length, z = isZ(S, b), zs = z ? .35 : 1;
      if (solar && n === 'Sun'){ const pos = P.get(b); S3.items.push({S, b, g: new T.Group(), r: 110, el: Object.assign(document.createElement('div'), {className: 'sp3-b'}), pos, z: false}); labels.appendChild(S3.items[S3.items.length-1].el); S3.items[S3.items.length-1].el.textContent = 'Sun'; return; }
      const pos = P.get(b); const g = new T.Group(); g.position.copy(pos); root.add(g); let r;
      const lam = (col, e) => new T.MeshLambertMaterial({color: col, emissive: new T.Color(col).multiplyScalar(e == null ? .18 : e)});
      const ball = (rad, mat, geo) => { const m = new T.Mesh(geo || S3.lo, mat); m.scale.setScalar(rad); g.add(m); return m; };
      const addRing = (rg, tex, tint, op, rx, ry, rIn, rOut) => { const pm = g.userData.pm; const ring = new T.Mesh(rg, new T.ShaderMaterial({uniforms: {map: {value: tex}, tint: {value: new T.Color(tint)}, lightPos: lightU, pc: {value: g.position}, pr: {value: pm ? pm.scale.x : 1}, op: {value: op}}, vertexShader: RNGV, fragmentShader: RNGF, transparent: true, side: T.DoubleSide, depthWrite: false}));
        ring.rotation.x = rx; ring.rotation.y = ry; g.add(ring); if (pm){ const u = pm.material.uniforms; u.ringOn.value = .85; u.ringC.value = g.position; u.ringN.value = new T.Vector3(0, 0, 1).applyEuler(ring.rotation).normalize(); u.ringR.value.set(rIn, rOut); } return ring; };
      const glow = (rad, col, o) => { const s = new T.Sprite(glowMat(col, o)); s.scale.set(rad, rad, 1); g.add(s); return s; };
      const planet = (rad, spec, atmo, atk, bump = 0, sp = 0) => { const m = g.userData.pm = ball(rad, planetMat(lowTex(spec), lightU, atmo, atk, false, bump, sp), rad > 4 ? S3.hi : S3.lo); g.userData.hi = {spec, mats: [m.material], w: Math.min(2048, Math.max(1024, spec[1]*2))};
        if (atmo){ const sh = new T.Mesh(S3.lo, new T.ShaderMaterial({uniforms: {col: {value: new T.Color(atmo)}, lightPos: lightU, k: {value: .9}}, vertexShader: ATV, fragmentShader: ATF, side: T.BackSide, transparent: true, blending: T.AdditiveBlending, depthWrite: false})); sh.scale.setScalar(rad * 1.05); g.add(sh); }
        if (spec[0][0] === 'c'){ m.material.uniforms.nightK.value = 1; m.material.uniforms.nightSelf.value = 1; } m.rotation.z = (h3(n+'tilt')-.5)*.5; g.userData.rot = m; g.userData.rs = .02 + h3(n+'rs')*.05; return m; };
      if (t === 'star'){ r = 14; const sc2 = new T.Color(c); const m = new T.Mesh(S3.lo, new T.ShaderMaterial({uniforms: {time: S3.time, c1: {value: sc2.clone().multiplyScalar(.7)}, c2: {value: sc2.clone().lerp(new T.Color('#ffffff'), .5)}}, vertexShader: SUNV, fragmentShader: SUNF})); m.scale.setScalar(r); g.add(m); glow(r*5, c, .7); glow(r*12, c, .2); }
      else if (t === 'sunb'){ r = 34; glow(r*4, c, .7); }
      else if (t === 'realm'){ r = 16 + 3*k; glow(r*3, c, .7); const tr = new T.Mesh(new T.TorusGeometry(r, 1.4, 8, 48), new T.MeshBasicMaterial({color: c, transparent: true, opacity: .8})); tr.rotation.x = 1.2; g.add(tr); g.userData.spin = tr; }
      else if (t === 'r' && /Rainbow Road/.test(n)){ r = 60; const pts = []; for (let i=0;i<10;i++){ const a = i/10*Math.PI*2; pts.push(new T.Vector3(Math.cos(a)*r*(1 + .25*Math.sin(a*2)), Math.sin(a*3)*r*.22, Math.sin(a)*r*(.75 + .2*Math.cos(a*3)))); }
        const cur = new T.CatmullRomCurve3(pts, true, 'catmullrom', .5), N = 400, wd = 7, P2 = [], C2 = [], I2 = [], frames = cur.computeFrenetFrames(N, true), bands = ['#ff3b3b','#ff9a2e','#ffe03a','#3bd96b','#36a8ff','#7a5cff','#d65cff'].map(q => new T.Color(q));
        for (let i=0;i<=N;i++){ const u = i/N, p0 = cur.getPointAt(u), bn = frames.binormals[i % N].clone(); bn.y *= .25; bn.normalize(); for (let j=0;j<=7;j++){ const q = j/7 - .5, pp = p0.clone().addScaledVector(bn, q*wd); P2.push(pp.x, pp.y, pp.z); const bc = bands[Math.min(6, Math.floor(j/7*7 - 1e-6))] || bands[6]; const f = .75 + .25*Math.sin(u*N*.5); C2.push(bc.r*f, bc.g*f, bc.b*f); } }
        for (let i=0;i<N;i++) for (let j=0;j<7;j++){ const a0 = i*8+j, b0 = a0+8; I2.push(a0, b0, a0+1, b0, b0+1, a0+1); }
        const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(P2, 3)); rg.setAttribute('color', new T.Float32BufferAttribute(C2, 3)); rg.setIndex(I2);
        const road = new T.Mesh(rg, new T.MeshBasicMaterial({vertexColors: true, side: T.DoubleSide, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false})); g.add(road);
        [-.5, .5].forEach(q => { const ep = cur.getSpacedPoints(N).map((p0, i) => p0.clone().addScaledVector(frames.binormals[i % N].clone().setY(frames.binormals[i % N].y*.25).normalize(), q*wd*1.04)); g.add(new T.Line(new T.BufferGeometry().setFromPoints(ep), new T.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: .9}))); });
        for (let i=0;i<40;i++){ const p0 = cur.getPointAt(i/40); const st = new T.Sprite(glowMat(['#ffe03a','#ff9a2e','#9affff','#ff7ad9'][i%4], .7)); st.scale.set(3, 3, 1); st.position.copy(p0).add(new T.Vector3(0, 2.5, 0)); g.add(st); }
        glow(r*2.2, '#b07aff', .12); }
      else if (t === 'r'){ r = n === 'Asteroid Belt' ? solarR(2.7) : n === 'Kuiper Belt' ? solarR(44) : (34 + 6*k) * KB; const belt = /Belt$/.test(n), PP = [], cnt = belt ? 4000 : 600;
        for (let i=0;i<cnt;i++){ const a = h3(n+i)*Math.PI*2, q = h3(n+'r'+i), u = h3(n+'u'+i)*2-1;
          if (belt){ const rr = r*(.9 + q*.2); PP.push(Math.cos(a)*rr, u*r*.02, Math.sin(a)*rr); } else { const rr = r*Math.cbrt(q), s2 = Math.sqrt(1-u*u); PP.push(rr*s2*Math.cos(a), rr*u*.7, rr*s2*Math.sin(a)); } }
        const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(PP, 3)); const pts = new T.Points(pg, new T.PointsMaterial({color: c, map: S3.dot, size: belt ? 3 : 2.6, transparent: true, opacity: .8, depthWrite: false})); g.add(pts); g.userData.spinY = pts;
        if (belt){ g.position.set(cx, sh, cz); } else { glow(r*2.4, c, .25); ball(3, new T.MeshBasicMaterial({color: c})); } }
      else if (t === 'b'){ r = 19*KB; ball(r, new T.MeshBasicMaterial({color: 0x000000})); const d = new T.Mesh(new T.TorusGeometry(r*1.6, r*.4, 12, 80), new T.MeshBasicMaterial({color: 0xffa040, transparent: true, opacity: .85})); d.rotation.x = 1.35; g.add(d); glow(r*5, '#ff9a3c', .45); g.userData.spin = d; }
      else if (t === 'w'){ r = 20*KB*(solar ? .35 : 1); ball(r*.6, new T.MeshBasicMaterial({color: 0x0b1020})); const d = new T.Mesh(new T.TorusGeometry(r, 2.6, 8, 48), new T.MeshBasicMaterial({color: c})); g.add(d); glow(r*3.5, c, .45); g.userData.spin = d; }
      else if (t === 'comet'){ r = 6 * (z ? .3 : solar ? .5 : 1);
        const cg = new T.IcosahedronGeometry(1, 4), pa = cg.attributes.position, sd = h3(n)*50; for (let i=0;i<pa.count;i++){ const x = pa.getX(i), y = pa.getY(i), zz = pa.getZ(i), k = .7 + PN.fbm(x*1.4+sd, y*1.4, zz*1.4, 5)*.55 - craters(x+sd, y, zz, 2.2, 2)*.08; pa.setXYZ(i, x*k*1.35, y*k*.85, zz*k); } cg.computeVertexNormals();
        const nuc = new T.Mesh(cg, new T.MeshStandardMaterial({color: new T.Color(c).lerp(new T.Color('#5a5650'), .75), roughness: .95, metalness: 0, emissive: new T.Color(c).multiplyScalar(.08)})); nuc.scale.setScalar(r*.55); nuc.rotation.set(h3(n+'a')*6, h3(n+'b')*6, 0); g.add(nuc); g.userData.spinY = nuc;
        glow(r*2.2, '#ffffff', .25); glow(r*6, c, .14);
        const tg = new T.Group(); const tailMat = (col, o) => new T.MeshBasicMaterial({color: col, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending});
        const mkTail = (len, wid, col, o, bend) => { const cg = new T.ConeGeometry(wid, len, 24, 8, true); cg.rotateX(-Math.PI/2); cg.translate(0, 0, len/2); const pa = cg.attributes.position; for (let i=0;i<pa.count;i++){ const zz = pa.getZ(i)/len; pa.setX(i, pa.getX(i) + bend*zz*zz*len); } const ms = new T.Mesh(cg, tailMat(col, o)); tg.add(ms); };
        mkTail(r*26, r*1.4, '#6f9fe0', .11, 0); mkTail(r*18, r*2.6, c, .1, .22); mkTail(r*10, r*1.6, '#ffffff', .06, .08);
        for (let j=0;j<3;j++){ const jet = new T.Mesh(new T.ConeGeometry(r*.12, r*1.6, 10, 1, true), tailMat('#e8f0ff', .18)); jet.geometry.translate(0, r*.8, 0); jet.position.set(0, 0, 0); jet.rotation.set(-Math.PI/2 + (h3(n+'j'+j)-.5)*.9, 0, (h3(n+'k'+j)-.5)*.9); jet.userData.jet = true; tg.add(jet); }
        g.add(tg); S3.comets.push({tg, g, lightU}); }
      else if (t === 'ship' || t === 's'){ const kind = shipKind(n, t), L = SHIPSZ[kind] * (z ? .3 : solar ? .5 : 1), sm = makeShip(kind, c, n); sm.scale.setScalar(L); sm.rotation.set((h3(n+'p')-.5)*.5, h3(n)*Math.PI*2, (h3(n+'q')-.5)*.4); g.add(sm); g.userData.drift = sm; g.userData.kind = kind; r = L*.5;
        const lt = []; const mk = (col, o, p, sz) => { const sp2 = new T.Sprite(glowMat(col, o)); sp2.scale.set(sz, sz, 1); sp2.position.copy(p); sm.add(sp2); return sp2; };
        if (!/iss|hubble|jwst|voyager|sputnik|mir|skylab|tiangong|apollo|gemini|roadster|rockbase/.test(kind)){ const bl = new T.Box3(); sm.children.forEach(ch => { if (ch.userData.plume) return; ch.geometry.computeBoundingBox(); bl.union(ch.geometry.boundingBox); });
          lt.push(mk('#ff4040', 1, new T.Vector3(bl.min.x, 0, 0), .09), mk('#40ff70', 1, new T.Vector3(bl.max.x, 0, 0), .09), mk('#ffffff', 1, new T.Vector3(0, bl.max.y, 0), .07));
          if (t === 'ship' && !/saucer|mother|crescent|cube|organic|ring/.test(kind)) mk(/freighter|bomber|hauler/.test(kind) ? '#ffb070' : '#8fd0ff', .7, new T.Vector3(0, 0, bl.min.z - .03), .3); }
        g.userData.nav = lt; }
      else if (t === 'site' || t === 'creature'){ r = MOONS[n] && !MOONS[n][2] ? .5 : 5 * (z ? .3 : solar ? .5 : 1);
        if (r < 1){ ball(r, new T.MeshBasicMaterial({color: c})); glow(r*5, c, .5); }
        else if (/Tesseract|Cube|Hypercube/i.test(n)){ const w = new T.Group(); [1, .62, .38].forEach((k, i) => { const e = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(r*2*k, r*2*k, r*2*k)), new T.LineBasicMaterial({color: c, transparent: true, opacity: 1 - i*.2})); e.rotation.set(i*.4, i*.6, 0); w.add(e); });
          for (let i=0;i<8;i++){ const a = [(i&1)*2-1, (i>>1&1)*2-1, (i>>2&1)*2-1]; const pts = [new T.Vector3(...a.map(q => q*r)), new T.Vector3(...a.map(q => q*r*.38))]; w.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({color: c, transparent: true, opacity: .5}))); }
          g.add(w); g.userData.spinY = w; glow(r*4, c, .35); }
        else if (t === 'creature'){ const m = new T.Mesh(new T.IcosahedronGeometry(r*.7, 3), new T.MeshPhongMaterial({color: '#151214', emissive: new T.Color(c).multiplyScalar(.15), shininess: 80})); m.scale.set(1.6, .7, 1); g.add(m); const eye = new T.Mesh(S3.lo, new T.MeshBasicMaterial({color: c})); eye.scale.set(r*.28, r*.28, r*.12); eye.position.z = r*.62; g.add(eye); glow(r*4, c, .35); g.userData.spinY = m; }
        else { const w = new T.LineSegments(new T.EdgesGeometry(new T.IcosahedronGeometry(r, 1)), new T.LineBasicMaterial({color: c, transparent: true, opacity: .75})); g.add(w); g.userData.spinY = w; ball(r*.35, new T.MeshBasicMaterial({color: c})); glow(r*4, c, .45); } }
      else if (solar && (SOLAR[n] || MOONS[n] && MOONS[n][3])){ const sd = SOLAR[n] || MOONS[n]; r = SOLAR[n] ? sd[1] : sd[2]; const spec = SOLAR[n] ? sd[2] : sd[3]; const gasy = /Jupiter|Saturn|Uranus|Neptune|Venus|Titan/.test(n);
        const m = planet(r, spec, ATMO[n], n === 'Venus' ? 1.1 : .9, gasy ? 0 : n === 'Earth' ? .6 : 1.4, n === 'Earth' ? 1 : 0); if (/Jupiter|Saturn|Neptune|Uranus/.test(n)) m.material.uniforms.flow.value = n === 'Jupiter' ? 1.2 : .7;
        if (n === 'Earth'){ const cs = ['clouds', 2048, TEX.clouds(5), true]; const cl = new T.Mesh(S3.hi, planetMat(lowTex(cs), lightU, '#9cc8ff', .5, true)); cl.scale.setScalar(r*1.015); g.add(cl); g.userData.cl = cl; g.userData.hi.extra = {spec: cs, mats: [cl.material]}; }
        if (n === 'Saturn' || n === 'Uranus'){ const rt = makeTex(n+'ring', 512, (x,y,z,lat,lon) => { const q = lon/(Math.PI*2); const band = PN.n(q*60, 1, 1)*.6 + PN.n(q*200, 2, 2)*.4; const gap = q > .55 && q < .6 ? .1 : 1; const a = (n === 'Uranus' ? .35 : 1) * gap * clamp01(band*1.4 - .1); return [226, 208, 170, a*255]; }, true);
          const rg = new T.RingGeometry(r*1.25, r*(n === 'Uranus' ? 1.7 : 2.3), 128, 1), uv = rg.attributes.uv, pos2 = rg.attributes.position; for (let i=0;i<uv.count;i++){ const d = Math.hypot(pos2.getX(i), pos2.getY(i)); uv.setXY(i, (d - r*1.25)/(r*(n === 'Uranus' ? .45 : 1.05)), .5); }
          addRing(rg, rt, '#ffffff', .9, n === 'Uranus' ? .2 : 1.15, n === 'Uranus' ? 1.4 : .12, r*1.25, r*(n === 'Uranus' ? 1.7 : 2.3)); }
        if (n === 'Earth'){ const ns = ['earthnight', 2048, (x,y,z,lat) => { const nn = PN.fbm(x*2.2+7, y*2.2, z*2.2, 6), m = PN.fbm(x*7, y*7+7, z*7, 4), al = Math.abs(lat)/(Math.PI/2); if (nn < .53 || al + (m-.5)*.15 > .7) return [0,0,0]; const c = PN.fbm(x*90, y*90, z*90, 3), c2 = PN.n(x*260, y*260, z*260), d = PN.fbm(x*9+2, y*9, z*9, 3); const v = clamp01((c - .56) * 5) * clamp01((d - .47) * 3) * (.4 + c2*.8); return [255*v, 196*v, 120*v]; }]; m.material.uniforms.nightK.value = 1; g.userData.hi.more = {spec: ns, mats: [m.material]}; } }
      else { const rr = (t === 'm' ? 5 + 1.6*k : t === 'g' ? 26 + 4*k : 12 + 3.5*k) * zs * (solar ? .7 : 1); r = rr;
        const spec = genericTex(n, c, t); const hsl = {}; new T.Color(c).getHSL(hsl); const kind0 = spec[0][0];
        const pm2 = planet(r, spec, t === 'g' || (hsl.s > .25 && h3(n+'a') > .45) ? c : null, .6, t === 'g' || kind0 === 'v' ? 0 : /[rdyLai]/.test(kind0) ? 1.2 : .7, /[oet]/.test(kind0) ? .8 : 0);
        if (kind0 === 'g' || kind0 === 'v') pm2.material.uniforms.flow.value = .6 + h3(n+'fl')*1.2;
        if (/[otje]/.test(kind0) && h3(n+'cl') < .6 && r > 3){ const cs = ['cl' + Math.floor(h3(n+'cv')*6), 512, TEX.clouds(Math.floor(h3(n+'cv')*6)*31 + 3), true]; const cl = new T.Mesh(S3.lo, planetMat(makeTex(cs[0], 512, cs[2], true), lightU, null, .3, true)); cl.scale.setScalar(r*1.018); cl.rotation.y = h3(n+'cr')*6; g.add(cl); g.userData.cl = cl; }
        if (t === 'g' && h3(n) > .7){ const rt = makeTex('ring', 512, (x,y,z,lat,lon) => { const q = lon/(Math.PI*2), band = PN.n(q*50, 1, 1)*.6 + PN.n(q*180, 2, 2)*.4; return [255, 255, 255, clamp01(band*1.5 - .2)*230]; }, true);
          const rg = new T.RingGeometry(r*1.35, r*2.1, 96, 1), uv = rg.attributes.uv, ps = rg.attributes.position; for (let i=0;i<uv.count;i++) uv.setXY(i, (Math.hypot(ps.getX(i), ps.getY(i)) - r*1.35)/(r*.75), .5);
          addRing(rg, rt, new T.Color(c).lerp(new T.Color('#ffffff'), .3), .75, 1.25, (h3(n+'ry')-.5)*.6, r*1.35, r*2.1); } }
      const el = document.createElement('div'); el.className = 'sp3-b' + (b[5].length || b[6] ? '' : ' nof'); el.innerHTML = esc(n) + (k > 1 ? ` <i>${k}</i>` : ''); labels.appendChild(el);
      const belt2 = t === 'r' && /Belt$/.test(n); const itm = {S, b, g, r: belt2 ? 30 : r, el, pos: belt2 ? P.get(b).clone() : g.position, z, sx: 0, sy: 0, vis: false}; S3.items.push(itm); const mo = MOT.get(b); if (mo && !belt2) S3.motion.push(Object.assign({it: itm, b}, mo));
    });
  });
  { const byB = new Map(S3.items.map(i => [i.b, i])); const order = []; const seen = new Set(); const add = m => { if (seen.has(m)) return; if (m.p){ const pm = S3.motion.find(q => q.b === m.p); if (pm) add(pm); } seen.add(m); order.push(m); };
    S3.motion.forEach(add); S3.motion = order; S3.motion.forEach(m => { if (m.p){ const pi = byB.get(m.p); if (!pi){ m.dead = true; return; } m.pi = pi; m.off = m.it.pos.clone().sub(pi.pos); } else { m.off = m.it.pos.clone().sub(m.c); } m.a = 0; }); }
  { const kinds = /fighter|interceptor|racer|freighter|corvette|bomber/; const pool = S3.items.filter(it => it.g.userData.kind && kinds.test(it.g.userData.kind) && it.S.n !== 'Sonnensystem');
    pool.forEach(it => { if (h3(it.b[0]+'fly') > .6) return; const pls = S3.items.filter(q => q.S === it.S && q !== it && q.g.userData.pm); if (pls.length < 2) return;
      const A = pls[Math.floor(h3(it.b[0]+'A')*pls.length)], B = pls.filter(q => q !== A)[Math.floor(h3(it.b[0]+'B')*(pls.length-1))]; S3.motion = S3.motion.filter(m => m.it !== it);
      const N = 48, tp = new Float32Array(N*3), tc = new Float32Array(N*3), tgeo = new T.BufferGeometry(); for (let i=0;i<N;i++){ tp.set([it.pos.x, it.pos.y, it.pos.z], i*3); } tgeo.setAttribute('position', new T.BufferAttribute(tp, 3)); tgeo.setAttribute('color', new T.BufferAttribute(tc, 3));
      const col = new T.Color(/freighter|bomber/.test(it.g.userData.kind) ? '#ffb070' : '#8fd0ff'); for (let i=0;i<N;i++){ const f = 1 - i/N; tc.set([col.r*f, col.g*f, col.b*f], i*3); }
      const line = new T.Line(tgeo, new T.LineBasicMaterial({vertexColors: true, transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false})); line.frustumCulled = false; S3.sysG.get(it.S).add(line);
      const sm = it.g.userData.drift; sm.rotation.set(0, 0, 0); it.g.userData.drift = null;
      S3.flyers.push({it, A, B, T: 26 + h3(it.b[0]+'T')*30, ph: h3(it.b[0]+'ph'), tp, tgeo, N, k: 0, lift: (h3(it.b[0]+'lf')-.5)*.6}); }); }
  { const sel = $('#sp3-sys'); const cur = S3.only ? S3.only.n : ''; sel.innerHTML = '<option value="">Alle Systeme</option>' + S3.sysLabels.map(L => L.S.n).sort((a, b) => a.localeCompare(b, 'de')).map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    if (S3.only && !S3.sysLabels.some(L => L.S === S3.only)) S3.only = null; sel.value = cur; if (S3.only) S3.sysG.forEach((G, S2) => G.visible = S2 === S3.only); }
  S3.home = {target: new T.Vector3((bx[0]+bx[1])/2, 0, (bx[2]+bx[3])/2), span: Math.max(bx[1]-bx[0], bx[3]-bx[2])};
  resize3D();
}

const QV = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
function initPost(){ const T = THREE, mk = (fs, u) => new T.ShaderMaterial({uniforms: u, vertexShader: QV, fragmentShader: fs, depthTest: false, depthWrite: false});
  const isGL2 = S3.renderer.capabilities.isWebGL2, opt = {type: T.HalfFloatType}; const P = {};
  P.rt = new T.WebGLRenderTarget(4, 4, Object.assign({samples: isGL2 ? 4 : 0}, opt)); P.a = new T.WebGLRenderTarget(4, 4, opt); P.b = new T.WebGLRenderTarget(4, 4, opt); P.a2 = new T.WebGLRenderTarget(4, 4, opt); P.b2 = new T.WebGLRenderTarget(4, 4, opt);
  P.bright = mk(`uniform sampler2D t; uniform float th; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(th, th + .25, l), 1.0); }`, {t: {value: null}, th: {value: .74}});
  P.blur = mk(`uniform sampler2D t; uniform vec2 dir; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * .2270; c += (texture2D(t, vUv + dir*1.3846).rgb + texture2D(t, vUv - dir*1.3846).rgb) * .3162; c += (texture2D(t, vUv + dir*3.2308).rgb + texture2D(t, vUv - dir*3.2308).rgb) * .0703; gl_FragColor = vec4(c, 1.0); }`, {t: {value: null}, dir: {value: new T.Vector2()}});
  P.comp = mk(`uniform sampler2D t; uniform sampler2D b1; uniform sampler2D b2; uniform float k; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb + (texture2D(b1, vUv).rgb * .8 + texture2D(b2, vUv).rgb * 1.2) * k; c = c / (1.0 + max(c - 1.0, 0.0) * .5); vec2 vq = vUv - .5; c *= 1.0 - dot(vq, vq) * .55; gl_FragColor = vec4(c, 1.0); }`, {t: {value: null}, b1: {value: null}, b2: {value: null}, k: {value: .7}});
  P.scene = new T.Scene(); P.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); P.quad = new T.Mesh(new T.PlaneGeometry(2, 2), P.bright); P.quad.frustumCulled = false; P.scene.add(P.quad); S3.post = P; S3.bloom = true; sizePost(); }
function sizePost(){ const P = S3.post; if (!P) return; const v = new THREE.Vector2(); S3.renderer.getDrawingBufferSize(v); P.rt.setSize(v.x, v.y); P.a.setSize(v.x/4, v.y/4); P.b.setSize(v.x/4, v.y/4); P.a2.setSize(v.x/8, v.y/8); P.b2.setSize(v.x/8, v.y/8); P.w = v.x; P.h = v.y; }
function renderPost(){ const R = S3.renderer, P = S3.post; if (!P || !S3.bloom){ R.setRenderTarget(null); R.render(S3.scene, S3.cam); return; }
  R.setRenderTarget(P.rt); R.render(S3.scene, S3.cam); const pass = (mat, src, dst) => { P.quad.material = mat; if (src) mat.uniforms.t.value = src.texture; R.setRenderTarget(dst); R.render(P.scene, P.cam); };
  pass(P.bright, P.rt, P.a); const bl = (a, b, w, h) => { for (let i=0;i<2;i++){ P.blur.uniforms.dir.value.set(1/w, 0); pass(P.blur, a, b); P.blur.uniforms.dir.value.set(0, 1/h); pass(P.blur, b, a); } };
  bl(P.a, P.b, P.w/4, P.h/4); P.blur.uniforms.dir.value.set(0, 0); pass(P.blur, P.a, P.a2); bl(P.a2, P.b2, P.w/8, P.h/8);
  P.comp.uniforms.b1.value = P.a.texture; P.comp.uniforms.b2.value = P.a2.texture; pass(P.comp, P.rt, null); }
function resize3D(){ if (!S3) return; const host = $('#fp-3d'), w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; S3.renderer.setSize(w, h, false); S3.cam.aspect = w/h; S3.cam.updateProjectionMatrix(); sizePost(); }
function camFromOrbit(){ const {cam, target, th, ph, dist} = S3; cam.position.set(target.x + dist*Math.sin(ph)*Math.sin(th), target.y + dist*Math.cos(ph), target.z + dist*Math.sin(ph)*Math.cos(th)); cam.lookAt(target); }
function camFromFly(){ const {cam, yaw, pitch} = S3; cam.rotation.set(0, 0, 0); cam.rotation.order = 'YXZ'; cam.rotation.y = yaw; cam.rotation.x = pitch; }
function setMode3D(m){
  const T = THREE; stopTour(); S3.mode = m; S3.follow = null; S3.fly = null; S3.yawT = null; S3.vel0 = null; if (S3.vel) S3.vel.set(0,0,0); S3.distT = null;
  if (m === 'fly'){ const d = new T.Vector3(); S3.cam.getWorldDirection(d); S3.yaw = Math.atan2(-d.x, -d.z); S3.pitch = Math.asin(Math.max(-1, Math.min(1, d.y))); }
  else { const d = new T.Vector3(); S3.cam.getWorldDirection(d); const dist = Math.max(100, Math.min(8000, S3.dist)); S3.target.copy(S3.cam.position).addScaledVector(d, dist); S3.dist = dist;
    const off = S3.cam.position.clone().sub(S3.target); S3.ph = Math.acos(Math.max(-1, Math.min(1, off.y / dist))); S3.th = Math.atan2(off.x, off.z); }
  document.body.classList.toggle('sp3-flying', m === 'fly');
  document.querySelectorAll('#sp3-mode button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
}
function fly3D(to, dist, then, dur, track){ const T = THREE; if (S3.mode === 'fly') setMode3D('orbit'); S3.follow = null;
  S3.fly = {t0: performance.now(), dur: dur || 1400, fromT: S3.target.clone(), toT: to.clone(), fromD: S3.dist, toD: dist, then, track, trackOff: track ? to.clone().sub(track.pos) : null}; }
const Y_AX = {x:0,y:1,z:0}; let _yax = null; const Y_UP = () => _yax || (_yax = new THREE.Vector3(0,1,0));
function lift3D(pos, dist){ const p = pos.clone(); if (innerWidth >= 900){ const rt = new THREE.Vector3().setFromMatrixColumn(S3.cam.matrixWorld, 0); return p.addScaledVector(rt, dist * Math.tan(S3.cam.fov*Math.PI/360) * S3.cam.aspect * .42); } const up = new THREE.Vector3().setFromMatrixColumn(S3.cam.matrixWorld, 1); return p.addScaledVector(up, -dist * Math.tan(S3.cam.fov*Math.PI/360) * .5); }
function focus3D(S, b){ if (!S3) return; stopTour(); const it = S3.items.find(i => i.S === S && i.b === b); if (it){ const d = Math.max(8, it.r*6); fly3D(lift3D(it.pos, d), d, () => { S3.follow = {it, off: S3.target.clone().sub(it.pos)}; }, 0, it); } }
const dist3D0 = () => { const a = S3.cam.aspect || 1, d = S3.home.span * .62; return a < 1 ? d * Math.min(1.6, 1/a) : d; };
function fit3D(){ if (!S3) return; setMode3D('orbit'); S3.th = .6; S3.ph = S3.cam.aspect < 1 ? .7 : 1.05; fly3D(S3.home.target.clone(), dist3D0()); }
function tick3D(now){
  if (!S3 || !document.body.classList.contains('fp-3d-on') || !document.body.classList.contains('fic-open')){ S3 && (S3.running = false); return; }
  requestAnimationFrame(tick3D);
  const T = THREE, dt = Math.min(.05, (now - (S3.last || now)) / 1000); S3.last = now;
  if (S3.fly){ if (S3.fly.track) S3.fly.toT.copy(S3.fly.track.pos).add(S3.fly.trackOff); const p = Math.min(1, (now - S3.fly.t0) / S3.fly.dur), e0 = p < .5 ? 4*p*p*p : 1 - Math.pow(-2*p + 2, 3)/2, e = e0*.6 + (.5 - .5*Math.cos(Math.PI*p))*.4;
    S3.target.lerpVectors(S3.fly.fromT, S3.fly.toT, e); const trav = S3.fly.fromT.distanceTo(S3.fly.toT), arc = trav > Math.max(S3.fly.fromD, S3.fly.toD) * 1.5 ? Math.pow(Math.sin(Math.PI*p), 1.5) * Math.min(6000, trav * .28) : 0;
    S3.dist = S3.fly.fromD + (S3.fly.toD - S3.fly.fromD) * e + arc; if (p >= 1){ const f = S3.fly.then; S3.dist = S3.distT = S3.fly.toD; S3.fly = null; f && f(); } }
  if (S3.motion){ const tmp = new T.Vector3(); for (const m of S3.motion){ if (m.dead) continue; m.a += m.w * dt; tmp.copy(m.off).applyAxisAngle(_yax || (_yax = new THREE.Vector3(0,1,0)), -m.a); m.it.pos.copy(m.pi ? m.pi.pos : m.c).add(tmp); } }
  if (S3.flyers && S3.flyers.length){ const ta = new T.Vector3(), tb = new T.Vector3(), mid = new T.Vector3(), nx = new T.Vector3();
    for (const f of S3.flyers){ const u = ((now/1000) / f.T + f.ph) % 2, q = u < 1 ? u : 2 - u, e = q*q*(3 - 2*q), from = u < 1 ? f.A : f.B, to = u < 1 ? f.B : f.A;
      ta.copy(from.pos).addScaledVector(Y_UP(), from.r*2.2 + 6); tb.copy(to.pos).addScaledVector(Y_UP(), to.r*2.2 + 6); mid.addVectors(ta, tb).multiplyScalar(.5); mid.y += ta.distanceTo(tb) * f.lift;
      const bez = (s2, out) => out.set(0,0,0).addScaledVector(ta, (1-s2)*(1-s2)).addScaledVector(mid, 2*(1-s2)*s2).addScaledVector(tb, s2*s2);
      bez(e, f.it.pos); bez(Math.min(1, e + .01), nx); if (nx.distanceToSquared(f.it.pos) > 1e-6){ const dir2 = nx.clone().sub(f.it.pos).normalize(); const yaw2 = Math.atan2(dir2.x, dir2.z); const dy2 = f.py == null ? 0 : ((yaw2 - f.py + Math.PI*3) % (Math.PI*2)) - Math.PI; f.py = yaw2; f.bank = (f.bank || 0) + (Math.max(-.7, Math.min(.7, -dy2 / Math.max(dt, .001) * 2)) - (f.bank || 0)) * (1 - Math.exp(-dt*3)); f.it.g.lookAt(nx); f.it.g.rotateZ(f.bank); }
      if (++f.k % 2 === 0){ f.tp.copyWithin(3, 0, (f.N-1)*3); f.tp[0] = f.it.pos.x; f.tp[1] = f.it.pos.y; f.tp[2] = f.it.pos.z; f.tgeo.attributes.position.needsUpdate = true; } } }
  if (S3.comets) for (const c of S3.comets){ const lp = c.lightU.value; c.tg.children.forEach((m, i) => { m.material.opacity = (m.userData.jet ? .16 : [.11, .1, .06][i]) * (.8 + .2 * Math.sin(now/(m.userData.jet ? 140 : 300) + i*2 + c.g.position.x)); }); c.tg.lookAt(2*c.g.position.x - lp.x, 2*c.g.position.y - lp.y, 2*c.g.position.z - lp.z); }
  if (S3.tour && S3.tour.phase === 'look'){ const LT = S3.tour.objs ? 5.2 : 3.6, tt = (now - S3.tour.t) / 1000, ramp = Math.min(1, tt/1.2) * Math.min(1, Math.max(0, (LT - tt)/1) + .35); S3.th += dt * (S3.tour.objs ? .1 : .2) * ramp; if (!S3.tour.objs) S3.ph += (1.02 - S3.ph) * (1 - Math.exp(-dt*.8)); if (tt > LT){ S3.tour.i++; tourStep(); } }
  if ((S3.mf = (S3.mf || 0) + 1) % 3 === 0) drawMini();
  if (S3.follow && !S3.fly){ const want = S3.follow.it.pos.clone().add(S3.follow.off); const dd = want.distanceTo(S3.target); if (dd > 50) S3.target.copy(want); else S3.target.lerp(want, 1 - Math.exp(-dt*7)); }
  const idle = !S3.ptrs && !S3.fly && now - (S3.lastInput || 0) > 12000 && !document.querySelector('.sheet.show');
  if (!S3.fly){ if (S3.distT == null) S3.distT = S3.dist; S3.dist += (S3.distT - S3.dist) * (1 - Math.exp(-dt*9)); } else S3.distT = S3.dist;
  if (!S3.ptrs && S3.vel0 && S3.mode === 'orbit'){ S3.th += S3.vel0.th*dt; S3.ph = Math.max(.08, Math.min(Math.PI - .08, S3.ph + S3.vel0.ph*dt)); const k = Math.exp(-dt*4); S3.vel0.th *= k; S3.vel0.ph *= k; if (Math.abs(S3.vel0.th) + Math.abs(S3.vel0.ph) < .002) S3.vel0 = null; }
  if (idle && S3.mode === 'orbit') S3.th += dt * .015;
  if (S3.mode === 'orbit'){ camFromOrbit(); }
  else { camFromFly(); const k = S3.keys, d = new T.Vector3(), rgt = new T.Vector3(), up = new T.Vector3(0,1,0); S3.cam.getWorldDirection(d); rgt.crossVectors(d, up).normalize();
    let fw = -S3.move.y + (k.has('w')||k.has('arrowup') ? 1 : 0) - (k.has('s')||k.has('arrowdown') ? 1 : 0), st = S3.move.x + (k.has('d')||k.has('arrowright') ? 1 : 0) - (k.has('a')||k.has('arrowleft') ? 1 : 0), vu = (k.has('e')||k.has(' ') ? 1 : 0) - (k.has('q') ? 1 : 0);
    let near = 1e9; for (const it of S3.items){ const q = it.pos.distanceTo(S3.cam.position); if (q < near) near = q; }
    const sp = Math.max(40, Math.min(4000, near * 1.1)) * (S3.boost || k.has('shift') ? 5 : 1);
    const want = new T.Vector3().addScaledVector(d, fw*sp).addScaledVector(rgt, st*sp).addScaledVector(up, vu*sp); if (!S3.vel) S3.vel = new T.Vector3(); S3.vel.lerp(want, 1 - Math.exp(-dt*3.5)); S3.cam.position.addScaledVector(S3.vel, dt);
    if (S3.yawT != null){ const kk = 1 - Math.exp(-dt*14); S3.yaw += (S3.yawT - S3.yaw)*kk; S3.pitch += (S3.pitchT - S3.pitch)*kk; } }
  S3.cam.updateMatrixWorld();
  if (!S3.ring){ S3.ring = new T.Mesh(new T.RingGeometry(1.32, 1.35, 128), new T.MeshBasicMaterial({color: 0xbfd8ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending})); S3.scene.add(S3.ring); }
  { const sel = S3.sel && document.querySelector('.sheet.show') ? S3.sel : null; const rm = S3.ring.material; rm.opacity += ((sel ? .5 + Math.sin(now/650)*.12 : 0) - rm.opacity) * (1 - Math.exp(-dt*8));
    if (sel){ S3.ring.position.copy(sel.pos); S3.ring.scale.setScalar(Math.max(sel.r, 2)); S3.ring.quaternion.copy(S3.cam.quaternion); } else if (rm.opacity < .01) S3.sel = null; S3.ring.visible = rm.opacity > .01; }
  if (!S3.jobBusy){ let best = null; for (const it of S3.items){ const hi = it.g.userData.hi; if (!hi || hi.q) continue; const d = it.pos.distanceTo(S3.cam.position); if (d < it.r*40 && (!best || d < best.d)) best = {it, hi, d}; }
    if (best){ const {hi} = best; hi.q = true; S3.jobBusy = true; texJob(hi.spec, hi.w, t => { hi.mats.forEach(m => m.uniforms.map.value = t); const fin = () => { if (hi.more) texJob(hi.more.spec, hi.more.spec[1], t3 => { hi.more.mats.forEach(m => m.uniforms.night.value = t3); S3.jobBusy = false; }); else S3.jobBusy = false; }; if (hi.extra) texJob(hi.extra.spec, hi.extra.spec[1], t2 => { hi.extra.mats.forEach(m => m.uniforms.map.value = t2); fin(); }); else fin(); }); } }
  if (TEXJOBS.length){ if (TEXJOBS[0].step(9)) TEXJOBS.shift(); }
  S3.time.value = now/1000; const t = now/1000; if (_plumeMat) _plumeMat.opacity = .55 + .1*Math.sin(now/47) + .07*Math.sin(now/19); for (const it of S3.items){ const u = it.g.userData; if (u.spin) u.spin.rotation.z = t * .4; if (u.nav && u.nav.length){ const ph = (t + h3(it.b[0])*3) % 1.6; u.nav[0].material.opacity = u.nav[1].material.opacity = ph < .8 ? 1 : .15; u.nav[2].material.opacity = ph < .08 ? 1 : 0; } if (u.drift){ u.drift.rotation.y += dt * .05; u.drift.position.y = Math.sin(t*.6 + it.r) * it.r * .06; } if (u.spinY) u.spinY.rotation.y = t * (it.b[4] === 'r' ? .01 : .25); if (u.rot) u.rot.rotation.y = t * u.rs; if (u.cl) u.cl.rotation.y = t * (u.rs + .008); }
  { const up = new T.Vector3().setFromMatrixColumn(S3.cam.matrixWorld, 1), rt = new T.Vector3().setFromMatrixColumn(S3.cam.matrixWorld, 0); S3.camLight.value.copy(S3.cam.position).addScaledVector(up, 4000).addScaledVector(rt, -4000); }
  if (!S3.post) initPost(); renderPost();
  if (!S3.ready){ S3.ready = true; $('#fp-3d').classList.add('ready'); }
  S3.ft = (S3.ft || 16) * .95 + (dt*1000) * .05; S3.fc = (S3.fc || 0) + 1; if (S3.fc > 90){ S3.fc = 0; const pr = S3.renderer.getPixelRatio(), mx = Math.min(devicePixelRatio || 1, 2); if (S3.ft > 34 && pr <= 1 && S3.bloom){ S3.bloom = false; } else if (S3.ft > 30 && pr > 1){ S3.renderer.setPixelRatio(Math.max(1, pr - .5)); resize3D(); } else if (S3.ft < 17 && pr < mx){ S3.renderer.setPixelRatio(Math.min(mx, pr + .25)); resize3D(); } }
  // labels
  const host = $('#fp-3d'), W = host.clientWidth, H = host.clientHeight, v = new T.Vector3(), cp = S3.cam.position;
  const cand = [];
  for (const it of S3.items){ if (S3.only && it.S !== S3.only){ it.vis = false; it.el.style.display = 'none'; it.on = false; continue; } v.copy(it.pos).project(S3.cam); const front = v.z < 1 && v.z > -1; it.sx = (v.x+1)/2*W; it.sy = (1-v.y)/2*H; it.d = it.pos.distanceTo(cp);
    it.pr = it.r / (it.d * Math.tan(S3.cam.fov*Math.PI/360)) * H/2; it.vis = front && it.sx > -40 && it.sx < W+40 && it.sy > -40 && it.sy < H+40;
    it.thr = it.z ? 380 : it.S.n === 'Sonnensystem' ? 2600 + it.r*30 : 3600; if (it.vis && it.d < it.thr) cand.push(it); else { it.el.style.display = 'none'; it.on = false; } }
  cand.sort((a,b) => a.d - b.d); const boxes = []; let shown = 0;
  for (const it of cand){ const w = (it.b[0].length * 6.6 + 8) / 2, y = it.sy + Math.max(6, it.pr) + 4, bx = [it.sx - w, y, it.sx + w, y + 15];
    if (shown >= 70 || bx[0] < 2 || bx[2] > W - 2 || bx[3] > H || boxes.some(q => bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1])){ if (it.on){ it.el.style.opacity = '0'; it.on = false; } else if (it.el.style.opacity !== '0') it.el.style.display = 'none'; continue; }
    boxes.push(bx); shown++; if (it.el.style.display === 'none'){ it.el.style.display = ''; it.el.style.opacity = '0'; } it.on = true; it.el.style.transform = `translate(${it.sx.toFixed(0)}px,${y.toFixed(0)}px) translateX(-50%)`;
    it.el.style.opacity = (Math.max(.35, Math.min(1, 1.6 - it.d/1500)) * clamp01((it.thr - it.d) / (it.thr * .2))).toFixed(2); }
  const fs = W < 600 ? 7.2 : 8.6, sl = [];
  for (const L of S3.sysLabels){ if (S3.only && L.S !== S3.only){ L.el.style.display = 'none'; continue; } v.copy(L.pos).project(S3.cam); L.d = L.center.distanceTo(cp); if (v.z >= 1 || L.d < L.ext*.6 || L.d > 60000){ L.el.style.display = 'none'; continue; } L.sx = (v.x+1)/2*W; L.sy = (1-v.y)/2*H; sl.push(L); }
  sl.sort((a,b) => a.d - b.d); const sb = [];
  for (const L of sl){ const w = L.S.n.length * fs / 2 + 4, bx = [L.sx - w, L.sy - 9, L.sx + w, L.sy + 9];
    if (bx[0] < 2 || bx[2] > W - 2 || sb.some(q => bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1])){ L.el.style.display = 'none'; continue; } sb.push(bx);
    L.el.style.display = ''; L.el.style.transform = `translate(${L.sx.toFixed(0)}px,${L.sy.toFixed(0)}px) translate(-50%,-50%)`; L.el.style.opacity = Math.max(.3, Math.min(1, 1.3 - L.d/30000)).toFixed(2); }
}
function goBody3D(it0){ stopTour(); const {S, b} = it0, d = Math.max(8, it0.r*6), has = b[5].length || b[6];
  fly3D(has ? lift3D(it0.pos, d) : it0.pos.clone(), d, () => { S3.follow = {it: it0, off: S3.target.clone().sub(it0.pos)}; if (has){ ctx.setOpener(null); S3.sel = it0; openSpaceBody(S, b); requestAnimationFrame(() => { [document.scrollingElement, document.body, document.querySelector('.ficpage'), $('#fp-3d')].forEach(e => { if (e) e.scrollLeft = 0; }); }); } }, 0, it0); }
function search3D(q){ const box = $('#sp3-res'); q = norm(q.trim()); if (!q || !S3){ if (S3) S3.res = null; box.innerHTML = ''; box.classList.remove('show'); return; }
  const out = [], seen = new Set();
  for (const it of S3.items){ if (norm(it.b[0]).includes(q)){ out.push({it, t: it.b[0], s: /^(ship|s)$/.test(it.b[4]) ? 'Raumschiff/Station' : it.b[4] === 'comet' ? 'Komet' : 'Himmelskörper', sc: norm(it.b[0]).startsWith(q) ? 0 : 1}); seen.add(it); } }
  for (const it of S3.items) for (const k of it.b[5]){ const [ti, yr] = k.split('|'); if (norm(ti).includes(q)) out.push({it, t: ti + (yr ? ' (' + yr + ')' : ''), s: '→ ' + it.b[0], sc: norm(ti).startsWith(q) ? 2 : 3}); }
  out.sort((a, b) => a.sc - b.sc || a.t.localeCompare(b.t)); const top = out.slice(0, 8); S3.res = top;
  const hl = t => { const i = norm(t).indexOf(q); return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length)); };
  const ico = r => r.sc > 1 ? '#c9a24a' : /^(ship|s)$/.test(r.it.b[4]) ? '#8fd0ff' : r.it.b[3] === '#000' ? '#ffcf7a' : r.it.b[3];
  box.innerHTML = top.length ? top.map((r, i) => `<button data-i="${i}" class="${i === 0 ? 'act' : ''}"><i style="background:${ico(r)}"></i><div><b>${hl(r.t)}</b><span>${esc(r.s)}${r.sc < 2 ? ' · ' + esc(r.it.S.n) : ''}</span></div></button>`).join('') : '<div class="none">Nichts gefunden</div>'; box.classList.add('show'); S3.resI = 0;
  box.querySelectorAll('button').forEach(bt => bt.onclick = () => { const r = S3.res[+bt.dataset.i]; closeSearch3D(); goBody3D(r.it); }); }
function closeSearch3D(){ const w = $('#sp3-search'); w.classList.remove('open'); $('#fp-3d').classList.remove('searching'); $('#sp3-q').value = ''; $('#sp3-q').blur(); search3D(''); }
function descOf(it){ const n = it.b[0]; let d = ND[n]; if (!d){ for (const k of it.b[5]){ if (SDESC[n + '|' + k]){ d = SDESC[n + '|' + k]; break; } } } if (!d){ const f = it.b[5].map(k => ficItem(k) || mapItem(k)).find(x => x && x.desc); if (f) d = f.desc; } return d || it.b[6] || ''; }
function tourStep(){ const T3 = S3.tour; if (!T3) return; if (T3.i >= T3.list.length) T3.i = 0; const cap = $('#sp3-cap'); cap.classList.remove('show');
  if (T3.objs){ const it = T3.list[T3.i]; T3.phase = 'fly'; cap.classList.remove('sys'); const d = Math.max(9, it.r*5.5);
    fly3D(it.pos.clone(), d, () => { if (S3.tour !== T3) return; T3.phase = 'look'; T3.t = performance.now(); S3.follow = {it, off: S3.target.clone().sub(it.pos)};
      const films = [...new Set(it.b[5].map(k => k.split('|')[0]))]; const ds = descOf(it);
      cap.innerHTML = `<small>${T3.i + 1} / ${T3.list.length} · ${esc(it.S.n)}</small><b style="color:${it.b[3] === '#000' ? '#ffcf7a' : it.b[3]}">${esc(it.b[0])}</b>${ds ? `<p>${esc(ds.length > 170 ? ds.slice(0, 168) + '…' : ds)}</p>` : ''}${films.length ? `<em>${esc(films.slice(0, 3).join(' · '))}${films.length > 3 ? ' +' + (films.length - 3) : ''}</em>` : ''}`;
      cap.classList.add('show', 'card'); }, Math.min(2600, 1400 + S3.target.distanceTo(it.pos) / 6), it); return; }
  const L = T3.list[T3.i]; T3.phase = 'fly';
  setTimeout(() => { if (S3.tour !== T3) return; const its = S3.items.filter(it => it.S === L.S && it.b[0]); const tp = it => it.b[4];
    const np = its.filter(it => SP_CATS[0][2](tp(it))).length, ns = its.filter(it => SP_CATS[1][2](tp(it))).length, no = its.length - np - ns;
    const pl = (n, a, b) => n ? `<span><b>${n}</b> ${n === 1 ? a : b}</span>` : '';
    cap.innerHTML = `<small>${T3.i + 1} / ${T3.list.length}</small><b style="color:${L.S.c}">${esc(L.S.n)}</b><div class="st">${pl(np, 'Planet', 'Planeten')}${pl(ns, 'Schiff / Station', 'Schiffe & Stationen')}${pl(no, 'weiteres Objekt', 'weitere Objekte')}</div>`;
    cap.style.color = ''; cap.classList.add('show', 'card', 'sys'); }, 1000);
  const d = Math.max(700, L.ext * 2.1); fly3D(L.center, d, () => { if (S3.tour !== T3) return; T3.phase = 'look'; T3.t = performance.now(); }, Math.min(3600, 1800 + S3.target.distanceTo(L.center) / 9)); }
function startTour(){ if (S3.only){ const its = S3.items.filter(it => it.S === S3.only && it.b[0] && !(it.b[4] === 'r' && /Belt$/.test(it.b[0])) && bodyVis(it.b)), order = []; let cur = S3.target.clone();
    while (its.length){ let bi = 0, bd = 1e18; its.forEach((it, i) => { const d = it.pos.distanceTo(cur); if (d < bd){ bd = d; bi = i; } }); const it = its.splice(bi, 1)[0]; order.push(it); cur = it.pos; }
    S3.tour = {list: order, i: 0, objs: true}; $('#sp3-tour').classList.add('on'); $('#fp-3d').classList.add('used'); closeSheet(); tourStep(); return; }
  const ls = S3.sysLabels.slice(), order = []; let cur = S3.target.clone(); while (ls.length){ let bi = 0, bd = 1e18; ls.forEach((L, i) => { const d = L.center.distanceTo(cur); if (d < bd){ bd = d; bi = i; } }); const L = ls.splice(bi, 1)[0]; order.push(L); cur = L.center; }
  S3.tour = {list: order, i: 0}; $('#sp3-tour').classList.add('on'); $('#fp-3d').classList.add('used'); tourStep(); }
function setOnly3D(S){ stopTour(); S3.only = S || null; S3.sysG.forEach((G, S2) => G.visible = !S3.only || S2 === S3.only); $('#fp-3d').classList.toggle('only', !!S3.only);
  const sel = $('#sp3-sys'); sel.value = S3.only ? S3.only.n : ''; $('#sp3-syslbl').textContent = S3.only ? S3.only.n : 'Alle Systeme'; $('#sp3-sysw').style.setProperty('--c', S3.only ? S3.only.c : '#9aa3b8');
  if (S3.only){ const L = S3.sysLabels.find(l => l.S === S3.only); fly3D(L.center, Math.max(500, L.ext * (S3.only.n === 'Sonnensystem' ? 2.2 : 2.4)), null, 1800); } else fit3D(); }
function stopTour(){ if (!S3 || !S3.tour) return; S3.tour = null; $('#sp3-tour').classList.remove('on'); $('#sp3-cap').classList.remove('show'); }
function drawMini(){ const cv = $('#sp3-mini'); if (!cv || !S3.home) return; const g = cv.getContext('2d'), W = cv.width, H = cv.height, h = S3.home, half = h.span * .58;
  const mx = x => (x - (h.target.x - half)) / (2*half) * W, mz = z => (z - (h.target.z - half)) / (2*half) * H; g.clearRect(0, 0, W, H);
  for (const L of S3.sysLabels){ const solar = L.S.n === 'Sonnensystem'; g.fillStyle = L.S.c; g.globalAlpha = S3.only && L.S !== S3.only ? .18 : .9; g.beginPath(); g.arc(mx(L.center.x), mz(L.center.z), solar ? 7 : 4.5, 0, Math.PI*2); g.fill(); }
  g.globalAlpha = 1; const cp = S3.cam.position, dir = new THREE.Vector3(); S3.cam.getWorldDirection(dir); const l = Math.hypot(dir.x, dir.z) || 1, x0 = Math.max(6, Math.min(W-6, mx(cp.x))), z0 = Math.max(6, Math.min(H-6, mz(cp.z))); if (!isFinite(x0) || !isFinite(z0)) return;
  const ang = Math.atan2(dir.z, dir.x), fov = S3.cam.fov * Math.PI/180 * Math.max(1, S3.cam.aspect) * .5; const gr = g.createRadialGradient(x0, z0, 0, x0, z0, 60); gr.addColorStop(0, '#ffffff55'); gr.addColorStop(1, '#ffffff00');
  g.fillStyle = gr; g.beginPath(); g.moveTo(x0, z0); g.arc(x0, z0, 60, ang - fov, ang + fov); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x0, z0, 5.5, 0, Math.PI*2); g.fill();
  let nb = null, nd = 1e18; for (const L of S3.sysLabels){ const d = L.center.distanceTo(S3.mode === 'orbit' ? S3.target : cp); if (d < nd){ nd = d; nb = L; } }
  if (nb && nd < nb.ext * 3){ g.strokeStyle = nb.S.c; g.lineWidth = 2; g.beginPath(); g.arc(mx(nb.center.x), mz(nb.center.z), 11, 0, Math.PI*2); g.stroke(); g.font = '600 19px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#e8ecf4'; g.fillText(nb.S.n.length > 18 ? nb.S.n.slice(0, 17) + '…' : nb.S.n, W/2, H - 10); }
  if (S3.mode === 'orbit'){ g.strokeStyle = '#ffcf7a'; g.lineWidth = 2.5; g.beginPath(); g.arc(mx(S3.target.x), mz(S3.target.z), 8, 0, Math.PI*2); g.stroke(); } }
function pick3D(x, y){ let best = null, bd = 1e9;
  for (const it of S3.items){ if (!it.vis) continue; const dd = Math.hypot(it.sx - x, it.sy - y), big = ['r','realm','sunb'].includes(it.b[4]), lim = big ? Math.max(22, it.pr * .35) : Math.max(22, it.pr * 1.15); if (dd >= lim) continue;
    const sc = dd / lim + (big ? 1 : 0) + it.d / 1e6; if (sc < bd){ bd = sc; best = it; } }
  if (best) return {it: best};
  for (const L of S3.sysLabels){ if (L.el.style.display === 'none') continue; const r = L.el.getBoundingClientRect(), hr = $('#fp-3d').getBoundingClientRect(); if (x >= r.left-hr.left-6 && x <= r.right-hr.left+6 && y >= r.top-hr.top-6 && y <= r.bottom-hr.top+6) return {sys: L}; }
  return null; }
function bind3D(host, cv){
  const ptr = new Map(); let g0 = null, moved = false;
  const pos = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => { stopTour(); cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, pos(e)); moved = false; S3.fly = null; g0 = null; S3.ptrs = ptr.size; S3.vel0 = null; S3.lastInput = performance.now(); S3.lastMv = performance.now(); host.classList.add('used'); });
  cv.addEventListener('pointermove', e => { if (!ptr.has(e.pointerId)) return; const p = pos(e), q = ptr.get(e.pointerId); const dx = p[0]-q[0], dy = p[1]-q[1]; ptr.set(e.pointerId, p);
    if (Math.abs(dx) + Math.abs(dy) > 0.5) moved = moved || ptr.size > 1 || Math.abs(dx) + Math.abs(dy) > 2;
    if (ptr.size === 1){
      const nowM = performance.now(), mdt = Math.max(8, nowM - (S3.lastMv || nowM)) / 1000; S3.lastMv = nowM; S3.lastInput = nowM;
      if (S3.mode === 'orbit'){ if (e.shiftKey || e.buttons === 2){ panBy(dx, dy); } else { S3.th -= dx * .005; S3.ph = Math.max(.08, Math.min(Math.PI - .08, S3.ph - dy * .005)); const vt = -dx*.005/mdt, vp = -dy*.005/mdt; S3.vel1 = S3.vel1 ? {th: S3.vel1.th*.5 + vt*.5, ph: S3.vel1.ph*.5 + vp*.5} : {th: vt, ph: vp}; } }
      else { if (S3.yawT == null){ S3.yawT = S3.yaw; S3.pitchT = S3.pitch; } S3.yawT -= dx * .004; S3.pitchT = Math.max(-1.5, Math.min(1.5, S3.pitchT - dy * .004)); } }
    else if (ptr.size === 2){ const [a, b] = [...ptr.values()]; const d = Math.hypot(a[0]-b[0], a[1]-b[1]), m = [(a[0]+b[0])/2, (a[1]+b[1])/2];
      if (g0){ const f = g0.d / d; S3.lastInput = performance.now(); if (S3.mode === 'orbit'){ S3.dist = S3.distT = Math.max(15, Math.min(60000, S3.dist * f)); panBy(m[0]-g0.m[0], m[1]-g0.m[1]); } else { const dir = new THREE.Vector3(); S3.cam.getWorldDirection(dir); S3.cam.position.addScaledVector(dir, (d - g0.d) * 3); } }
      g0 = {d, m}; } });
  const up = e => { const had = ptr.has(e.pointerId); ptr.delete(e.pointerId); S3.ptrs = ptr.size; if (ptr.size < 2) g0 = null; if (had && moved && !ptr.size && S3.vel1 && performance.now() - S3.lastMv < 80 && S3.mode === 'orbit') S3.vel0 = {th: Math.max(-3, Math.min(3, S3.vel1.th)), ph: Math.max(-3, Math.min(3, S3.vel1.ph))}; S3.vel1 = null; if (!had || moved || ptr.size) return;
    const [x, y] = pos(e), h = pick3D(x, y); if (!h) return;
    if (h.it) goBody3D(h.it);
    else fly3D(h.sys.center, Math.max(500, h.sys.ext * 2.4)); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { ptr.delete(e.pointerId); S3.ptrs = ptr.size; g0 = null; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); stopTour(); S3.fly = null; const f = Math.exp(e.deltaY * .0012); S3.lastInput = performance.now(); if (S3.mode === 'orbit') S3.distT = Math.max(15, Math.min(60000, (S3.distT ?? S3.dist) * f)); else { const dir = new THREE.Vector3(); S3.cam.getWorldDirection(dir); S3.cam.position.addScaledVector(dir, -e.deltaY * 2); } }, {passive: false});
  function panBy(dx, dy){ S3.follow = null; const T = THREE, rgt = new T.Vector3(), upv = new T.Vector3(); rgt.setFromMatrixColumn(S3.cam.matrixWorld, 0); upv.setFromMatrixColumn(S3.cam.matrixWorld, 1); const s = S3.dist * .0011; S3.target.addScaledVector(rgt, -dx*s).addScaledVector(upv, dy*s); }
  addEventListener('keydown', e => { const B = document.body.classList; if (!S3 || !B.contains('fp-3d-on') || !B.contains('fic-open') || !e.key || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (['w','a','s','d','q','e',' ','shift','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){ if (S3.mode !== 'fly' && k !== 'shift') setMode3D('fly'); S3.keys.add(k); e.preventDefault(); } });
  addEventListener('keyup', e => S3 && e.key && S3.keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => { if (S3) S3.keys.clear(); });   /* a key held while the window loses focus must not keep the camera flying */
  addEventListener('resize', () => resize3D());
  document.querySelectorAll('#sp3-mode button').forEach(b => b.onclick = () => setMode3D(b.dataset.m));
  $('#sp3-sys').onchange = e => { const S = SPACE.find(q => q.n === e.target.value); setOnly3D(S || null); };
  $('#sp3-fit').onclick = () => { stopTour(); if (S3.only) setOnly3D(S3.only); else fit3D(); };
  $('#sp3-tour').onclick = () => { if (S3.tour) stopTour(); else { closeSheet(); startTour(); } };
  $('#sp3-mini').onclick = e => { stopTour(); const r = e.target.getBoundingClientRect(), h = S3.home, half = h.span * .58, wx = h.target.x - half + (e.clientX - r.left)/r.width*2*half, wz = h.target.z - half + (e.clientY - r.top)/r.height*2*half;
    let best = null, bd = 1e18; for (const L of S3.sysLabels){ const d = (L.center.x-wx)**2 + (L.center.z-wz)**2; if (d < bd){ bd = d; best = L; } } if (best) fly3D(best.center, Math.max(500, best.ext*2.4), null, 2200); };
  $('#sp3-sbtn').onclick = () => { stopTour(); const w = $('#sp3-search'); const op = w.classList.toggle('open'); $('#fp-3d').classList.toggle('searching', op); if (op) setTimeout(() => $('#sp3-q').focus(), 30); else closeSearch3D(); };
  $('#sp3-q').oninput = e => search3D(e.target.value); $('#sp3-q').onkeydown = e => { const bs = [...document.querySelectorAll('#sp3-res button')];
    if (e.key === 'Escape') closeSearch3D(); if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && bs.length){ S3.resI = (S3.resI + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length; bs.forEach((b2, i) => b2.classList.toggle('act', i === S3.resI)); bs[S3.resI].scrollIntoView({block: 'nearest'}); e.preventDefault(); }
    if (e.key === 'Enter' && S3.res && S3.res[S3.resI || 0]){ const r = S3.res[S3.resI || 0]; closeSearch3D(); goBody3D(r.it); } e.stopPropagation(); };
  cv.addEventListener('pointerdown', () => { if ($('#sp3-search').classList.contains('open') && !$('#sp3-q').value) closeSearch3D(); }, true);
  const boost = $('#sp3-boost'); boost.onpointerdown = e => { e.preventDefault(); S3.boost = true; boost.classList.add('on'); }; boost.onpointerup = boost.onpointerleave = boost.onpointercancel = () => { S3.boost = false; boost.classList.remove('on'); };
  const js = $('#sp3-joy'), knob = js.querySelector('i'); let jid = null;
  const jmove = e => { const r = js.getBoundingClientRect(), R = r.width/2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1){ x /= l; y /= l; } S3.move = {x, y}; knob.style.transform = `translate(${(x*R*.6).toFixed(0)}px,${(y*R*.6).toFixed(0)}px)`; };
  js.addEventListener('pointerdown', e => { e.stopPropagation(); jid = e.pointerId; js.setPointerCapture(jid); jmove(e); });
  js.addEventListener('pointermove', e => { if (e.pointerId === jid) jmove(e); });
  const jend = e => { if (e.pointerId !== jid) return; jid = null; S3.move = {x:0, y:0}; knob.style.transform = ''; }; js.addEventListener('pointerup', jend); js.addEventListener('pointercancel', jend);
}
window._sp3 = {focus: it => focus3D(it.S, it.b), go: it => goBody3D(it), get S3(){ return S3; }, fly3D: (...a) => fly3D(...a), makeShip: (...a) => makeShip(...a), SHIPSZ};
function open3D(){ const host = $('#fp-3d'); host.classList.add('loading');
  load3D().then(() => { host.classList.remove('loading'); if (!S3 || S3.dirty){ const first = !S3; build3D(); S3.dirty = false; if (first){ S3.target.copy(S3.home.target); S3.dist = dist3D0(); if (S3.cam.aspect < 1) S3.ph = .7; } } resize3D(); if (!S3.running){ S3.running = true; S3.last = 0; requestAnimationFrame(tick3D); } })
    .catch(() => { host.querySelector('.sp3-load').textContent = '3D konnte nicht geladen werden.'; host.classList.add('loading'); }); }   /* the message is only visible while .loading is set */


return {open3D, focus3D, markDirty(){ if (S3) S3.dirty = true; }};
};
