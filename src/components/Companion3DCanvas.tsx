import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Companion3DId, CompanionReaction } from '../types/softhour';
import { SleepCompanionArt } from './SleepCompanionArt';
import { buildCompanionCharacter, disposeObjectTree } from './companion3d/buildCharacter';

interface Companion3DCanvasProps {
  companion: Companion3DId;
  reaction: CompanionReaction;
  className?: string;
  sizeLabel?: string;
}

const REACTION_LIGHTS: Record<
  CompanionReaction,
  { keyHex: number; keyInt: number; rimHex: number; rimInt: number; bgHex: number; bgAlpha: number }
> = {
  idle: { keyHex: 0xfff5e4, keyInt: 2.3, rimHex: 0x818cf8, rimInt: 1.0, bgHex: 0x000000, bgAlpha: 0 },
  thirsty: { keyHex: 0xdbeafe, keyInt: 1.85, rimHex: 0x38bdf8, rimInt: 1.15, bgHex: 0x000000, bgAlpha: 0 },
  happy: { keyHex: 0xfff2cf, keyInt: 2.65, rimHex: 0x38bdf8, rimInt: 1.45, bgHex: 0x000000, bgAlpha: 0 },
  celebrate: { keyHex: 0xffe49e, keyInt: 2.85, rimHex: 0x22c55e, rimInt: 1.55, bgHex: 0x000000, bgAlpha: 0 },
  sleepy: { keyHex: 0xc7d2fe, keyInt: 1.45, rimHex: 0x6366f1, rimInt: 1.35, bgHex: 0x000000, bgAlpha: 0 },
  disappointed: { keyHex: 0xcbd5e1, keyInt: 1.4, rimHex: 0x94a3b8, rimInt: 0.9, bgHex: 0x000000, bgAlpha: 0 },
  alert: { keyHex: 0xfff0d4, keyInt: 2.5, rimHex: 0xf59e0b, rimInt: 1.3, bgHex: 0x000000, bgAlpha: 0 },
};

const _colorTmp = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 58);
    g.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
    g.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Companion3DCanvas: React.FC<Companion3DCanvasProps> = ({
  companion,
  reaction,
  className = 'w-full h-full',
  sizeLabel = '3D companion',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const companionRef = useRef<Companion3DId>(companion);
  const reactionRef = useRef<CompanionReaction>(reaction);
  const pointerRef = useRef({ x: 0, y: 0 });
  const swapRef = useRef<((nextId: Companion3DId) => void) | null>(null);
  const [fallback2D, setFallback2D] = useState(false);

  reactionRef.current = reaction;

  useEffect(() => {
    companionRef.current = companion;
    swapRef.current?.(companion);
  }, [companion]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback2D(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('aria-label', sizeLabel);
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 1.05, 3.35);
    camera.lookAt(0, 0.68, 0);

    // 3-point warm/cool studio rig
    const hemi = new THREE.HemisphereLight(0xeef2ff, 0x334155, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.3);
    keyLight.position.set(2.4, 3.6, 2.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x818cf8, 1.0);
    rimLight.position.set(-2.2, 2.4, -2.4);
    scene.add(rimLight);

    // Soft radial contact shadow plane
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.45),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.01;
    scene.add(shadowPlane);

    let rig = buildCompanionCharacter(companionRef.current);
    scene.add(rig.root);

    swapRef.current = (nextId: Companion3DId) => {
      scene.remove(rig.root);
      disposeObjectTree(rig.root);
      rig = buildCompanionCharacter(nextId);
      scene.add(rig.root);
    };

    const resize = () => {
      const w = Math.max(40, container.clientWidth);
      const h = Math.max(40, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    resizeObserver?.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallback2D(true);
    };
    const onContextRestored = () => setFallback2D(false);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };
    const onPointerLeave = () => {
      pointerRef.current.x = 0;
      pointerRef.current.y = 0;
    };
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerleave', onPointerLeave);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (!prefersReducedMotion) {
        elapsed += dt;
      }

      const r = reactionRef.current;
      const lightCfg = REACTION_LIGHTS[r] || REACTION_LIGHTS.idle;
      _colorTmp.setHex(lightCfg.keyHex);
      keyLight.color.lerp(_colorTmp, Math.min(1, dt * 4));
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, lightCfg.keyInt, 4, dt);

      _colorTmp.setHex(lightCfg.rimHex);
      rimLight.color.lerp(_colorTmp, Math.min(1, dt * 4));
      rimLight.intensity = THREE.MathUtils.damp(rimLight.intensity, lightCfg.rimInt, 4, dt);

      const ptrX = pointerRef.current.x;
      const ptrY = pointerRef.current.y;

      // Reaction target kinematics
      let targetActorY = 0;
      let targetActorRotY = ptrX * 0.28;
      let targetBodyRotX = 0;
      let targetHeadRotX = ptrY * 0.14;
      let targetHeadRotZ = 0;
      let targetLeftArmZ = 0.2;
      let targetRightArmZ = -0.2;
      let targetEarZ = 0;
      let targetEyeScaleY = 1;
      let targetRingOpacity = 0;
      let targetRingScale = 1;
      let targetDropOpacity = 0;
      let targetSleepZOpacity = 0;

      // Subtle periodic blink on awake states
      const blinkWave = prefersReducedMotion ? 1 : Math.sin(elapsed * 0.9);
      const isBlinking = blinkWave > 0.985 && r !== 'sleepy' && r !== 'celebrate';

      switch (r) {
        case 'thirsty':
          targetBodyRotX = 0.16;
          targetHeadRotX = 0.18 + Math.sin(elapsed * 1.4) * 0.04;
          targetHeadRotZ = Math.sin(elapsed * 1.1) * 0.08;
          targetLeftArmZ = 0.08;
          targetRightArmZ = -0.08;
          targetEarZ = 0.26;
          targetEyeScaleY = 0.62;
          targetActorY = -0.03 + Math.sin(elapsed * 1.4) * 0.015;
          break;
        case 'happy':
          targetActorY = Math.abs(Math.sin(elapsed * 5.2)) * 0.14;
          targetActorRotY = Math.sin(elapsed * 2.4) * 0.2 + ptrX * 0.22;
          targetHeadRotZ = Math.sin(elapsed * 3.8) * 0.1;
          targetLeftArmZ = 1.95 + Math.sin(elapsed * 8) * 0.22;
          targetRightArmZ = -1.95 - Math.sin(elapsed * 8) * 0.22;
          targetEarZ = -0.14;
          targetEyeScaleY = 1.08;
          targetRingOpacity = 0.42 * (1 - ((elapsed * 0.9) % 1));
          targetRingScale = 0.85 + ((elapsed * 0.9) % 1) * 1.2;
          targetDropOpacity = 0.9;
          break;
        case 'celebrate':
          targetActorY = Math.abs(Math.sin(elapsed * 6.5)) * 0.2;
          targetActorRotY = elapsed * 1.8;
          targetLeftArmZ = 2.35 + Math.sin(elapsed * 10) * 0.25;
          targetRightArmZ = -2.35 - Math.sin(elapsed * 10) * 0.25;
          targetEarZ = -0.18;
          targetRingOpacity = 0.65 * (1 - ((elapsed * 1.2) % 1));
          targetRingScale = 0.8 + ((elapsed * 1.2) % 1) * 1.4;
          targetDropOpacity = 1;
          break;
        case 'sleepy':
          targetActorY = Math.sin(elapsed * 0.95) * 0.02;
          targetBodyRotX = 0.06;
          targetHeadRotX = 0.22 + Math.sin(elapsed * 0.95) * 0.08;
          targetHeadRotZ = 0.12 + Math.sin(elapsed * 0.65) * 0.05;
          targetEarZ = 0.2;
          targetEyeScaleY = 0.18;
          targetSleepZOpacity = 0.85;
          break;
        case 'disappointed':
          targetBodyRotX = 0.22;
          targetHeadRotX = 0.24;
          targetHeadRotZ = -0.16;
          targetEarZ = 0.36;
          targetEyeScaleY = 0.45;
          targetActorY = -0.04;
          break;
        case 'alert':
          targetActorY = Math.sin(elapsed * 3.1) * 0.05;
          targetRightArmZ = -2.1 + Math.sin(elapsed * 6.2) * 0.35;
          targetHeadRotZ = -0.08 + Math.sin(elapsed * 2.2) * 0.06;
          targetEarZ = -0.12;
          break;
        case 'idle':
        default:
          targetActorY = Math.sin(elapsed * 1.8) * 0.025;
          targetHeadRotZ = Math.sin(elapsed * 1.0) * 0.04;
          targetLeftArmZ = 0.22 + Math.sin(elapsed * 1.8) * 0.05;
          targetRightArmZ = -0.22 - Math.sin(elapsed * 1.8) * 0.05;
          break;
      }

      if (isBlinking) targetEyeScaleY = 0.12;

      const dampK = prefersReducedMotion ? 18 : 7.5;
      rig.actor.position.y = THREE.MathUtils.damp(rig.actor.position.y, targetActorY, dampK, dt);
      rig.actor.rotation.y = THREE.MathUtils.damp(rig.actor.rotation.y, targetActorRotY, 6, dt);
      rig.body.rotation.x = THREE.MathUtils.damp(rig.body.rotation.x, targetBodyRotX, dampK, dt);
      rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, targetHeadRotX, dampK, dt);
      rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, targetHeadRotZ, dampK, dt);
      rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, targetLeftArmZ, dampK, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targetRightArmZ, dampK, dt);
      rig.leftEye.scale.y = THREE.MathUtils.damp(rig.leftEye.scale.y, targetEyeScaleY, 14, dt);
      rig.rightEye.scale.y = THREE.MathUtils.damp(rig.rightEye.scale.y, targetEyeScaleY, 14, dt);

      if (rig.leftEar) {
        rig.leftEar.rotation.z = THREE.MathUtils.damp(rig.leftEar.rotation.z, 0.3 + targetEarZ, dampK, dt);
      }
      if (rig.rightEar) {
        rig.rightEar.rotation.z = THREE.MathUtils.damp(rig.rightEar.rotation.z, -0.3 - targetEarZ, dampK, dt);
      }
      if (rig.tail) {
        const wagSpeed = r === 'happy' || r === 'celebrate' ? 8 : r === 'thirsty' ? 1.2 : 2.6;
        const wagAmp = r === 'happy' || r === 'celebrate' ? 0.38 : 0.14;
        rig.tail.rotation.y = Math.sin(elapsed * wagSpeed) * wagAmp;
      }
      if (rig.antenna) {
        rig.antenna.rotation.z = Math.sin(elapsed * (r === 'alert' ? 9 : 2.4)) * 0.14;
      }

      // Ground shadow shrinks slightly when bouncing upward
      const shadowScale = THREE.MathUtils.clamp(1 - rig.actor.position.y * 1.4, 0.68, 1.05);
      shadowPlane.scale.set(shadowScale, shadowScale, 1);

      // Hydration ring & floating droplet effects
      const ringMat = rig.waterRing.material as THREE.MeshStandardMaterial;
      ringMat.opacity = THREE.MathUtils.damp(ringMat.opacity, targetRingOpacity, 8, dt);
      rig.waterRing.scale.setScalar(
        THREE.MathUtils.damp(rig.waterRing.scale.x, targetRingScale, 8, dt)
      );

      rig.dropletGroup.rotation.y = elapsed * 1.8;
      rig.dropletGroup.children.forEach((child, idx) => {
        if (child instanceof THREE.Mesh) {
          const mat = child.material as THREE.MeshPhysicalMaterial;
          mat.opacity = THREE.MathUtils.damp(mat.opacity, targetDropOpacity, 6, dt);
        }
        child.position.y = 0.8 + (idx % 2) * 0.25 + Math.sin(elapsed * 3.5 + idx) * 0.08;
      });

      rig.sleepZGroup.children.forEach((child, idx) => {
        if (child instanceof THREE.Mesh) {
          const mat = child.material as THREE.MeshStandardMaterial;
          mat.opacity = THREE.MathUtils.damp(mat.opacity, targetSleepZOpacity, 5, dt);
        }
        const phase = (elapsed * 0.45 + idx * 0.33) % 1;
        child.position.y = 1.32 + phase * 0.55;
        child.position.x = 0.3 + Math.sin(phase * Math.PI * 2) * 0.08 + idx * 0.06;
        child.scale.setScalar(0.65 + phase * 0.55);
      });

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      swapRef.current = null;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver?.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      disposeObjectTree(rig.root);
      shadowPlane.geometry.dispose();
      (shadowPlane.material as THREE.Material).dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, [sizeLabel]);

  if (fallback2D) {
    const fallbackHours =
      reaction === 'sleepy' || reaction === 'disappointed' ? 3 : reaction === 'thirsty' ? 5.5 : 8.5;
    return (
      <div className={`grid place-items-center ${className}`}>
        <SleepCompanionArt companion={companion} hours={fallbackHours} size={86} />
      </div>
    );
  }

  return <div ref={mountRef} className={className} />;
};
