/**
 * Aircraft3D — Real GLB model viewer for Squawk King IA
 *
 * Models (from Flightradar24 open-source repo, used in production):
 *   piper_pa28.glb       — Piper PA-28 Cherokee
 *   cessna_citation.glb  — Cessna Citation II (business jet)
 *   atr42.glb            — ATR-42 turboprop (twin GA stand-in)
 *
 * Radial engine: procedurally built with Three.js geometry
 *
 * Features:
 *   • PBR lighting (ambient + directional + rim fill)
 *   • Auto-rotate with drag-to-orbit (basic pointer events)
 *   • Sky gradient shader background
 *   • Aircraft switcher tabs (Piper | Citation | ATR-42 | Radial Engine)
 *   • Loading spinner while GLB streams
 */

import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { resolveAtaCode, ataChapterByCode } from "@shared/ataChapters";

// Static asset imports — Vite bundles these correctly
import piperGlb       from "@assets/models/piper_pa28.glb";
import citationGlb    from "@assets/models/cessna_citation.glb";
import atr42Glb       from "@assets/models/atr42.glb";

// ── Aircraft catalogue ──────────────────────────────────────────────────────
export type AircraftType = "piper" | "citation" | "atr42" | "radial";

const AIRCRAFT: Record<AircraftType, { label: string; sub: string; glb: string | null; scale: number; yOffset: number }> = {
  piper:    { label: "Piper PA-28",      sub: "Cherokee",      glb: piperGlb,    scale: 0.012, yOffset: -0.3 },
  citation: { label: "Cessna Citation",  sub: "Citation II",   glb: citationGlb, scale: 0.010, yOffset: -0.2 },
  atr42:    { label: "ATR-42",           sub: "Turboprop",     glb: atr42Glb,    scale: 0.009, yOffset: -0.2 },
  radial:   { label: "Radial Engine",    sub: "9-Cylinder",    glb: null,        scale: 1.0,   yOffset: 0.0  },
};

// ── Props ───────────────────────────────────────────────────────────────────
interface Cessna3DProps {
  width?: string | number;
  height?: string | number;
  className?: string;
  defaultAircraft?: AircraftType;
  /** When set, locks the viewer to this model (hides switcher unless showSwitcher is true). */
  aircraftKey?: AircraftType;
  selectedSystem?: string | null;
  showSwitcher?: boolean;
}

// ── Build procedural radial engine ─────────────────────────────────────────
function buildRadialEngine(): THREE.Group {
  const group = new THREE.Group();
  const silver = new THREE.MeshStandardMaterial({ color: 0xb0b8c8, metalness: 0.85, roughness: 0.25 });
  const dark   = new THREE.MeshStandardMaterial({ color: 0x2a2e38, metalness: 0.6,  roughness: 0.4  });
  const brass  = new THREE.MeshStandardMaterial({ color: 0xc8932a, metalness: 0.9,  roughness: 0.2  });

  // Central crankcase
  const crankGeo  = new THREE.CylinderGeometry(0.55, 0.55, 0.45, 32);
  const crankMesh = new THREE.Mesh(crankGeo, dark);
  group.add(crankMesh);

  // Front prop hub
  const hubGeo  = new THREE.CylinderGeometry(0.18, 0.22, 0.22, 24);
  const hubMesh = new THREE.Mesh(hubGeo, silver);
  hubMesh.position.z = 0.33;
  hubMesh.rotation.x = Math.PI / 2;
  group.add(hubMesh);

  // Propeller blades (2-blade)
  for (let b = 0; b < 2; b++) {
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.bezierCurveTo(0.08, 0.3, 0.06, 0.7, 0.0, 1.1);
    bladeShape.bezierCurveTo(-0.06, 0.7, -0.08, 0.3, 0, 0);

    const extSettings = { depth: 0.025, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 };
    const bladeGeo  = new THREE.ExtrudeGeometry(bladeShape, extSettings);
    const bladeMesh = new THREE.Mesh(bladeGeo, silver);
    bladeMesh.rotation.z = (b / 2) * Math.PI * 2;
    bladeMesh.position.z = 0.44;
    bladeMesh.rotation.x = Math.PI / 2;
    group.add(bladeMesh);
  }

  // 9 cylinders arranged radially
  const CYL_COUNT = 9;
  const RADIUS    = 0.72;
  for (let i = 0; i < CYL_COUNT; i++) {
    const angle = (i / CYL_COUNT) * Math.PI * 2;
    const cx    = Math.sin(angle) * RADIUS;
    const cy    = Math.cos(angle) * RADIUS;

    // Cylinder barrel
    const barrelGeo  = new THREE.CylinderGeometry(0.11, 0.11, 0.52, 16);
    const barrelMesh = new THREE.Mesh(barrelGeo, silver);
    barrelMesh.position.set(cx, cy, 0);
    barrelMesh.rotation.z = -angle;
    barrelMesh.rotation.x = Math.PI / 2;
    group.add(barrelMesh);

    // Cooling fins (5 per cylinder)
    for (let f = 0; f < 5; f++) {
      const finGeo  = new THREE.CylinderGeometry(0.145, 0.145, 0.018, 16);
      const finMesh = new THREE.Mesh(finGeo, silver);
      const finOffset = -0.18 + f * 0.09;
      finMesh.position.set(cx, cy, 0);
      // offset along cylinder axis
      finMesh.position.x += Math.sin(angle) * finOffset;
      finMesh.position.y += Math.cos(angle) * finOffset;
      finMesh.rotation.z = -angle;
      finMesh.rotation.x = Math.PI / 2;
      group.add(finMesh);
    }

    // Pushrod tube
    const rodGeo  = new THREE.CylinderGeometry(0.018, 0.018, 0.38, 8);
    const rodMesh = new THREE.Mesh(rodGeo, brass);
    rodMesh.position.set(cx * 0.72, cy * 0.72, 0);
    rodMesh.rotation.z = -angle;
    rodMesh.rotation.x = Math.PI / 2;
    group.add(rodMesh);
  }

  // Rear reduction gear ring
  const ringGeo  = new THREE.TorusGeometry(0.62, 0.045, 12, 48);
  const ringMesh = new THREE.Mesh(ringGeo, brass);
  ringMesh.position.z = -0.25;
  group.add(ringMesh);

  return group;
}

// ── Main component ──────────────────────────────────────────────────────────
export default function Cessna3D({
  width       = "100%",
  height      = "100%",
  className,
  defaultAircraft = "piper",
  aircraftKey,
  selectedSystem,
  showSwitcher    = true,
}: Cessna3DProps) {
  const mountRef   = useRef<HTMLDivElement>(null);
  const sceneRef   = useRef<{ scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; modelGroup: THREE.Group; overlayGroup: THREE.Group; skyMat: THREE.ShaderMaterial } | null>(null);
  const animIdRef  = useRef<number>(0);
  const tRef       = useRef(0);
  const dragRef    = useRef({ active: false, lastX: 0, lastY: 0, rotY: 0, rotX: 0 });

  const [activeAircraft, setActiveAircraft] = useState<AircraftType>(aircraftKey ?? defaultAircraft);
  const [loading, setLoading]               = useState(true);
  const [loadError, setLoadError]           = useState<string | null>(null);

  // ── Init Three.js scene once ──────────────────────────────────────────────
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const w = mount.clientWidth  || 600;
    const h = mount.clientHeight || 380;

    const scene    = new THREE.Scene();
    const camera   = new THREE.PerspectiveCamera(40, w / h, 0.01, 500);
    camera.position.set(0, 0.5, 6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
    renderer.toneMapping       = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    mount.appendChild(renderer.domElement);

    // ── Sky background ──────────────────────────────────────────────────────
    const skyGeo = new THREE.PlaneGeometry(40, 24);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime:     { value: 0 },
        uTopColor: { value: new THREE.Color(0x1a4a8a) },
        uBotColor: { value: new THREE.Color(0x7ec8f0) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uTopColor;
        uniform vec3 uBotColor;
        varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){
          vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
        }
        void main(){
          vec3 sky = mix(uBotColor, uTopColor, pow(vUv.y, 0.7));
          vec2 cUv = vec2(vUv.x*4.0 - uTime*0.008, vUv.y*2.5);
          float c = noise(cUv*2.2)*0.55 + noise(cUv*4.8+1.1)*0.45;
          float cloud = smoothstep(0.50, 0.70, c) * smoothstep(0.25, 0.65, vUv.y);
          float haze  = smoothstep(0.30, 0.0, vUv.y)*0.3;
          vec3 col = mix(sky, vec3(1.0), cloud*0.9);
          col = mix(col, vec3(0.85,0.92,0.97), haze);
          gl_FragColor = vec4(col,1.0);
        }
      `,
      depthWrite: false,
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.position.z = -12;
    scene.add(skyMesh);

    // ── Lighting ────────────────────────────────────────────────────────────
    const ambient = new THREE.AmbientLight(0xd0e8ff, 0.7);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xfff5e0, 2.2);
    sun.position.set(5, 8, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far  = 50;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0x8ab4e8, 0.6);
    fill.position.set(-4, -2, 3);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xffeedd, 0.4);
    rim.position.set(0, 2, -5);
    scene.add(rim);

    // ── Model group ─────────────────────────────────────────────────────────
    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    const overlayGroup = new THREE.Group();
    scene.add(overlayGroup);

    sceneRef.current = { scene, camera, renderer, modelGroup, overlayGroup, skyMat };

    // ── Animate ─────────────────────────────────────────────────────────────
    const animate = () => {
      animIdRef.current = requestAnimationFrame(animate);
      tRef.current += 0.008;
      const t = tRef.current;

      (skyMat.uniforms as any).uTime.value = t * 60;

      if (!dragRef.current.active) {
        dragRef.current.rotY += 0.004;
      }
      modelGroup.rotation.y = dragRef.current.rotY;
      modelGroup.rotation.x = dragRef.current.rotX;

      // Gentle float
      modelGroup.position.y = Math.sin(t * 0.7) * 0.08;

      renderer.render(scene, camera);
    };
    animate();

    // ── Resize ──────────────────────────────────────────────────────────────
    const ro = new ResizeObserver(() => {
      if (!mount) return;
      const nw = mount.clientWidth;
      const nh = mount.clientHeight;
      if (!nw || !nh) return;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(mount);

    // ── Drag to orbit ────────────────────────────────────────────────────────
    const onPointerDown = (e: PointerEvent) => {
      dragRef.current.active = true;
      dragRef.current.lastX  = e.clientX;
      dragRef.current.lastY  = e.clientY;
      mount.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.rotY += dx * 0.008;
      dragRef.current.rotX  = Math.max(-0.6, Math.min(0.6, dragRef.current.rotX + dy * 0.005));
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    };
    const onPointerUp = () => { dragRef.current.active = false; };

    mount.addEventListener("pointerdown", onPointerDown);
    mount.addEventListener("pointermove", onPointerMove);
    mount.addEventListener("pointerup",   onPointerUp);
    mount.style.touchAction = "none";

    return () => {
      cancelAnimationFrame(animIdRef.current);
      ro.disconnect();
      mount.removeEventListener("pointerdown", onPointerDown);
      mount.removeEventListener("pointermove", onPointerMove);
      mount.removeEventListener("pointerup",   onPointerUp);
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      sceneRef.current = null;
    };
  }, []);

  // ── Load model when activeAircraft changes ───────────────────────────────
  const loadModel = useCallback((type: AircraftType) => {
    const ctx = sceneRef.current;
    if (!ctx) return;

    const { modelGroup } = ctx;

    // Clear previous model
    while (modelGroup.children.length > 0) {
      const child = modelGroup.children[0];
      modelGroup.remove(child);
      if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
    }
    modelGroup.rotation.set(0, 0, 0);
    dragRef.current.rotY = 0;
    dragRef.current.rotX = 0;

    const cfg = AIRCRAFT[type];
    setLoading(true);
    setLoadError(null);

    if (type === "radial") {
      // Procedural radial engine — no file to load
      const engine = buildRadialEngine();
      engine.scale.setScalar(cfg.scale);
      engine.position.y = cfg.yOffset;
      modelGroup.add(engine);
      setLoading(false);
      return;
    }

    // Load GLB via GLTFLoader
    const loader = new GLTFLoader();
    loader.load(
      cfg.glb!,
      (gltf) => {
        const model = gltf.scene;

        // Auto-scale to fit view
        const box    = new THREE.Box3().setFromObject(model);
        const size   = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale  = (3.5 / maxDim);
        model.scale.setScalar(scale);

        // Center the model
        const center = box.getCenter(new THREE.Vector3());
        model.position.sub(center.multiplyScalar(scale));
        model.position.y += cfg.yOffset;

        // Enable shadows + improve materials
        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.castShadow    = true;
            mesh.receiveShadow = true;
            // Boost metalness/roughness for realism
            const mat = mesh.material as THREE.MeshStandardMaterial;
            if (mat && mat.isMeshStandardMaterial) {
              mat.envMapIntensity = 1.2;
              mat.needsUpdate     = true;
            }
          }
        });

        modelGroup.add(model);
        setLoading(false);
      },
      undefined,
      (err) => {
        console.error("GLTFLoader error:", err);
        setLoadError("Could not load model");
        setLoading(false);
      }
    );
  }, []);

  // Sync external aircraft selection
  useEffect(() => {
    if (aircraftKey && aircraftKey !== activeAircraft) setActiveAircraft(aircraftKey);
  }, [aircraftKey, activeAircraft]);

  // Load on mount + on aircraft switch
  useEffect(() => {
    // Small delay so scene is initialised
    const t = setTimeout(() => loadModel(activeAircraft), 80);
    return () => clearTimeout(t);
  }, [activeAircraft, loadModel]);

  // System highlight overlays
  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    const { overlayGroup } = ctx;
    while (overlayGroup.children.length > 0) overlayGroup.remove(overlayGroup.children[0]);
    if (!selectedSystem || selectedSystem === "All Systems") return;

    const ata = resolveAtaCode(selectedSystem);
    const color = (ata && ataChapterByCode(ata)?.color) || 0x00a8ff;
    const addOverlay = (geo: THREE.BufferGeometry, pos: [number, number, number], scale = 1) => {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos[0] * scale, pos[1] * scale, pos[2] * scale);
      overlayGroup.add(mesh);
    };

    const s = activeAircraft === "radial" ? 0.35 : 1;
    // ATA 28 Fuel | legacy "Fuel System"
    if (ata === "28") {
      addOverlay(new THREE.BoxGeometry(0.6, 0.15, 1.2), [1.2, -0.1, 0], s);
      addOverlay(new THREE.BoxGeometry(0.6, 0.15, 1.2), [-1.2, -0.1, 0], s);
      addOverlay(new THREE.SphereGeometry(0.15, 8, 8), [0, 0.4, 0.2], s);
    // ATA 74 Ignition | ATA 71 Power Plant
    } else if (ata === "74" || ata === "71") {
      addOverlay(new THREE.BoxGeometry(0.5, 0.5, 0.5), [0, 0.2, 0.3], s);
      addOverlay(new THREE.SphereGeometry(0.1, 8, 8), [0.2, 0.35, 0.25], s);
      addOverlay(new THREE.SphereGeometry(0.1, 8, 8), [-0.2, 0.35, 0.25], s);
    // ATA 24 Electrical Power
    } else if (ata === "24") {
      addOverlay(new THREE.BoxGeometry(0.25, 0.2, 0.2), [0.15, 0.1, -0.15], s);
      addOverlay(new THREE.SphereGeometry(0.1, 8, 8), [1.8, 0, 0], s);
      addOverlay(new THREE.SphereGeometry(0.1, 8, 8), [-1.8, 0, 0], s);
    // ATA 32 Landing Gear
    } else if (ata === "32") {
      addOverlay(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), [0.5, -0.35, -0.3], s);
      addOverlay(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), [-0.5, -0.35, -0.3], s);
    // ATA 61 Propellers
    } else if (ata === "61") {
      addOverlay(new THREE.ConeGeometry(0.2, 0.4, 16), [0, 0.55, 0.35], s);
    // ATA 27 Flight Controls
    } else if (ata === "27") {
      addOverlay(new THREE.BoxGeometry(0.8, 0.05, 0.15), [1.0, 0, 0.2], s);
      addOverlay(new THREE.BoxGeometry(0.8, 0.05, 0.15), [-1.0, 0, 0.2], s);
    // ATA 34 Navigation (pitot-static) | ATA 37 Vacuum
    } else if (ata === "34" || ata === "37") {
      addOverlay(new THREE.SphereGeometry(0.12, 8, 8), [0.3, 0.45, 0.1], s);
      addOverlay(new THREE.BoxGeometry(0.2, 0.12, 0.15), [0, 0.35, -0.1], s);
    }
  }, [selectedSystem, activeAircraft]);

  const cfg = AIRCRAFT[activeAircraft];
  const showTabs = showSwitcher && !aircraftKey;

  return (
    <div style={{ width, height, position: "relative", overflow: "hidden", background: "#0d1a2e" }} className={className}>
      {/* Three.js canvas mount */}
      <div ref={mountRef} style={{ width: "100%", height: "100%" }} />

      {/* Loading spinner */}
      {loading && (
        <div style={{
          position: "absolute", inset: 0,
          display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center",
          background: "rgba(10,18,36,0.72)", zIndex: 10,
          gap: 12,
        }}>
          <div style={{
            width: 42, height: 42, borderRadius: "50%",
            border: "3px solid rgba(240,180,41,0.2)",
            borderTop: "3px solid #f0b429",
            animation: "spin 0.8s linear infinite",
          }} />
          <span style={{ color: "#f0b429", fontSize: 13, fontFamily: "monospace", letterSpacing: 1 }}>
            LOADING MODEL…
          </span>
        </div>
      )}

      {/* Error state */}
      {loadError && !loading && (
        <div style={{
          position: "absolute", inset: 0, display: "flex",
          alignItems: "center", justifyContent: "center",
          background: "rgba(10,18,36,0.85)", zIndex: 10,
        }}>
          <span style={{ color: "#ef4444", fontSize: 13, fontFamily: "monospace" }}>{loadError}</span>
        </div>
      )}

      {/* Aircraft name badge */}
      {!loading && (
        <div style={{
          position: "absolute", bottom: showTabs ? 58 : 12, left: 14,
          background: "rgba(0,8,16,0.7)", border: "1px solid rgba(240,180,41,0.35)",
          borderRadius: 6, padding: "4px 10px",
          fontFamily: "monospace", fontSize: 12, color: "#f0b429",
          backdropFilter: "blur(6px)", letterSpacing: 0.5,
          pointerEvents: "none",
        }}>
          {cfg.label} <span style={{ color: "#68a0c0", marginLeft: 6 }}>{cfg.sub}</span>
        </div>
      )}

      {/* Drag hint */}
      {!loading && (
        <div style={{
          position: "absolute", top: 10, right: 12,
          fontSize: 10, color: "rgba(255,255,255,0.35)",
          fontFamily: "monospace", letterSpacing: 0.5,
          pointerEvents: "none",
        }}>
          DRAG TO ROTATE
        </div>
      )}

      {/* Aircraft switcher tabs */}
      {showTabs && (
        <div style={{
          position: "absolute", bottom: 0, left: 0, right: 0,
          display: "flex", gap: 2, padding: "0 6px 6px",
          background: "rgba(0,8,16,0.8)", borderTop: "1px solid rgba(240,180,41,0.15)",
        }}>
          {(Object.keys(AIRCRAFT) as AircraftType[]).map((key) => (
            <button
              key={key}
              onClick={() => setActiveAircraft(key)}
              style={{
                flex: 1,
                padding: "6px 4px",
                background: activeAircraft === key
                  ? "rgba(240,180,41,0.18)"
                  : "rgba(255,255,255,0.04)",
                border: activeAircraft === key
                  ? "1px solid rgba(240,180,41,0.6)"
                  : "1px solid rgba(255,255,255,0.08)",
                borderRadius: 5,
                color: activeAircraft === key ? "#f0b429" : "#6b7a90",
                fontSize: 10,
                fontFamily: "monospace",
                cursor: "pointer",
                letterSpacing: 0.4,
                transition: "all 0.15s ease",
              }}
            >
              {AIRCRAFT[key].label}
            </button>
          ))}
        </div>
      )}

      {/* Spin keyframe */}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
