'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { SDFGeometryGenerator } from './SDFGeometryGenerator';
import {
    OrthographicCamera,
    Scene,
    Clock,
    WebGLRenderer,
    Mesh,
    Color,
    ShaderMaterial,
    Vector2,
    Vector3,
    Group,
    BufferGeometry,
    BufferAttribute,
    Raycaster
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import gsap from 'gsap';

const RGB_ACCENTS = [
    { vec: new Vector3(1.0, 0.14, 0.2), hex: '#ff2433' },  // Red
    { vec: new Vector3(0.12, 0.95, 0.38), hex: '#1ff261' }, // Green
    { vec: new Vector3(0.0, 0.337, 0.902), hex: '#0056e6' },  // Blue
];

/** @param {{ mode?: 'home'|'project'|'contact'|'about'|'detail'; activeHref?: string|null; projects?: import('./PersistentFractal').FractalProjectItem[] }} props */
export default function SDFAnimation({ mode = 'home', activeHref = null, projects = [] }) {
    const centered = mode !== 'home';
    const router = useRouter();
    const isCenterTarget = mode !== 'home';
    const [hoveredInfo, setHoveredInfo] = useState(null);
    const [isIndexHover, setIsIndexHover] = useState(false);
    const [mobileSelectedInfo, setMobileSelectedInfo] = useState(null);
    const containerRef = useRef(null);
    const previewRef = useRef(null);
    const calloutRefs = useRef([]);
    const labelWorldRef = useRef(new Vector3());

    const layoutViewportRef = useRef({ width: 0, height: 0 });
    const fractalGroupRef = useRef(null);
    const chunksRef = useRef([]);
    const chunkMeshesRef = useRef([]);
    const rendererRef = useRef(null);
    const sceneRef = useRef(null);
    const cameraRef = useRef(null);
    const clockRef = useRef(null);
    const controlsRef = useRef(null);
    const projectsRef = useRef(projects);
    const modeRef = useRef(mode);
    const activeHrefRef = useRef(activeHref);
    const indexHoverHrefRef = useRef(null);
    const contactIndexRef = useRef(0);
    const aboutIndexRef = useRef(0);

    const centeredRef = useRef(centered);
    const expandRef = useRef({ value: centered ? 1 : 0 });
    const hoveredIdxRef = useRef(null);
    const pointerDownPosRef = useRef({ x: 0, y: 0 });
    const raycasterRef = useRef(new Raycaster());
    const pointerNdcRef = useRef(new Vector2(-99, -99));
    const pointerDirtyRef = useRef(false);

    const cursorWorldTargetRef = useRef(new Vector3(0, 0, 0));
    const cursorWorldCurrentRef = useRef(new Vector3(0, 0, 0));
    const cursorRayDirRef = useRef(new Vector3(0, 0, -1));
    const cursorActiveTargetRef = useRef(0);
    const cursorActiveCurrentRef = useRef(0);

    // Pre-allocated scratch vectors (zero per-frame allocations)
    const scratchWorldDir = useRef(new Vector3());
    const scratchChunkPos = useRef(new Vector3());
    const scratchToChunk = useRef(new Vector3());

    useEffect(() => {
        projectsRef.current = projects;
    }, [projects]);

    const settings = {
        res: 3,
        bounds: 1,
        autoRotate: true,
        wireframe: true,
    };

    const shader = /* glsl */`
        float dist(vec3 p) {
            p.xyz = p.xzy;
            p *= 1.2;
            vec3 z = p;
            float power = 8.0;
            float r, theta, phi;
            float dr = 1.0;
            float t0 = 1.0;
            for(int i = 0; i < 7; ++i) {
                r = length(z);
                if(r > 2.0) continue;
                theta = atan(z.y / z.x);
                phi = asin(z.z / r);

                dr = pow(r, power - 1.0) * dr * power + 1.0;
                r = pow(r, power);
                theta = theta * power;
                phi = phi * power;

                z = r * vec3(cos(theta)*cos(phi), sin(theta)*cos(phi), sin(phi)) + p;
                t0 = min(t0, r);
            }
            return 0.5 * log(r) * r / dr;
        }
    `;

    const chunkVertexShader = /* glsl */`
        attribute vec3 aLetterPos;
        attribute vec3 aLetterNormal;
        uniform float uMorph;
        varying vec3 vNormal;
        void main() {
            vec3 morphedPos = mix(position, aLetterPos, uMorph);
            vec3 morphedNorm = normalize(mix(normal, aLetterNormal, uMorph));
            vNormal = normalize(normalMatrix * morphedNorm);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(morphedPos, 1.0);
        }
    `;

    const chunkFragmentShader = /* glsl */`
        varying vec3 vNormal;
        uniform vec3 uHoverColor;
        uniform float uHoverMix;
        uniform float uBaseDim;

        void main() {
            vec3 normalColor = vNormal * 0.5 + 0.5;
            vec3 mutedTone = normalColor * 0.35;

            float edgeFalloff = pow(1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0), 2.0);
            mutedTone += vec3(0.02, 0.03, 0.05) * edgeFalloff;

            vec3 finalColor = mix(mutedTone * uBaseDim, uHoverColor * 1.15, clamp(uHoverMix, 0.0, 1.0));
            gl_FragColor = vec4(finalColor, 1.0);
        }
    `;

    function getTargetLayout(nextMode) {
        const w = layoutViewportRef.current.width || window.innerWidth;
        const h = layoutViewportRef.current.height || window.innerHeight;
        const mobile = w <= 767;
        const base = Math.min(w, h);
        // The orthographic camera is centered at world x=0. Mobile layouts use
        // that same origin so each route can compose the fractal around its own UI.
        if (nextMode === 'home') {
            return { scale: base * (mobile ? 0.64 : 0.85), x: mobile ? 0 : w * 0.5, y: mobile ? -h * 0.08 : 0, rotationZ: 0 };
        }
        if (nextMode === 'detail') {
            return { scale: base * (mobile ? 0.88 : 1.25), x: mobile ? 0 : w * 0.25, y: mobile ? h * 0.04 : h * 0.06, rotationZ: Math.PI / 2 };
        }
        if (nextMode === 'contact') {
            return { scale: base * (mobile ? 0.62 : 0.58), x: mobile ? 0 : w * 0.39, y: mobile ? h * 0.08 : 0, rotationZ: Math.PI / 2 };
        }
        if (nextMode === 'about') {
            return { scale: base * (mobile ? 0.8 : 0.62), x: mobile ? 0 : w * 0.38, y: mobile ? h * 0.02 : 0, rotationZ: Math.PI / 2 };
        }
        if (nextMode === 'project') {
            return { scale: base * (mobile ? 0.62 : 0.66), x: mobile ? 0 : w * 0.08, y: mobile ? h * 0.08 : 0, rotationZ: Math.PI / 2 };
        }
        return { scale: base * (mobile ? 0.38 : 0.66), x: mobile ? 0 : w * 0.08, y: mobile ? -h * 0.08 : 0, rotationZ: Math.PI / 2 };
    }

    function animateGroupToTarget(nextMode, immediate = false) {
        const group = fractalGroupRef.current;
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!group) return;
        const { scale, x, y, rotationZ } = getTargetLayout(nextMode);
        gsap.killTweensOf(group.position);
        gsap.killTweensOf(group.scale);
        gsap.killTweensOf(group.rotation);
        gsap.killTweensOf(expandRef.current);
        const interactive = nextMode === 'project';
        if (controls) {
            controls.enabled = interactive;
            controls.autoRotate = interactive;
            controls.autoRotateSpeed = 0.4;
        }
        if (immediate) {
            group.position.set(x, y, 0);
            group.scale.setScalar(scale);
            group.rotation.z = rotationZ;
            expandRef.current.value = nextMode === 'home' ? 0 : 1;
            if (camera) { camera.position.set(0, 0, 1100); camera.lookAt(0, 0, 0); }
        } else {
            gsap.to(group.position, { x, y, duration: nextMode === 'detail' ? 0.78 : 0.95, ease: 'power3.out', overwrite: 'auto' });
            gsap.to(group.scale, { x: scale, y: scale, z: scale, duration: nextMode === 'detail' ? 0.78 : 0.95, ease: 'power3.out', overwrite: 'auto' });
            const currentZ = group.rotation.z;
            const delta = Math.atan2(Math.sin(rotationZ - currentZ), Math.cos(rotationZ - currentZ));
            gsap.to(group.rotation, { z: currentZ + delta, duration: 0.95, ease: 'power3.out', overwrite: 'auto' });
            gsap.to(expandRef.current, { value: nextMode === 'home' ? 0 : 1, duration: 0.8, ease: 'power3.out', overwrite: 'auto' });
            if (camera) {
                gsap.killTweensOf(camera.position);
                gsap.to(camera.position, { x: 0, y: 0, z: 1100, duration: 0.8, ease: 'power3.out', onUpdate: () => camera.lookAt(0, 0, 0) });
            }
        }
    }

    function getSphereDirections(count) {
        const dirs = [];
        const goldenAngle = Math.PI * (3 - Math.sqrt(5));
        for (let i = 0; i < count; i++) {
            const yNorm = 1 - (i / Math.max(1, count - 1)) * 2;
            const radiusAtY = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
            const theta = goldenAngle * i;
            dirs.push(
                new Vector3(
                    Math.cos(theta) * radiusAtY,
                    yNorm * 0.85,
                    Math.sin(theta) * radiusAtY
                ).normalize()
            );
        }
        return dirs;
    }

    useEffect(() => {
        modeRef.current = mode;
        activeHrefRef.current = activeHref;
        centeredRef.current = mode !== 'home';
        if (mode === 'detail' && activeHref) {
            const applySelected = () => {
                const selected = chunksRef.current.find((chunk) => chunk.project?.href === activeHref);
                if (selected) chunksRef.current.forEach((chunk) => { chunk.targetOpacity = chunk === selected ? 1 : 0; });
            };
            applySelected();
            requestAnimationFrame(applySelected);
        } else if (mode !== 'detail') {
            chunksRef.current.forEach((chunk) => { chunk.targetOpacity = 1; chunk.mesh.visible = true; });
        }
        animateGroupToTarget(mode, false);
    }, [mode, activeHref]);

    useEffect(() => {
        const onMode = (nextMode) => {
            modeRef.current = nextMode;
            centeredRef.current = nextMode !== 'home';
            if (nextMode !== 'project') {
                setMobileSelectedInfo(null);
                hoveredIdxRef.current = null;
                setHoveredInfo(null);
                pointerNdcRef.current.set(-99, -99);
                cursorActiveTargetRef.current = 0;
            }
            animateGroupToTarget(nextMode, false);
        };
        const events = [
            ['rgb:enter-project', () => onMode('project')],
            ['rgb:leave-project', () => onMode('home')],
            ['rgb:enter-contact', () => onMode('contact')],
            ['rgb:enter-about', () => onMode('about')],
            ['rgb:enter-detail', (event) => {
                const href = event.detail?.href ?? activeHrefRef.current;
                activeHrefRef.current = href;
                onMode('detail');
                const selected = chunksRef.current.find((chunk) => chunk.project?.href === href);
                chunksRef.current.forEach((chunk) => { chunk.targetOpacity = selected && chunk !== selected ? 0 : 1; });
            }],
        ];
        events.forEach(([name, handler]) => window.addEventListener(name, handler));
        return () => events.forEach(([name, handler]) => window.removeEventListener(name, handler));
    }, [projects]);

    useEffect(() => {
        const onIndexHover = (event) => {
            const href = event.detail?.href;
            indexHoverHrefRef.current = href ?? null;
            setIsIndexHover(Boolean(href));
            const match = chunksRef.current.find((chunk) => chunk.project?.href === href);
            if (match) {
                hoveredIdxRef.current = match.index;
                setHoveredInfo({ index: match.index, project: match.project, accentHex: match.accentHex });
            }
            pointerDirtyRef.current = false;
        };
        const onIndexClear = () => {
            indexHoverHrefRef.current = null;
            setIsIndexHover(false);
            hoveredIdxRef.current = null;
            pointerNdcRef.current.set(-99, -99);
            setHoveredInfo(null);
            pointerDirtyRef.current = true;
        };
        const onContactSelect = (event) => {
            const idx = Number(event.detail?.index);
            if (!Number.isNaN(idx)) contactIndexRef.current = ((idx % 3) + 3) % 3;
        };
        const onAboutSelect = (event) => {
            const idx = Number(event.detail?.index);
            if (!Number.isNaN(idx)) aboutIndexRef.current = ((idx % 3) + 3) % 3;
        };
        window.addEventListener('rgb:about-select', onAboutSelect);
        window.addEventListener('rgb:contact-select', onContactSelect);
        window.addEventListener('rgb:index-hover', onIndexHover);
        window.addEventListener('rgb:index-clear', onIndexClear);
        return () => {
            window.removeEventListener('rgb:about-select', onAboutSelect);
            window.removeEventListener('rgb:contact-select', onContactSelect);
            window.removeEventListener('rgb:index-hover', onIndexHover);
            window.removeEventListener('rgb:index-clear', onIndexClear);
        };
    }, []);

    useEffect(() => {
        const clearPointerHover = () => {
            cursorActiveTargetRef.current = 0;
            pointerNdcRef.current.set(-99, -99);
            pointerDirtyRef.current = true;
        };

        const handlePointerMove = (e) => {
            if (modeRef.current !== 'project' || window.innerWidth <= 767 || !cameraRef.current || !rendererRef.current) return;

            // Ignore pointer events over Navbar or other UI overlays above the canvas
            if (e.target !== rendererRef.current.domElement) {
                if (e.target instanceof Element && e.target.closest('[data-works-index]')) return;
                clearPointerHover();
                return;
            }

            const nx = (e.clientX / window.innerWidth) * 2 - 1;
            const ny = -((e.clientY / window.innerHeight) * 2 - 1);
            pointerNdcRef.current.set(nx, ny);
            pointerDirtyRef.current = true;
            cursorActiveTargetRef.current = 1;

            raycasterRef.current.setFromCamera(pointerNdcRef.current, cameraRef.current);
            cursorRayDirRef.current.copy(raycasterRef.current.ray.direction).normalize();
            cursorWorldTargetRef.current.copy(raycasterRef.current.ray.origin);

            if (previewRef.current) {
                const offsetX = e.clientX > window.innerWidth - 260 ? -244 : 22;
                const offsetY = e.clientY > window.innerHeight - 230 ? -200 : 22;
                previewRef.current.style.transform = `translate3d(${e.clientX + offsetX}px, ${e.clientY + offsetY}px, 0)`;
            }
        };

        const handlePointerDown = (e) => {
            if ((modeRef.current !== 'project' && modeRef.current !== 'contact') || !rendererRef.current) return;
            if (e.target !== rendererRef.current.domElement) return;
            pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
        };

        const handlePointerUp = (e) => {
            if (modeRef.current === 'contact' && window.innerWidth < 640 && cameraRef.current && rendererRef.current) {
                if (e.target !== rendererRef.current.domElement) return;
                const distMoved = Math.hypot(e.clientX - pointerDownPosRef.current.x, e.clientY - pointerDownPosRef.current.y);
                if (distMoved > 8) return;
                const nx = (e.clientX / window.innerWidth) * 2 - 1;
                const ny = -((e.clientY / window.innerHeight) * 2 - 1);
                raycasterRef.current.setFromCamera(new Vector2(nx, ny), cameraRef.current);
                const hits = raycasterRef.current.intersectObjects(chunkMeshesRef.current, false);
                if (hits.length > 0) {
                    const hitChunk = chunksRef.current.find((chunk) => chunk.index === hits[0].object.userData?.chunkIndex);
                    if (hitChunk) {
                        const nextIdx = hitChunk.index % 3;
                        contactIndexRef.current = nextIdx;
                        window.dispatchEvent(new CustomEvent('rgb:contact-cluster-tap', { detail: { index: nextIdx } }));
                    }
                }
                return;
            }
            if (modeRef.current !== 'project' || window.innerWidth < 640 || !cameraRef.current || !rendererRef.current) return;
            if (e.target !== rendererRef.current.domElement) return;

            const distMoved = Math.hypot(
                e.clientX - pointerDownPosRef.current.x,
                e.clientY - pointerDownPosRef.current.y
            );
            if (distMoved > 6) return;

            const nx = (e.clientX / window.innerWidth) * 2 - 1;
            const ny = -((e.clientY / window.innerHeight) * 2 - 1);
            raycasterRef.current.setFromCamera(new Vector2(nx, ny), cameraRef.current);
            const hits = raycasterRef.current.intersectObjects(chunkMeshesRef.current, false);
            if (hits.length > 0) {
                const hitChunk = chunksRef.current.find((chunk) => chunk.index === hits[0].object.userData?.chunkIndex);
                const hitProject = hitChunk?.project;
                if (hitProject?.href) {
                    if (window.innerWidth <= 767) {
                        setMobileSelectedInfo({
                            index: hitChunk.index,
                            project: hitProject,
                            accentHex: hitChunk.accentHex,
                        });
                    } else {
                        activeHrefRef.current = hitProject.href;
                        window.dispatchEvent(new CustomEvent('rgb:enter-detail', { detail: { href: hitProject.href } }));
                        router.push(hitProject.href);
                    }
                }
            } else if (window.innerWidth <= 767) {
                setMobileSelectedInfo(null);
            }
        };

        window.addEventListener('pointermove', handlePointerMove, { passive: true });
        window.addEventListener('pointerleave', clearPointerHover);
        window.addEventListener('pointerdown', handlePointerDown, { passive: true });
        window.addEventListener('pointerup', handlePointerUp);
        return () => {
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerleave', clearPointerHover);
            window.removeEventListener('pointerdown', handlePointerDown);
            window.removeEventListener('pointerup', handlePointerUp);
        };
    }, [router]);


    function init() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        layoutViewportRef.current = { width: w, height: h };

        const camera = new OrthographicCamera(w / -2, w / 2, h / 2, h / -2, 0.01, 2600);
        camera.position.z = 1100;
        cameraRef.current = camera;

        const scene = new Scene();
        scene.background = new Color('#000');
        sceneRef.current = scene;

        clockRef.current = new Clock();

        const renderer = new WebGLRenderer({
            antialias: true,
            powerPreference: 'high-performance',
            alpha: true
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.5 : 2));
        renderer.setSize(w, h);
        rendererRef.current = renderer;

        if (containerRef.current) {
            containerRef.current.innerHTML = '';
            containerRef.current.appendChild(renderer.domElement);
            const canvas = renderer.domElement;
            canvas.style.willChange = 'transform';
            canvas.style.transform = 'translateZ(0)';
            canvas.style.backfaceVisibility = 'hidden';
        }

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.enableZoom = false;
        controls.enablePan = false;
        controls.enableRotate = true;
        controls.rotateSpeed = 0.55;
        controls.enabled = centeredRef.current;
        controls.autoRotate = centeredRef.current;
        controls.autoRotateSpeed = 0.4;
        controlsRef.current = controls;

        const onVisibilityChange = () => {
            if (!rendererRef.current || !isStarted) return;
            if (document.hidden) {
                rendererRef.current.setAnimationLoop(null);
            } else {
                rendererRef.current.setAnimationLoop(animate);
            }
        };
        document.addEventListener('visibilitychange', onVisibilityChange);
        window.addEventListener('resize', onWindowResize);
    }

    // Evaluates exact 2D signed distance to crisp block letterforms 'R', 'G', 'B' in upright screen space
    function sdSegment2D(px, py, ax, ay, bx, by) {
        const pax = px - ax, pay = py - ay;
        const bax = bx - ax, bay = by - ay;
        const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
        return Math.hypot(pax - bax * h, pay - bay * h);
    }

    function sdArc2D(px, py, cx, cy, rx, ry, a0, a1, samples = 24) {
        let best = Infinity;
        let prevX = cx + Math.cos(a0) * rx;
        let prevY = cy + Math.sin(a0) * ry;
        for (let i = 1; i <= samples; i++) {
            const a = a0 + ((a1 - a0) * i) / samples;
            const nx = cx + Math.cos(a) * rx;
            const ny = cy + Math.sin(a) * ry;
            const d = sdSegment2D(px, py, prevX, prevY, nx, ny);
            if (d < best) best = d;
            prevX = nx;
            prevY = ny;
        }
        return best;
    }

    function sdLetter2D(sx, sy, colorIdx) {
        const strokeR = 0.088;
        if (colorIdx === 0) {
            // 'R': vertical stem + upper bowl + diagonal leg
            const dStem = sdSegment2D(sx, sy, -0.28, -0.52, -0.28, 0.52);
            const dTop = sdSegment2D(sx, sy, -0.28, 0.52, -0.02, 0.52);
            const dMid = sdSegment2D(sx, sy, -0.28, 0.02, -0.02, 0.02);
            const dBowl = sdArc2D(sx, sy, -0.02, 0.27, 0.30, 0.25, Math.PI * 0.5, -Math.PI * 0.5, 20);
            const dLeg = sdSegment2D(sx, sy, -0.04, 0.02, 0.34, -0.52);
            return Math.min(dStem, dTop, dMid, dBowl, dLeg) - strokeR;
        }
        if (colorIdx === 1) {
            // 'G': open C-ring + horizontal crossbar
            const dArc = sdArc2D(sx, sy, 0.02, 0.0, 0.38, 0.52, 0.62, Math.PI * 2 - 0.55, 32);
            const dBar = sdSegment2D(sx, sy, 0.04, -0.04, 0.38, -0.04);
            const dDrop = sdSegment2D(sx, sy, 0.38, -0.04, 0.38, -0.26);
            return Math.min(dArc, dBar, dDrop) - strokeR;
        }
        // 'B': vertical stem + upper bowl + lower bowl
        const dStem = sdSegment2D(sx, sy, -0.28, -0.52, -0.28, 0.52);
        const dTop = sdSegment2D(sx, sy, -0.28, 0.52, -0.04, 0.52);
        const dMid = sdSegment2D(sx, sy, -0.28, 0.02, -0.02, 0.02);
        const dBot = sdSegment2D(sx, sy, -0.28, -0.52, -0.02, -0.52);
        const dUpper = sdArc2D(sx, sy, -0.04, 0.27, 0.28, 0.25, Math.PI * 0.5, -Math.PI * 0.5, 18);
        const dLower = sdArc2D(sx, sy, -0.02, -0.25, 0.32, 0.27, Math.PI * 0.5, -Math.PI * 0.5, 18);
        return Math.min(dStem, dTop, dMid, dBot, dUpper, dLower) - strokeR;
    }

    // Pulls every triangle of the Mandelbulb chunk onto the 3D R/G/B letter surface
    // while keeping genuine Mandelbulb fractal bulb ridges so it looks carved out of the fractal!
    function buildLetterMorphTargets(positions, colorIdx) {
        const count = positions.length / 3;
        const targetPos = new Float32Array(positions.length);
        const targetNorm = new Float32Array(positions.length);
        if (count === 0) return { targetPos, targetNorm };

        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
        for (let i = 0; i < count; i++) {
            const x = positions[i * 3];
            const y = positions[i * 3 + 1];
            const z = positions[i * 3 + 2];
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
            if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
        const cx = (minX + maxX) * 0.5;
        const cy = (minY + maxY) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const rx = Math.max(0.001, (maxX - minX) * 0.5);
        const ry = Math.max(0.001, (maxY - minY) * 0.5);
        const rz = Math.max(0.001, (maxZ - minZ) * 0.5);

        const eps = 0.006;
        const halfThickZ = 0.11;

        function projectToFractalLetter(origX, origY, origZ) {
            // Map chunk's normalized bounding box into upright screen space [-0.52, 0.52] x [-0.66, 0.66]
            let sx = ((origX - cx) / rx) * 0.50;
            let sy = ((origY - cy) / ry) * 0.64;
            let sz = ((origZ - cz) / rz) * halfThickZ;

            // 10-step gradient descent to snap exterior points cleanly onto the letter's SDF boundary
            for (let step = 0; step < 10; step++) {
                const d = sdLetter2D(sx, sy, colorIdx);
                if (d <= 0.0) break;
                const gx = (sdLetter2D(sx + eps, sy, colorIdx) - sdLetter2D(sx - eps, sy, colorIdx)) / (2 * eps);
                const gy = (sdLetter2D(sx, sy + eps, colorIdx) - sdLetter2D(sx, sy - eps, colorIdx)) / (2 * eps);
                const gLen = Math.max(0.0001, Math.hypot(gx, gy));
                const move = Math.min(d + 0.004, 0.14);
                sx -= (gx / gLen) * move;
                sy -= (gy / gLen) * move;
            }

            // Compute surface gradient normal for fractal ridge displacement
            const gx = (sdLetter2D(sx + eps, sy, colorIdx) - sdLetter2D(sx - eps, sy, colorIdx)) / (2 * eps);
            const gy = (sdLetter2D(sx, sy + eps, colorIdx) - sdLetter2D(sx, sy - eps, colorIdx)) / (2 * eps);
            const gLen = Math.max(0.0001, Math.hypot(gx, gy));
            const nx2d = gx / gLen;
            const ny2d = gy / gLen;

            // Mandelbulb power-8 trigonometric fractal ridge displacement along the letter surface
            const bulb1 = Math.sin(sx * 26.0 + origZ * 9.0) * Math.cos(sy * 26.0 - origX * 9.0);
            const bulb2 = Math.sin((sx + sy) * 44.0 + origY * 12.0) * 0.5;
            const fractalRidge = (bulb1 * 0.022 + bulb2 * 0.012);

            sx += nx2d * fractalRidge;
            sy += ny2d * fractalRidge;
            sz += Math.sign(sz || 1) * Math.abs(bulb1) * 0.028;

            // Counteract group.rotation.z = PI/2 so screen (sx, sy) renders upright on screen
            return {
                lx: sy,
                ly: -sx,
                lz: sz,
                nx: ny2d + bulb1 * 0.45,
                ny: -nx2d + bulb2 * 0.45,
                nz: (sz / halfThickZ) * 0.9,
            };
        }

        // Process triangle-by-triangle so no triangle stretches across empty space inside 'R', 'G', or 'B'
        for (let i = 0; i < count; i += 3) {
            const p0 = projectToFractalLetter(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
            const p1 = projectToFractalLetter(positions[(i + 1) * 3], positions[(i + 1) * 3 + 1], positions[(i + 1) * 3 + 2]);
            const p2 = projectToFractalLetter(positions[(i + 2) * 3], positions[(i + 2) * 3 + 1], positions[(i + 2) * 3 + 2]);

            // If a triangle still spans a large gap (e.g. across the bowl hole of R/B), collapse it to p0
            const d01 = Math.hypot(p0.lx - p1.lx, p0.ly - p1.ly);
            const d12 = Math.hypot(p1.lx - p2.lx, p1.ly - p2.ly);
            const d20 = Math.hypot(p2.lx - p0.lx, p2.ly - p0.ly);
            const collapse = Math.max(d01, d12, d20) > 0.16;

            const pts = collapse ? [p0, p0, p0] : [p0, p1, p2];
            for (let k = 0; k < 3; k++) {
                const idx = (i + k) * 3;
                const pt = pts[k];
                targetPos[idx] = pt.lx;
                targetPos[idx + 1] = pt.ly;
                targetPos[idx + 2] = pt.lz;
                const nLen = Math.max(0.0001, Math.hypot(pt.nx, pt.ny, pt.nz));
                targetNorm[idx] = pt.nx / nLen;
                targetNorm[idx + 1] = pt.ny / nLen;
                targetNorm[idx + 2] = pt.nz / nLen;
            }
        }
        return { targetPos, targetNorm };
    }

    function compile() {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        if (!renderer || !scene) return;

        const generator = new SDFGeometryGenerator(renderer);
        const rawGeometry = generator.generate(Math.pow(2, settings.res + 2), shader, settings.bounds);
        rawGeometry.computeVertexNormals();

        const geometry = rawGeometry.index ? rawGeometry.toNonIndexed() : rawGeometry;
        if (rawGeometry.index) rawGeometry.dispose();

        const list = projectsRef.current;
        const chunkCount = Math.max(1, list.length || 14);
        const chunkDirs = getSphereDirections(chunkCount);

        const posAttr = geometry.getAttribute('position');
        const normAttr = geometry.getAttribute('normal');

        const buckets = Array.from({ length: chunkCount }, () => ({
            positions: [],
            normals: [],
        }));
        const triCenter = new Vector3();

        for (let i = 0; i < posAttr.count; i += 3) {
            triCenter.set(
                (posAttr.getX(i) + posAttr.getX(i + 1) + posAttr.getX(i + 2)) / 3,
                (posAttr.getY(i) + posAttr.getY(i + 1) + posAttr.getY(i + 2)) / 3,
                (posAttr.getZ(i) + posAttr.getZ(i + 1) + posAttr.getZ(i + 2)) / 3
            );
            if (triCenter.lengthSq() > 0.000001) triCenter.normalize();

            let bestIdx = 0;
            let bestDot = -Infinity;
            for (let c = 0; c < chunkCount; c++) {
                const d = triCenter.dot(chunkDirs[c]);
                if (d > bestDot) {
                    bestDot = d;
                    bestIdx = c;
                }
            }

            const bucket = buckets[bestIdx];
            for (let k = 0; k < 3; k++) {
                const v = i + k;
                bucket.positions.push(posAttr.getX(v), posAttr.getY(v), posAttr.getZ(v));
                bucket.normals.push(normAttr.getX(v), normAttr.getY(v), normAttr.getZ(v));
            }
        }
        geometry.dispose();

        const group = new Group();
        fractalGroupRef.current = group;
        scene.add(group);

        const createdChunks = [];
        const chunkMeshes = [];

        for (let c = 0; c < chunkCount; c++) {
            const bucket = buckets[c];
            if (bucket.positions.length === 0) continue;

            const colorIdx = c % RGB_ACCENTS.length;
            const posArray = new Float32Array(bucket.positions);
            const normArray = new Float32Array(bucket.normals);
            const { targetPos, targetNorm } = buildLetterMorphTargets(posArray, colorIdx);

            const chunkGeom = new BufferGeometry();
            chunkGeom.setAttribute('position', new BufferAttribute(posArray, 3));
            chunkGeom.setAttribute('normal', new BufferAttribute(normArray, 3));
            chunkGeom.setAttribute('aLetterPos', new BufferAttribute(targetPos, 3));
            chunkGeom.setAttribute('aLetterNormal', new BufferAttribute(targetNorm, 3));

            const accent = RGB_ACCENTS[colorIdx];
            const mat = new ShaderMaterial({
                vertexShader: chunkVertexShader,
                fragmentShader: chunkFragmentShader,
                wireframe: settings.wireframe,
                uniforms: {
                    uHoverColor: { value: accent.vec.clone() },
                    uHoverMix: { value: 0.34 },
                    uBaseDim: { value: 1.0 },
                    uMorph: { value: 0.0 },
                },
            });

            const project = list[c] || null;
            const chunkMesh = new Mesh(chunkGeom, mat);
            chunkMesh.userData = { chunkIndex: c, project, accentHex: accent.hex };
            group.add(chunkMesh);

            createdChunks.push({
                index: c,
                dir: chunkDirs[c],
                mesh: chunkMesh,
                material: mat,
                project,
                accentHex: accent.hex,
                openVal: 0,
                hoverMix: 0.34,
                targetOpacity: 1,
            });
            chunkMeshes.push(chunkMesh);
        }

        if (modeRef.current === 'detail' && activeHrefRef.current) {
            const selected = createdChunks.find((chunk) => chunk.project?.href === activeHrefRef.current);
            createdChunks.forEach((chunk) => { chunk.targetOpacity = selected && chunk !== selected ? 0 : 1; });
        }
        chunksRef.current = createdChunks;
        chunkMeshesRef.current = chunkMeshes;

        animateGroupToTarget(modeRef.current, true);

        gsap.from(group.scale, { duration: 1.8, x: 0.1, y: 0.1, z: 0.1, ease: 'power3.out' });
        gsap.from(group.rotation, { duration: 1.8, y: Math.PI, ease: 'power3.out' });
    }

    function onWindowResize() {
        const renderer = rendererRef.current;
        const camera = cameraRef.current;
        if (!renderer || !camera) return;

        const w = window.innerWidth;
        const h = window.innerHeight;
        const previous = layoutViewportRef.current;

        // Ignore mobile browser-toolbar height changes while scrolling.
        if (w <= 767 && previous.width <= 767 && w === previous.width) return;

        layoutViewportRef.current = { width: w, height: h };

        renderer.setSize(w, h);

        camera.left = w / -2;
        camera.right = w / 2;
        camera.top = h / 2;
        camera.bottom = h / -2;
        camera.updateProjectionMatrix();

        animateGroupToTarget(modeRef.current, true);
    }

    function updateSplitChunks() {
        const group = fractalGroupRef.current;
        const camera = cameraRef.current;
        const chunks = chunksRef.current;
        if (!group || !camera || !chunks.length) return;

        const expand = expandRef.current.value;

        if (window.innerWidth > 767 && pointerDirtyRef.current && centeredRef.current && expand > 0.65) {
            pointerDirtyRef.current = false;
            let nextHoveredIdx = null;

            if (pointerNdcRef.current.x > -2) {
                raycasterRef.current.setFromCamera(pointerNdcRef.current, camera);
                const hits = raycasterRef.current.intersectObjects(chunkMeshesRef.current, false);
                if (hits.length > 0) {
                    nextHoveredIdx = hits[0].object.userData?.chunkIndex ?? null;
                }
            }

            if (nextHoveredIdx !== hoveredIdxRef.current) {
                hoveredIdxRef.current = nextHoveredIdx;
                if (nextHoveredIdx !== null) {
                    const hitChunk = chunks.find((c) => c.index === nextHoveredIdx);
                    setHoveredInfo(
                        hitChunk?.project
                            ? {
                                  index: hitChunk.index,
                                  project: hitChunk.project,
                                  accentHex: hitChunk.accentHex,
                              }
                            : null
                    );
                    if (hitChunk?.project?.href) window.dispatchEvent(new CustomEvent('rgb:fractal-hover', { detail: { href: hitChunk.project.href } }));
                } else {
                    setHoveredInfo(null);
                    window.dispatchEvent(new CustomEvent('rgb:fractal-clear'));
                }
                if (controlsRef.current) {
                    controlsRef.current.autoRotate = centeredRef.current && nextHoveredIdx === null;
                }
            }
        }

        const openRadius = Math.min(window.innerWidth, window.innerHeight) * 0.34;
        const baseSplit = 0.28;

        for (let i = 0; i < chunks.length; i++) {
            const chunk = chunks[i];
            const isHovered = hoveredIdxRef.current === chunk.index;

            if (expand < 0.01) {
                chunk.openVal += (0 - chunk.openVal) * 0.14;
                chunk.hoverMix += (0 - chunk.hoverMix) * 0.14;
                chunk.mesh.position.x += (0 - chunk.mesh.position.x) * 0.14;
                chunk.mesh.position.y += (0 - chunk.mesh.position.y) * 0.14;
                chunk.mesh.position.z += (0 - chunk.mesh.position.z) * 0.14;
                const nextScale = chunk.mesh.scale.x + (1 - chunk.mesh.scale.x) * 0.14;
                chunk.mesh.scale.setScalar(nextScale);
                chunk.mesh.visible = true;
                chunk.material.uniforms.uHoverMix.value = chunk.hoverMix;
                chunk.material.uniforms.uBaseDim.value += (1.0 - chunk.material.uniforms.uBaseDim.value) * 0.14;
                continue;
            }

            scratchWorldDir.current.copy(chunk.dir).applyQuaternion(group.quaternion).normalize();
            scratchChunkPos.current
                .copy(scratchWorldDir.current)
                .multiplyScalar(group.scale.x * 0.34)
                .add(group.position);

            scratchToChunk.current.copy(scratchChunkPos.current).sub(cursorWorldCurrentRef.current);
            const along = scratchToChunk.current.dot(cursorRayDirRef.current);
            const perpDist = scratchToChunk.current.addScaledVector(cursorRayDirRef.current, -along).length();

            const cursorBoost = window.innerWidth > 767 ? cursorActiveCurrentRef.current * Math.max(0, 1 - perpDist / openRadius) * 0.25 : 0;
            const targetOpen = (baseSplit + cursorBoost) * expand;

            const isMobileContact = modeRef.current === 'contact' && window.innerWidth < 640;
            const isMobileAbout = modeRef.current === 'about' && window.innerWidth < 640;
            const isContactColorMatch = isMobileContact && (chunk.index % 3 === contactIndexRef.current);
            const isAboutColorMatch = isMobileAbout && (chunk.index % 3 === aboutIndexRef.current);
            const elapsed = clockRef.current?.elapsedTime ?? 0;
            let targetHover = isHovered ? 1.0 : (modeRef.current === 'project' ? 0.08 : 0.34);
            let formationScale = 1.0;

            if (modeRef.current === 'detail' && chunk.targetOpacity === 1) {
                targetHover = 1.0;
            }

            if (isMobileAbout) {
                // Tri-Axis Gyroscope: 3 intersecting orbital rings (1 per pillar)
                const ringId = chunk.index % 3;
                const ringMembers = Math.max(1, Math.ceil(chunks.length / 3));
                const posInRing = Math.floor(chunk.index / 3);
                const baseAngle = (posInRing / ringMembers) * Math.PI * 2 + elapsed * (ringId === aboutIndexRef.current ? 0.38 : 0.16);
                const ringRadius = isAboutColorMatch ? 1.05 : 0.72;
                const rx = Math.cos(baseAngle) * ringRadius;
                const ry = Math.sin(baseAngle) * ringRadius;
                const tilt = isAboutColorMatch ? 0.15 : (ringId === 0 ? 0.95 : ringId === 1 ? -0.95 : 1.35);
                const yaw = isAboutColorMatch ? 0.0 : (ringId * 1.05);
                const ty = ry * Math.cos(tilt);
                const tz = ry * Math.sin(tilt);
                const tx = rx * Math.cos(yaw) - tz * Math.sin(yaw);
                const fz = rx * Math.sin(yaw) + tz * Math.cos(yaw) + (isAboutColorMatch ? 0.25 : -0.15);
                chunk.mesh.position.x += (tx - chunk.mesh.position.x) * 0.1;
                chunk.mesh.position.y += (ty - chunk.mesh.position.y) * 0.1;
                chunk.mesh.position.z += (fz - chunk.mesh.position.z) * 0.1;
                targetHover = isAboutColorMatch ? 1.0 : 0.10;
                formationScale = isAboutColorMatch ? 1.12 : 0.82;
            } else if (isMobileContact) {
                // Physical Vertex Morph into 3D Extruded 'R', 'G', 'B' Letterforms (mobile only):
                // - Red fractal chunks (index % 3 === 0) morph into 'R' (Tab 0: Email)
                // - Green fractal chunks (index % 3 === 1) morph into 'G' (Tab 1: Instagram)
                // - Blue fractal chunks (index % 3 === 2) morph into 'B' (Tab 2: YouTube)
                const colorIdx = chunk.index % 3;
                const activeContactTab = contactIndexRef.current % 3;
                const isActiveLetter = colorIdx === activeContactTab;

                chunk.material.uniforms.uHoverColor.value.lerp(RGB_ACCENTS[colorIdx].vec, 0.16);
                chunk.material.uniforms.uMorph.value += (0.94 - chunk.material.uniforms.uMorph.value) * 0.12;

                // Stack R, G, B in depth with subtle parallax offset; pull active letter forward & light it up
                const layerSlot = (colorIdx - activeContactTab + 3) % 3; // 0 = front active, 1 = mid, 2 = back
                const targetZ = layerSlot === 0 ? 0.32 : layerSlot === 1 ? -0.08 : -0.36;
                const offsetX = layerSlot === 0 ? 0.0 : layerSlot === 1 ? -0.07 : 0.07;
                const offsetY = (layerSlot === 0 ? 0.16 : layerSlot === 1 ? 0.13 : 0.19) + Math.sin(elapsed * 2.0 + colorIdx) * 0.015;

                // Counteract group.rotation.z = PI/2 so screen (offsetX, offsetY) maps to local (offsetY, -offsetX)
                const localX = offsetY;
                const localY = -offsetX;
                chunk.mesh.position.x += (localX - chunk.mesh.position.x) * 0.14;
                chunk.mesh.position.y += (localY - chunk.mesh.position.y) * 0.14;
                chunk.mesh.position.z += (targetZ - chunk.mesh.position.z) * 0.14;

                targetHover = isActiveLetter ? 1.0 : 0.14;
                formationScale = isActiveLetter ? 1.05 : 0.92;
            } else {
                chunk.material.uniforms.uMorph.value += (0.0 - chunk.material.uniforms.uMorph.value) * 0.14;
                const baseAccent = RGB_ACCENTS[chunk.index % 3].vec;
                chunk.material.uniforms.uHoverColor.value.lerp(baseAccent, 0.14);
                const projectPop = (modeRef.current === 'project' && isHovered) ? 0.16 : 0;
                const effectiveOpen = targetOpen + projectPop;
                chunk.openVal += (effectiveOpen - chunk.openVal) * 0.12;
                const tx = chunk.dir.x * chunk.openVal * 0.72;
                const ty = chunk.dir.y * chunk.openVal * 0.72;
                const tz = chunk.dir.z * chunk.openVal * 0.72;
                chunk.mesh.position.x += (tx - chunk.mesh.position.x) * 0.18;
                chunk.mesh.position.y += (ty - chunk.mesh.position.y) * 0.18;
                chunk.mesh.position.z += (tz - chunk.mesh.position.z) * 0.18;
            }

            chunk.hoverMix += (targetHover - chunk.hoverMix) * 0.16;
            if (modeRef.current === 'about' && window.innerWidth >= 640) {
                const elapsed = clockRef.current?.elapsedTime ?? 0;
                const isInnerOrbit = i < 5;
                const orbitIndex = isInnerOrbit ? i : i - 5;
                const orbitCount = isInnerOrbit ? 5 : 9;
                const direction = isInnerOrbit ? 1 : -1;
                const speed = isInnerOrbit ? 0.22 : 0.14;
                const angle = direction * elapsed * speed + orbitIndex * (Math.PI * 2 / orbitCount);
                const radius = isInnerOrbit ? 0.28 : 0.68;
                chunk.mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, chunk.dir.z * 0.08);
            }
            const callout = calloutRefs.current[chunk.index];
            if (callout) {
                if (modeRef.current === 'project' && chunk.project && window.innerWidth >= 640) {
                    chunk.mesh.getWorldPosition(labelWorldRef.current);
                    labelWorldRef.current.project(camera);
                    const screenX = (labelWorldRef.current.x * 0.5 + 0.5) * window.innerWidth;
                    const screenY = (-labelWorldRef.current.y * 0.5 + 0.5) * window.innerHeight;
                    const visible = labelWorldRef.current.z > -1 && labelWorldRef.current.z < 1 && screenX > 12 && screenX < window.innerWidth - 12 && screenY > 12 && screenY < window.innerHeight - 12;
                    callout.style.transform = 'translate3d(' + screenX + 'px,' + screenY + 'px,0) translate(-50%,-50%)';
                    callout.style.opacity = visible ? (isHovered ? '1' : '0.72') : '0';
                } else { callout.style.opacity = '0'; }
            }

            const detailSelected = modeRef.current === 'detail' && chunk.targetOpacity === 1;
            const detailScale = detailSelected ? (window.innerWidth < 640 ? 1.75 : 1.95) : 1;
            const projectHoverScale = (modeRef.current === 'project' && isHovered) ? 1.16 : 1.0;
            chunk.mesh.scale.setScalar(detailScale * projectHoverScale * formationScale * (1 + chunk.hoverMix * 0.06));
            chunk.mesh.visible = modeRef.current !== 'detail' || chunk.targetOpacity === 1;
            chunk.material.uniforms.uHoverMix.value = chunk.hoverMix;
            chunk.material.uniforms.uBaseDim.value = (modeRef.current === 'project' || isMobileAbout || isMobileContact) ? 0.42 : 1.0;
        }
    }

    function animate() {
        if (controlsRef.current) controlsRef.current.update();

        const clock = clockRef.current;
        const delta = clock ? clock.getDelta() : 0.016;

        cursorWorldCurrentRef.current.lerp(cursorWorldTargetRef.current, 0.14);
        cursorActiveCurrentRef.current += (cursorActiveTargetRef.current - cursorActiveCurrentRef.current) * 0.12;

        if (fractalGroupRef.current && settings.autoRotate && modeRef.current === 'home') {
            fractalGroupRef.current.rotation.y += Math.PI * 0.03 * delta;
        }
        if (fractalGroupRef.current && (modeRef.current === 'about' || modeRef.current === 'contact')) {
            fractalGroupRef.current.rotation.y += (modeRef.current === 'about' ? -1 : 1) * Math.PI * 0.008 * delta;
        }

        updateSplitChunks();

        if (rendererRef.current && sceneRef.current && cameraRef.current) {
            rendererRef.current.render(sceneRef.current, cameraRef.current);
        }
    }

    useEffect(() => {
        let isStarted = false;
        const hasLoader = Boolean(document.querySelector('[data-home-loader]'));

        const startAnimation = () => {
            if (isStarted) return;
            isStarted = true;
            compile();
            if (rendererRef.current) {
                rendererRef.current.setAnimationLoop(animate);
            }
        };

        init();

        if (hasLoader) {
            window.addEventListener('home-loader:reveal', startAnimation, { once: true });
        } else {
            startAnimation();
        }

        return () => {
            window.removeEventListener('home-loader:reveal', startAnimation);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            window.removeEventListener('resize', onWindowResize);
            if (rendererRef.current) {
                rendererRef.current.setAnimationLoop(null);
                rendererRef.current.dispose();
            }
            if (fractalGroupRef.current) {
                gsap.killTweensOf(fractalGroupRef.current.position);
                gsap.killTweensOf(fractalGroupRef.current.scale);
                gsap.killTweensOf(fractalGroupRef.current.rotation);
            }
            chunksRef.current.forEach((chunk) => {
                chunk.mesh.geometry.dispose();
                chunk.material.dispose();
            });
            if (sceneRef.current) sceneRef.current.clear();
        };
    }, []);

    return (
        <div
            style={{
                position: 'absolute',
                width: '100%',
                height: '100%',
                display: 'flex',
                overflow: 'hidden',
                backgroundColor: 'transparent',
                willChange: 'transform',
                transform: 'translateZ(0)',
                cursor: isCenterTarget ? (hoveredInfo ? 'pointer' : 'grab') : 'default',
            }}
        >

            {/* Soft Ambient Backdrop Aura */}
            <div style={{
                position: 'absolute',
                width: '100vmin',
                height: '100vmin',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(110,137,215,0.06) 0%, rgba(255,82,82,0.02) 70%, rgba(0,0,0,0) 100%)',
                filter: 'blur(40px)',
                opacity: 0.6,
                zIndex: 0,
                top: '50%',
                right: isCenterTarget ? '50%' : '-25%',
                transform: isCenterTarget ? 'translate(50%, -50%)' : 'translateY(-50%)',
                transition: 'right 1.05s cubic-bezier(0.22, 1, 0.36, 1), transform 1.05s cubic-bezier(0.22, 1, 0.36, 1)',
                willChange: 'transform, opacity',
                backfaceVisibility: 'hidden',
            }}></div>

            {/* Geometry Stage viewport */}
            <div ref={containerRef} style={{
                position: 'absolute',
                width: '100%',
                height: '100%',
                touchAction: 'none',
                pointerEvents: mode === 'project' || mode === 'contact' ? 'auto' : 'none',
                zIndex: 1,
                willChange: 'transform',
                transform: 'translateZ(0)',
                backfaceVisibility: 'hidden',
            }}></div>

            {mode === 'project' && hoveredInfo && (
                <div className="pointer-events-none hidden sm:block absolute left-1/2 top-1/2 z-20 -translate-y-1/2 translate-x-8 rounded-full border border-white/20 bg-black/65 px-3 py-1.5 font-mono text-[9px] tracking-[0.16em] text-white/75 backdrop-blur-md">
                    <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: hoveredInfo.accentHex }} />
                    {({ '#ff2433': '(255, 36, 51)', '#1ff261': '(31, 242, 97)', '#0056e6': '(0, 86, 230)' })[hoveredInfo.accentHex] ?? hoveredInfo.accentHex}
                </div>
            )}

            {mode === 'project' && projects.map((project, index) => (
                <div key={project.href} ref={(element) => { calloutRefs.current[index] = element; }} className="pointer-events-none absolute left-0 top-0 z-10 hidden items-center gap-2 sm:flex whitespace-nowrap rounded-full border border-white/10 bg-[#08090d]/75 px-2.5 py-1.5 font-mono text-[8px] tracking-[0.12em] text-white/75 backdrop-blur-sm" style={{ opacity: 0, willChange: 'transform, opacity' }}>
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: RGB_ACCENTS[index % RGB_ACCENTS.length].hex }} />
                    <span>{String(index + 1).padStart(2, '0')} / {project.title}</span>
                    <span className="text-white/35">[{['255, 36, 51', '31, 242, 97', '0, 86, 230'][index % 3]}]</span>
                </div>
            ))}

            {mode === 'project' && mobileSelectedInfo && (
                <div className="pointer-events-auto fixed left-4 right-4 top-[54%] z-30 -translate-y-1/2 overflow-hidden rounded-2xl border border-white/15 bg-[#09090d]/95 shadow-[0_24px_70px_rgba(0,0,0,0.8)] backdrop-blur-2xl sm:hidden">
                    <button
                        type="button"
                        onClick={() => setMobileSelectedInfo(null)}
                        aria-label="Close project preview"
                        className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/65 text-lg text-white/80"
                    >
                        ×
                    </button>
                    <div className="relative aspect-[16/9] w-full bg-neutral-950">
                        <Image
                            src={mobileSelectedInfo.project.cover}
                            alt={mobileSelectedInfo.project.title}
                            fill
                            sizes="100vw"
                            className="object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#09090d] via-transparent to-black/10" />
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            const href = mobileSelectedInfo.project.href;
                            activeHrefRef.current = href;
                            window.dispatchEvent(new CustomEvent('rgb:enter-detail', { detail: { href } }));
                            router.push(href);
                        }}
                        className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left"
                    >
                        <span className="min-w-0">
                            <span className="block text-[9px] uppercase tracking-[0.2em] text-white/40">{mobileSelectedInfo.project.categoryTitle}</span>
                            <span className="mt-1 block truncate text-base font-medium text-white">{mobileSelectedInfo.project.title}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.16em] text-white/55">Explore ↗</span>
                    </button>
                </div>
            )}

            {/* Editorial Cursor-Tracked Project Preview Card */}
            {mode === 'project' && (
                <div
                    ref={previewRef}
                    className={`pointer-events-none fixed top-0 left-0 z-30 hidden w-56 sm:block rounded-2xl overflow-hidden bg-[#09090d]/90 backdrop-blur-2xl border shadow-[0_24px_60px_rgba(0,0,0,0.9)] transition-opacity duration-200 ${
                        hoveredInfo ? 'opacity-100' : 'opacity-0'
                    }`}
                    style={{
                        borderColor: hoveredInfo ? `${hoveredInfo.accentHex}66` : 'rgba(255,255,255,0.12)',
                    }}
                >
                    {hoveredInfo && !isIndexHover && (
                        <>
                            <div
                                className="h-[2px] w-full"
                                style={{ backgroundColor: hoveredInfo.accentHex }}
                            />
                            <div className="relative w-full aspect-[16/10] bg-neutral-950 overflow-hidden">
                                <Image
                                    src={hoveredInfo.project.cover}
                                    alt={hoveredInfo.project.title}
                                    fill
                                    sizes="224px"
                                    className="object-cover"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-[#09090d] via-transparent to-black/25" />
                                <span
                                    className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/70 border border-white/10 text-[9px] tracking-[0.2em] text-white/80"
                                    style={{ fontFamily: "'Space Mono', monospace" }}
                                >
                                    {String(hoveredInfo.index + 1).padStart(2, '0')}
                                </span>
                            </div>
                            <div className="px-3.5 pt-2.5 pb-3">
                                <p
                                    className="text-[9px] uppercase tracking-[0.22em] truncate"
                                    style={{
                                        color: hoveredInfo.accentHex,
                                        fontFamily: "'Space Mono', monospace",
                                    }}
                                >
                                    {hoveredInfo.project.categoryTitle}
                                </p>
                                <div className="mt-1 flex items-baseline justify-between gap-2">
                                    <p
                                        className="text-sm font-bold text-white leading-snug tracking-tight truncate"
                                        style={{ fontFamily: "'Space Grotesk', sans-serif" }}
                                    >
                                        {hoveredInfo.project.title}
                                    </p>
                                    <span
                                        className="text-[10px] text-white/40 shrink-0"
                                        style={{ fontFamily: "'Space Mono', monospace" }}
                                    >
                                        ↗
                                    </span>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
