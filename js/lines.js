// A viagem. Centenas de linhas coloridas se cruzando em profundidade, cada uma presa a uma faixa do som
const SEG = 220, LINES = 340, VOICE = 26;
const VS = `#version 300 es
uniform sampler2D uAudio;
uniform float uTime,uTravel,uKick,uSnare,uHat,uVoice,uPitch,uAspect,uRoll,uHue,uAmount,uDpr;
uniform vec2 uLook;
uniform float uDist;
uniform int uPoints;
uniform vec4 uCursor; uniform vec2 uView;
out vec4 vColor;
float h(float n){return fract(sin(n*127.1+31.7)*43758.5453);}
vec3 hsv(float H,float s,float v){vec3 k=clamp(abs(mod(H*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.);return v*mix(vec3(1),k,s);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float spec(float x){return texture(uAudio,vec2(x,.25)).r;}
float wav(float x){return texture(uAudio,vec2(x,.75)).r*2.-1.;}
vec2 cursor(vec2 c){
  vec2 d=(c-uCursor.xy)*vec2(uView.x/uView.y,1.); float r=length(d)+1e-4;
  float f=exp(-r*r*14.)*uCursor.z;
  vec2 dir=d/r, tg=vec2(-dir.y,dir.x);
  vec2 push=uCursor.w>.5 ? -dir*min(r,f*.45)+tg*f*.35 : dir*f*.16+tg*f*.12;
  return c+push/vec2(uView.x/uView.y,1.);
}
void main(){
  int per=uPoints==1?${SEG}:${SEG * 2};
  int id=gl_VertexID/per, v=gl_VertexID%per;
  float u=uPoints==1? fract(float(v)/float(per)+uTime*(.05+h(float(id))*.1)) : float((v+1)/2)/float(${SEG});
  float n=float(id);
  float band=h(n+.3); float e=spec(band);
  vec3 p; vec3 col; float a;
  if(id<${VOICE}){
    // fitas da voz, no centro
    float k=n/float(${VOICE});
    float z=1.-u*13.;
    float ang=k*6.2832+u*(5.+uPitch*9.)+uTime*.8;
    float r=.12+uVoice*(.55+.3*sin(u*9.-uTime*3.+k*6.))+wav(fract(u*.8+k))*uVoice*.5;
    p=vec3(cos(ang)*r, sin(ang)*r+wav(u)*uVoice*.6+(uPitch-.5)*.8, z);
    col=hsv(fract(.08+uPitch*.75+k*.12+uHue), .65-uVoice*.3, 1.);
    a=(.02+uVoice*uVoice*.42);
    e=uVoice;
  }else{
    float a0=h(n+1.)*6.2832, a1=a0+2.2+h(n+2.)*2.;
    float r0=.5+h(n+3.)*3.2, r1=.3+h(n+4.)*3.;
    float len=3.+h(n+5.)*7.;
    float z0=fract(h(n+6.)+uTravel*(.55+h(n+7.)*.9)*.06)*(16.+len)-14.-len*.5;
    vec2 A=vec2(cos(a0),sin(a0))*r0, B=vec2(cos(a1),sin(a1))*r1;
    vec2 xy=mix(A,B,u);
    vec2 side=normalize(vec2(-(B-A).y,(B-A).x)+1e-4);
    float freq=2.+band*band*46.;
    float amp=e*e*(.75-band*.45)+.015;
    xy+=side*sin(u*freq*3.14159+uTime*(3.+band*14.)+n)*amp*sin(u*3.14159);
    xy+=side*wav(fract(u+h(n)))*amp*.7;
    xy*=1.+uKick*.22*(1.-band);
    float z=z0+u*len*(h(n+8.)<.5?-1.:1.);
    z+=cos(u*freq+uTime*5.+n)*amp*.5;
    p=vec3(xy,z);
    col=hsv(fract(band*.82+uHue+u*.08), .88, 1.);
    a=(.06+e*e*.95)*sin(u*3.14159);
    if(band>.7) col=mix(col,vec3(1),uHat*step(.6,h(n+floor(uTime*14.))));
    if(band>.35&&band<.7) a*=1.+uSnare*1.3;
  }
  p.xy=rot(uRoll+p.z*.07)*p.xy;
  p.xz=rot(uLook.x*.5)*(p.xz+vec2(0,4.))-vec2(0,4.);
  p.yz=rot(uLook.y*.35)*(p.yz+vec2(0,4.))-vec2(0,4.);
  float d=uDist-p.z;
  gl_Position=vec4(p.x*1.35/uAspect, p.y*1.35, d*.02, d);
  if(d<.25) a=0.;
  a*=smoothstep(15.,5.,d)*smoothstep(.25,1.1,d)*uAmount;
  if(d>.25) gl_Position.xy=cursor(gl_Position.xy/d)*d;
  float spark=step(.93,h(float(gl_VertexID)*.013));
  gl_PointSize=clamp((1.+spark*3.+e*2.5)*2.4/max(d,.4),1.,9.)*uDpr;
  vColor=vec4(col*a*(uPoints==1?1.25:1.),1.);
}`;
const FS = `#version 300 es
precision mediump float; in vec4 vColor; out vec4 o; void main(){o=vColor;}`;

export class Journey {
  constructor(gl, program) {
    this.gl = gl; this.prog = program(VS, FS); this.u = {};
    for (const k of ['uAudio', 'uTime', 'uTravel', 'uKick', 'uSnare', 'uHat', 'uVoice', 'uPitch', 'uAspect', 'uRoll', 'uHue', 'uAmount', 'uDpr', 'uLook', 'uPoints', 'uCursor', 'uView', 'uDist'])
      this.u[k] = gl.getUniformLocation(this.prog, k);
    this.vao = gl.createVertexArray();
  }
  draw(o, quality) {
    const gl = this.gl, u = this.u;
    if (o.amount < 0.01) return;
    gl.useProgram(this.prog); gl.bindVertexArray(this.vao);
    gl.uniform1i(u.uAudio, 0);
    for (const [k, v] of Object.entries({ uTime: o.time, uTravel: o.travel, uKick: o.kick, uSnare: o.snare, uHat: o.hat, uVoice: o.voice, uPitch: o.pitch, uAspect: o.aspect, uRoll: o.roll, uHue: o.hue, uAmount: o.amount, uDpr: o.dpr }))
      gl.uniform1f(u[k], v);
    gl.uniform2f(u.uLook, o.lookX, o.lookY);
    gl.uniform4f(u.uCursor, ...o.cursor); gl.uniform2f(u.uView, o.aspect, 1); gl.uniform1f(u.uDist, o.dist);
    gl.blendFunc(gl.ONE, gl.ONE);
    const lines = Math.max(VOICE + 60, LINES * quality | 0);
    gl.uniform1i(u.uPoints, 0); gl.drawArrays(gl.LINES, 0, lines * SEG * 2);
    gl.uniform1i(u.uPoints, 1); gl.drawArrays(gl.POINTS, 0, lines * SEG);
  }
}
