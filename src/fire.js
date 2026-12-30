// Flames: camera-facing cards with a noise shader, all drawn in one call.
import * as THREE from 'three';
export function createFire(scene) {
  const MAX = 130, g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1); g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), sd = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); g.setAttribute('at', at); g.setAttribute('sd', sd); g.instanceCount = 0;
  const t = { value: 0 };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t },
    vertexShader: `attribute vec4 at; attribute float sd; uniform float t; varying vec2 u; varying float s; void main(){ u=position.xy+.5; s=sd;
      vec4 c=viewMatrix*vec4(at.xyz,1.); vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz+vec3(0.,.35,0.));
      c.xyz+=vec3(1.,0.,0.)*position.x*at.w+up*(u.y-.12)*at.w*1.7; c.z+=at.w*.25; gl_Position=projectionMatrix*c; }`,
    fragmentShader: `uniform float t; varying vec2 u; varying float s;
      float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float y=u.y; vec2 p=vec2(u.x*3.,y*3.-t*2.6)+s*17.; float w=n(p)*.65+n(p*2.1)*.35;
        float x=(u.x-.5)+(w-.5)*.55*y; float shape=(1.-y)*.44*smoothstep(-.02,.16,y)+.03; float d=1.-abs(x)/shape-(w*.75)*y;
        float a=smoothstep(.0,.18,d); if(a<.02) discard;
        vec3 c=mix(vec3(.93,.22,.06),vec3(1.,.62,.10),smoothstep(.08,.4,d)); c=mix(c,vec3(1.,.95,.62),smoothstep(.45,.8,d-y*.3));
        gl_FragColor=vec4(c*a,a*.92); }` }));
  m.frustumCulled = false; m.renderOrder = 5; scene.add(m); let n = 0;
  return { begin(dt) { t.value += dt; n = 0; }, flame(x, y, z, size, seed) { if (n >= MAX) return; at.setXYZW(n, x, y, z, size); sd.setX(n++, seed); }, end() { g.instanceCount = n; at.needsUpdate = sd.needsUpdate = true; m.visible = n > 0; } };
}
