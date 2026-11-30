'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Verified global engineering hubs represented in the 3D network
const TECH_HUBS = [
  { name: 'Bengaluru', lat: 12.9716, lon: 77.5946, openings: '42+ jobs' },
  { name: 'Hyderabad', lat: 17.385, lon: 78.4867, openings: '28+ jobs' },
  { name: 'Pune', lat: 18.5204, lon: 73.8567, openings: '19+ jobs' },
  { name: 'Gurugram', lat: 28.4595, lon: 77.0266, openings: '31+ jobs' },
  { name: 'San Francisco', lat: 37.7749, lon: -122.4194, openings: '15+ jobs' },
  { name: 'London', lat: 51.5074, lon: -0.1278, openings: '12+ jobs' },
  { name: 'Singapore', lat: 1.3521, lon: 103.8198, openings: '18+ jobs' },
  { name: 'Tokyo', lat: 35.6762, lon: 139.6503, openings: '9+ jobs' },
  { name: 'Berlin', lat: 52.52, lon: 13.405, openings: '14+ jobs' },
];

function latLonToVector3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

export const CareerNetwork3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeHub, setActiveHub] = useState<typeof TECH_HUBS[0] | null>(null);
  const [isWebGLSupported, setIsWebGLSupported] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // 1. Verify WebGL availability
    const canvasTest = document.createElement('canvas');
    const gl = canvasTest.getContext('webgl') || canvasTest.getContext('experimental-webgl');
    if (!gl) {
      queueMicrotask(() => {
        setIsWebGLSupported(false);
      });
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    // 2. Scene, Camera, Renderer Setup
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x090d16, 0.08);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 600;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0, 7.5);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    // 3. Root Group for Rotation & Scroll Transformation
    const networkGroup = new THREE.Group();
    scene.add(networkGroup);

    // Position globe toward right on wide viewports, centered on mobile
    const isDesktop = width >= 1024;
    networkGroup.position.x = isDesktop ? 1.4 : 0;
    networkGroup.position.y = 0;

    // 4. Central Wireframe Polyhedron
    const sphereRadius = 2.4;
    const icosahedronGeo = new THREE.IcosahedronGeometry(sphereRadius, 3);
    const wireframeMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    const wireframeMesh = new THREE.Mesh(icosahedronGeo, wireframeMat);
    networkGroup.add(wireframeMesh);

    // Inner subtle glow core
    const innerCoreGeo = new THREE.SphereGeometry(sphereRadius * 0.85, 24, 24);
    const innerCoreMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.6,
    });
    const innerCoreMesh = new THREE.Mesh(innerCoreGeo, innerCoreMat);
    networkGroup.add(innerCoreMesh);

    // 5. Tech Hub Nodes and Connection Beams
    const hubPositions: THREE.Vector3[] = [];
    const nodeGroup = new THREE.Group();
    networkGroup.add(nodeGroup);

    const hubSphereGeo = new THREE.SphereGeometry(0.065, 16, 16);
    const hubSphereMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa, // vibrant blue
    });

    const haloGeo = new THREE.RingGeometry(0.08, 0.12, 24);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
    });

    TECH_HUBS.forEach((hub) => {
      const pos = latLonToVector3(hub.lat, hub.lon, sphereRadius * 1.01);
      hubPositions.push(pos);

      // Node point
      const mesh = new THREE.Mesh(hubSphereGeo, hubSphereMat);
      mesh.position.copy(pos);
      nodeGroup.add(mesh);

      // Node halo
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.copy(pos);
      halo.lookAt(new THREE.Vector3(0, 0, 0));
      nodeGroup.add(halo);
    });

    // 6. Network Interconnection Arcs / Lines
    const lineCoords: number[] = [];
    for (let i = 0; i < hubPositions.length; i++) {
      for (let j = i + 1; j < hubPositions.length; j++) {
        const p1 = hubPositions[i];
        const p2 = hubPositions[j];
        const dist = p1.distanceTo(p2);

        // Connect hubs within threshold distance
        if (dist < sphereRadius * 1.6) {
          // Create quadratic curved connection arch
          const midPoint = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
          const midLength = midPoint.length();
          midPoint.normalize().multiplyScalar(midLength + 0.35); // arc curvature outward

          const curve = new THREE.QuadraticBezierCurve3(p1, midPoint, p2);
          const points = curve.getPoints(20);

          for (let k = 0; k < points.length - 1; k++) {
            lineCoords.push(points[k].x, points[k].y, points[k].z);
            lineCoords.push(points[k + 1].x, points[k + 1].y, points[k + 1].z);
          }
        }
      }
    }

    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(lineCoords, 3)
    );
    const lineMaterial = new THREE.LineBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
    });
    const networkLines = new THREE.LineSegments(lineGeometry, lineMaterial);
    networkGroup.add(networkLines);

    // 7. Ambient Particle Field
    const particleCount = 280;
    const particleCoords = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = sphereRadius * (1.1 + Math.random() * 0.85);

      particleCoords[i] = r * Math.sin(phi) * Math.cos(theta);
      particleCoords[i + 1] = r * Math.sin(phi) * Math.sin(theta);
      particleCoords[i + 2] = r * Math.cos(phi);
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particleCoords, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.035,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    networkGroup.add(particles);

    // 8. Orbital Gimbal Rings
    const createRing = (radius: number, tiltX: number, tiltY: number, color: number) => {
      const ringGeo = new THREE.RingGeometry(radius - 0.015, radius, 64);
      const ringMat = new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = tiltX;
      ring.rotation.y = tiltY;
      return ring;
    };

    const ring1 = createRing(sphereRadius * 1.25, Math.PI / 3, 0.4, 0x3b82f6);
    const ring2 = createRing(sphereRadius * 1.45, -Math.PI / 4, -0.6, 0x1d4ed8);
    networkGroup.add(ring1);
    networkGroup.add(ring2);

    // 9. Interactive Mouse Parallax
    const mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / (rect.width || 1)) * 2 - 1;
      const y = -(((e.clientY - rect.top) / (rect.height || 1)) * 2 - 1);
      mouse.targetX = x * 0.4;
      mouse.targetY = y * 0.3;
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });

    // 10. GSAP ScrollTrigger Synchronization
    // Controls 3D camera zoom, group angle, position, and line intensity on scroll
    const scrollTriggerInstance = ScrollTrigger.create({
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1.2,
      onUpdate: (self) => {
        const progress = self.progress;

        // Rotate globe as user scrolls down
        networkGroup.rotation.y = progress * Math.PI * 2.2;
        networkGroup.rotation.x = Math.sin(progress * Math.PI) * 0.45;

        // Camera perspective adjusts smoothly down the funnel
        camera.position.z = 7.5 - progress * 1.5;
        camera.position.y = progress * 0.8;

        // On desktop, move position across screen dynamically
        if (window.innerWidth >= 1024) {
          networkGroup.position.x = 1.4 - progress * 2.2;
        }

        // Modulate line brightness as scroll advances
        lineMaterial.opacity = 0.35 + Math.sin(progress * Math.PI) * 0.4;
        wireframeMat.opacity = 0.3 + (1 - progress) * 0.15;
      },
    });

    // Cycle active hub tooltip every 3 seconds for subtle visual pulse
    let hubIndex = 0;
    const hubInterval = setInterval(() => {
      setActiveHub(TECH_HUBS[hubIndex]);
      hubIndex = (hubIndex + 1) % TECH_HUBS.length;
    }, 3200);

    // 11. Render & Animation Loop
    let animationFrameId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Smooth mouse interpolation (lerp)
      mouse.x += (mouse.targetX - mouse.x) * 0.05;
      mouse.y += (mouse.targetY - mouse.y) * 0.05;

      // Base idle rotation combined with mouse tilt
      networkGroup.rotation.y += 0.0018;
      networkGroup.rotation.x = mouse.y * 0.25;
      networkGroup.rotation.z = mouse.x * 0.15;

      // Gimbal rings slow spin
      ring1.rotation.z = elapsedTime * 0.08;
      ring2.rotation.z = -elapsedTime * 0.05;

      // Particles gentle pulse drift
      particles.rotation.y = -elapsedTime * 0.03;

      renderer.render(scene, camera);
    };

    animate();

    // 12. Handle Window Resize
    const handleResize = () => {
      if (!container) return;
      const newWidth = container.clientWidth || window.innerWidth;
      const newHeight = container.clientHeight || 600;

      camera.aspect = newWidth / newHeight;
      camera.updateProjectionMatrix();

      renderer.setSize(newWidth, newHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

      if (newWidth < 1024) {
        networkGroup.position.x = 0;
      } else {
        networkGroup.position.x = 1.4;
      }
    };

    window.addEventListener('resize', handleResize);

    // 13. Comprehensive Disposal & Teardown
    return () => {
      clearInterval(hubInterval);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);

      if (scrollTriggerInstance) {
        scrollTriggerInstance.kill();
      }

      // Dispose Three.js objects
      icosahedronGeo.dispose();
      wireframeMat.dispose();
      innerCoreGeo.dispose();
      innerCoreMat.dispose();
      hubSphereGeo.dispose();
      hubSphereMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      lineGeometry.dispose();
      lineMaterial.dispose();
      particleGeo.dispose();
      particleMat.dispose();

      renderer.dispose();
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (!isWebGLSupported) {
    return (
      <div className="absolute inset-0 flex items-center justify-center opacity-40 pointer-events-none">
        <div className="w-80 h-80 rounded-full border border-blue-500/20 bg-blue-950/10 blur-xl" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[460px] sm:min-h-[560px] lg:min-h-[640px] pointer-events-none select-none">
      {/* Three.js Canvas Container */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {/* Floating Active Tech Hub Signal Pill */}
      {activeHub && (
        <div className="absolute bottom-6 right-6 sm:bottom-10 sm:right-10 pointer-events-auto transition-all duration-300">
          <div className="px-3.5 py-2 rounded-xl bg-slate-900/90 border border-slate-800 backdrop-blur-md shadow-xl flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <div>
              <p className="text-[11px] font-semibold text-white tracking-wide">{activeHub.name} Tech Hub</p>
              <p className="text-[10px] text-emerald-400 font-mono font-medium">{activeHub.openings} actively hiring</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
