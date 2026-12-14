// Simulação de partículas inteira na placa de vídeo. Posição e velocidade ficam em texturas que se alternam a cada quadro
export const TRI = `#version 300 es
out vec2 uv; void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,0,1);}`;
const HASH = `
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec4 h4(vec2 p){return vec4(h1(p),h1(p+17.31),h1(p+41.93),h1(p+73.17));}
float spec(float x){return texture(uAudio,vec2(x,.25)).r;}
`;
const SIM = `#version 300 es
precision highp float;
uniform sampler2D uPos,uVel,uAudio;
uniform float uTime,uDt,uMix,uKick,uMid,uHigh,uVoice,uSpeed,uBoot,uTension;
uniform int uA,uB;
uniform vec4 uMouse;
layout(location=0) out vec4 oPos;
layout(location=1) out vec4 oVel;
const float TAU=6.2831853;
${HASH}
// escoamento ABC, sem divergência, faz o movimento parecer fluido
vec3 flow(vec3 p,float t){
  return vec3(sin(p.z+t)+cos(p.y*1.3-t*.7), sin(p.x*1.1-t*.6)+cos(p.z*.9+t), sin(p.y*1.2+t*.8)+cos(p.x-t*.5));
}
vec3 target(int s,vec4 r,vec2 g){
  if(s==0){ // esfera
    float u=r.x*2.-1., a=r.y*TAU, q=sqrt(1.-u*u);
    return vec3(q*cos(a),u,q*sin(a))*(1.+(r.z-.5)*.025+spec(r.z)*.22*step(.55,r.w));
  }
  if(s==3){ // campo, um espectro em anéis
    vec2 xz=(g-.5)*4.4; float d=length(xz), e=spec(clamp(d/3.1,0.,1.));
    return vec3(xz.x, e*.95*(1.-d*.2)+sin(d*5.-uTime*2.4)*.05-.35, xz.y);
  }
  if(s==4){ // galáxia
    float arm=floor(r.x*3.), rad=pow(r.y,.6)*1.75;
    float a=arm*TAU/3.+rad*2.7+(r.z-.5)*.55*(1.2-rad*.4)+uTime*.05;
    return vec3(cos(a)*rad,(r.w-.5)*.1*(1.9-rad)+spec(rad/1.8)*.22*step(.75,r.z),sin(a)*rad);
  }
  // hélice dupla com degraus
  float y=g.y*2.3-1.15, rad=.42;
  if(r.w<.14){ float yr=(floor(y*9.)+.5)/9., a=yr*5.5+uTime*.4; return vec3(cos(a)*rad*(r.z*2.-1.),yr,sin(a)*rad*(r.z*2.-1.)); }
  float a=y*5.5+uTime*.4+step(.5,r.x)*3.14159;
  return vec3(cos(a)*rad,y,sin(a)*rad)+(r.yzw-.5)*.035*(1.+spec(fract(g.y))*3.);
}
// atratores estranhos, cada um com sua escala para caber na tela
vec3 attr(int s,vec3 p){
  if(s==1){ float k=.6; vec3 A=vec3(p.x,p.z,p.y)/k+vec3(0,0,-1.75);
    vec3 d=vec3((A.z-.7)*A.x-3.5*A.y, 3.5*A.x+(A.z-.7)*A.y, .6+.95*A.z-A.z*A.z*A.z/3.-(A.x*A.x+A.y*A.y)*(1.+.25*A.z)+.1*A.z*A.x*A.x*A.x);
    return vec3(d.x,d.z,d.y)*k*1.1; }
  if(s==2){ float k=.036; vec3 A=vec3(p.x,p.z,p.y)/k+vec3(0,0,25);
    vec3 d=vec3(10.*(A.y-A.x), A.x*(28.-A.z)-A.y, A.x*A.y-8./3.*A.z);
    return vec3(d.x,d.z,d.y)*k*.27; }
  if(s==5){ float k=.24; vec3 A=p/k;
    return vec3(sin(A.y)-.19*A.x, sin(A.z)-.19*A.y, sin(A.x)-.19*A.z)*k*2.6; }
  float k=.085; vec3 A=p/k-1.5;
  return vec3(-1.89*A.x-4.*A.y-4.*A.z-A.y*A.y, -1.89*A.y-4.*A.z-4.*A.x-A.z*A.z, -1.89*A.z-4.*A.x-4.*A.y-A.x*A.x)*k*.33;
}
bool chaos(int s){return s==1||s==2||s==5||s==7;}
vec3 force(int s,vec3 p,vec3 v,vec4 r,vec2 g){
  if(chaos(s)) return (attr(s,p)*uSpeed-v)*3.2;
  return (target(s,r,g)-p)*7.-v*3.;
}
void main(){
  ivec2 ij=ivec2(gl_FragCoord.xy); vec2 g=(vec2(ij)+.5)/vec2(textureSize(uPos,0));
  vec4 r=h4(vec2(ij));
  vec3 p=texelFetch(uPos,ij,0).xyz, v=texelFetch(uVel,ij,0).xyz;
  if(uBoot>.5){ p=target(0,r,g); v=vec3(0); }
  float k=clamp((uMix-r.x*.45)/.55,0.,1.); k=k*k*(3.-2.*k);
  vec3 acc=mix(force(uA,p,v,r,g),force(uB,p,v,r,g),k);
  float e=spec(r.z);
  acc+=flow(p*1.6+r.w*.3,uTime*.3)*(.06+uMid*.8+uHigh*.5+e*.4)*(.3+r.y*.9)*(1.-uTension*.75);
  // tensão antes da euforia, a nuvem se recolhe
  acc-=p*uTension*uTension*5.;
  acc+=normalize(p+1e-4)*uKick*uKick*2.6*step(.45,r.w);
  acc.y+=sin(p.x*9.+uTime*7.)*uVoice*.9*step(.6,r.y);
  vec3 d=p-uMouse.xyz; float m=exp(-dot(d,d)*8.)*abs(uMouse.w);
  if(uMouse.w>0.) acc+=normalize(d+1e-4)*m*12.;
  else acc+=(-d*8.+cross(vec3(0,1,0),d)*14.)*m;
  v+=acc*uDt; v*=exp(-uDt*.6); p+=v*uDt;
  if(any(isnan(p))||length(p)>4.5){ p=target(0,r,g)*.3; v=vec3(0); }
  oPos=vec4(p,1); oVel=vec4(v,0);
}`;
const DRAW_VS = `#version 300 es
precision highp float;
uniform sampler2D uPos,uVel,uAudio;
uniform mat4 uVP; uniform float uFocus,uAperture,uPx,uVoice,uHigh,uGain;
uniform vec3 uC1,uC2,uC3;
out vec3 vCol; out float vSoft;
${HASH}
void main(){
  int W=textureSize(uPos,0).x; ivec2 ij=ivec2(gl_VertexID%W,gl_VertexID/W);
  vec3 p=texelFetch(uPos,ij,0).xyz, v=texelFetch(uVel,ij,0).xyz; vec4 r=h4(vec2(ij));
  gl_Position=uVP*vec4(p,1);
  float w=max(gl_Position.w,.05);
  // desfoque de lente. Fora do foco o ponto cresce e a luz se espalha
  float coc=abs(w-uFocus)*uAperture;
  float sharp=uPx*(.0011+r.y*.0016)/w;
  float size=min(sharp+coc*uPx*.016,uPx*.045);
  gl_PointSize=max(size,1.2);
  float spd=length(v), e=spec(r.z);
  float g=fract(r.x*.999+spd*.05);
  vec3 c=g<.5?mix(uC1,uC2,g*2.):mix(uC2,uC3,g*2.-1.);
  c=mix(c,vec3(1.,.96,.9),clamp(spd*.22+e*e*.6,0.,.85)*step(.55,r.w));
  c=mix(c,vec3(1.,.85,.68),uVoice*.4*step(.8,r.y));
  float energy=(.3+e*1.2+spd*.25)*max(sharp*sharp,1.)/(gl_PointSize*gl_PointSize);
  energy+=step(.9975,r.x)*(.5+uHigh*2.)*max(sharp*sharp,1.)/(gl_PointSize*gl_PointSize);
  vCol=c*energy*uGain*smoothstep(.15,.6,w);
  vSoft=clamp(coc*2.5,0.,1.);
}`;
const DRAW_FS = `#version 300 es
precision mediump float; in vec3 vCol; in float vSoft; out vec4 o;
void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard;
  float a=mix(exp(-d*d*4.),smoothstep(1.,.82,d)*.85+smoothstep(1.,.9,d)*.25,vSoft);
  o=vec4(vCol*a,1); }`;
const FADE = `#version 300 es
precision mediump float; uniform float uFade; out vec4 o; void main(){o=vec4(0,0,0,uFade);}`;

export class Engine {
  constructor(canvas, size) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('sem WebGL2 com textura de ponto flutuante');
    this.gl = gl; this.canvas = canvas; this.size = size; this.count = size * size; this.drawCount = this.count;
    this.sim = this.program(TRI, SIM); this.drawP = this.program(DRAW_VS, DRAW_FS); this.fader = this.program(TRI, FADE);
    this.loc = new Map();
    this.vao = gl.createVertexArray();
    const tex = (fmt, type, w, h) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, fmt === gl.R8 ? gl.RED : gl.RGBA, type, null);
      const f = fmt === gl.R8 ? gl.LINEAR : gl.NEAREST;
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };
    this.bufs = [0, 1].map(() => {
      const pos = tex(gl.RGBA32F, gl.FLOAT, size, size), vel = tex(gl.RGBA32F, gl.FLOAT, size, size), fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pos, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, vel, 0);
      return { pos, vel, fbo };
    });
    gl.activeTexture(gl.TEXTURE5);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.audio = tex(gl.R8, gl.UNSIGNED_BYTE, 128, 2);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.cur = 0; this.boot = true;
    this.state = { a: 0, b: 0, mix: 1 };
    gl.enable(gl.BLEND);
    this.resize();
  }
  program(vs, fs) {
    const gl = this.gl, prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    return prog;
  }
  u(prog, name) {
    const key = name + this.programs?.indexOf?.(prog);
    let m = this.loc.get(prog); if (!m) this.loc.set(prog, (m = {}));
    return m[name] ??= this.gl.getUniformLocation(prog, name);
  }
  set(prog, values) {
    const gl = this.gl;
    for (const [k, v] of Object.entries(values)) {
      const l = this.u(prog, k);
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (v.length === 3) gl.uniform3fv(l, v);
      else if (v.length === 4) gl.uniform4fv(l, v);
      else if (v.length === 16) gl.uniformMatrix4fv(l, false, v);
    }
  }
  // troca de capítulo, as partículas são puxadas para a nova forma pela física
  go(scene, gsap, duration = 3.4) {
    const s = this.state, k = s.mix;
    s.a = k < 0.5 ? s.a : s.b; s.b = scene;
    gsap.killTweensOf(s); gsap.fromTo(s, { mix: 0 }, { mix: 1, duration, ease: 'sine.inOut' });
  }
  step(o) {
    const gl = this.gl, src = this.bufs[this.cur], dst = this.bufs[1 - this.cur];
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.audio);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 2, gl.RED, gl.UNSIGNED_BYTE, o.audio);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.pos);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, src.vel);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, this.size, this.size); gl.disable(gl.BLEND);
    gl.useProgram(this.sim); gl.bindVertexArray(this.vao);
    gl.uniform1i(this.u(this.sim, 'uPos'), 0); gl.uniform1i(this.u(this.sim, 'uVel'), 1); gl.uniform1i(this.u(this.sim, 'uAudio'), 5);
    gl.uniform1i(this.u(this.sim, 'uA'), this.state.a); gl.uniform1i(this.u(this.sim, 'uB'), this.state.b);
    this.set(this.sim, { uTime: o.time, uDt: o.dt, uMix: this.state.mix, uKick: o.kick, uMid: o.mid, uHigh: o.high, uVoice: o.voice, uSpeed: o.speed, uBoot: this.boot ? 1 : 0, uTension: o.tension || 0, uMouse: o.mouse });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); this.boot = false; this.cur = 1 - this.cur;
  }
  fade(amount) {
    const gl = this.gl;
    gl.useProgram(this.fader); gl.bindVertexArray(this.vao);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(this.u(this.fader, 'uFade'), amount); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  draw(o) {
    const gl = this.gl, b = this.bufs[this.cur];
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, b.pos);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.vel);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(this.drawP); gl.bindVertexArray(this.vao);
    gl.uniform1i(this.u(this.drawP, 'uPos'), 0); gl.uniform1i(this.u(this.drawP, 'uVel'), 1); gl.uniform1i(this.u(this.drawP, 'uAudio'), 5);
    this.set(this.drawP, { uVP: o.vp, uFocus: o.focus, uAperture: o.aperture, uPx: this.canvas.height, uVoice: o.voice, uHigh: o.high, uGain: o.gain, uC1: o.colors[0], uC2: o.colors[1], uC3: o.colors[2] });
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, this.drawCount);
  }
  resize() {
    this.dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.w = innerWidth; this.h = innerHeight;
    this.canvas.width = this.w * this.dpr | 0; this.canvas.height = this.h * this.dpr | 0;
  }
}
