// You, in winter: packed snow with a lumpy, glittering skin and whatever it rolled through.
import * as THREE from 'three';
const U = { uT: { value: 0 }, uMud: { value: 0 } };
export function createSnowball() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 0.9 });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    const noise = `float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float skin(vec3 o){ vec3 p=normalize(o); return (n3(p*2.6)-.5)*.11+(n3(p*6.)-.5)*.055+(n3(p*17.)-.5)*.016; }`;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vMx, vMy, vMz;\n' + noise).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=normalize(position)*(1.+skin(position)); ').replace('#include <project_vertex>', '#include <project_vertex>\nvO=position; vMx=normalize(modelViewMatrix[0].xyz); vMy=normalize(modelViewMatrix[1].xyz); vMz=normalize(modelViewMatrix[2].xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vMx, vMy, vMz; uniform float uT,uMud; float gl0; vec3 gB;\n' + noise)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 o=normalize(vO); float s0=skin(o),e=.02; gB=vec3(skin(o+vec3(e,0.,0.))-s0,skin(o+vec3(0.,e,0.))-s0,skin(o+vec3(0.,0.,e))-s0)/e; gB+=(vec3(n3(o*60.),n3(o*60.+5.),n3(o*60.+9.))-.5)*.35;
        vec3 c=mix(vec3(.60,.74,.96),vec3(.96,.98,1.),smoothstep(-.07,.05,s0)); c*=.94+.12*n3(o*40.);
        float bits=smoothstep(.80,.86,n3(o*21.))*smoothstep(.45,.62,n3(o*4.+3.)); c=mix(c,mix(vec3(.24,.30,.08),vec3(.34,.22,.12),n3(o*9.)),bits*uMud); diffuseColor.rgb=c;
        vec3 g=floor(o*70.); float tw=h3(g); gl0=step(.975,tw)*pow(.5+.5*sin(tw*900.+dot(vViewPosition,vec3(2.,3.,1.))*6.+uT),10.);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal-(vMx*gB.x+vMy*gB.y+vMz*gB.z)*.55);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(gl0)*1.6+vec3(.10,.17,.30)*pow(1.-abs(dot(normalize(vViewPosition),normal)),2.)*.7;'); };
  return m;
}
export function roll(dt, ball, speed) { U.uT.value += dt; U.uMud.value = Math.min(1, U.uMud.value + dt * speed * 0.01); }
