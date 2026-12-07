const V="attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }",K=`
precision highp float;
uniform vec2 uRes;      // canvas, px
uniform float uTip;     // y of the line's end, in canvas heights, from the foot
uniform float uR;       // a full drop's radius, in canvas heights
uniform float uGrow;    // the hanging drop, 0..1
uniform float uSag;     // how far it has let go, 0..1
uniform float uFallY;   // the falling drop's centre (canvas heights), < -1 none
uniform float uStretch; // the falling drop's height over its width
uniform vec2 uPar;      // the pointer, -1..1
uniform sampler2D uPhoto;

vec3 pic(vec2 uv){ return texture2D(uPhoto, vec2(uv.x, 1. - uv.y)).rgb; }

/* what a drop looks out on: the meadow as a photograph, by the direction light leaves it */
vec3 beyond(vec3 dir){
  vec2 uv = vec2(0.62 + uPar.x * 0.14 + dir.x * 0.30, 0.26 + uPar.y * 0.03 + dir.y * 0.42);
  uv = clamp(uv, vec2(0.01, 0.02), vec2(0.99, 0.98));
  vec3 c = pic(uv);
  float yellow = clamp((min(c.r, c.g) - c.b) * 3.2, 0., 1.);
  c.r = mix(c.r, min(c.r, c.g * 0.80), yellow);               // the grass reads green, never yellow
  // the sky has a colour in a drop: pale at the hills, the page's lake green overhead
  c = mix(c, mix(vec3(0.86, 0.91, 0.87), vec3(0.68, 0.81, 0.74), smoothstep(0.46, 0.98, uv.y)), 0.72 * smoothstep(0.40, 0.80, uv.y));
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, 1.40);                                  // a drop gathers colour
  return clamp((c - 0.5) * 1.22 + 0.45, 0., 1.);
}
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
/* the water alone: the drop still holding on, and the one on its way down */
float water(vec3 p, out float r){
  r = mix(uR * 0.14, uR, uGrow);
  vec3 h = p - vec3(0., uTip - r * (0.80 + 0.95 * uSag), 0.);
  h.y *= mix(1.0, 0.86, uGrow) - 0.10 * uSag;
  float d = length(h) - r;
  if (uFallY > -1.) { vec3 f = p - vec3(0., uFallY, 0.); f.y /= uStretch; d = min(d, (length(f) - uR * 0.94) * min(1., uStretch)); }
  return d;
}
float map(vec3 p){
  // the line the drip comes down: clear tubing, never under a pixel and a half
  vec3 t = p; t.y -= clamp(t.y, uTip, 3.0);
  float d = length(t) - max(uR * 0.052, 1.5 / uRes.y);
  float r; float w = water(p, r);
  // the hanging drop is drawn out of the line; the falling one has let go
  vec3 h = p - vec3(0., uTip - r * (0.80 + 0.95 * uSag), 0.);
  h.y *= mix(1.0, 0.86, uGrow) - 0.10 * uSag;
  d = smin(d, length(h) - r, uR * mix(0.12, 0.44, uGrow) * (1. - 0.7 * uSag));
  return min(d, w);
}
vec3 normal(vec3 p){
  vec2 e = vec2(0.0012, 0.);
  return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
}
void main(){
  vec2 px = gl_FragCoord.xy;
  vec2 q = vec2((px.x - uRes.x * 0.5) / uRes.y, px.y / uRes.y);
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
    vec3 col = clamp(mix(seen, vec3(0.94, 0.96, 0.93), fres * 0.5) + pane * 0.55 + kick, 0., 1.);
    // up the line it is clear tubing: dark at its two edges, light let through
    // its middle, one thin streak of the window down its left side
    float r0; float line = smoothstep(uR * 0.16, uR * 0.52, water(p, r0));
    float edge = 1. - facing;
    float la = mix(0.14, 0.78, pow(edge, 1.7));
    vec3 lc = mix(vec3(0.84, 0.90, 0.86), vec3(0.20, 0.31, 0.23), pow(edge, 1.3));
    lc += 0.5 * smoothstep(0.30, 0.42, -n.x) * smoothstep(0.62, 0.50, -n.x);
    vec4 tube = vec4(clamp(lc, 0., 1.) * la, la);
    gl_FragColor = mix(vec4(col, 1.), tube, line);
  } else {
    // a near miss is the drop's dark rim, part covered: the soft edge
    float a = (1. - smoothstep(0.0, 1.6 / uRes.y, near)) * 0.8;
    gl_FragColor = vec4(vec3(0.30, 0.36, 0.30) * a, a);
  }
}`,T=(r,c,e)=>Math.min(e,Math.max(c,r)),j=r=>r*r*(3-2*r);function J(r,c){const e=r.getContext("webgl",{antialias:!1,alpha:!0,premultipliedAlpha:!0,powerPreference:"low-power"});if(!e)return null;const A=(t,l)=>{const n=e.createShader(t);return n?(e.shaderSource(n,l),e.compileShader(n),e.getShaderParameter(n,e.COMPILE_STATUS)?n:null):null},S=A(e.VERTEX_SHADER,V),P=A(e.FRAGMENT_SHADER,K),a=e.createProgram();if(!S||!P||!a||(e.attachShader(a,S),e.attachShader(a,P),e.linkProgram(a),!e.getProgramParameter(a,e.LINK_STATUS)))return null;e.useProgram(a),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);const F=e.getAttribLocation(a,"p");e.enableVertexAttribArray(F),e.vertexAttribPointer(F,2,e.FLOAT,!1,0,0);const o=t=>e.getUniformLocation(a,t);e.clearColor(0,0,0,0);let L=!1,v=!1;const g=new Image;g.decoding="async",g.onload=()=>{if(v)return;const t=e.createTexture();e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,t),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texImage2D(e.TEXTURE_2D,0,e.RGB,e.RGB,e.UNSIGNED_BYTE,g),e.uniform1i(o("uPhoto"),0),L=!0,E()},g.src=c.photo;let h=2,s=2,w=1;const k=()=>{w=Math.min(window.devicePixelRatio||1,2);const t=r.getBoundingClientRect();h=Math.max(2,Math.round(t.width*w)),s=Math.max(2,Math.round(t.height*w)),r.width!==h&&(r.width=h),r.height!==s&&(r.height=s),e.viewport(0,0,h,s)};k();const M=new ResizeObserver(k);M.observe(r);const u=[0,0],x=[0,0],U=t=>{x[0]=T(t.clientX/window.innerWidth*2-1,-1,1),x[1]=T(1-t.clientY/window.innerHeight*2,-1,1)};window.addEventListener("pointermove",U,{passive:!0});const D=2.4,O=6.5,z=2300;let i=0,m=0,R=D,f=-1;const y=()=>{i-m<.5||(f=i,m=i,R=O)};r.addEventListener("pointerdown",y);const W=t=>{i+=t,u[0]+=(x[0]-u[0])*Math.min(1,t*4),u[1]+=(x[1]-u[1])*Math.min(1,t*4);const l=s/w,n=c.radius()/l,X=1-c.tip()/l;i-m>R&&y();const C=T((i-m)/R,0,1),H=.03+.97*j(Math.min(1,C/.9)),q=Math.pow(T((C-.86)/.14,0,1),2);let B=-2,Y=1;if(f>=0){const _=i-f,N=X-n*2.25-.5*z*_*_/l;N>n*.5?(B=N,Y=1+.34*Math.exp(-_*5)):(f=-1,c.onLand())}e.clear(e.COLOR_BUFFER_BIT),e.uniform2f(o("uRes"),h,s),e.uniform1f(o("uTip"),X),e.uniform1f(o("uR"),n),e.uniform1f(o("uGrow"),H),e.uniform1f(o("uSag"),q),e.uniform1f(o("uFallY"),B),e.uniform1f(o("uStretch"),Y),e.uniform2f(o("uPar"),u[0],u[1]),e.drawArrays(e.TRIANGLES,0,3)};let d=0,p=!1,b=0;const G=t=>{d=0,!v&&(W(Math.min(.05,(t-b)/1e3)),b=t,p&&!document.hidden&&(d=window.requestAnimationFrame(G)))},E=()=>{d||v||!L||!p||document.hidden||(b=performance.now(),d=window.requestAnimationFrame(G))},I=new IntersectionObserver(([t])=>{const l=p;p=t.isIntersecting,p&&!l&&(m=i,R=D,f=-1),E()});return I.observe(r),document.addEventListener("visibilitychange",E),()=>{var t;v=!0,window.cancelAnimationFrame(d),I.disconnect(),M.disconnect(),document.removeEventListener("visibilitychange",E),window.removeEventListener("pointermove",U),r.removeEventListener("pointerdown",y),(t=e.getExtension("WEBGL_lose_context"))==null||t.loseContext()}}export{J as mountDrop};
