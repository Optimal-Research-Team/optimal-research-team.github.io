const W=`attribute vec2 a;varying vec2 v;
void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`,Y=`precision highp float;
varying vec2 v;
uniform sampler2D P,M;
uniform vec2 S,I,O;
uniform float T,A;
uniform vec4 D[10];
vec2 at(vec2 p){vec2 z=I*max(S.x/I.x,S.y/I.y);return (p-(S-z)*O)/z;}
void main(){
  vec2 p=vec2(v.x,1.-v.y)*S,g=vec2(0.);
  float u=min(S.x,S.y);
  for(int i=0;i<10;i++){
    vec4 d=D[i];
    if(d.w<=0.)continue;
    vec2 q=p-d.xy;
    float r=length(q)+.001,t=T-d.z,f=t*u*.115,x=(r-f)/(u*.06+f*.2);
    float e=exp(-x*x)*exp(-t*.34)*smoothstep(0.,.35,t)*d.w;
    g+=q/r*cos((r-f)*118./u)*e;
  }
  vec2 n=p/u;
  g+=A*.13*vec2(sin(n.y*21.+T*.9+sin(n.x*9.+T*.5)*1.6),
                cos(n.x*17.-T*.8+sin(n.y*11.-T*.6)*1.5));
  vec2 c=at(p);
  g*=1.-texture2D(M,c).r;
  vec2 b=at(p+g*u*.0105);
  b=mix(c,b,1.-texture2D(M,b).r);
  vec3 k=texture2D(P,b).rgb;
  float l=dot(g,normalize(vec2(-.6,-.8)));
  k+=(k*.55+vec3(.20,.27,.23))*pow(max(l,0.),3.)*.8;
  k*=1.-pow(max(-l,0.),1.5)*.3;
  gl_FragColor=vec4(k,1.);
}`;function H(m,B,P){const o=m.closest(".wlake-water"),i=document.createElement("canvas"),e=i.getContext("webgl",{alpha:!1,antialias:!1,powerPreference:"low-power"});if(!o||!e)return()=>{};const s=e.createProgram();for(const[t,n]of[[e.VERTEX_SHADER,W],[e.FRAGMENT_SHADER,Y]]){const r=e.createShader(t);e.shaderSource(r,n),e.compileShader(r),e.attachShader(s,r)}if(e.bindAttribLocation(s,0,"a"),e.linkProgram(s),!e.getProgramParameter(s,e.LINK_STATUS))return()=>{};e.useProgram(s),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0);const a=t=>e.getUniformLocation(s,t),[q,z,C]=[a("T"),a("A"),a("D")];[m,B].forEach((t,n)=>{e.activeTexture(e.TEXTURE0+n),e.bindTexture(e.TEXTURE_2D,e.createTexture());for(const r of[e.TEXTURE_WRAP_S,e.TEXTURE_WRAP_T])e.texParameteri(e.TEXTURE_2D,r,e.CLAMP_TO_EDGE);for(const r of[e.TEXTURE_MIN_FILTER,e.TEXTURE_MAG_FILTER])e.texParameteri(e.TEXTURE_2D,r,e.LINEAR);e.texImage2D(e.TEXTURE_2D,0,e.RGB,e.RGB,e.UNSIGNED_BYTE,t),e.uniform1i(a("PM"[n]),n)});const u=m.naturalWidth,T=m.naturalHeight,[L,U]=getComputedStyle(m).objectPosition.split(" ").map(t=>parseFloat(t)/100);e.uniform2f(a("I"),u,T),e.uniform2f(a("O"),L,U);let A=34e5,E=1;const h=()=>{const[t,n]=[o.clientWidth,o.clientHeight];E=Math.min(devicePixelRatio||1,2,Math.sqrt(A/(t*n))),i.width=t*E,i.height=n*E,e.viewport(0,0,i.width,i.height),e.uniform2f(a("S"),i.width,i.height)},O=performance.now(),w=()=>(performance.now()-O)/1e3,S=new Float32Array(10*4);let I=0;const N=(t,n,r,x=w())=>{S.set([t*E,n*E,x,r],I*4),I=(I+1)%10},_=(t,n)=>{const[r,x]=[o.clientWidth,o.clientHeight],p=Math.max(r/u,x/T);N((r-u*p)*L+P[0]*u*p,(x-T*p)*U+P[1]*T*p,t,n)};let c=0,l=!1,b=12,D=0,f=1/0,v=0,d=0,y=0;const F=t=>{c=0;const n=w();b>0&&n>D&&(_(.8,n),b-=1,D=n+2.7,f=n+9),e.uniform1f(q,n),e.uniform1f(z,Math.min(1,Math.max(0,(f-n)/(9/2)))),e.uniform4fv(C,S),e.drawArrays(e.TRIANGLES,0,3),v&&t-v<200&&(d+=1,y+=t-v,d===40&&(y/d>24&&A>34e5/4&&(A/=2,S.fill(0),h()),d=y=0)),v=t,l&&n<f?c=requestAnimationFrame(F):v=0},M=()=>{l&&!c&&(c=requestAnimationFrame(F))};let X=0;const R=t=>{const n=t.type==="pointerdown";if(!n&&(t.pointerType==="touch"||t.timeStamp-X<170))return;X=t.timeStamp;const r=o.getBoundingClientRect();N(t.clientX-r.left,t.clientY-r.top,n?1:.34),f=Math.max(f===1/0?0:f,w()+9),M()},g=o.closest(".wlake")??o;g.addEventListener("pointerdown",R),g.addEventListener("pointermove",R);const G=new ResizeObserver(()=>{h(),!c&&l&&(c=requestAnimationFrame(F))}),k=new IntersectionObserver(([t])=>{const n=l;l=t.isIntersecting,!(!l||n)&&(b=12,M())});return h(),_(.8,-3.4),_(.8,-1.6),D=1,G.observe(o),k.observe(o),o.append(i),()=>{var t;cancelAnimationFrame(c),G.disconnect(),k.disconnect(),g.removeEventListener("pointerdown",R),g.removeEventListener("pointermove",R),i.remove(),(t=e.getExtension("WEBGL_lose_context"))==null||t.loseContext()}}export{H as water};
