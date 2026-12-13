import { useEffect, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  NormalBlending,
  PerspectiveCamera,
  Plane,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import { CUPS, headphoneCloud, type Rgb } from "./headphoneCloud";
import { EARTIPS, earbudCloud } from "./earbudCloud";
import type { PointCloud, Xyz } from "./pointCloud";

/**
 * The headphones or earbuds drawn in light, from the owner's "Particle
 * headphones 2" and "Particle earbuds" scenes, made to say three things:
 *
 * - the connection: held together when connected, breathing in and out
 *   while it is being looked for or opened, drifted apart when it is not;
 * - the noise mode, by its colour (`modeTint`);
 * - a touch: a ripple runs through the points where it lands.
 *
 * Every point is placed once; the graphics card moves them, so a frame
 * costs the page a handful of numbers. Drawing stops when it is off screen
 * or the window is hidden, and runs at most 60 times a second.
 */

export type CloudState = "connected" | "searching" | "disconnected";

export type CloudKind = "headphones" | "earbuds";

/** What differs between the two. */
const KINDS: Record<
  CloudKind,
  {
    cloud: (N: number) => PointCloud;
    /** Where the rings of sound start: the ear cups, or the tips' openings. */
    rings: [Xyz, Xyz];
    /** How quickly the rings fade going out. */
    fall: number;
    /** How much of the scene the square takes in, from the middle out. */
    reach: number;
    /** The height the camera looks at, the shape's middle. */
    aim: number;
    noun: string;
  }
> = {
  headphones: { cloud: headphoneCloud, rings: CUPS, fall: 1.1, reach: 1.62, aim: 0.02, noun: "Headphones" },
  // The pair is wide rather than tall and turns about its middle: more
  // room round it, so the outer plates stay clear of the edge as it turns.
  earbuds: { cloud: earbudCloud, rings: EARTIPS, fall: 1.6, reach: 1.9, aim: 0.05, noun: "Earbuds" },
};

export interface ParticleDeviceProps {
  /** Which shape: headphones unless said. */
  kind?: CloudKind;
  size: number;
  state: CloudState;
  tint: Rgb;
  /** Drag to turn, tap for a ripple. Off, it only turns by itself. */
  interactive?: boolean;
  /** Called when the graphics card cannot be used, to show something else. */
  onFail?: () => void;
}

const VS = /* glsl */ `
uniform float uT,uScale,uDist,uDR,uRel,uMusic,uGain,uInk,uBoost,uStir,uFall;
uniform vec4 uRip;uniform vec3 uCupL,uCupR,uMode;uniform float uShade[7];
attribute vec3 aC;attribute vec4 aS;attribute float aR;
varying vec3 vCol;varying float vA;
vec3 drift(float s,float t){return vec3(sin(t*.31+s*6.283),.8*sin(t*.23+s*12.13),cos(t*.27+s*9.71));}
float ease(float r){return r<.5?4.*r*r*r:1.-pow(-2.*r+2.,3.)/2.;}
void main(){
  float sd=aS.x,e=ease(clamp(uRel*2.-aS.z,0.,1.));
  vec3 b=position+drift(sd*5.,uT*1.7)*.003;
  // Stirred while looking: the dust wanders further and faster.
  vec3 c=aC+drift(sd*7.3,uT*(.9+uStir*.8))*(.06+uStir*.1)+drift(aS.y*4.1,uT*2.3)*(.02+uStir*.03);
  vec3 p=mix(b,c,e)+drift(sd*3.1,uT*.6)*.07*sin(3.14159*e);
  float d=min(distance(b,uCupL),distance(b,uCupR));
  float wv=pow(max(0.,sin(d*10.-uT*4.2)),14.)*exp(-d*uFall)*uMusic*(1.-e);
  float rd=length(p-uRip.xyz)-uRip.w*mix(1.8,3.2,e),rg=exp(-rd*rd/.02)*exp(-uRip.w*.75);
  float tw=.62+.38*sin(uT*(1.3+sd*2.7)+sd*40.);
  int k=int(aR+.5);
  float sh=k==0?uShade[0]:k==1?uShade[1]:k==2?uShade[2]:k==3?uShade[3]:k==4?uShade[4]:k==5?uShade[5]:uShade[6];
  vec3 col=uMode*sh*aS.w*mix(1.,tw*1.15,e);
  vec3 warm=mix(vec3(1.,.66,.52),vec3(.85,.4,.16),uInk);
  // On a light page the glow would vanish: there it is drawn as ink, the
  // mode's colour taken down towards the page's navy.
  vec3 inkC=mix(vec3(dot(col,vec3(.333))),col,1.9)*.55;
  col=mix(col,mix(inkC,vec3(.05,.08,.16),.22),uInk);
  col=mix(col,warm,step(sd,.05)*e*.6)+warm*(wv*1.1+rg*1.6)*(1.-.4*uInk);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  float z=-mv.z;
  float ps=.0058*uBoost*(1.+wv*.8+rg*1.2+e*.35)*uScale/max(z,.05);
  float a=uGain*(1.-.82*smoothstep(uDist-uDR*.8,uDist+uDR*.75,z))*step(.3,z);
  if(ps<1.5){a*=ps/1.5;ps=1.5;}
  if(ps>28.){a*=28./ps;ps=min(ps,64.);}
  gl_PointSize=ps;vCol=col;vA=a;gl_Position=projectionMatrix*mv;
}`;

const FS = /* glsl */ `
uniform float uInk;varying vec3 vCol;varying float vA;
void main(){vec2 q=gl_PointCoord-.5;float d=dot(q,q)*4.;if(d>1.)discard;
  float g=exp(-d*6.)+.06*exp(-d*1.5);
  // Ink is a solid dot: a soft glow on a light page is too faint to see.
  gl_FragColor=vec4(vCol,min(1.,mix(g*1.7,(1.-d*.6)*1.35,uInk)*vA));}`;

/** The shade of each part, relative to the mode's colour. */
const SHADES = [1.0, 0.92, 1.15, 1.07, 0.98, 0.9, 0.82];

/**
 * Where the cloud was when its last screen went: the next screen picks it
 * up there. The first ever starts drifted apart and unseen.
 */
const carry: { rel: number; gain: number; yaw: number; clk: number; stir: number; tint: Rgb | null } = {
  rel: 1,
  gain: 0,
  yaw: -0.6,
  clk: 0,
  stir: 0,
  tint: null,
};

const ease = (r: number) => (r < 0.5 ? 4 * r * r * r : 1 - Math.pow(-2 * r + 2, 3) / 2);
const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export default function ParticleDevice({ kind = "headphones", size, state, tint, interactive = false, onFail }: ParticleDeviceProps) {
  const holder = useRef<HTMLDivElement>(null);
  // What the frame loop reads; the scene is built once, these change under it.
  const live = useRef({ state, tint, interactive });
  live.current = { state, tint, interactive };
  const failRef = useRef(onFail);
  failRef.current = onFail;
  // Wakes a loop that has gone to rest, when the state or colour changes.
  const wakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const box = holder.current;
    if (!box) return;
    // A canvas of its own each time: one whose drawing context was let go
    // cannot be drawn on again.
    const cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    cv.className = "size-full";
    cv.style.display = "block";
    box.appendChild(cv);
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas: cv, alpha: true, antialias: false, powerPreference: "default" });
    } catch {
      cv.remove();
      failRef.current?.();
      return;
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const phone = /Android/i.test(navigator.userAgent);
    const shape = KINDS[kind];
    const cloud = shape.cloud(phone ? 40000 : 60000);

    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(cloud.base, 3));
    geo.setAttribute("aC", new BufferAttribute(cloud.loose, 3));
    geo.setAttribute("aS", new BufferAttribute(cloud.seeds, 4));
    geo.setAttribute("aR", new BufferAttribute(cloud.part, 1));

    const U = {
      uT: { value: 0 },
      uScale: { value: 1000 },
      uDist: { value: 5 },
      uDR: { value: 1.2 },
      uRel: { value: 1 },
      uMusic: { value: 0 },
      uGain: { value: 0 },
      uInk: { value: 0 },
      uBoost: { value: 1 },
      uStir: { value: 0 },
      uFall: { value: shape.fall },
      uRip: { value: new Vector4(0, 0, 0, 9) },
      uCupL: { value: new Vector3(...shape.rings[0]) },
      uCupR: { value: new Vector3(...shape.rings[1]) },
      uMode: { value: new Vector3(...live.current.tint) },
      uShade: { value: SHADES },
    };
    const mat = new ShaderMaterial({
      uniforms: U,
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const pts = new Points(geo, mat);
    pts.frustumCulled = false;
    const scene = new Scene();
    const cam = new PerspectiveCamera(36, 1, 0.05, 100);
    const grp = new Group();
    grp.add(pts);
    scene.add(grp);

    // Size: a square, its pixels capped at twice the CSS size.
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    const th = Math.tan((cam.fov * Math.PI) / 360);
    renderer.setPixelRatio(pr);
    renderer.setSize(size, size, false);
    cam.aspect = 1;
    cam.updateProjectionMatrix();
    U.uScale.value = (size * pr) / (2 * th);
    // The scene this comes from filled a screen; in a panel a third of the
    // size its points would be specks. Larger points where pixels are few.
    U.uBoost.value = Math.max(1.15, 2.3 / pr);
    const dB = shape.reach / th;

    // Light page or dark, as the page says, and following it when it changes.
    let ink = false;
    const readTheme = () => {
      const dark = document.documentElement.classList.contains("dark");
      if (ink === !dark) return;
      ink = !dark;
      mat.blending = ink ? NormalBlending : AdditiveBlending;
      mat.needsUpdate = true;
      U.uInk.value = ink ? 1 : 0;
      wake();
    };
    const themeWatch = new MutationObserver(readTheme);
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    /* ---- moving ---- */
    // Carried on from the screen before, so that one screen giving way to
    // the next does not start the cloud over: looking, found, home.
    let yaw = carry.yaw, autoYaw = carry.yaw, pitch = 0.16, dPit = 0, idle = 9, dist = dB, rip = 9, clk = carry.clk;
    // It arrives drifted apart and gathers, unless motion is unwelcome.
    let rel = reduce ? 0 : carry.rel, music = 0, gain = reduce ? 1 : carry.gain, stir = carry.stir;
    const mode = new Vector3(...(carry.tint ?? live.current.tint));
    let down: { x: number; y: number; px: number; py: number; t: number; touch: boolean } | null = null;

    const ray = new Raycaster(), plane = new Plane(), hit = new Vector3(), nd = new Vector2(), look = new Vector3(), tgt = new Vector3(0, shape.aim, 0);

    const onDown = (e: PointerEvent) => {
      if (!live.current.interactive) return;
      down = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, t: performance.now(), touch: e.pointerType === "touch" };
      if (!down.touch) cv.setPointerCapture(e.pointerId);
      wake();
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      autoYaw += (e.clientX - down.px) * 0.009;
      if (!down.touch) dPit = Math.max(-0.6, Math.min(0.6, dPit + (e.clientY - down.py) * 0.005));
      down.px = e.clientX;
      down.py = e.clientY;
      idle = 0;
      wake();
    };
    const onUp = (e: PointerEvent) => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 450) {
        const r = cv.getBoundingClientRect();
        nd.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(nd, cam);
        cam.getWorldDirection(look);
        plane.setFromNormalAndCoplanarPoint(look.negate(), tgt);
        if (ray.ray.intersectPlane(plane, hit)) {
          grp.worldToLocal(hit);
          U.uRip.value.set(hit.x, hit.y, hit.z, 0);
          rip = 0;
        }
      }
      down = null;
      wake();
    };
    const onCancel = () => {
      down = null;
    };
    cv.addEventListener("pointerdown", onDown);
    cv.addEventListener("pointermove", onMove);
    cv.addEventListener("pointerup", onUp);
    cv.addEventListener("pointercancel", onCancel);

    /* ---- drawing, only while it can be seen ---- */
    let raf = 0, last = performance.now(), drawn = 0, first = true, onScreen = true;
    const visible = () => onScreen && document.visibilityState === "visible";

    const frame = (now: number) => {
      raf = 0;
      if (!visible()) return;
      // At most 60 a second: a 120 Hz phone screen would draw twice as often
      // for nothing anyone could see. On a phone, once the shape is held
      // and nothing is touching it — only the slow turn left — about 40.
      const resting =
        phone && live.current.state === "connected" && rel < 0.02 && rip > 3 && !down;
      if (!first && now - drawn < (resting ? 24 : 15.5)) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const dt = first ? 0 : Math.min(0.05, (now - last) / 1000);
      last = drawn = now;
      const { state: st, tint: tn } = live.current;
      const still = reduce;
      if (!still) clk += dt;
      rip += dt;
      idle += dt;

      // Where the shape wants to be: held, breathing, or let go.
      // Held when connected; scattered and stirring while looking; let go
      // and still when there is nothing.
      const target = st === "connected" ? 0 : st === "searching" ? 0.9 + 0.1 * Math.sin(clk * 1.3) : 1;
      stir += ((st === "searching" ? 1 : 0) - stir) * (1 - Math.exp(-dt * 2));
      const wantMusic = st === "connected" ? 0.75 : 0;
      const wantGain = (st === "disconnected" ? 0.5 : 0.85) * (ink ? 0.9 : 1);
      if (still) {
        rel = target;
        music = 0;
        gain = wantGain;
        mode.set(...tn);
      } else {
        // Coming together is quick, a snap; letting go is slower.
        const kRel = 1 - Math.exp(-dt * (target < rel ? 2.6 : 1.4));
        rel += (target - rel) * kRel;
        music += (wantMusic * (1 - sm(0, 0.25, rel)) - music) * (1 - Math.exp(-dt * 3));
        gain += (wantGain - gain) * (1 - Math.exp(-dt * 2.2));
        const kTint = 1 - Math.exp(-dt * 3);
        mode.set(mode.x + (tn[0] - mode.x) * kTint, mode.y + (tn[1] - mode.y) * kTint, mode.z + (tn[2] - mode.z) * kTint);
        // A turntable, slower when nothing is connected.
        if (!down && idle > 2.5) autoYaw += dt * (st === "disconnected" ? 0.06 : 0.16);
        if (!down && idle > 3.5) dPit *= Math.exp(-dt * 0.6);
      }
      const k1 = first || still ? 1 : 1 - Math.exp(-dt * 3);
      yaw += (autoYaw - yaw) * k1;
      pitch += (0.16 + dPit - pitch) * k1;
      grp.rotation.set(pitch, yaw, 0);
      grp.position.y = still ? 0 : 0.03 * Math.sin(clk * 0.7);
      grp.updateMatrixWorld();
      const E = ease(Math.min(1, Math.max(0, rel)));
      dist += (dB * (1 + 0.1 * E) - dist) * (first || still ? 1 : 1 - Math.exp(-dt * 1.6));
      cam.position.set(0, tgt.y + dist * 0.05, dist);
      cam.lookAt(tgt);

      U.uT.value = clk;
      U.uRel.value = rel;
      U.uMusic.value = music;
      U.uDist.value = dist;
      U.uDR.value = 1.25 + 0.4 * E;
      U.uRip.value.w = rip;
      U.uGain.value = gain;
      U.uStir.value = still ? 0 : stir;
      U.uMode.value.copy(mode);
      carry.rel = rel;
      carry.gain = gain;
      carry.yaw = autoYaw;
      carry.clk = clk;
      carry.stir = stir;
      carry.tint = [mode.x, mode.y, mode.z];
      renderer.render(scene, cam);
      first = false;

      // Without motion, one frame is enough until something changes; a
      // ripple still plays out.
      if (!still || rip < 3) raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf && visible()) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const seen = new IntersectionObserver(([entry]) => {
      onScreen = !!entry?.isIntersecting;
      wake();
    });
    seen.observe(cv);
    const onVis = () => wake();
    document.addEventListener("visibilitychange", onVis);
    // Lost by the system (a driver reset, too many pages drawing): show the
    // plain picture instead. Not when it is given back here, on the way out.
    let leaving = false;
    cv.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      if (!leaving) failRef.current?.();
    });

    readTheme();
    wake();
    wakeRef.current = wake;

    return () => {
      leaving = true;
      if (raf) cancelAnimationFrame(raf);
      seen.disconnect();
      themeWatch.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      cv.removeEventListener("pointerdown", onDown);
      cv.removeEventListener("pointermove", onMove);
      cv.removeEventListener("pointerup", onUp);
      cv.removeEventListener("pointercancel", onCancel);
      wakeRef.current = null;
      geo.dispose();
      mat.dispose();
      renderer.dispose();
      // Give the graphics memory back now, not when the page next collects.
      renderer.forceContextLoss();
      cv.remove();
    };
  }, [size, kind]);

  useEffect(() => {
    wakeRef.current?.();
  }, [state, tint]);

  const noun = KINDS[kind].noun;
  const label =
    state === "connected"
      ? `${noun} drawn in points of light, held together.`
      : state === "searching"
        ? `${noun} drawn in points of light, drifting in and out while the connection is made.`
        : `${noun} drawn in points of light, drifted apart: not connected.`;

  return (
    <div
      ref={holder}
      role="img"
      aria-label={label}
      data-testid="particle-device"
      data-kind={kind}
      data-state={state}
      data-tint={tint.map((c) => c.toFixed(2)).join(",")}
      className={interactive ? "cursor-grab active:cursor-grabbing" : undefined}
      style={{
        width: size,
        height: size,
        // Drag sideways turns it; a vertical swipe still scrolls the page.
        touchAction: interactive ? "pan-y" : "auto",
        // Points that drift past the square fade out rather than being cut.
        WebkitMaskImage: "radial-gradient(closest-side, #000 72%, transparent 100%)",
        maskImage: "radial-gradient(closest-side, #000 72%, transparent 100%)",
      }}
    />
  );
}
