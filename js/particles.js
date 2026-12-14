// Motor de partículas em WebGL2. A transição é controlada de fora (GSAP) por state.mix
const VS = `#version 300 es
in vec3 aFrom; in vec3 aTo; in vec4 aSeed;
uniform float uMix,uTime,uBass,uMid,uHigh,uKick,uScale,uRotY,uRotX,uDpr;
uniform int uMotionA,uMotionB;
uniform sampler2D uAudio;
uniform vec4 uCursor; uniform vec2 uView;
uniform float uSnare,uHat,uVoice,uPitch,uShow;
uniform vec2 uRes,uShift;
uniform vec3 uC1,uC2,uC3;
out vec4 vColor;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec2 cursor(vec2 c){
  vec2 d=(c-uCursor.xy)*vec2(uView.x/uView.y,1.); float r=length(d)+1e-4;
  float f=exp(-r*r*14.)*uCursor.z;
  vec2 dir=d/r, tg=vec2(-dir.y,dir.x);
  vec2 push=uCursor.w>.5 ? -dir*min(r,f*.45)+tg*f*.35 : dir*f*.16+tg*f*.12;
  return c+push/vec2(uView.x/uView.y,1.);
}
vec3 motion(vec3 p,int m){
  float t=uTime;
  if(m==1){ float b=pow(max(0.,sin(t*3.8)),8.); p*=1.+b*.07+uKick*.16; }                          // coração
  else if(m==2){ p.y+=sin(p.x*5.-t*2.6)*(.07+uMid*.12); p.z+=cos(p.x*4.-t*2.)*.12; }              // onda
  else if(m==3){ float a=sin(t*3.2)*(.55+uMid*.5); float x=abs(p.x); p.z+=x*sin(a)*.9; p.y+=x*x*a*.35; p.y+=sin(t*3.2-1.3)*.05; } // asas
  else if(m==4){ p.xz=rot(t*.7)*p.xz; }                                                            // giro
  else if(m==5){ float h=smoothstep(-.8,1.,p.y); p.x+=sin(p.y*7.-t*7.+aSeed.x*2.)*h*(.06+uBass*.09); p.y+=h*aSeed.y*aSeed.y*.22*(.5+uHigh*2.); } // chama
  else if(m==6){ vec2 q=p.xy-vec2(0.,1.); q=rot(sin(t*1.7)*.18)*q; p.xy=q+vec2(0.,1.); }           // pêndulo
  else if(m==7){ float j=abs(sin(t*4.+p.x*1.6)); p.y+=j*(.05+uBass*.16)-.05; p.x*=1.+(.5-j)*.03; } // salto
  else if(m==8){ p.x+=sin(t*.6+p.y*2.)*.09; p.y+=sin(t*.9+p.x*3.)*.05; }                           // deriva
  else { p*=1.+sin(t*1.4)*.025+uBass*.07; p.xy=rot(sin(t*.5)*.05)*p.xy; }                          // respiro
  return p;
}
void main(){
  float d=aSeed.x*.45;
  float k=clamp((uMix-d)/(1.-.45),0.,1.); k=k*k*(3.-2.*k);
  vec3 p=mix(motion(aFrom,uMotionA),motion(aTo,uMotionB),k);
  float fly=sin(k*3.14159);
  p.xz=rot(fly*(aSeed.y-.5)*2.4)*p.xz;
  p+=(aSeed.yzw-.5)*fly*.7;
  // salto individual no ritmo
  vec3 dir=normalize(aSeed.yzw-.5+1e-4);
  p+=dir*uKick*pow(aSeed.w,3.)*.28;
  p.y+=abs(sin(uTime*6.+aSeed.z*6.283))*uBass*uBass*.07*aSeed.y;
  p+=vec3(sin(uTime*.9+aSeed.y*40.),cos(uTime*.8+aSeed.z*40.),sin(uTime*.7+aSeed.w*40.))*(.006+uHigh*.02);
  // cada ponto ouve a sua própria faixa, do centro (grave) para a borda (agudo)
  float band=clamp(length(p.xy)*.62+(aSeed.y-.5)*.2,0.,1.);
  float e=texture(uAudio,vec2(band,.25)).r;
  p+=normalize(p+1e-4)*e*e*(.025+pow(aSeed.w,5.)*.36);
  p.z+=sin(band*30.-uTime*9.)*e*.16;
  // a voz faz o desenho ondular com a própria onda sonora
  float w=texture(uAudio,vec2(fract(p.x*.45+.5),.75)).r*2.-1.;
  p.y+=w*uVoice*.34; p.x+=sin(p.y*14.+uTime*8.)*uVoice*.035;
  // caixa rasga em fatias, pratos estilhaçam
  float slice=floor(p.y*11.);
  p.x+=(fract(sin(slice*91.7+floor(uTime*8.))*4375.5)-.5)*uSnare*uSnare*.34;
  p+=(aSeed.yzw-.5)*uHat*step(.82,aSeed.x)*.4;
  // poeira solta
  if(aSeed.w>.965){ p=p*(1.25+aSeed.y*.9); p.xz=rot(uTime*.05*(aSeed.z-.3))*p.xz; }
  p.xz=rot(uRotY)*p.xz; p.yz=rot(uRotX)*p.yz;
  float persp=3.2/(3.2-p.z);
  vec2 xy=p.xy*uScale*persp+uShift;
  gl_Position=vec4(cursor(xy/uRes*2.),0.,1.);
  float big=step(.988,aSeed.z);
  gl_PointSize=(.55+aSeed.y*.8+big*2.4+uKick*aSeed.x*1.1+e*aSeed.z*.8)*persp*uDpr;
  float g=clamp(p.x*.55+.5+(aSeed.z-.5)*.35,0.,1.);
  vec3 c=g<.5?mix(uC1,uC2,g*2.):mix(uC2,uC3,g*2.-1.);
  float spark=step(.985,aSeed.x)*(.5+.5*sin(uTime*5.+aSeed.y*50.));
  c=mix(c,vec3(1.),spark*(.6+uHigh));
  c=mix(c,vec3(1.,.93,.78),uVoice*uVoice*step(.8,aSeed.y)*.8);
  vColor=vec4(c,clamp(.34+e*.22+p.z*.16+big*.35,.1,.8)*uShow);
}`;
const FS = `#version 300 es
precision mediump float; in vec4 vColor; out vec4 o;
void main(){ o=vec4(vColor.rgb*vColor.a,vColor.a); }`;

export class Particles {
  constructor(canvas, count) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('Este navegador não tem WebGL2');
    this.gl = gl; this.canvas = canvas; this.n = count;
    const prog = this.program(VS, FS);
    this.prog = prog; gl.useProgram(prog);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 2, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fader = this.program(`#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0,1);}`, `#version 300 es
precision mediump float; uniform float uFade; out vec4 o; void main(){o=vec4(0,0,0,uFade);}`);
    this.uFade = gl.getUniformLocation(this.fader, 'uFade');
    this.empty = gl.createVertexArray();
    this.u = {};
    for (const k of ['uMix','uTime','uBass','uMid','uHigh','uKick','uScale','uRotY','uRotX','uDpr','uMotionA','uMotionB','uRes','uShift','uC1','uC2','uC3','uAudio','uSnare','uHat','uVoice','uPitch','uShow','uCursor','uView'])
      this.u[k] = gl.getUniformLocation(prog, k);
    const buf = (name, size, data) => {
      const b = gl.createBuffer(), loc = gl.getAttribLocation(prog, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      return b;
    };
    this.seed = new Float32Array(count * 4).map(() => Math.random());
    this.from = new Float32Array(count * 3); this.to = new Float32Array(count * 3);
    this.bFrom = buf('aFrom', 3, this.from); this.bTo = buf('aTo', 3, this.to);
    buf('aSeed', 4, this.seed);
    this.state = { mix: 1 }; this.motionA = 0; this.motionB = 0;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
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
  // em vez de apagar a tela, escurece um pouco e deixa rastro. Também envia o som para a placa
  fade(amount, audio) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 2, gl.RED, gl.UNSIGNED_BYTE, audio);
    gl.useProgram(this.fader); gl.bindVertexArray(this.empty);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(this.uFade, amount); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  upload() {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bFrom); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.from);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bTo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.to);
  }
  morph(points, motion, gsap, duration = 2.6) {
    const m = this.state.mix;
    for (let i = 0; i < this.n; i++) {
      const d = this.seed[i * 4] * 0.45;
      let k = Math.min(1, Math.max(0, (m - d) / 0.55)); k = k * k * (3 - 2 * k);
      for (let j = i * 3; j < i * 3 + 3; j++) this.from[j] += (this.to[j] - this.from[j]) * k;
    }
    this.to.set(points);
    this.motionA = this.motionB; this.motionB = motion;
    this.upload();
    gsap.killTweensOf(this.state);
    gsap.fromTo(this.state, { mix: 0 }, { mix: 1, duration, ease: 'power1.inOut' });
  }
  resize() {
    this.dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.w = innerWidth; this.h = innerHeight;
    this.canvas.width = this.w * this.dpr; this.canvas.height = this.h * this.dpr;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }
  draw(f) {
    const gl = this.gl, u = this.u;
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const [k, v] of [['uSnare', f.snare], ['uHat', f.hat], ['uVoice', f.voice], ['uPitch', f.pitch], ['uShow', f.show]]) gl.uniform1f(u[k], v);
    gl.uniform1i(u.uAudio, 0);
    gl.uniform4f(u.uCursor, ...f.cursor); gl.uniform2f(u.uView, this.w, this.h);
    gl.uniform1f(u.uMix, this.state.mix); gl.uniform1i(u.uMotionA, this.motionA); gl.uniform1i(u.uMotionB, this.motionB);
    gl.uniform1f(u.uTime, f.time); gl.uniform1f(u.uBass, f.bass); gl.uniform1f(u.uMid, f.mid);
    gl.uniform1f(u.uHigh, f.high); gl.uniform1f(u.uKick, f.kick);
    gl.uniform1f(u.uRotY, f.rotY); gl.uniform1f(u.uRotX, f.rotX);
    gl.uniform1f(u.uScale, f.scale); gl.uniform1f(u.uDpr, this.dpr);
    gl.uniform2f(u.uRes, this.w, this.h); gl.uniform2f(u.uShift, f.shiftX, f.shiftY);
    f.colors.forEach((c, i) => gl.uniform3f(u['uC' + (i + 1)], c.r, c.g, c.b));
    gl.drawArrays(gl.POINTS, 0, this.n * f.quality | 0);
  }
}
