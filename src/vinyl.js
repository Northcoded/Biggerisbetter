// The ball itself: a cheap inflatable that has had a hard life. Puckered ends, welded seams, scuffs,
// a printed warning nobody reads, and sand that sticks until you go for a swim.
import * as THREE from 'three';
const U = { uSand: { value: 0 }, uWet: { value: 0 }, uAge: { value: 0 }, tPrint: { value: null } };

function print() { // small print, one white panel each
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#24405e'; x.textAlign = 'center';
  const t = (s, px, X, Y, w = 800) => { x.font = `${w} ${px}px ui-rounded, "Arial Rounded MT Bold", Arial, sans-serif`; x.fillText(s, X, Y); };
  t('WARNING', 58, 256, 120); t('NOT A TOY', 40, 256, 172); t('Keep away from', 27, 256, 232, 600); t('children, dogs and', 27, 256, 264, 600); t('coastal infrastructure', 27, 256, 296, 600); x.lineWidth = 7; x.strokeStyle = '#24405e'; x.beginPath(); x.moveTo(256, 338); x.lineTo(318, 440); x.lineTo(194, 440); x.closePath(); x.stroke(); t('!', 74, 256, 428);
  t('JUMBO', 74, 768, 150); t('BEACH BALL', 44, 768, 204); t('Max. inflation', 27, 768, 268, 600); t('40 cm', 58, 768, 326); t('Do not exceed', 27, 768, 366, 600); t('(we mean it)', 24, 768, 402, 600);
  const T = new THREE.CanvasTexture(c); T.anisotropy = 8; T.colorSpace = THREE.NoColorSpace; return T;
}
export function createVinyl() {
  U.tPrint.value = print();
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.22 });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vMx, vMy, vMz;').replace('#include <project_vertex>', '#include <project_vertex>\nvO=position; vMx=normalize(modelViewMatrix[0].xyz); vMy=normalize(modelViewMatrix[1].xyz); vMz=normalize(modelViewMatrix[2].xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vO, vMx, vMy, vMz; uniform float uSand,uWet,uAge; uniform sampler2D tPrint; float gSand,gScuff,gSeam; vec3 gB;
      float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      // Height of the skin: wrinkles pulled in along the welds and gathered at both ends.
      float skin(vec3 o){ vec3 p=normalize(o); float lon=atan(p.z,p.x),c=sqrt(max(1e-4,1.-p.y*p.y)),k=fract((lon+3.14159265)/1.04719755),d=min(k,1.-k)*1.047*c; float lat=asin(clamp(p.y,-1.,1.));
        float pull=sin(lat*46.+sin(lat*17.)*2.+n3(p*5.)*4.)*exp(-d*13.)*smoothstep(.0,.02,d)*.0075*(1.-smoothstep(.75,.95,abs(p.y)));
        float pucker=sin(lon*30.+n3(p*7.)*3.)*smoothstep(.72,.93,abs(p.y))*(1.-smoothstep(.955,.975,abs(p.y)))*.013;
        float weld=(smoothstep(.028,.018,d)*.006+smoothstep(.009,.004,d)*-.006+smoothstep(.022,.012,d)*sin(lat*240.)*.0011)*step(abs(p.y),.965);
        float cap=smoothstep(.966,.972,abs(p.y))*.012; return pull+pucker+weld+cap+(n3(p*9.)-.5)*.006*uAge; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 p=normalize(vO); float lon=(atan(p.z,p.x)+3.14159265)/1.04719755,k=fract(lon),id=mod(floor(lon),6.),c=sqrt(max(1e-4,1.-p.y*p.y)),d=min(k,1.-k)*1.047*c;
        vec3 cream=vec3(.80,.73,.60); float isWhite=mod(id,2.); vec3 col=isWhite>.5?cream:id<.5?vec3(.78,.045,.03):id<2.5?vec3(.92,.50,.02):vec3(.01,.27,.60); float cap=smoothstep(.963,.967,abs(p.y)); col=mix(col,cream,cap); gSeam=smoothstep(.03,.014,d)*(1.-cap);
        if(isWhite>.5&&id<4.5&&cap<.5){ vec2 q=vec2((k-.5)*c*1.25+.5,1.-(asin(p.y)+.62)/1.24); q.x=1.-q.x; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ float ink=1.-texture2D(tPrint,vec2((q.x+(id>2.?1.:0.))*.5,1.-q.y)).r; ink*=smoothstep(.15,.5,n3(p*34.)+.42-uAge*.22); col=mix(col,vec3(.03,.075,.15),ink*.85); } }
        // sun-faded film, scratches from being dragged about
        float big=n3(p*3.1),fine=n3(p*vec3(120.,14.,120.)+big*9.); col*=.86+.2*big; gScuff=smoothstep(.74,.92,n3(p*vec3(9.,60.,9.)+4.)*.6+fine*.5)*(.35+.65*uAge); col=mix(col,vec3(dot(col,vec3(.33)))*.6+.32,gScuff*.42); col*=1.-gSeam*.22;
        float grit=n3(p*46.)*.45+n3(p*19.+3.)*.55, patchy=n3(p*4.3+7.)*.6+n3(p*11.)*.4; gSand=smoothstep(.0,.2,uSand*(.35+patchy*1.25+gSeam*.4)-grit*.8+.02); col=mix(col,vec3(.86,.66,.42)*(.88+grit*.24),gSand*.85); col*=1.-uWet*.18; diffuseColor.rgb*=col;
        float e=.0045; vec3 o=vO; float h0=skin(o); gB=vec3(skin(o+vec3(e,0.,0.))-h0,skin(o+vec3(0.,e,0.))-h0,skin(o+vec3(0.,0.,e))-h0)/e; gB+=(vec3(n3(p*150.),n3(p*150.+5.),n3(p*150.+9.))-.5)*gSand*.45;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor+gScuff*.35,.12,uWet*.8),.97,gSand);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal-(vMx*gB.x+vMy*gB.y+vMz*gB.z)*.85);')
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal=normal;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-gSand;')
      // Thin plastic glows a little where the light comes through from behind.
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*diffuseColor.rgb*pow(1.-abs(dot(normalize(vViewPosition),normal)),2.)*.22*(1.-gSand);');
  };
  return m;
}
export function vinyl(dt, ball, speed, sea) {
  const wet = ball.z > sea + 0.5; U.uWet.value += ((wet ? 1 : 0) - U.uWet.value) * Math.min(1, dt * (wet ? 5 : 0.18));
  if (wet) U.uSand.value *= Math.exp(-dt * 2.2); else if (!ball.air) U.uSand.value = Math.min(0.42, U.uSand.value + dt * speed / Math.max(0.5, ball.r) * 0.007 * (1 + U.uWet.value * 5));
  U.uAge.value = Math.min(1, U.uAge.value + dt * speed * 0.0025);
}
export const vinylState = U;
