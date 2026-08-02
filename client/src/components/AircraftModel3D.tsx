import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

interface AircraftModel3DProps {
  aircraftType?: string;
  selectedSystem?: string | null;
  compact?: boolean;
}

export function AircraftModel3D({ aircraftType = "cessna172", selectedSystem, compact = false }: AircraftModel3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer>();
  const sceneRef = useRef<THREE.Scene>();
  const overlayGroupRef = useRef<THREE.Group>();
  const aircraftGroupRef = useRef<THREE.Group>();
  const frameRef = useRef<number>();

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    // Scene setup
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x050810);
    scene.fog = new THREE.FogExp2(0x050810, 0.05);

    // Camera
    const w = mount.clientWidth || 400;
    const h = mount.clientHeight || (compact ? 180 : 340);
    const camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 1000);
    camera.position.set(4, -8, 4);
    camera.lookAt(0, 0, 0);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lights
    const ambient = new THREE.AmbientLight(0x304060, 0.4);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.position.set(5, 10, 5);
    sun.castShadow = true;
    scene.add(sun);
    const rimLight = new THREE.PointLight(0x00a8ff, 0.8, 30);
    rimLight.position.set(-3, -4, 2);
    scene.add(rimLight);
    const fillLight = new THREE.PointLight(0x203050, 0.3, 20);
    fillLight.position.set(3, 2, -2);
    scene.add(fillLight);

    // Materials
    const fuselageMat = new THREE.MeshPhysicalMaterial({ color: 0x1a2848, roughness: 0.35, metalness: 0.15, envMapIntensity: 0.8 });
    const wingMat = new THREE.MeshPhysicalMaterial({ color: 0x162038, roughness: 0.4, metalness: 0.1 });
    const cowlingMat = new THREE.MeshPhysicalMaterial({ color: 0x0d1a35, roughness: 0.2, metalness: 0.3 });
    const windowMat = new THREE.MeshPhysicalMaterial({ color: 0x1a3a6e, transparent: true, opacity: 0.6, roughness: 0.05, metalness: 0.1 });
    const propMat = new THREE.MeshPhysicalMaterial({ color: 0x0a1525, roughness: 0.3, metalness: 0.4 });
    const gearMat = new THREE.MeshPhysicalMaterial({ color: 0x0d1520, roughness: 0.5, metalness: 0.3 });

    const aircraftGroup = new THREE.Group();
    aircraftGroupRef.current = aircraftGroup;
    scene.add(aircraftGroup);

    // ─── FUSELAGE using LatheGeometry ───
    const fuselagePoints = [
      new THREE.Vector2(0.01, 3.2),
      new THREE.Vector2(0.28, 2.8),
      new THREE.Vector2(0.48, 2.2),
      new THREE.Vector2(0.52, 1.6),
      new THREE.Vector2(0.50, 1.0),
      new THREE.Vector2(0.55, 0.3),
      new THREE.Vector2(0.52, -0.5),
      new THREE.Vector2(0.42, -1.2),
      new THREE.Vector2(0.28, -2.2),
      new THREE.Vector2(0.14, -3.0),
      new THREE.Vector2(0.06, -3.5),
    ];
    const fuselageGeo = new THREE.LatheGeometry(fuselagePoints, 24);
    fuselageGeo.rotateX(Math.PI / 2);
    const fuselage = new THREE.Mesh(fuselageGeo, fuselageMat);
    fuselage.castShadow = true;
    aircraftGroup.add(fuselage);

    // ─── WINGS using ExtrudeGeometry ───
    const airfoilShape = new THREE.Shape();
    airfoilShape.moveTo(0, 0);
    airfoilShape.bezierCurveTo(0.3, 0.12, 0.5, 0.09, 1.0, 0);
    airfoilShape.bezierCurveTo(0.7, -0.03, 0.3, -0.04, 0, 0);

    const rightWingGeo = new THREE.ExtrudeGeometry(airfoilShape, { steps: 4, depth: 5.5, bevelEnabled: false });
    rightWingGeo.scale(1.4, 1.0, 1.0);
    const rightWing = new THREE.Mesh(rightWingGeo, wingMat);
    rightWing.position.set(0.5, 0.1, -0.1);
    rightWing.rotation.set(0, 0, THREE.MathUtils.degToRad(4));
    rightWing.castShadow = true;
    aircraftGroup.add(rightWing);

    const leftWing = new THREE.Mesh(rightWingGeo.clone(), wingMat);
    leftWing.position.set(-0.5, 0.1, -0.1);
    leftWing.rotation.set(0, 0, THREE.MathUtils.degToRad(-4));
    leftWing.scale.set(-1, 1, 1);
    leftWing.castShadow = true;
    aircraftGroup.add(leftWing);

    // ─── ENGINE COWLING ───
    const cowlingGeo = new THREE.CylinderGeometry(0.54, 0.50, 0.9, 20);
    const cowling = new THREE.Mesh(cowlingGeo, cowlingMat);
    cowling.rotation.x = Math.PI / 2;
    cowling.position.set(0, 2.1, 0);
    cowling.castShadow = true;
    aircraftGroup.add(cowling);

    // Spinner
    const spinnerGeo = new THREE.ConeGeometry(0.22, 0.5, 16);
    const spinner = new THREE.Mesh(spinnerGeo, propMat);
    spinner.rotation.x = Math.PI / 2;
    spinner.position.set(0, 2.75, 0);
    aircraftGroup.add(spinner);

    // ─── VERTICAL STABILIZER ───
    const vstabShape = new THREE.Shape();
    vstabShape.moveTo(0, 0); vstabShape.lineTo(0.8, 0); vstabShape.lineTo(1.2, 1.0); vstabShape.lineTo(0.2, 1.2); vstabShape.lineTo(0, 0);
    const vstabGeo = new THREE.ExtrudeGeometry(vstabShape, { steps: 1, depth: 0.06, bevelEnabled: false });
    const vstab = new THREE.Mesh(vstabGeo, fuselageMat);
    vstab.position.set(-0.03, -3.2, 0);
    vstab.rotation.x = Math.PI / 2;
    vstab.castShadow = true;
    aircraftGroup.add(vstab);

    // ─── HORIZONTAL STABILIZER ───
    const hstabGeo = new THREE.ExtrudeGeometry(airfoilShape, { steps: 1, depth: 2.2, bevelEnabled: false });
    hstabGeo.scale(0.7, 0.7, 1.0);
    const hstabR = new THREE.Mesh(hstabGeo, wingMat);
    hstabR.position.set(0.35, -3.0, -0.05);
    aircraftGroup.add(hstabR);
    const hstabL = new THREE.Mesh(hstabGeo.clone(), wingMat);
    hstabL.position.set(-0.35, -3.0, -0.05);
    hstabL.scale.set(-1, 1, 1);
    aircraftGroup.add(hstabL);

    // ─── PROPELLER ───
    const bladePath = new THREE.Shape();
    bladePath.moveTo(-0.08, 0); bladePath.lineTo(0.08, 0); bladePath.lineTo(0.05, 1.1); bladePath.lineTo(-0.05, 1.1); bladePath.lineTo(-0.08, 0);
    const bladeGeo = new THREE.ExtrudeGeometry(bladePath, { steps: 1, depth: 0.04, bevelEnabled: false });
    const propGroup = new THREE.Group();
    propGroup.position.set(0, 2.78, 0);
    for (let i = 0; i < 2; i++) {
      const blade = new THREE.Mesh(bladeGeo, propMat);
      blade.rotation.z = (Math.PI * i);
      blade.rotation.x = THREE.MathUtils.degToRad(15);
      propGroup.add(blade);
    }
    aircraftGroup.add(propGroup);

    // ─── LANDING GEAR ───
    const strutGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.7, 8);
    const wheelGeo = new THREE.TorusGeometry(0.18, 0.07, 8, 16);
    const positions = [[-0.7, 0.4, -0.7], [0.7, 0.4, -0.7], [0, 2.6, -0.7]] as const;
    positions.forEach(([x, y, z], i) => {
      const strut = new THREE.Mesh(strutGeo, gearMat);
      strut.position.set(x, y - 0.35, z); strut.rotation.z = i < 2 ? THREE.MathUtils.degToRad(i === 0 ? 10 : -10) : 0;
      aircraftGroup.add(strut);
      const wheel = new THREE.Mesh(wheelGeo, gearMat);
      wheel.position.set(x, y - 0.7, z); wheel.rotation.x = Math.PI / 2;
      aircraftGroup.add(wheel);
    });

    // ─── WINDOWS ───
    const windshieldGeo = new THREE.PlaneGeometry(0.7, 0.35);
    const windshield = new THREE.Mesh(windshieldGeo, windowMat);
    windshield.position.set(0, 1.6, 0.45); windshield.rotation.x = THREE.MathUtils.degToRad(-20);
    aircraftGroup.add(windshield);

    [-0.51, 0.51].forEach(x => {
      const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), windowMat);
      sideWin.position.set(x, 0.5, 0.2);
      sideWin.rotation.y = THREE.MathUtils.degToRad(x < 0 ? -90 : 90);
      aircraftGroup.add(sideWin);
    });

    aircraftGroup.rotation.x = THREE.MathUtils.degToRad(5);

    // ─── ORBIT CONTROLS ───
    let controls: OrbitControls | null = null;
    if (!compact) {
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.05;
      controls.minPolarAngle = 0;
      controls.maxPolarAngle = Math.PI * 0.75;
      controls.minDistance = 5;
      controls.maxDistance = 25;
    }

    // ─── OVERLAY GROUP ───
    const overlayGroup = new THREE.Group();
    overlayGroupRef.current = overlayGroup;
    scene.add(overlayGroup);

    // ─── ANIMATION LOOP ───
    let autoRotate = true;
    if (!compact && controls) {
      renderer.domElement.addEventListener("mousedown", () => { autoRotate = false; });
    }

    let time = 0;
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate);
      time += 0.016;
      if (autoRotate) {
        aircraftGroup.rotation.z += compact ? 0.003 : 0.002;
      }
      propGroup.rotation.y += 0.15;
      overlayGroup.children.forEach(child => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
          (child.material as THREE.MeshBasicMaterial).opacity = 0.4 + Math.sin(time * 2) * 0.15;
        }
      });
      controls?.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!mount) return;
      const w2 = mount.clientWidth;
      const h2 = mount.clientHeight;
      if (!w2 || !h2) return;
      camera.aspect = w2 / h2;
      camera.updateProjectionMatrix();
      renderer.setSize(w2, h2);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(frameRef.current!);
      window.removeEventListener("resize", handleResize);
      controls?.dispose();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, [compact, aircraftType]);

  // Update system overlays when selectedSystem changes
  useEffect(() => {
    const overlayGroup = overlayGroupRef.current;
    if (!overlayGroup) return;
    while (overlayGroup.children.length > 0) overlayGroup.remove(overlayGroup.children[0]);

    if (!selectedSystem || selectedSystem === "All Systems") return;

    const systemColors: Record<string, number> = {
      "Fuel System": 0xffab00, "Ignition System": 0x00e676, "Electrical System": 0x00a8ff,
      "Landing Gear": 0xe8edf5, "Flight Controls": 0x00e5ff,
      "Engine / Powerplant": 0xff6b35, "Propeller": 0x00a8ff,
    };
    const color = systemColors[selectedSystem] || 0x00a8ff;

    const addOverlay = (geo: THREE.BufferGeometry, pos: [number, number, number]) => {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      overlayGroup.add(mesh);
      const edges = new THREE.EdgesGeometry(geo);
      const lineMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
      const lines = new THREE.LineSegments(edges, lineMat);
      lines.position.set(...pos);
      overlayGroup.add(lines);
    };

    if (selectedSystem === "Fuel System") {
      addOverlay(new THREE.BoxGeometry(0.6, 0.15, 1.2), [2.5, 0.0, 0]);
      addOverlay(new THREE.BoxGeometry(0.6, 0.15, 1.2), [-2.5, 0.0, 0]);
      addOverlay(new THREE.SphereGeometry(0.15, 8, 8), [0, 1.5, 0]);
    } else if (selectedSystem === "Ignition System") {
      addOverlay(new THREE.BoxGeometry(0.15, 0.15, 0.15), [0.3, 2.0, 0.3]);
      addOverlay(new THREE.BoxGeometry(0.15, 0.15, 0.15), [-0.3, 2.0, 0.3]);
      addOverlay(new THREE.SphereGeometry(0.08, 8, 8), [0.35, 2.4, 0.2]);
      addOverlay(new THREE.SphereGeometry(0.08, 8, 8), [-0.35, 2.4, 0.2]);
    } else if (selectedSystem === "Electrical System") {
      addOverlay(new THREE.BoxGeometry(0.3, 0.2, 0.2), [0.2, 1.0, -0.3]);
      addOverlay(new THREE.BoxGeometry(0.15, 0.15, 0.15), [0.2, 2.0, 0.2]);
      addOverlay(new THREE.SphereGeometry(0.12, 8, 8), [5.5, 0.1, 0]);
      addOverlay(new THREE.SphereGeometry(0.12, 8, 8), [-5.5, 0.1, 0]);
    } else if (selectedSystem === "Landing Gear") {
      addOverlay(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), [0.7, 0.0, -0.7]);
      addOverlay(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), [-0.7, 0.0, -0.7]);
      addOverlay(new THREE.TorusGeometry(0.19, 0.08, 8, 16), [0.7, -0.7, -0.7]);
      addOverlay(new THREE.TorusGeometry(0.19, 0.08, 8, 16), [-0.7, -0.7, -0.7]);
    } else if (selectedSystem === "Flight Controls") {
      addOverlay(new THREE.BoxGeometry(1.2, 0.06, 0.22), [3.0, 0.1, 0.4]);
      addOverlay(new THREE.BoxGeometry(1.2, 0.06, 0.22), [-3.0, 0.1, 0.4]);
      addOverlay(new THREE.BoxGeometry(1.2, 0.06, 0.18), [0, -3.0, 0.3]);
      addOverlay(new THREE.BoxGeometry(0.06, 0.8, 0.18), [0, -3.2, 0.8]);
    } else if (selectedSystem === "Engine / Powerplant") {
      addOverlay(new THREE.BoxGeometry(0.6, 0.7, 0.6), [0, 2.2, 0]);
      addOverlay(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8), [0.3, 1.5, -0.35]);
    } else if (selectedSystem === "Propeller") {
      addOverlay(new THREE.ConeGeometry(0.23, 0.52, 16), [0, 2.78, 0]);
      addOverlay(new THREE.BoxGeometry(0.12, 1.15, 0.06), [0, 3.3, 0]);
      addOverlay(new THREE.BoxGeometry(0.12, 1.15, 0.06), [0, 2.3, 0]);
    }
  }, [selectedSystem]);

  return (
    <div ref={mountRef} style={{ width: "100%", height: compact ? 180 : "55vh", minHeight: compact ? 180 : 300, borderRadius: compact ? 8 : 0, overflow: "hidden" }} />
  );
}
