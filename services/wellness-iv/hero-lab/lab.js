/* Hero lab: the shell and four live prototypes. Plain JavaScript, no library:
   what each prototype costs the page is the code under its own heading here.
   A concept is { id, name, pitch, hint, facts, mount(host, ctx) } and mount
   returns a function that takes it down again.

   For a still frame (screenshots): add ?t=SECONDS, e.g. index.html?t=3.2#drop */
;(() => {
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const phone = () => window.matchMedia('(max-width: 767px)').matches
  const $ = (sel, root = document) => root.querySelector(sel)
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
  const lerp = (a, b, t) => a + (b - a) * t
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
  const el = (tag, cls, html) => {
    const n = document.createElement(tag)
    if (cls) n.className = cls
    if (html) n.innerHTML = html
    return n
  }
  const img = (src) =>
    new Promise((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = rej
      i.src = src
    })
  const FROZEN = new URLSearchParams(location.search).get('t')

  /* A frame loop that sleeps when the hero is off screen or the tab hidden.
     frame(t, dt, paint): advance to time t; draw only when paint is true.
     With ?t= it steps the same frames silently and paints the last one. */
  function loop(host, frame, ready = () => true) {
    if (FROZEN !== null) {
      let dead = false
      const go = () => {
        if (dead) return
        if (!ready()) return setTimeout(go, 40)
        const end = parseFloat(FROZEN) || 0
        const step = 1 / 30
        let t = 0
        for (; t < end; t += step) frame(t, step, false)
        frame(end, step, true)
        // a canvas is wiped when it is sized: paint the still again whenever that happens
        const again = () => !dead && frame(end, 0, true)
        new ResizeObserver(again).observe(host)
        setTimeout(again, 300)
      }
      go()
      return () => (dead = true)
    }
    let raf = 0
    let seen = true
    let last = performance.now()
    let t = 0
    const tick = (now) => {
      raf = 0
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (ready()) {
        t += dt
        frame(t, dt, true)
      }
      if (seen && !document.hidden) raf = requestAnimationFrame(tick)
    }
    const wake = () => {
      if (raf || !seen || document.hidden) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      wake()
    })
    io.observe(host)
    document.addEventListener('visibilitychange', wake)
    wake()
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      document.removeEventListener('visibilitychange', wake)
    }
  }

  /* ====================== 1. The lake in a drop ======================
     A drip, close up. The lake at the foot of the hero is the page's own
     engraving. The drop is a lens: seen through it, the same lake is a
     photograph, upside down, the way a real drop shows what is behind it.
     When the drop lands, the ring it makes turns the drawing real as it
     passes, and the lake settles back to ink before the next one.
     One fragment shader: a ray-marched signed-distance drop, light bent
     twice (in and out), over two pictures the page already has. */
  const DROP_VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`
  const DROP_FRAG = `
precision highp float;
uniform vec2 uRes;      // canvas, px
uniform float uAxis;    // x of the drip, px
uniform float uBand;    // height of the lake picture at the foot, px
uniform vec2 uCrop;     // lake picture: left edge (0..1), zoom
uniform float uTip;     // y of the line's end, in canvas heights
uniform float uR;       // a full drop's radius, in canvas heights
uniform float uGrow;    // the hanging drop, 0..1
uniform float uSag;     // how far it has let go, 0..1
uniform float uFallY;   // the falling drop's centre (canvas heights), < -1 none
uniform float uStretch; // the falling drop's height over its width
uniform vec3 uRip;      // where it landed: x (px), y (px), age (s); age < 0 none
uniform float uReal;    // how much of the photograph the ring leaves behind, 0..1
uniform float uHush;    // quiet the lake under the words, 0..1
uniform vec2 uPar;      // the pointer, -1..1
uniform sampler2D uPhoto;
uniform sampler2D uDrawn;
const vec3 CREAM = vec3(1.0, 0.98824, 0.96863);

vec3 pic(sampler2D t, vec2 uv){ return texture2D(t, vec2(uv.x, 1. - uv.y)).rgb; }

/* the hero's own ground: cream, the engraved lake at its foot */
vec3 ground(vec2 px){
  vec2 uv = vec2(uCrop.x + px.x / uRes.x / uCrop.y, px.y / uBand);
  float real = 0., lift = 0.;
  if (uRip.z >= 0.) {
    vec2 d = (px - uRip.xy) / uRes.y; d.y *= 3.0;          // a ring on water, seen from the shore
    float r = length(d);
    float front = 0.05 + 0.62 * uRip.z;
    float water = smoothstep(0.335, 0.285, uv.y);
    float ring = exp(-pow((r - front) / 0.035, 2.)) - 0.6 * exp(-pow((r - front * 0.72) / 0.03, 2.)) + 0.4 * exp(-pow((r - front * 0.45) / 0.025, 2.));
    ring *= exp(-1.25 * uRip.z) * water;
    uv.y += ring * 0.016;
    lift = ring * 0.05;
    real = smoothstep(front + 0.03, front - 0.18, r) * uReal;
  }
  if (uv.y >= 1.) return CREAM;
  vec3 c = mix(pic(uDrawn, uv), pic(uPhoto, uv), real) + lift;
  c = mix(c, CREAM, smoothstep(0.82, 1.0, uv.y));           // no edge where the picture ends
  float hush = uHush * smoothstep(0.54, 0.22, px.x / uRes.x) * smoothstep(0.10, 0.30, px.y / uRes.y);
  return mix(c, CREAM, hush * 0.92);
}
/* what a drop looks out on: the lake as a photograph, by the direction light leaves it */
vec3 beyond(vec3 dir){
  vec2 uv = vec2(0.27 + uPar.x * 0.16 + dir.x * 0.23, 0.33 + uPar.y * 0.04 + dir.y * 0.55);
  uv = clamp(uv, vec2(0.01, 0.02), vec2(0.99, 0.98));
  vec3 c = pic(uPhoto, uv);
  c = mix(c, vec3(0.80, 0.88, 0.84), 0.55 * smoothstep(0.46, 1.0, uv.y)); // the sky has a colour in a drop
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, 1.4);                                   // a drop gathers colour
  return clamp((c - 0.5) * 1.2 + 0.46, 0., 1.);
}
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float map(vec3 p){
  // the line the drip comes down
  vec3 t = p; t.y -= clamp(t.y, uTip, 3.0);
  float d = length(t) - uR * 0.075;
  // the drop still holding on
  float r = mix(uR * 0.14, uR, uGrow);
  vec3 h = p - vec3(0., uTip - r * (0.80 + 0.95 * uSag), 0.);
  h.y *= mix(1.0, 0.86, uGrow) - 0.10 * uSag;
  d = smin(d, length(h) - r, uR * mix(0.12, 0.44, uGrow) * (1. - 0.7 * uSag));
  // the drop on its way down
  if (uFallY > -1.) { vec3 f = p - vec3(0., uFallY, 0.); f.y /= uStretch; d = min(d, (length(f) - uR * 0.94) * min(1., uStretch)); }
  return d;
}
vec3 normal(vec3 p){
  vec2 e = vec2(0.0012, 0.);
  return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
}
void main(){
  vec2 px = gl_FragCoord.xy;
  vec3 col = ground(px);
  vec2 q = vec2((px.x - uAxis) / uRes.y, px.y / uRes.y);
  if (abs(q.x) < uR * 1.6 + 0.02) {
    vec3 ro = vec3(q, 0.45), rd = vec3(0., 0., -1.);
    float t = 0., near = 1.; bool hit = false;
    for (int i = 0; i < 56; i++) {
      float d = map(ro + rd * t);
      near = min(near, d);
      if (d < 0.0004) { hit = true; break; }
      t += d * 0.9;
      if (t > 0.95) break;
    }
    if (hit) {
      vec3 p = ro + rd * t, n = normal(p);
      // in
      vec3 r1 = refract(rd, n, 1. / 1.333);
      vec3 pi = p - n * 0.003;
      for (int i = 0; i < 30; i++) { float d = -map(pi); if (d < 0.0005) break; pi += r1 * max(d, 0.0015); }
      // out
      vec3 n2 = -normal(pi);
      vec3 r2 = refract(r1, n2, 1.333);
      if (dot(r2, r2) < 0.01) r2 = reflect(r1, n2);
      vec3 seen = beyond(r2);
      float facing = max(n.z, 0.);
      seen *= mix(0.40, 1.0, smoothstep(0.0, 0.55, facing)); // a drop is darkest at its rim
      float fres = 0.02 + 0.98 * pow(1. - facing, 5.);
      vec3 r = reflect(rd, n);
      // the window it hangs beside, as two panes of light
      float pane = smoothstep(-0.90, -0.80, r.x) * smoothstep(-0.52, -0.62, r.x) * smoothstep(0.30, 0.40, r.y) * smoothstep(0.86, 0.76, r.y);
      pane *= 1. - 0.8 * smoothstep(0.02, 0.0, abs(r.x + 0.71));
      float kick = pow(max(dot(n, normalize(vec3(0.62, -0.42, 0.55))), 0.), 22.) * 0.20;
      col = mix(seen, vec3(0.94, 0.96, 0.93), fres * 0.5) + pane * 0.55 + kick;
    } else {
      // a near miss is the drop's dark rim, part covered: the soft edge
      float edge = 1. - smoothstep(0.0, 1.6 / uRes.y, near);
      col = mix(col, vec3(0.30, 0.36, 0.30), edge * 0.8);
    }
  }
  gl_FragColor = vec4(col, 1.);
}`

  function mountDrop(host) {
    const canvas = document.createElement('canvas')
    host.appendChild(canvas)
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' })
    if (!gl) {
      host.innerHTML = '<p class="no-gl">This prototype needs WebGL, which this browser has turned off.</p>'
      return () => (host.innerHTML = '')
    }
    const sh = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
      return s
    }
    const prog = gl.createProgram()
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, DROP_VERT))
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, DROP_FRAG))
    gl.linkProgram(prog)
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const U = (n) => gl.getUniformLocation(prog, n)
    const tex = (unit, image) => {
      const t = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
    }

    let ready = false
    let W = 1
    let H = 1
    let axis = 0
    let band = 0
    let zoom = 1
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const r = host.getBoundingClientRect()
      W = Math.max(2, Math.round(r.width * dpr))
      H = Math.max(2, Math.round(r.height * dpr))
      canvas.width = W
      canvas.height = H
      gl.viewport(0, 0, W, H)
      axis = W * (phone() ? 0.5 : 0.7)
      zoom = phone() ? 1.7 : 1 // a phone looks at the left of the lake, closer
      band = Math.min((W * zoom) / 2.4, H * (phone() ? 0.7 : 0.86))
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(host)

    const par = [0, 0]
    const aim = [0, 0]
    const move = (e) => {
      const r = host.getBoundingClientRect()
      aim[0] = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1)
      aim[1] = clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1)
    }
    window.addEventListener('pointermove', move, { passive: true })

    // one drop's life: it swells, lets go, falls, lands, and the lake answers
    const SWELL = 4.4
    const G = 2.6 // canvas heights per second, per second
    const RING = 4.2 // how long the lake answers
    let born = 0 // when the hanging drop started
    let fell = -1 // when the last drop let go
    let rip = -1 // when it landed
    let now = 0
    const release = () => {
      if (now - born > 0.6) {
        fell = now
        born = now
        rip = -1
      }
    }
    host.addEventListener('pointerdown', release)

    Promise.all([img('assets/shoreline-photo-1600.webp'), img('assets/shoreline-1600.webp')]).then(([photo, drawn]) => {
      tex(0, photo)
      tex(1, drawn)
      gl.uniform1i(U('uPhoto'), 0)
      gl.uniform1i(U('uDrawn'), 1)
      ready = true
    })

    const stop = loop(
      host,
      (t, dt, paint) => {
        now = t
        par[0] += (aim[0] - par[0]) * Math.min(1, dt * 4)
        par[1] += (aim[1] - par[1]) * Math.min(1, dt * 4)
        const still = calm()
        const tip = phone() ? 0.93 : 0.85
        const R = phone() ? 0.14 : 0.125
        const waterY = band * 0.2
        let grow = 0.9
        let sag = 0
        let fallY = -2
        let stretch = 1
        let ripAge = -1
        let real = 0
        if (!still) {
          if (t - born > SWELL) release()
          const a = clamp((t - born) / SWELL, 0, 1)
          grow = 0.03 + 0.97 * ease(Math.min(1, a / 0.9))
          sag = Math.pow(clamp((a - 0.86) / 0.14, 0, 1), 2)
          if (fell >= 0) {
            const f = t - fell
            const y = tip - R * 2.25 - 0.5 * G * f * f
            if (y > waterY / H) {
              fallY = y
              stretch = 1 + 0.34 * Math.exp(-f * 5)
            } else if (rip < 0) rip = t
          }
          if (rip >= 0) {
            ripAge = t - rip
            real = 1 - smooth(RING - 1.4, RING, ripAge)
            if (ripAge > RING) {
              rip = -1
              fell = -1
              ripAge = -1
            }
          }
        }
        if (!paint) return
        gl.uniform2f(U('uRes'), W, H)
        gl.uniform1f(U('uAxis'), axis)
        gl.uniform1f(U('uBand'), band)
        gl.uniform2f(U('uCrop'), phone() ? 0.02 : 0, zoom)
        gl.uniform1f(U('uTip'), tip)
        gl.uniform1f(U('uR'), R)
        gl.uniform1f(U('uGrow'), grow)
        gl.uniform1f(U('uSag'), sag)
        gl.uniform1f(U('uFallY'), fallY)
        gl.uniform1f(U('uStretch'), stretch)
        gl.uniform3f(U('uRip'), axis, waterY, ripAge)
        gl.uniform1f(U('uReal'), real)
        gl.uniform1f(U('uHush'), phone() ? 0 : 1)
        gl.uniform2f(U('uPar'), par[0], par[1])
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      },
      () => ready
    )

    return () => {
      stop()
      ro.disconnect()
      window.removeEventListener('pointermove', move)
      host.removeEventListener('pointerdown', release)
      const lose = gl.getExtension('WEBGL_lose_context')
      if (lose) lose.loseContext()
      host.innerHTML = ''
    }
  }

  /* ====================== 2. Drawn, then real ======================
     The hero photograph arrives as its own engraving, on the page's cream,
     with no frame. Colour starts in the bag, holds a beat, then
     the photograph develops outward until the picture is real. After that
     the drawing is still there under the pointer. Two pictures in register
     and a canvas: no WebGL. */
  function mountReal(host) {
    const card = el('div', 'real-card')
    const canvas = document.createElement('canvas')
    const chip = el('p', 'real-chip', '<i></i><b>Now booking</b><span>630 Huronia Rd, Barrie</span>')
    card.append(canvas, chip)
    host.appendChild(card)
    const ctx = canvas.getContext('2d')
    const mask = document.createElement('canvas')
    const mx = mask.getContext('2d')
    const hole = document.createElement('canvas')
    const hx = hole.getContext('2d')
    const ORIGIN = [0.685, 0.2] // the bag, in the picture

    let W = 1
    let H = 1
    let dpr = 1
    let pics = null
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      const r = card.getBoundingClientRect()
      W = canvas.width = mask.width = hole.width = Math.max(2, Math.round(r.width * dpr))
      H = canvas.height = mask.height = hole.height = Math.max(2, Math.round(r.height * dpr))
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(card)
    const big = !phone()
    Promise.all([img(`assets/hero-drawn-${big ? 1400 : 800}.webp`), img(`assets/hero-drip-${big ? 1400 : 800}.webp`)]).then(
      ([drawn, photo]) => (pics = { drawn, photo })
    )

    // cover the card, keeping the bag in the picture
    const fit = (im) => {
      const s = Math.max(W / im.width, H / im.height)
      const w = im.width * s
      const h = im.height * s
      return [(W - w) / 2, (H - h) * 0.25, w, h]
    }
    // a soft, living edge: a wobbling shape laid down in thin coats
    const blob = (c, x, y, r, t, coats = 12, feather = 0.2) => {
      c.globalCompositeOperation = 'lighter'
      c.fillStyle = `rgba(0,0,0,${1 / coats})`
      for (let k = 0; k < coats; k++) {
        const rr = r * (1 - (feather * k) / coats)
        c.beginPath()
        for (let i = 0; i <= 72; i++) {
          const a = (i / 72) * Math.PI * 2
          const w = 1 + 0.05 * Math.sin(3 * a + 0.7 * t) + 0.035 * Math.sin(5 * a - 1.1 * t + 1.3) + 0.02 * Math.sin(8 * a + 1.9 * t)
          c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr * w, y + Math.sin(a) * rr * w)
        }
        c.fill()
      }
      c.globalCompositeOperation = 'source-over'
    }

    let start = 0 // when this run of the development began
    let now = 0
    const lens = { x: 0, y: 0, k: 0, on: false }
    const over = (e) => {
      const r = card.getBoundingClientRect()
      lens.x = (e.clientX - r.left) * dpr
      lens.y = (e.clientY - r.top) * dpr
      lens.on = e.pointerType !== 'touch'
    }
    const out = () => (lens.on = false)
    const again = () => (start = now)
    card.addEventListener('pointermove', over, { passive: true })
    card.addEventListener('pointerleave', out)
    card.addEventListener('click', again)

    // radius of the developed part, in card diagonals, by seconds into the run
    const reach = (s) => {
      if (s < 0.9) return 0
      if (s < 1.9) return 0.105 * ease((s - 0.9) / 1.0)
      if (s < 2.5) return 0.105
      return 0.105 + 1.3 * ease(Math.min(1, (s - 2.5) / 2.6))
    }

    const stop = loop(
      host,
      (t, dt, paint) => {
        now = t
        const s = calm() ? 99 : t - start
        const r = reach(s)
        const done = s >= 5.1
        lens.k += ((lens.on && done ? 1 : 0) - lens.k) * Math.min(1, dt * 7)
        card.style.setProperty('--dev', smooth(3.0, 4.8, s).toFixed(3))
        if (!paint) return
        const diag = Math.hypot(W, H)
        ctx.fillStyle = '#fffcf7'
        ctx.fillRect(0, 0, W, H)
        if (done && lens.k < 0.01) {
          ctx.drawImage(pics.photo, ...fit(pics.photo))
          return
        }
        ctx.drawImage(pics.drawn, ...fit(pics.drawn))
        if (r <= 0) return
        const [fx, fy, fw, fh] = fit(pics.photo)
        mx.globalCompositeOperation = 'source-over'
        mx.clearRect(0, 0, W, H)
        if (done) {
          mx.fillStyle = '#000'
          mx.fillRect(0, 0, W, H)
        } else blob(mx, fx + fw * ORIGIN[0], fy + fh * ORIGIN[1], r * diag, t)
        mx.globalCompositeOperation = 'source-in'
        mx.drawImage(pics.photo, fx, fy, fw, fh)
        if (lens.k > 0.01) {
          // the drawing, still there under the pointer
          hx.clearRect(0, 0, W, H)
          blob(hx, lens.x, lens.y, 150 * dpr * lens.k, t * 1.4, 10, 0.34)
          mx.globalCompositeOperation = 'destination-out'
          mx.drawImage(hole, 0, 0)
        }
        mx.globalCompositeOperation = 'source-over'
        ctx.drawImage(mask, 0, 0)
      },
      () => !!pics
    )

    return () => {
      stop()
      ro.disconnect()
      host.innerHTML = ''
    }
  }

  /* ====================== 3. Four bags, hanging ======================
     The menu, in the hero. The four drips hang on their hooks in real depth
     (CSS 3-D, no WebGL). One is lit and steps forward; the light moves along
     by itself until you pick. They are pendulums: brush past and they swing. */
  const DRIPS = [
    { id: 'myers', name: 'Myers’ cocktail', line: 'The original vitamin drip, and still the one most people start with.', time: '45 min' },
    { id: 'vitamin-c', name: 'Vitamin C', line: 'A dose far higher than your gut can absorb from tablets.', time: '45 min' },
    { id: 'nad', name: 'NAD+', line: 'A molecule every cell uses to make energy. The slow drip of the four.', time: '90 min' },
    { id: 'glutathione', name: 'Glutathione', line: 'An antioxidant your body makes. The short drip of the four.', time: '30 min' },
  ]
  function mountRail(host) {
    const rail = el('div', 'rail')
    const row = el('div', 'rail-row')
    const cap = el('p', 'rail-cap', '<b></b><span></span><em></em>')
    cap.setAttribute('aria-live', 'polite')
    rail.append(row, cap)
    host.appendChild(rail)
    const bags = DRIPS.map((d, i) => {
      const b = el('button', 'rail-bag')
      b.type = 'button'
      b.setAttribute('aria-label', `${d.name}, ${d.time}`)
      b.innerHTML = `<img src="assets/bag-${d.id}-cut.webp" alt="" width="560" height="1050" draggable="false" />`
      row.appendChild(b)
      // each bag: its place, its size, and a pendulum
      return { b, i, lit: i === 0 ? 1 : 0, th: 0, om: 0, x: 0 }
    })

    let lit = 0
    let picked = false // once the visitor chooses, the light stops moving on its own
    let since = 0
    const light = (i, byHand) => {
      if (byHand) picked = true
      if (i === lit) return
      lit = i
      since = 0
      bags[i].om += calm() ? 0 : 34 // a small kick as it steps forward
      cap.classList.add('is-out')
      setTimeout(words, 170)
    }
    const words = () => {
      const d = DRIPS[lit]
      cap.children[0].textContent = d.name
      cap.children[1].textContent = d.line
      cap.children[2].textContent = `${d.time} in the chair`
      bags.forEach((g) => g.b.setAttribute('aria-pressed', String(g.i === lit)))
      cap.classList.remove('is-out')
    }
    words()
    bags.forEach((g) => {
      g.b.addEventListener('click', () => light(g.i, true))
      g.b.addEventListener('focus', () => g.b.matches(':focus-visible') && light(g.i, true))
    })

    // brushing past: the pointer's sideways speed pushes whichever bag it is over
    const par = [0, 0]
    const aim = [0, 0]
    let lastX = null
    let lastT = 0
    const move = (e) => {
      const r = rail.getBoundingClientRect()
      aim[0] = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1.4, 1.4)
      aim[1] = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1.2, 1.2)
      const t = performance.now()
      if (lastX !== null && t > lastT) {
        const v = ((e.clientX - lastX) / (t - lastT)) * 1000
        const hit = e.target.closest && e.target.closest('.rail-bag')
        const g = hit && bags.find((x) => x.b === hit)
        if (g && !calm()) g.om += clamp(v * 0.03, -26, 26)
      }
      lastX = e.clientX
      lastT = t
    }
    window.addEventListener('pointermove', move, { passive: true })

    // they arrive swinging, each a little after the last
    if (!calm()) bags.forEach((g, i) => (g.om = (i % 2 ? -1 : 1) * (70 - i * 9)))

    const stop = loop(host, (t, dt, paint) => {
      const still = calm()
      const small = phone()
      if (!still && !picked) {
        since += dt
        if (since > 3.4 && t > 2.2) light((lit + 1) % bags.length, false)
      }
      par[0] += (aim[0] - par[0]) * Math.min(1, dt * 3)
      par[1] += (aim[1] - par[1]) * Math.min(1, dt * 3)
      const aw = rail.clientWidth
      const big = small ? 1.5 : 1.26
      const gap = small ? 4 : -8 // the pictures carry their own air, so on a wide screen they can close up
      const base = small ? (aw - gap * 3 - 28) / (3 + big) : Math.min(204, (aw - gap * 3) / (3 + big))
      let total = gap * 3
      for (const g of bags) {
        g.lit += ((g.i === lit ? 1 : 0) - g.lit) * Math.min(1, dt * 6.5)
        total += base * lerp(1, big, g.lit)
        // the pendulum
        if (still) g.th = g.om = 0
        else {
          g.om += (-34 * g.th - 1.5 * g.om) * dt
          g.th = clamp(g.th + g.om * dt, -16, 16)
        }
      }
      if (!paint) return
      rail.style.setProperty('--bw', `${base.toFixed(1)}px`)
      let x = (aw - total) / 2
      for (const g of bags) {
        const s = lerp(1, big, g.lit)
        const w = base * s
        const breath = still ? 0 : Math.sin(t * 0.9 + g.i * 1.7) * 0.5
        g.b.style.transform = `translate3d(${(x + w / 2 - base / 2).toFixed(1)}px,0,${((g.lit * 70 - 30) * (small ? 0.35 : 1)).toFixed(1)}px) rotateZ(${(g.th + breath).toFixed(2)}deg) scale(${s.toFixed(3)})`
        g.b.style.opacity = lerp(0.74, 1, g.lit).toFixed(3)
        g.b.style.zIndex = g.i === lit ? 2 : 1
        x += w + gap
      }
      row.style.transform = still ? '' : `rotateY(${(par[0] * -5).toFixed(2)}deg) rotateX(${(par[1] * 2.5).toFixed(2)}deg)`
      cap.style.setProperty('--cap-top', `${(base * 1.875 * big + (small ? 26 : 40)).toFixed(0)}px`)
    })

    return () => {
      stop()
      window.removeEventListener('pointermove', move)
      host.innerHTML = ''
    }
  }

  /* ====================== 4. Poured type ======================
     No picture. The headline is glass, and it fills: a line comes down from
     the top of the hero and drips into the letters until the words stand
     full. Move and the liquid leans; scroll and it drains, to the last drop.
     Two copies of the heading and a clip-path that changes each frame. */
  function mountPour(host, { hero }) {
    const title = $('#title')
    const lines = [...title.children]
    const mk = (cls) => {
      const s = el('span', `pour-fill ${cls}`)
      s.setAttribute('aria-hidden', 'true')
      lines.forEach((l) => s.appendChild(l.cloneNode(true)))
      title.appendChild(s)
      return s
    }
    const lip = mk('pour-fill--lip') // the lighter line where the liquid meets the air
    const fill = mk('')
    const line = el('i', 'pour-line')
    const drop = el('i', 'pour-drop')
    hero.append(line, drop)

    const REST = 0.9 // full, with the surface still showing in the tall letters
    const STEPS = 6 // drops it takes to fill
    let level = 0
    let poured = 0 // how much the drops have brought so far
    let tilt = 0
    let tiltV = 0
    let fall = null // { t0, y0, y1 } a drop on its way
    let nextDrop = 0.5
    const rips = [] // rings on the surface: { x (0..100), t0 }
    let lastX = null
    let lastScroll = window.scrollY
    const move = (e) => {
      if (lastX !== null) tiltV += clamp((e.clientX - lastX) * 0.022, -1.6, 1.6)
      lastX = e.clientX
    }
    window.addEventListener('pointermove', move, { passive: true })

    const surface = (xPct, t, lv) => {
      let y = (1 - lv) * 100 + tilt * (xPct - 50) * 0.11
      y += 0.55 * Math.sin(xPct * 0.21 + t * 2.1) + 0.3 * Math.sin(xPct * 0.47 - t * 3.3)
      for (const r of rips) {
        const age = t - r.t0
        const d = Math.abs(xPct - r.x)
        y += 2.2 * Math.exp(-age * 1.7) * Math.cos(d * 0.55 - age * 9) * Math.exp(-d * 0.045)
      }
      return y
    }
    const poly = (t, lv, lift) => {
      let s = ''
      for (let x = 0; x <= 100; x += 2.5) s += `${x}% ${(surface(x, t, lv) - lift).toFixed(2)}%,`
      return `polygon(${s}100% 101%,0% 101%)`
    }

    const stop = loop(host, (t, dt, paint) => {
      const still = calm()
      const hr = hero.getBoundingClientRect()
      const tr = title.getBoundingClientRect()
      // the line comes down over the I of "IVs"
      const range = document.createRange()
      range.selectNodeContents(lines[0])
      const lr = range.getBoundingClientRect()
      const dripX = lr.left + lr.width * 0.715 - hr.left
      const dripPct = clamp(((dripX + hr.left - tr.left) / tr.width) * 100, 0, 100)
      const lineEnd = tr.top - hr.top - (phone() ? 10 : 22)
      const drained = clamp(window.scrollY / Math.max(1, hr.height * 0.85), 0, 1)
      if (still) {
        level = 1.03 // motion turned down: the words simply stand full
        tilt = 0
      } else {
        const sv = window.scrollY - lastScroll
        lastScroll = window.scrollY
        tiltV += clamp(sv * 0.004, -0.5, 0.5)
        tiltV += (-26 * tilt - 3.2 * tiltV) * dt
        tilt = clamp(tilt + tiltV * dt, -2.2, 2.2)
        // the drip
        if (!fall && t >= nextDrop) fall = { t0: t }
        if (fall) {
          const f = t - fall.t0
          const y = lineEnd + 0.5 * 2600 * f * f
          const top = tr.top - hr.top + (surface(dripPct, t, level) / 100) * tr.height
          if (y >= top) {
            rips.push({ x: dripPct, t0: t })
            if (rips.length > 4) rips.shift()
            poured = Math.min(1, poured + 1 / STEPS)
            nextDrop = t + (poured < 1 ? 0.62 : 2.8)
            fall = null
            drop.style.opacity = '0'
          } else if (paint) {
            drop.style.opacity = '1'
            drop.style.transform = `translate3d(${dripX.toFixed(1)}px,${y.toFixed(1)}px,0)`
          }
        }
        const target = REST * poured * (1 - 0.94 * drained)
        level += (target - level) * Math.min(1, dt * 2.6)
      }
      if (!paint) return
      line.style.transform = `translate3d(${dripX.toFixed(1)}px,0,0)`
      line.style.height = `${Math.max(0, lineEnd).toFixed(0)}px`
      fill.style.clipPath = poly(t, level, 0)
      lip.style.clipPath = poly(t, level, 1.5)
    })

    return () => {
      stop()
      window.removeEventListener('pointermove', move)
      lip.remove()
      fill.remove()
      line.remove()
      drop.remove()
    }
  }

  /* ====================== 5. The finder, up front ======================
     The category's best page opens on a real photograph and one button, and
     puts a three-question "find your IV" right under its hero. This is that
     idea moved into the first screen and cut to one tap: a real photograph of
     the clinic, and on it a pane of glass that asks one thing and answers
     with a drip. No price. The answers are the page's own benefit lines. */
  const WANTS = [
    { id: 'energy', name: 'Energy', as: 'energy', drip: 'myers', how: 'B vitamins help your body turn food into energy.', also: 'Vitamin C and NAD+' },
    { id: 'recovery', name: 'Muscle recovery', as: 'muscle recovery', drip: 'myers', how: 'Magnesium helps your muscles and nerves work as they should.', also: '' },
    { id: 'collagen', name: 'Skin and collagen', as: 'skin and collagen', drip: 'vitamin-c', how: 'Your body needs vitamin C to build collagen, for skin and healing.', also: 'Myers’ cocktail' },
    { id: 'antioxidant', name: 'Antioxidant support', as: 'antioxidant support', drip: 'glutathione', how: 'The main antioxidant your cells make. A drip raises your blood level directly.', also: 'Vitamin C' },
  ]
  function mountFinder(host, { hero }) {
    const big = !phone()
    const card = el(
      'div',
      'find-card',
      `<img class="find-photo" src="assets/clinic-lounge-wide-${big ? 1400 : 800}.webp" alt="The lounge at Optimal Clinic in Barrie" width="1400" height="1050" />
       <div class="find-glass">
         <div class="find-ask">
           <p class="find-h">Not sure which drip?</p>
           <p class="find-q" id="find-q">What are you after?</p>
           <div class="find-opts" role="group" aria-labelledby="find-q"></div>
         </div>
         <div class="find-answer" hidden>
           <img class="find-bag" alt="" width="560" height="1050" />
           <div class="find-words" aria-live="polite">
             <p class="find-for"></p>
             <p class="find-name"></p>
             <p class="find-how"></p>
             <p class="find-time"></p>
             <p class="find-act"><a class="btn" href="#">Book your IV</a><button type="button" class="find-back">Ask again</button></p>
           </div>
         </div>
       </div>`
    )
    host.appendChild(card)
    const facts = el(
      'dl',
      'find-facts',
      `<div><dt>Time in the chair</dt><dd>30 to 90 minutes</dd></div>
       <div><dt>Who gives it</dt><dd>Your nurse, after a nurse practitioner’s check</dd></div>
       <div><dt>Booking</dt><dd>Online, with no consultation fee</dd></div>`
    )
    hero.after(facts)

    const ask = $('.find-ask', card)
    const answer = $('.find-answer', card)
    const opts = $('.find-opts', card)
    const choose = (w) => {
      const d = DRIPS.find((x) => x.id === w.drip)
      $('.find-bag', card).src = `assets/bag-${d.id}-cut.webp`
      $('.find-for', card).textContent = `For ${w.as}, we’d start with`
      $('.find-name', card).textContent = d.name
      $('.find-how', card).textContent = w.how
      $('.find-time', card).textContent = `${d.time} in the chair.${w.also ? ` Also for this: ${w.also}.` : ''} Your nurse practitioner confirms it on the day.`
      ask.hidden = true
      answer.hidden = false
      if (FROZEN === null) $('.find-back', card).focus({ preventScroll: true })
    }
    WANTS.forEach((w) => {
      const b = el('button')
      b.type = 'button'
      b.textContent = w.name
      b.addEventListener('click', () => choose(w))
      opts.appendChild(b)
    })
    $('.find-back', card).addEventListener('click', () => {
      answer.hidden = true
      ask.hidden = false
      opts.firstChild.focus({ preventScroll: true })
    })
    if (FROZEN !== null && parseFloat(FROZEN) >= 3) choose(WANTS[parseFloat(FROZEN) >= 5 ? 2 : 0])

    return () => {
      facts.remove()
      host.innerHTML = ''
    }
  }

  const CONCEPTS = [
    {
      id: 'drop',
      name: 'The lake in a drop',
      pitch:
        'A drip, close up. The lake at the foot of the page is a drawing, but seen through the drop it is real. When the drop lands, the ring turns the drawing into a photograph as it passes.',
      hint: 'Move the pointer and the lake slides inside the drop. Click to let one go.',
      touch: 'Tap to let a drop go.',
      facts: [
        ['What happens', 'A drop swells at the end of the line, lets go and lands in the lake. The lake inside the drop is real optics, light bent twice through a ball of water, so it hangs there upside down, the way it does in a real drop.'],
        ['Why it sells', 'It says “drip” and “Barrie” in one picture, with no stock photograph. It is the page’s own idea, drawn then real, moved up to the first screen. Nobody in this category opens like it.'],
        ['On a phone', 'The same picture under the words and the buttons, about 440 px tall, the drop in the middle. It sleeps when it is off screen. With motion turned down it is one still drop.'],
        ['Cost', 'One shader and no library, about 10 KB, on two pictures the page already loads. Two to three days to build properly, with a still picture where 3-D is turned off.'],
        ['Risk', 'It shows no person and no IV bag, so the words have to say what this is. It is strongest with the clinic photographs kept right under it, as they are now.'],
      ],
      mount: mountDrop,
    },
    {
      id: 'real',
      name: 'Drawn, then real',
      pitch:
        'The hero photograph arrives as its own engraving. Colour starts in the bag, holds a beat, then the photograph develops outward until the whole picture is real.',
      hint: 'Wait for it, then move the pointer over the picture. Click to run it again.',
      touch: 'Tap the picture to run it again.',
      facts: [
        ['What happens', 'The same picture twice, in register: an engraving on the page’s cream, and the photograph. The photograph spreads from the bag like ink in water. Afterwards the drawing is still there under your pointer.'],
        ['Why it sells', 'It keeps the photograph you already like and gives it an entrance. It ties the hero to the lake lower down, which does the same thing, and to the engraved figures across the site.'],
        ['On a phone', 'The same, in the picture under the buttons. It runs once when the picture comes on screen. With motion turned down the photograph is simply there.'],
        ['Cost', 'The smallest change of the four: one more picture (116 KB on a phone) and about 4 KB of code. One day. The engraving here was generated from the photograph and needs your eye before it ships.'],
        ['Risk', 'Low. The page still opens on a drawing for two seconds, so the engraving has to be good enough to stand alone.'],
      ],
      mount: mountReal,
    },
    {
      id: 'rail',
      name: 'Four bags, hanging',
      pitch:
        'The menu, in the hero. The four drips hang on their hooks in real depth; one is lit and steps forward, and the light moves along until you pick one.',
      hint: 'Pick a bag. Brush past them and they swing.',
      touch: 'Tap a bag.',
      facts: [
        ['What happens', 'Four bags on hooks, set in 3-D so they shift as you move. Each is a pendulum: they arrive swinging and settle, and they swing again if you brush past. The lit one comes forward and its name, one line and chair time show under it. No price.'],
        ['Why it sells', 'The visitor sees what you sell in the first second and makes a choice before scrolling. Atheria opens on a product shelf; this is that, but physical. “Book your IV” can carry the picked drip into the booking.'],
        ['On a phone', 'The four in one row, the lit one about half as big again. Tap to pick. No tilt, no permission prompts.'],
        ['Cost', 'CSS 3-D and about 5 KB of code, on the four bag pictures the menu already uses (cut out, about 500 KB together, loaded after the words). Two days.'],
        ['Risk', 'It repeats the menu section two screens down, so one of the two should change. The bags are renders, not photographs, so the first screen loses its one real photograph.'],
      ],
      mount: mountRail,
    },
    {
      id: 'pour',
      name: 'Poured type',
      pitch:
        'No picture at all. The headline is glass, and it fills: a line comes down from the top of the page and drips into the letters until the words stand full.',
      hint: 'Move the pointer and the liquid leans. Scroll down and it drains.',
      touch: 'Scroll down and it drains.',
      facts: [
        ['What happens', 'Six drops fill “Wellness IVs in Barrie.” from the bottom up. The surface rings where each drop lands and leans when you move. Scroll down the page and the headline drains, to the last drop; scroll back and it refills.'],
        ['Why it sells', 'The offer is the picture, at twice the size. It loads instantly, because there is no image to wait for, and it is the most ownable of the four: nobody else can copy a headline.'],
        ['On a phone', 'The same at 58 px, with the buttons right under it. The first screen then shows the clinic photographs sooner, because there is no hero picture in the way.'],
        ['Cost', 'About 3 KB of code and no pictures. Half a day to a day. The heading stays real text for search and screen readers.'],
        ['Risk', 'For its first two seconds the headline is only an outline, so it is a touch harder to read on arrival. It shows no person, place or product.'],
      ],
      mount: mountPour,
    },
    {
      id: 'finder',
      name: 'The finder, up front',
      pitch:
        'Based on the best page in the category. It opens on a real photograph and one button, with a three-question “find your IV” right under the hero. This moves that finder into the first screen and cuts it to one tap.',
      hint: 'Pick what you are after.',
      touch: 'Tap what you are after.',
      facts: [
        ['What happens', 'A real photograph of the clinic, and on it a pane of frosted glass that asks one thing: what are you after? One tap and it answers with a drip, the reason in one line, and the time in the chair. No price. Three plain facts sit under the hero, the way their product pages do it.'],
        ['Why it sells', 'Most visitors do not know the four names. This gets them from “which one?” to “book” without scrolling, and it puts the real clinic in the first screen. Their finder asks three questions; this asks one, and uses only lines the page already stands behind.'],
        ['On a phone', 'The same card under the buttons, the four answers two by two with 50 px targets. The three facts stack under it.'],
        ['Cost', 'No motion to speak of and about 3 KB of code. One to two days, most of it wiring the picked drip into the booking.'],
        ['Risk', 'It is a suggestion, so your nurse practitioner lead should agree with the four pairings. And their photograph is a real nurse at work: ours should be too. One real photograph of a bag being hung at the chair would beat the lounge used here.'],
      ],
      mount: mountFinder,
    },
  ]

  /* ------------------------------ the shell ------------------------------ */
  const tabs = $('.lab-tabs')
  const visual = $('#visual')
  const hero = $('#hero')
  let unmount = () => {}
  let current = ''

  function show(id, push) {
    const c = CONCEPTS.find((x) => x.id === id) || CONCEPTS[0]
    if (c.id === current) return
    unmount()
    current = c.id
    visual.innerHTML = ''
    hero.dataset.concept = c.id
    for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.c === c.id))
    const n = CONCEPTS.indexOf(c) + 1
    $('#spec-n').textContent = `Concept ${n} of ${CONCEPTS.length}, running above`
    $('#spec-name').textContent = c.name
    $('#spec-pitch').textContent = c.pitch
    $('#hint').textContent = (window.matchMedia('(hover: none)').matches && c.touch) || c.hint || ''
    $('#spec-facts').innerHTML = ''
    for (const [k, v] of c.facts) {
      const row = document.createElement('div')
      row.innerHTML = '<dt></dt><dd></dd>'
      row.firstChild.textContent = k
      row.lastChild.textContent = v
      $('#spec-facts').appendChild(row)
    }
    unmount = c.mount(visual, { hero, copy: $('#copy') }) || (() => {})
    if (push) history.replaceState(null, '', `${location.pathname}${location.search}#${c.id}`)
  }

  CONCEPTS.forEach((c, i) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.dataset.c = c.id
    b.innerHTML = `<i>${i + 1}</i>`
    b.append(c.name)
    b.addEventListener('click', () => show(c.id, true))
    tabs.appendChild(b)
  })
  show(location.hash.slice(1) || CONCEPTS[0].id, false)
  window.addEventListener('hashchange', () => show(location.hash.slice(1), false))
  window.HeroLab = { concepts: CONCEPTS, show }
})()
