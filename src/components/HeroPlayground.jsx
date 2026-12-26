/* eslint-disable react/prop-types */
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-.5;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  vec4 j=p-49.*floor(p*(1./49.));
  vec4 x_=floor(j*(1./7.));
  vec4 y_=floor(j-7.*x_);
  vec4 x=x_*(2./7.)+.5/7.-1.;
  vec4 y=y_*(2./7.)+.5/7.-1.;
  vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;
  vec4 s1=floor(b1)*2.+1.;
  vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=1.79284291400159-.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);
  m*=m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

// A slowly morphing glass-like form. It leans toward the pointer and ripples when pressed.
const blobVertex = `${NOISE}
uniform float uTime; uniform float uPulse;
varying vec3 vNormalView; varying vec3 vView; varying float vNoise;
vec3 shape(vec3 d){
  float n=snoise(d*1.15+vec3(0.,uTime*.22,uTime*.1))*.24+snoise(d*1.9-vec3(uTime*.18))*.045;
  n+=sin(d.y*9.-uTime*5.)*.05*uPulse;
  return d*(1.28+n);
}
void main(){
  vec3 d=normalize(position);
  vec3 p=shape(d);
  vec3 t=normalize(cross(d,abs(d.y)<.99?vec3(0.,1.,0.):vec3(1.,0.,0.)));
  vec3 b=cross(d,t);
  vec3 n=normalize(cross(shape(normalize(d+t*.02))-p,shape(normalize(d+b*.02))-p));
  if(dot(n,d)<0.)n=-n;
  vNoise=length(p)-1.28;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  vNormalView=normalize(normalMatrix*n); vView=normalize(-mv.xyz);
  gl_Position=projectionMatrix*mv;
}`;

const blobFragment = `
varying vec3 vNormalView; varying vec3 vView; varying float vNoise;
void main(){
  vec3 n=normalize(vNormalView); vec3 v=normalize(vView);
  float key=max(dot(n,normalize(vec3(-.6,.8,.7))),0.);
  float fres=pow(1.-max(dot(n,v),0.),2.6);
  float spec=pow(max(dot(reflect(-normalize(vec3(-.5,.8,.8)),n),v),0.),42.);
  vec3 deep=vec3(.075,.13,.045); vec3 lime=vec3(.64,.86,.28); vec3 pale=vec3(.93,1.,.74);
  vec3 col=mix(deep,lime,smoothstep(.05,.95,key+vNoise*.9));
  col+=vec3(.2,.55,.45)*fres*.55+pale*(fres*.35+spec*.8);
  gl_FragColor=vec4(col,1.);
}`;

export default function HeroPlayground({ onReady }) {
  const canvasRef = useRef(null);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return undefined;
    }
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    const group = new THREE.Group();
    scene.add(group);

    const uniforms = { uTime: { value: 0 }, uPulse: { value: 0 } };
    const blob = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 40),
      new THREE.ShaderMaterial({ vertexShader: blobVertex, fragmentShader: blobFragment, uniforms }),
    );
    group.add(blob);

    // Three tilted orbits, each carrying a small satellite with a fading tail.
    const orbits = [
      { radius: 1.95, tilt: [1.2, 0.25, -0.4], speed: 0.7, size: 0.085, color: 0xc6f36a },
      { radius: 2.25, tilt: [1.75, -0.5, 0.3], speed: -0.45, size: 0.06, color: 0x77c6b3 },
      { radius: 2.5, tilt: [1.35, 0.7, 0.1], speed: 0.32, size: 0.05, color: 0xf0b76d },
    ].map((item, index) => {
      const pivot = new THREE.Group();
      pivot.rotation.set(...item.tilt);
      const line = new THREE.Mesh(
        new THREE.TorusGeometry(item.radius, 0.0045, 6, 180),
        new THREE.MeshBasicMaterial({ color: item.color, transparent: true, opacity: 0.24 }),
      );
      const spinner = new THREE.Group();
      const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(item.size, 2), new THREE.MeshBasicMaterial({ color: item.color }));
      moon.position.x = item.radius;
      spinner.add(moon);
      for (let i = 1; i <= 14; i += 1) {
        const angle = -i * 0.045 * Math.sign(item.speed);
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(item.size * (1 - i / 16) * 0.7, 6, 6),
          new THREE.MeshBasicMaterial({ color: item.color, transparent: true, opacity: 0.5 * (1 - i / 15) }),
        );
        dot.position.set(Math.cos(angle) * item.radius, Math.sin(angle) * item.radius, 0);
        spinner.add(dot);
      }
      spinner.rotation.z = index * 2.1;
      pivot.add(line, spinner);
      group.add(pivot);
      return { ...item, pivot, spinner };
    });

    const count = 260;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 2 + Math.random() * 2;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 5;
      positions[i * 3 + 2] = Math.sin(angle) * radius * 0.7;
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(particleGeometry, new THREE.PointsMaterial({ color: 0xd4f59b, size: 0.022, transparent: true, opacity: 0.7, depthWrite: false }));
    scene.add(particles);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointer = { x: 0, y: 0 };
    let pulse = 0;
    let frame;
    let visible = true;
    let previous = 0;
    let ready = false;
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = width < 500 ? 8.6 : 8.2;
      camera.updateProjectionMatrix();
    };
    const move = (event) => {
      pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    const press = () => { pulse = 1; };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(animate);
    });
    visibilityObserver.observe(canvas);
    window.addEventListener('pointermove', move, { passive: true });
    canvas.addEventListener('pointerdown', press, { passive: true });

    function animate(now = 0) {
      frame = undefined;
      if (!visible) return;
      const delta = Math.min((now - previous) / 1000 || 0, 0.05);
      previous = now;
      if (!reduced.matches) {
        uniforms.uTime.value += delta;
        pulse = THREE.MathUtils.damp(pulse, 0, 1.6, delta);
        uniforms.uPulse.value = pulse;
        const scroll = Math.min(window.scrollY / Math.max(window.innerHeight, 1), 1);
        group.rotation.y = THREE.MathUtils.damp(group.rotation.y, pointer.x * 0.45 + scroll * 1.4, 3, delta);
        group.rotation.x = THREE.MathUtils.damp(group.rotation.x, pointer.y * 0.3 + scroll * 0.5, 3, delta);
        group.position.y = Math.sin(uniforms.uTime.value * 0.8) * 0.08;
        blob.scale.setScalar(1 + pulse * 0.08);
        orbits.forEach((orbit) => {
          orbit.spinner.rotation.z += orbit.speed * delta * (1 + pulse * 4);
          orbit.pivot.rotation.z += delta * 0.03;
        });
        particles.rotation.y += delta * 0.045;
        particles.rotation.x = group.rotation.x * 0.4;
      }
      renderer.render(scene, camera);
      if (!ready) { ready = true; onReadyRef.current?.(); }
      frame = requestAnimationFrame(animate);
    }
    resize();
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      window.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', press);
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      renderer.dispose();
    };
  }, []);

  return <canvas className="hero-playground" ref={canvasRef} aria-hidden="true" />;
}
