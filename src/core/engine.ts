/* Renderer, camera, light, sky and sea. */
import * as THREE from 'three';
import { Color, Vector3 as V3, Mesh } from 'three';
import { $ } from './util';

function makeRenderer() {
  try {
    return new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('view'), antialias: true });
  } catch (e) {
    $('fail').hidden = false;
    throw e;
  }
}
export const renderer = makeRenderer();

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
export const scene = new THREE.Scene();
const HORIZON = new Color('#ffdcae');
scene.fog = new THREE.Fog(HORIZON, 70, 460);
export const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 1400);

scene.add(new THREE.HemisphereLight('#d9f3ff', '#d59a66', 1.7));
export const sun = new THREE.DirectionalLight('#ffedc4', 2.7);
export const SUN = new V3(-22, 42, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 130 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

export const sky = new Mesh(
  new THREE.SphereGeometry(900, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { hz: { value: HORIZON }, mid: { value: new Color('#7ed3dc') }, top: { value: new Color('#1f86c4') } },
    vertexShader:
      'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 hz,mid,top;void main(){vec3 n=normalize(d);float h=n.y;
    vec3 c=mix(hz,mid,smoothstep(0.,.2,h));c=mix(c,top,smoothstep(.16,.75,h));
    float s=dot(n,normalize(vec3(-.55,.3,-.8)));c+=vec3(1.,.8,.5)*(smoothstep(.9965,.9975,s)*.8+pow(max(s,0.),40.)*.3);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`,
  }),
);
scene.add(sky);

export const seaU = { t: { value: 0 }, hz: { value: HORIZON }, eye: { value: new V3() } };
const sea = new Mesh(
  new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: seaU,
    vertexShader:
      'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;uniform float t;uniform vec3 hz,eye;void main(){
    float d=distance(w,eye);
    vec2 g=w.xz/2.1;g=vec2(g.x+g.y*.577,g.y*1.1547);vec2 c0=floor(g),fr=g-c0;c0+=fr.x+fr.y>1.?vec2(.667):vec2(.333); // centre of this triangle
    vec2 q=vec2(c0.x-c0.y*.5,c0.y*.866)*2.1;
    float a=sin(q.x*.55+t*.8+sin(q.y*.4+t*.5)*1.7)+sin(q.y*.7-t*.6+sin(q.x*.35-t*.4)*1.9);
    float b=sin(q.x*.11+t*.2)+sin(q.y*.09+q.x*.05-t*.15);
    vec3 c=mix(vec3(.004,.24,.36),vec3(.01,.42,.44),.5+.25*b);
    c+=vec3(.0,.05,.05)*a*exp(-d*.012);
    c=mix(c,vec3(.85,1.,.95),smoothstep(1.62,1.72,a)*.75*exp(-d*.016));
    c=mix(c,hz,smoothstep(60.,520.,d));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`,
  }),
);
scene.add(sea);
