import{o as ro,b as H,a as G,l as P,g as D,M as no,C as to,c as K,d as lo,V as v,G as U,e as so,f,S as io,h as F,D as co,i as j,j as Q,k as fo,s as uo}from"./stage-BRGGpyIl.js";const S=Math.PI/180,i=.65,x=.575,po=.2,R=7.6,I=6.55,k=2.29,vo=(I+k)/2,M={from:1.7,to:4.3,seam:52},mo=[{cap:"#c9972e",band:"#c9a04a",at:[-3.75,.35,-.6],lean:12,nod:3,spin:34,fill:5,scale:1},{cap:"#9884cf",band:"#a696c8",at:[.05,-.4,.9],lean:-2,nod:-2,spin:-8,fill:5.3,scale:1.12},{cap:"#868b86",band:"#8e918c",at:[3.8,.1,-.5],lean:-15,nod:2.5,spin:-38,fill:4.75,scale:1}],m={spring:150,drag:2.6,push:.15},ho=`
varying vec3 vWorld;
varying vec3 vWorldNormal;
varying float vUp;
void main() {
  vec4 world = modelMatrix * vec4( position, 1.0 );
  vWorld = world.xyz;
  vWorldNormal = normalize( mat3( modelMatrix ) * normal );
  vUp = position.y;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,yo=`
uniform vec4 uSurface;
uniform vec3 uCore;
uniform vec3 uThin;
uniform vec3 uGlow;
uniform vec3 uKey;
varying vec3 vWorld;
varying vec3 vWorldNormal;
varying float vUp;
void main() {
  float under = uSurface.w - dot( uSurface.xyz, vWorld );
  if ( under < 0.0 ) discard;
  vec3 view = normalize( cameraPosition - vWorld );
  vec3 n = normalize( vWorldNormal );
  float ring = 1.0 - smoothstep( 0.0, 0.05, under );
  vec3 colour;
  if ( gl_FrontFacing ) {
    float facing = clamp( abs( dot( n, view ) ), 0.0, 1.0 );
    colour = mix( uThin, uCore, smoothstep( 0.05, 0.95, pow( facing, 0.75 ) ) );
    colour += uGlow * pow( 1.0 - facing, 2.5 ) * 0.5;
    float lit = smoothstep( 0.0, 1.0, dot( n, uKey ) * 0.5 + 0.5 );
    colour *= mix( 0.5, 1.3, lit );
    colour *= mix( 0.8, 1.0, smoothstep( 0.2, 3.2, vUp ) );
    float dip = smoothstep( 0.04, 0.1, under ) * ( 1.0 - smoothstep( 0.1, 0.36, under ) );
    colour *= 1.0 - 0.26 * dip;
    colour = mix( colour, uGlow * 1.2 + 0.1, ring * 0.9 );
  } else {
    float glint = pow( clamp( dot( uSurface.xyz, normalize( uKey + view ) ), 0.0, 1.0 ), 6.0 );
    colour = mix( uCore * 1.8, uThin * 1.25, 0.3 + glint * 0.5 );
    colour = mix( colour, uGlow * 1.15 + 0.08, ring * 0.7 );
  }
  gl_FragColor = vec4( colour, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;function wo(W,T){return fo(512,256,(a,n,t)=>{a.fillStyle="#efece3",a.fillRect(0,0,n,t);const p=uo(T);for(let c=0;c<420;c++)a.fillStyle=`rgba(120,108,88,${.012+p()*.03})`,a.fillRect(p()*n,p()*t,2+p()*10,1);a.fillStyle=W,a.fillRect(0,t*.075,n,t*.085),a.fillStyle="rgba(40,30,20,0.12)",a.fillRect(0,t*.16,n,1);const h=(c,w)=>{const l=a.createLinearGradient(0,c,0,w);l.addColorStop(0,"rgba(70,60,44,0.34)"),l.addColorStop(1,"rgba(70,60,44,0)"),a.fillStyle=l,a.fillRect(0,Math.min(c,w),n,Math.abs(w-c))};h(0,5),h(t,t-5);const y=a.createLinearGradient(0,0,13,0);y.addColorStop(0,"rgba(50,42,30,0.4)"),y.addColorStop(1,"rgba(50,42,30,0)"),a.fillStyle=y,a.fillRect(0,0,13,t),a.fillStyle="rgba(255,255,255,0.7)",a.fillRect(n-4,0,2,t),a.fillStyle="rgba(60,50,36,0.5)",a.fillRect(n-1.5,0,1.5,t)})}const So=(W,T,a)=>ro(W,T,{...a,fov:20,target:[0,5.65,0],distance:43.4,elevation:12,sway:{degrees:15,seconds:9},exposure:1,room:.46,key:2.4,shadow:{floor:.6,centre:[0,.4],size:24,reach:12,opacity:.44,blur:7}},async n=>{await H();const t=I-.36,p=[...G(0,i,i,-90,0,16),[i,t],...Array.from({length:9},(r,s)=>[i+.075*Math.sin(Math.PI*(s+1)/10),t+.32*(s+1)/10]),[i,t+.32],[i,R],[.62,R+.06],[.585,R+.06]],h=P(p,72),y=D(n.room,{reflect:2.5,edge:.95,body:.085,bodyColour:"#7d8985",roughness:.1}),c=D(n.room,{back:!0,reflect:1.2,edge:.6,body:.03,bodyColour:"#7d8985",roughness:.1}),w=D(n.room,{reflect:.35,edge:.6,body:0,roughness:.1}),l=k,q=[[.4,-.02],[.6,-.02],[.78,0],[.815,.03],[.832,.09],[.832,.6],[.826,.655],[.798,.69],[.796,.74],[.796,1.96],...G(.716,1.98,.08,0,68,5),[.672,l-.05],...G(.63,l-.045,.045,25,90,3),[.585,l],[.56,l-.012],[.548,l-.075],[.45,l-.085],[.415,l-.11],[.4,l-.36],[0,l-.36]],X=P(q,144,{count:26,depth:.048,from:.76,to:1.94});await H();const $=new no({color:"#4f4a45",roughness:.72}),J=new to(.397,32),B=M.to-M.from,Y=new K(i+.014,i+.014,B,72,1,!0,M.seam*S,Math.PI*2),Z=new K(i+.006,i+.006,B+.075,72,1,!0),oo=new lo({color:"#2e2921",transparent:!0,opacity:.3,depthWrite:!1}),eo=new v(-.62,.6,.5).normalize(),ao=mo.map((r,s)=>{const o=new U,u=new U,d=new U;o.add(u),u.add(d),o.position.set(r.at[0],6.65+r.at[1],r.at[2]),o.scale.setScalar(r.scale),u.rotation.set(r.nod*S,0,r.lean*S),d.position.y=-vo,d.rotation.y=r.spin*S,n.turntable.add(o);const b=new so(0,1,0,0),_=new f(P([...G(0,po+x,x-.003,-90,0,16),[x-.003,r.fill+.75]],56),new io({uniforms:{uSurface:{value:b},uCore:{value:new F("#5c0a13")},uThin:{value:new F("#cb1e29")},uGlow:{value:new F("#ff5a47")},uKey:{value:eo}},vertexShader:ho,fragmentShader:yo,side:co})),C=new f(h,c);C.renderOrder=3;const e=new f(P([[x,r.fill-.2],[x,R]],56),w);e.renderOrder=4;const N=new f(h,y);N.renderOrder=5;const E=new f(X,j(new Q({color:r.cap,roughness:.42,metalness:0,clearcoat:.7,clearcoatRoughness:.3}),3));E.position.y=I,E.scale.set(1.09,1,1.09);const L=new f(J,$);L.rotation.x=-Math.PI/2,L.position.y=I+k-.355;const V=wo(r.band,11+s*7);V.anisotropy=n.anisotropy;const O=new f(Y,j(new Q({map:V,roughness:.6,metalness:0,clearcoat:.7,clearcoatRoughness:.24}),2.4));O.position.y=(M.from+M.to)/2;const A=new f(Z,oo);return A.position.y=O.position.y,A.renderOrder=2,d.add(_,C,e,N,E,L,O,A),{spec:r,float:o,tilt:u,body:d,surface:b,phase:s*2.1,height:o.position.y,level:new v,tip:{x:0,z:0,vx:0,vz:0},was:new v,velocity:new v,frames:0}}),g=new v,z=new v;return n.ready(({time:r,delta:s})=>{ao.forEach(o=>{const{spec:u,float:d,tilt:b,body:_,surface:C,tip:e}=o;d.position.y=o.height+.09*Math.sin(2*Math.PI*r/5.2+o.phase),b.rotation.z=(u.lean+.7*Math.sin(2*Math.PI*r/7.4+o.phase*1.7))*S,d.updateWorldMatrix(!0,!0),o.level.set(0,u.fill,0),_.localToWorld(o.level),s>0&&(z.copy(o.level).sub(o.was).divideScalar(s),o.frames===0?(e.vx=.55*(o.phase>2?-1:1),e.vz=.25):o.frames>1&&(e.vx-=m.push*(z.x-o.velocity.x),e.vz-=m.push*(z.z-o.velocity.z)),o.velocity.copy(z),o.frames++,e.vx+=(-m.spring*e.x-m.drag*e.vx)*s,e.vz+=(-m.spring*e.z-m.drag*e.vz)*s,e.x=Math.max(-.2,Math.min(.2,e.x+e.vx*s)),e.z=Math.max(-.2,Math.min(.2,e.z+e.vz*s))),o.was.copy(o.level),g.set(e.x,1,e.z).normalize(),C.set(g.x,g.y,g.z,g.dot(o.level))})})});export{So as default};
