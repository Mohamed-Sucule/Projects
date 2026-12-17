/* assets/clouds.js — the sky, painted.

   Behind the page is a deck of cloud, drawn on the graphics card a few dozen
   times a second, in the sky's own colours from night.js. The sun the page
   already has lights it: at golden hour the sides facing the sun are gilt and
   the clouds in front of it get bright rims; once it is down, their undersides
   catch fire, red, then rose; then the night takes the colour out of them, and
   the city lights them a cold grey from below. The moon gives the near ones a silver
   edge. The storm closes the sky over, and the morning brings white cloud on
   blue. How much of the sky is cloud goes by the hour (COVER).

   The shader is one triangle over the screen. For each pixel it works out
   where its line of sight meets a flat layer of cloud overhead, so the clouds
   flatten and crowd towards the horizon; their shape is noise, folded over
   itself so it billows; and their light is four steps taken towards the sun,
   adding up how much cloud is in the way. The fine detail is left out wherever
   a pixel covers more cloud than it could show, so the horizon is soft rather
   than shimmering.

   It is the sky's dressing, so it gives way to everything else. It is drawn at
   fewer pixels than the screen has and scaled up; if the page still cannot
   keep up, it draws at fewer again, and then stops drifting. It only draws
   while something changes (the scroll bar, or the drift, which is off with
   motion off). Where there is no graphics card to draw it on, or the browser
   would do it in software, or the card is taken away, the page keeps the plain
   painted sky it had before, and the sun goes back to being drawn by the
   stylesheet. */

/** Where a sun's top edge would sit, in vh, for how much sun there is (1 high,
    0 set). The night has none, but the clouds still ask where it would be. */
export const sunTop = (sun) => 18 + (1 - sun) * 82;

/** How much of the sky is cloud, by minutes after 21:00: cloud at nightfall, a
    clearer night for the city's lights and midnight, the darkest hour nearly
    clear for the stars, the storm in the small hours, and broken cloud before
    first light. */
export const COVER = [[0, 0.55], [50, 0.42], [120, 0.3], [180, 0.35], [240, 0.2], [300, 0.7], [340, 1], [380, 1], [430, 0.45], [480, 0.3]];

/** How much the clouds can catch fire. The whole page is after dark now, so
    never: the table stays so the shader keeps one way of being told. */
export const AFTERGLOW = [[0, 0], [480, 0]];

/** A table of [minute, value] read at a minute, in a straight line between its rows. */
export function at(table, minute) {
  if (minute <= table[0][0]) return table[0][1];
  for (let k = 0; k < table.length - 1; k++) {
    const [a, va] = table[k], [b, vb] = table[k + 1];
    if (minute <= b) return va + (vb - va) * ((minute - a) / (b - a));
  }
  return table[table.length - 1][1];
}

/** The most pixels the clouds are drawn at: soft things lose nothing to it. */
export const BUDGET = 640000;

/** The share of the screen's own pixels to draw at: never more than one a
    pixel, never more than the budget, less each time the page could not keep
    up (step), and never so few that the clouds turn to mush. */
export function renderScale(width, height, dpr, step = 0) {
  const fit = Math.sqrt(BUDGET / Math.max(1, width * height));
  return Math.max(0.3, Math.min(1, dpr, fit) * 0.8 ** step);
}

/** Whether the page is struggling: the middle of its recent frame gaps is past
    a 25th of a second. The middle, so one hitch does not count. */
export function struggling(gaps) {
  if (gaps.length < 45) return false;
  const sorted = [...gaps].sort((a, b) => a - b);
  return sorted[sorted.length >> 1] > 40;
}

/** Whether a graphics card's name says there is no card at all: the browser
    drawing in software. Asking for no "major performance caveat" was meant to
    refuse these, but Chrome hands out its SwiftShader to that request without
    a word, and there one frame of cloud costs a phone's main thread a fifth of
    a second. Test machines (Lighthouse, PageSpeed Insights) draw like this. */
export const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i;
export function inSoftware(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  return SOFTWARE.test(String(name ?? ''));
}

/** How dark the sky is, from the brightness of its middle (0 at dusk, 1 at night),
    and how much it is day, from the brightness of its top. */
export const darkness = (midLuminance) => 1 - Math.min(1, Math.max(0, (midLuminance - 0.004) / 0.09));
export const daylight = (topLuminance) => { const t = Math.min(1, Math.max(0, (topLuminance - 0.25) / 0.35)); return t * t * (3 - 2 * t); };

const VS = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';

const FS = (octaves) => `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define OCT ${octaves}
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uSun;      // where the sun is, in pixels from the bottom left
uniform float uSunR;    // the size of its disc
uniform float uSunH;    // how high it is: 1 at golden hour, 0 once set
uniform float uSunO;    // how much of it shows
uniform vec3 uMoon;     // where the moon is, and how much of it shows
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uLow;
uniform float uCover;   // how much of the sky is cloud
uniform float uClear;   // how much to keep the left of the sky clear, for the words
uniform float uDark;
uniform float uDay;
uniform float uRain;
uniform float uGlow;    // how much of an afterglow the hour allows

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
}
const mat2 M = mat2(1.6, 1.2, -1.2, 1.6);
/* Each octave is left out (set to its average) where a pixel spans more of it than it can show. */
float fbm(vec2 p, float fp) {
  float s = 0., a = .5, n = 0.;
  for (int i = 0; i < OCT; i++) {
    s += a * mix(noise(p), .5, smoothstep(.22, .6, fp));
    n += a; p = M * p + vec2(1.7, 9.2); a *= .5; fp *= 2.;
  }
  return s / n;
}
float fbm3(vec2 p) {
  float s = 0., a = .5;
  for (int i = 0; i < 3; i++) { s += a * noise(p); p = M * p + vec2(1.7, 9.2); a *= .5; }
  return s / .875;
}
float fbm4(vec2 p) {
  float s = 0., a = .5;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = M * p + vec2(1.7, 9.2); a *= .5; }
  return s / .9375;
}

const float HZ = -.06;  // the horizon, a little below the bottom of the screen
const float FOV = 1.05;
vec3 ray(vec2 uv) {
  float e = (uv.y - HZ) * FOV;
  float a = (uv.x - .5) * (uRes.x / uRes.y) * FOV;
  return vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e));
}
float cov;
float shape(float f, float soft) {
  float th = .66 - cov * .27;
  return smoothstep(th, th + .07 + soft, f);
}
vec3 toLin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 toGam(vec3 c) { return pow(c, vec3(1. / 2.2)); }

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / uRes;
  vec3 d = ray(uv);
  float y = 1. - uv.y;
  /* The painted sky, mixed the way the stylesheet mixes it, so the two meet without a seam. */
  vec3 gt = toGam(uTop), gm = toGam(uMid), gb = toGam(uLow);
  vec3 sky = toLin(y < .62 ? mix(gt, gm, y / .62) : mix(gm, gb, (y - .62) / .38));

  float dist = length(frag - uSun) / uRes.y;
  float e = uSunH;
  vec3 white = vec3(1., .86, .64), gold = vec3(1., .58, .26), red = vec3(1., .30, .17), rose = vec3(.80, .26, .42);
  vec3 sunCol = e > .6 ? mix(gold, white, smoothstep(.6, 1.15, e)) : e > .22 ? mix(red, gold, (e - .22) / .38) : mix(rose, red, e / .22);
  float direct = smoothstep(0., .3, e) * uSunO;
  /* After sunset, and before sunrise, the undersides catch fire, until the night is too dark for it. */
  float fire = (1. - smoothstep(.3, .62, e)) * (1. - smoothstep(.8, 1., uDark)) * (1. - uDay) * uGlow;
  float side = exp(-abs(uv.x - uSun.x / uRes.x) * 1.4);
  float away = smoothstep(0., .9, uSun.x / uRes.x - uv.x) * uClear;
  sky *= 1. - away * .22 * (1. - uDark);
  sky += sunCol * (exp(-dist * 6.) * .5 + exp(-dist * 1.8) * .16) * direct;
  sky += sunCol * pow(max(0., 1. - uv.y), 3.) * .22 * (direct + fire * .8) * side * (1. - uDay * .6);
  float mdist = length(frag - uMoon.xy) / uRes.y;
  sky += vec3(.55, .6, .72) * uMoon.z * (exp(-mdist * 9.) * .1 + exp(-mdist * 2.6) * .025);

  vec3 col = sky;
  float den = 0.;
  if (d.y > 0.) {
    cov = uCover * mix(1., mix(.2, 1.15, smoothstep(.1, .72, uv.x)), uClear);
    float t = 1. / d.y;
    vec2 st = vec2(1.35, 2.8);
    vec2 p = d.xz * t * st + vec2(uTime * .016, uTime * .005);
    /* How much cloud one pixel spans, across and in depth. */
    float fp = max(st.y * t * t, st.x * t) * FOV / uRes.y;
    float far = smoothstep(4., 26., t);
    vec2 q = vec2(fbm3(p * .45 + vec2(0., uTime * .006)), fbm3(p * .45 + vec2(5.2, 1.3)));
    float f = mix(fbm(p + 2.4 * q, fp), .47, far * .9);
    float soft = fp * .5 + far * .11;
    den = shape(f, soft);
    /* Four steps towards the sun, adding up the cloud in the way. */
    vec3 sd = ray(uSun / uRes);
    vec2 toward = normalize(sd.xz * st + vec2(1e-4)) * .24;
    float acc = 0.;
    for (int i = 1; i <= 4; i++) acc += shape(mix(fbm4(p + toward * float(i) + 2.4 * q), .47, far * .9), soft);
    float lit = exp(-acc * 1.1);
    float edge = smoothstep(0., .45, den) * (1. - smoothstep(.45, 1., den));
    float near = exp(-dist * 2.2);

    /* Evening: the bodies are the sky's own violet, darker than the sky behind them. */
    vec3 body = mix(uTop, uMid, .45) * .5;
    body = mix(body, vec3(.10, .11, .14), uRain * .5);
    vec3 gild = sunCol * direct * (pow(lit, 2.) * (.3 + 1.2 * near) + edge * near * 2.4);
    vec3 ember = mix(vec3(.94, .24, .30), vec3(1., .30, .06), smoothstep(.1, .42, e));
    vec3 glow = ember * fire * 1.7 * (.3 + 1.2 * pow(lit, .7)) * (.45 + .55 * uv.y);
    vec3 cloud = body * (1. - .55 * fire * lit) + (gild + glow) * (1. - uRain * .8) * (1. - away * .4);
    /* Night: a cold grey from the city on their undersides, and the moon silvering their edges. */
    cloud += vec3(.026, .032, .048) * uDark * (1. - uDay) * (.15 + .85 * pow(1. - uv.y, 1.6)) * (.6 + .4 * den);
    cloud += vec3(.55, .6, .72) * uMoon.z * (edge * 1.6 + lit * .35) * exp(-mdist * 2.4) * .5;
    /* Day: white where the sun reaches, grey-blue underneath. */
    vec3 dayCloud = mix(uMid * .74 + vec3(.02, .025, .045), vec3(1., .985, .955) * (.9 + .25 * near), pow(lit, .8));
    dayCloud = mix(dayCloud, uMid * .55, uRain);
    cloud = mix(cloud, dayCloud + gild * .2, uDay);
    float haze = smoothstep(6., 40., t);
    cloud = mix(cloud, sky, haze * .85);
    col = mix(sky, cloud, den * (1. - haze * .5));
  }

  /* The sun's disc, veiled where cloud is in front of it, and its bloom. */
  float r = length(frag - uSun);
  vec3 diskCol = mix(mix(vec3(1., .42, .16), vec3(1., .78, .5), smoothstep(.05, .3, e)), vec3(1., .97, .9), smoothstep(.35, .85, e));
  float disk = 1. - smoothstep(uSunR * .9, uSunR, r);
  float veil = 1. - den * .55;
  col = mix(col, diskCol * 1.4, disk * veil * uSunO);
  col += sunCol * (exp(-r / (uSunR * 1.1)) * .9 + exp(-r / (uSunR * 5.)) * .3) * veil * uSunO;

  /* Bright light rolls off towards white instead of clipping; the rest is left alone. */
  col = max(col, 0.);
  col = mix(col, 1. - .2 * exp(-(col - .8) / .2), step(.8, col));
  col = toGam(col);
  col += (hash(frag + fract(uTime) * 91.) - .5) / 160.;
  gl_FragColor = vec4(col, 1.);
}`;

const UNIFORMS = ['uRes', 'uTime', 'uSun', 'uSunR', 'uSunH', 'uSunO', 'uMoon', 'uTop', 'uMid', 'uLow', 'uCover', 'uClear', 'uDark', 'uDay', 'uRain', 'uGlow'];

/**
 * Starts the clouds in the sky element, or returns null where they cannot be
 * drawn well (and the painted sky stays as it was).
 * moving() says whether motion is on; set() is called by night.js with the
 * sky's state whenever it changes.
 */
export function startClouds({ sky, moving }) {
  if (!sky) return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'clouds';
  canvas.setAttribute('aria-hidden', 'true');
  const opts = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true };
  const gl = canvas.getContext('webgl', opts);
  if (!gl) return null;
  if (inSoftware(gl)) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return null; }
  const sunEl = sky.querySelector('.sun');
  const moonEl = sky.querySelector('.moon');
  /* A phone's card gets one octave fewer: it is a small screen and a warm pocket. */
  const octaves = matchMedia('(max-width: 900px), (pointer: coarse)').matches ? 5 : 6;
  const parallel = gl.getExtension('KHR_parallel_shader_compile');

  let prog = null, U = {}, ready = false, lost = false;
  function build() {
    const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS(octaves)));
    gl.linkProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    ready = false;
  }
  /* The shader is compiled off to the side where the browser can, so the page
     does not stall for it; until it is ready, the painted sky shows. */
  function linked() {
    if (ready) return true;
    if (parallel && !gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { giveUp(); return false; }
    gl.useProgram(prog);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(prog, n)]));
    ready = true;
    return true;
  }
  let gone = false;
  function giveUp() {
    gone = true;
    cancelAnimationFrame(frame);
    sky.classList.remove('clouded');
    canvas.remove();
  }

  /* Where the sun and the moon are: the stylesheet places them, and they only
     move with the screen's size (and the sun with its height, below). */
  let W = 0, H = 0, scale = 1, step = 0, sun0 = { x: 0, y: 0, size: 0 }, moon = { x: 0, y: 0 };
  function size() {
    W = innerWidth; H = innerHeight;
    scale = renderScale(W, H, devicePixelRatio || 1, step);
    canvas.width = Math.max(1, Math.round(W * scale));
    canvas.height = Math.max(1, Math.round(H * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (sunEl) sun0 = { x: sunEl.offsetLeft + sunEl.offsetWidth / 2, y: sunEl.offsetTop + sunEl.offsetHeight / 2, size: sunEl.offsetWidth };
    if (moonEl) moon = { x: moonEl.offsetLeft + moonEl.offsetWidth / 2, y: moonEl.offsetTop + moonEl.offsetHeight / 2 };
    dirty = true;
  }

  const state = { top: [0, 0, 0], mid: [0, 0, 0], low: [0, 0, 0], sun: 0.9, moon: 0, minute: 0, rain: 0, dark: 0, day: 0 };
  let dirty = true, frame = 0, drawn = -1e9, last = 0, clock = 40, calm = false;
  const gaps = [];
  const lin = (rgb) => rgb.map((c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

  function draw() {
    if (!linked()) return false;
    const s = state;
    const sx = sun0.x, sy = (sunTop(s.sun) / 100) * H + sun0.y;
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, clock);
    gl.uniform2f(U.uSun, sx * scale, (H - sy) * scale);
    gl.uniform1f(U.uSunR, sun0.size * 0.15 * scale);
    gl.uniform1f(U.uSunH, s.sun);
    gl.uniform1f(U.uSunO, Math.min(1, s.sun * 2.2));
    gl.uniform3f(U.uMoon, moon.x * scale, (H - moon.y) * scale, s.moon);
    gl.uniform3fv(U.uTop, lin(s.top)); gl.uniform3fv(U.uMid, lin(s.mid)); gl.uniform3fv(U.uLow, lin(s.low));
    gl.uniform1f(U.uCover, at(COVER, s.minute));
    gl.uniform1f(U.uClear, W > 900 ? 1 - Math.min(1, s.minute / 60) : 0);
    gl.uniform1f(U.uDark, s.dark);
    gl.uniform1f(U.uDay, s.day);
    gl.uniform1f(U.uRain, s.rain);
    gl.uniform1f(U.uGlow, at(AFTERGLOW, s.minute));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!sky.classList.contains('clouded')) sky.classList.add('clouded');
    return true;
  }

  /* Drifting, a frame every 33 ms is plenty for something this slow; still, a
     frame only when something has changed. */
  function tick(now) {
    frame = 0;
    if (gone || lost) return;
    const drifting = moving() && !calm;
    const gap = now - last;
    last = now;
    if (drifting && gap < 500) {
      clock += gap / 1000;
      gaps.push(gap);
      if (gaps.length > 60) gaps.shift();
      if (struggling(gaps)) {
        /* Ease off: fewer pixels, and in the end no drift at all. */
        gaps.length = 0;
        if (step < 3) { step++; size(); } else calm = true;
      }
    }
    if (dirty || (drifting && now - drawn >= 33)) {
      if (draw()) { dirty = false; drawn = now; }
    }
    if (drifting || dirty) frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (!frame && !gone && !lost) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(frame); frame = 0;
    sky.classList.remove('clouded');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    build(); size(); wake();
  });
  document.addEventListener('visibilitychange', () => { gaps.length = 0; });
  addEventListener('resize', () => { size(); wake(); });

  build();
  sky.prepend(canvas);
  size();
  wake();

  return {
    /** The sky's state from night.js: its three colours (0–255), the sun's height,
        the moon, the minute, and the rain. */
    set({ top, mid, low, sun, moon: moonShown, minute, rain, midLuminance, topLuminance }) {
      Object.assign(state, { top, mid, low, sun, moon: moonShown, minute, rain, dark: darkness(midLuminance), day: daylight(topLuminance) });
      dirty = true;
      wake();
    },
    /** Motion turned on or off. */
    wake,
    /** For the workshop: what the clouds are costing. */
    info: () => ({ width: canvas.width, height: canvas.height, octaves, step, calm, on: !gone && !lost && ready }),
  };
}
