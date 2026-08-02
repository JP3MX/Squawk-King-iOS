/**
 * Jet3D — Animated Three.js commercial jet that banks and climbs in real time.
 * Drop into any panel with a fixed pixel or percentage size container.
 */

import { useEffect, useRef } from "react";
import * as THREE from "three";

interface Jet3DProps {
  width?: string | number;
  height?: string | number;
  className?: string;
}

function buildJet(scene: THREE.Scene) {
  const bodyMat  = new THREE.MeshStandardMaterial({ color: 0x111822, metalness: 0.75, roughness: 0.35 });
  const goldMat  = new THREE.MeshStandardMaterial({ color: 0xf0b429, metalness: 0.9,  roughness: 0.2  });
  const redMat   = new THREE.MeshStandardMaterial({ color: 0xaa1010, metalness: 0.7,  roughness: 0.4  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x8bbcd8, metalness: 0.15, roughness: 0.05, transparent: true, opacity: 0.65 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe0e8f0, metalness: 0.5,  roughness: 0.5  });

  const jet = new THREE.Group();

  // ── Fuselage — long elliptical body ──
  const fuseGeo = new THREE.CapsuleGeometry(0.13, 2.6, 8, 16);
  const fuse = new THREE.Mesh(fuseGeo, whiteMat);
  fuse.rotation.z = Math.PI / 2;
  jet.add(fuse);

  // ── Nose — pointy cone ──
  const noseGeo = new THREE.ConeGeometry(0.13, 0.7, 14);
  const nose = new THREE.Mesh(noseGeo, redMat);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(1.65, 0, 0);
  jet.add(nose);

  // ── Cockpit glass ──
  const cockpitGeo = new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const cockpit = new THREE.Mesh(cockpitGeo, glassMat);
  cockpit.rotation.z = -Math.PI / 2;
  cockpit.position.set(0.95, 0.1, 0);
  jet.add(cockpit);

  // ── Main wings — swept, wide ──
  // Using a flat trapezoid shape extruded thin
  const makeWing = (side: 1 | -1) => {
    const shape = new THREE.Shape();
    shape.moveTo(0,       0);
    shape.lineTo(-0.35,   side * 1.4);
    shape.lineTo(-0.65,   side * 1.4);
    shape.lineTo(-0.12,   0);
    shape.lineTo(0,       0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.028, bevelEnabled: false });
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, bodyMat);
    mesh.rotation.x = side === 1 ? Math.PI / 2 : -Math.PI / 2;
    mesh.position.set(-0.1, 0, side === 1 ? -0.015 : 0.015);
    return mesh;
  };
  jet.add(makeWing(1));
  jet.add(makeWing(-1));

  // ── Gold leading edge stripe on wings ──
  const makeStripe = (side: 1 | -1) => {
    const geo = new THREE.BoxGeometry(0.72, 0.018, 0.025);
    const m = new THREE.Mesh(geo, goldMat);
    m.rotation.z = side === 1 ? -0.95 : 0.95;
    m.position.set(-0.38, 0, side * 0.72);
    return m;
  };
  jet.add(makeStripe(1));
  jet.add(makeStripe(-1));

  // ── Winglets at wing tips ──
  const makeWinglet = (side: 1 | -1) => {
    const geo = new THREE.BoxGeometry(0.18, 0.22, 0.025);
    const m = new THREE.Mesh(geo, redMat);
    m.rotation.z = 0.22 * side;
    m.position.set(-0.5, 0.08 * side, side * 1.38);
    return m;
  };
  jet.add(makeWinglet(1));
  jet.add(makeWinglet(-1));

  // ── Engines (2, underwing) ──
  const makeEngine = (side: 1 | -1) => {
    const g = new THREE.Group();
    // Nacelle
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.65, 14), bodyMat);
    nac.rotation.z = Math.PI / 2;
    g.add(nac);
    // Inlet ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 20), goldMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = 0.33;
    g.add(ring);
    // Exhaust glow
    const glowMat2 = new THREE.MeshBasicMaterial({ color: 0xff6020, transparent: true, opacity: 0.9 });
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.075, 14), glowMat2);
    glow.rotation.y = -Math.PI / 2;
    glow.position.x = -0.34;
    g.add(glow);
    g.position.set(-0.18, -0.16, side * 0.55);
    return { group: g, glowMat: glowMat2 };
  };
  const engR = makeEngine(1);
  const engL = makeEngine(-1);
  jet.add(engR.group);
  jet.add(engL.group);

  // ── Tail vertical stabilizer ──
  const tvGeo = new THREE.BoxGeometry(0.05, 0.52, 0.62);
  const tv = new THREE.Mesh(tvGeo, bodyMat);
  tv.position.set(-1.15, 0.24, 0);
  jet.add(tv);

  // ── Horizontal stabilizers ──
  const makeHTail = (side: 1 | -1) => {
    const geo = new THREE.BoxGeometry(0.04, 0.06, 0.55);
    const m = new THREE.Mesh(geo, bodyMat);
    m.position.set(-1.12, 0, side * 0.3);
    return m;
  };
  jet.add(makeHTail(1));
  jet.add(makeHTail(-1));

  // ── Gold fuselage stripe ──
  const stripeGeo = new THREE.CylinderGeometry(0.133, 0.133, 2.2, 16, 1, true, 0.1, 0.15);
  const stripe = new THREE.Mesh(stripeGeo, goldMat);
  stripe.rotation.z = Math.PI / 2;
  stripe.position.set(0.1, 0.09, 0);
  jet.add(stripe);

  // Tail gold accent
  const tailGoldGeo = new THREE.BoxGeometry(0.06, 0.53, 0.03);
  const tailGold = new THREE.Mesh(tailGoldGeo, goldMat);
  tailGold.position.set(-1.15, 0.24, 0.3);
  jet.add(tailGold);

  jet.scale.setScalar(1.05);
  scene.add(jet);

  return { jet, glowMats: [engR.glowMat, engL.glowMat] };
}

export default function Jet3D({ width = "100%", height = "100%", className }: Jet3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const w = mount.clientWidth  || 600;
    const h = mount.clientHeight || 400;

    const scene    = new THREE.Scene();
    const camera   = new THREE.PerspectiveCamera(38, w / h, 0.1, 100);
    camera.position.set(4.2, 1.6, 3.8);
    camera.lookAt(0, 0.1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    mount.appendChild(renderer.domElement);

    // ── Lighting ──
    const key = new THREE.DirectionalLight(0xfff8e8, 3.0);
    key.position.set(6, 5, 4);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x6080c0, 0.9);
    fill.position.set(-5, 1, -3);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xf0b429, 1.4);
    rim.position.set(-3, 3, 5);
    scene.add(rim);

    const bottom = new THREE.DirectionalLight(0x203050, 0.5);
    bottom.position.set(0, -4, 0);
    scene.add(bottom);

    scene.add(new THREE.AmbientLight(0x0a1828, 1.6));

    const { jet, glowMats } = buildJet(scene);

    let t = 0;
    let glowT = 0;
    let animId: number;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      t     += 0.007;
      glowT += 0.06;

      // Slow continuous yaw rotation
      jet.rotation.y = t * 0.35;
      // Gentle bank + pitch
      jet.rotation.z = Math.sin(t * 0.6)  * 0.18;
      jet.rotation.x = Math.sin(t * 0.42) * 0.09;
      // Altitude drift
      jet.position.y = Math.sin(t * 0.55) * 0.10;

      // Engine glow pulse
      const gAlpha = 0.65 + Math.sin(glowT) * 0.3;
      glowMats.forEach(m => { m.opacity = gAlpha; });

      // Camera gentle drift
      camera.position.x = 4.0 + Math.sin(t * 0.1) * 0.3;
      camera.position.y = 1.5 + Math.cos(t * 0.08) * 0.2;
      camera.lookAt(0, 0.1, 0);

      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      const nw = mount.clientWidth;
      const nh = mount.clientHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(mount);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className={className}
      style={{ width, height, display: "block", overflow: "hidden" }}
    />
  );
}
