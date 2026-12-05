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
    Raycaster,
    Points,
    AdditiveBlending
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import gsap from 'gsap';

const RGB_ACCENTS = [
    { vec: new Vector3(1.0, 0.14, 0.2), hex: '#ff2433' },  // Red
    { vec: new Vector3(0.12, 0.95, 0.38), hex: '#1ff261' }, // Green
    { vec: new Vector3(0.0, 0.337, 0.902), hex: '#0056e6' },  // Blue
];

// 12-point 3D stroke targets per letter (R, G, B) in mobile group-local coordinates
const CONTACT_LETTERS = [
    // 'R'
    [
        [-0.30,  0.50,  0.04], [-0.30,  0.26,  0.00], [-0.30,  0.02, -0.02], [-0.30, -0.24,  0.02],
        [-0.06,  0.50,  0.06], [ 0.18,  0.46,  0.03], [ 0.26,  0.28, -0.02], [ 0.14,  0.11,  0.04],
        [-0.08,  0.11,  0.02], [ 0.04, -0.02,  0.05], [ 0.16, -0.14,  0.00], [ 0.28, -0.26, -0.03],
    ],
    // 'G'
    [
        [ 0.24,  0.38,  0.03], [ 0.06,  0.50,  0.05], [-0.18,  0.44,  0.01], [-0.30,  0.24, -0.02],
        [-0.32,  0.02,  0.04], [-0.24, -0.18,  0.01], [-0.04, -0.28, -0.02], [ 0.18, -0.22,  0.03],
        [ 0.28, -0.04,  0.05], [ 0.10,  0.04,  0.02], [-0.06,  0.04, -0.01], [ 0.28, -0.18, -0.03],
    ],
    // 'B'
    [
        [-0.30,  0.50,  0.04], [-0.30,  0.26,  0.00], [-0.30,  0.02, -0.02], [-0.30, -0.24,  0.02],
        [-0.06,  0.50,  0.06], [ 0.18,  0.44,  0.03], [ 0.20,  0.26, -0.02], [-0.04,  0.13,  0.04],
        [ 0.22,  0.01,  0.05], [ 0.24, -0.16,  0.00], [ 0.04, -0.26, -0.02], [-0.14, -0.26,  0.02],
    ],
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
    const isMobileViewportRef = useRef(true);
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
    const contactPreviousIndexRef = useRef(0);
    const contactSwitchProgressRef = useRef(1);
    const lastContactTabRef = useRef(-1);
    const aboutIndexRef = useRef(0);
    const homeScrollTargetRef = useRef(0);
    const homeScrollCurrentRef = useRef(0);

    const centeredRef = useRef(centered);
    const expandRef = useRef({ value: centered ? 1 : 0 });
    const hoveredIdxRef = useRef(null);
    const pointerDownPosRef = useRef({ x: 0, y: 0 });
    const contactDragRef = useRef({ active: false, lastX: 0, moved: false });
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
    const logoCameraRightRef = useRef(new Vector3(1, 0, 0));
    const logoCameraUpRef = useRef(new Vector3(0, 1, 0));
    const contactNodesRef = useRef(null);
    const contactNodeDataRef = useRef(null);
    const contactLastNodeTabRef = useRef(-1);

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
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        void main() {
            vLocalPos = position;
            vec4 worldPosition = modelMatrix * vec4(position, 1.0);
            vWorldPos = worldPosition.xyz;
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
    `;

    const chunkFragmentShader = /* glsl */`
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        uniform vec3 uLogoCenter;
        uniform vec3 uCameraRight;
        uniform vec3 uCameraUp;
        uniform float uLogoScale;
        uniform vec3 uHoverColor;
        uniform float uHoverMix;
        uniform float uBaseDim;
        uniform float uContactLetterMode;
        uniform float uActiveLetter;
        uniform float uPreviousLetter;
        uniform float uSwitchProgress;
        uniform float uRotAngle;
        uniform float uTime;

        float hash21(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 34.23);
            return fract(p.x * p.y);
        }

        // Fast segment distance in GLSL
        float dSeg(vec2 p, vec2 a, vec2 b) {
            vec2 pa = p - a, ba = b - a;
            float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
            return length(pa - ba * h);
        }

        // Fast analytic ring/arc distance (zero loop, 1 trig call)
        float dCircleRing(vec2 p, vec2 c, float r) {
            return abs(length(p - c) - r);
        }

        float sdRoundBox(vec2 p, vec2 b, float r) {
            vec2 q = abs(p) - b + r;
            return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
        }

        // Contact channel logos: Email, Instagram, YouTube.
        // Each returns a thin signed-distance stroke for the fractal vertices to trace.
        float evalContactLogo(vec2 p, float channel) {
            if (channel < 0.5) {
                // Envelope: rounded frame and folded flap.
                float frame = abs(sdRoundBox(p, vec2(0.39, 0.25), 0.075));
                float flap = dSeg(p, vec2(-0.34, 0.17), vec2(0.0, -0.04));
                flap = min(flap, dSeg(p, vec2(0.0, -0.04), vec2(0.34, 0.17)));
                return min(frame, flap) - 0.035;
            } else if (channel < 1.5) {
                // Instagram camera glyph: rounded outer frame, lens and flash.
                float outer = abs(sdRoundBox(p, vec2(0.34, 0.34), 0.13));
                float lens = abs(length(p) - 0.145);
                float flash = length(p - vec2(0.19, 0.19));
                return min(min(outer, lens), flash - 0.025) - 0.035;
            } else {
                // YouTube play mark: rounded screen and triangular play symbol.
                float screen = abs(sdRoundBox(p, vec2(0.40, 0.27), 0.13));
                float playA = dSeg(p, vec2(-0.09, -0.15), vec2(-0.09, 0.15));
                float playB = dSeg(p, vec2(-0.09, 0.15), vec2(0.17, 0.0));
                float playC = dSeg(p, vec2(0.17, 0.0), vec2(-0.09, -0.15));
                return min(screen, min(playA, min(playB, playC))) - 0.045;
            }
        }

        void main() {
            vec3 normalColor = vNormal * 0.5 + 0.5;
            vec3 mutedTone = normalColor * 0.35;
            float edgeFalloff = pow(1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0), 2.0);
            mutedTone += vec3(0.02, 0.03, 0.05) * edgeFalloff;

            vec3 standardColor = mix(mutedTone * uBaseDim, uHoverColor * 1.15, clamp(uHoverMix, 0.0, 1.0));

            if (uContactLetterMode > 0.01) {
                // The complete fractal traces one oversized version of the active contact logo.
                // Coordinates are shared across all chunks, so the symbol reads as one composition.
                // Project each transformed shard vertex onto a camera-facing plane
                // centred on the fractal's live world-space origin. This keeps the
                // logo attached to the fractal while it always faces the camera.
                vec3 fromCenter = vWorldPos - uLogoCenter;
                vec2 logoPoint = vec2(
                    dot(fromCenter, uCameraRight),
                    dot(fromCenter, uCameraUp)
                ) / max(uLogoScale, 0.0001) * 1.18;
                float logoDistance = evalContactLogo(logoPoint, uActiveLetter);
                float previousLogoDistance = evalContactLogo(logoPoint, uPreviousLetter);
                float transition = smoothstep(0.0, 1.0, uSwitchProgress);
                float shapeDistance = mix(previousLogoDistance, logoDistance, transition);

                // Individual fractal vertices light up in a randomized bottom-to-top reveal.
                vec2 pointCell = floor(vLocalPos.xy * 118.0);
                float pointSeed = hash21(pointCell + vec2(uActiveLetter * 47.1, floor(vLocalPos.z * 36.0)));
                float onLogo = 1.0 - smoothstep(0.006, 0.032, abs(shapeDistance));
                float logoHeight = clamp((logoPoint.y + 0.48) / 0.96, 0.0, 1.0);
                float rise = clamp(uTime * 0.22, 0.0, 1.0);
                float rowJitter = (pointSeed - 0.5) * 0.14;
                float revealFront = smoothstep(logoHeight - 0.13, logoHeight + 0.02, rise + rowJitter);
                float randomPhase = fract(pointSeed * 13.73);
                float pulse = 0.5 + 0.5 * sin(uTime * 2.6 + randomPhase * 6.2831853);
                float randomGate = step(0.22, hash21(pointCell + floor(uTime * 1.7) + vec2(uActiveLetter * 19.0, 7.0)));
                float logoMask = onLogo * revealFront * randomGate * mix(0.62, 1.0, smoothstep(0.15, 0.9, pulse));
                vec3 channelColor = (uActiveLetter < 0.5)
                    ? vec3(0.72, 0.86, 1.0)
                    : (uActiveLetter < 1.5)
                        ? vec3(1.0, 0.22, 0.48)
                        : vec3(1.0, 0.12, 0.10);
                vec3 previousColor = (uPreviousLetter < 0.5)
                    ? vec3(0.72, 0.86, 1.0)
                    : (uPreviousLetter < 1.5)
                        ? vec3(1.0, 0.22, 0.48)
                        : vec3(1.0, 0.12, 0.10);
                vec3 glyphColor = mix(previousColor, channelColor, transition);
                vec3 nonColorBase = mutedTone * 0.25;
                vec3 letterSurface = mix(standardColor, nonColorBase, clamp(logoMask, 0.0, 1.0));
                gl_FragColor = vec4(mix(standardColor, letterSurface, uContactLetterMode), 1.0);
                return;
            }
            gl_FragColor = vec4(standardColor, 1.0);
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
            return { scale: base * (mobile ? 0.48 : 0.9), x: mobile ? 0 : w * 0.25, y: mobile ? h * 0.04 : h * 0.06, rotationZ: Math.PI / 2 };
        }
        if (nextMode === 'contact') {
            return { scale: base * (mobile ? 0.62 : 0.58), x: mobile ? 0 : w * 0.39, y: mobile ? 0 : 0, rotationZ: mobile ? 0 : Math.PI / 2 };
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
        const isMobileView = (layoutViewportRef.current.width || window.innerWidth) < 640;
        const interactive = nextMode === 'project' || (nextMode === 'contact' && !isMobileView);
        if (controls) {
            controls.enabled = interactive;
            controls.enableRotate = nextMode === 'project';
            controls.autoRotate = nextMode === 'project';
            controls.autoRotateSpeed = 0.4;
        }
        if (nextMode === 'home') {
            const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            const y = window.scrollY;
            homeScrollTargetRef.current = y < 40 ? 0 : Math.max(0, Math.min(1, y / maxScroll));
            if (y < 40) homeScrollCurrentRef.current = 0;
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
            if (!Number.isNaN(idx)) {
                const next = ((idx % 3) + 3) % 3;
                if (next !== contactIndexRef.current) {
                    contactPreviousIndexRef.current = contactIndexRef.current;
                    contactIndexRef.current = next;
                    contactSwitchProgressRef.current = 0;
                }
            }
        };
        const onAboutSelect = (event) => {
            const idx = Number(event.detail?.index);
            if (!Number.isNaN(idx)) aboutIndexRef.current = ((idx % 3) + 3) % 3;
        };
        const onHomeScroll = () => {
            if (typeof window === 'undefined') return;
            const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
            homeScrollTargetRef.current = Math.max(0, Math.min(1, window.scrollY / maxScroll));
        };
        onHomeScroll();
        window.addEventListener('scroll', onHomeScroll, { passive: true });
        window.addEventListener('rgb:about-select', onAboutSelect);
        window.addEventListener('rgb:contact-select', onContactSelect);
        window.addEventListener('rgb:index-hover', onIndexHover);
        window.addEventListener('rgb:index-clear', onIndexClear);
        return () => {
            window.removeEventListener('scroll', onHomeScroll);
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
            if (modeRef.current === 'contact' && isMobileViewportRef.current && contactDragRef.current.active) {
                const dx = e.clientX - contactDragRef.current.lastX;
                contactDragRef.current.lastX = e.clientX;
                if (Math.abs(dx) > 0.1) {
                    contactDragRef.current.moved = true;
                    if (fractalGroupRef.current) fractalGroupRef.current.rotation.y += dx * 0.008;
                }
                return;
            }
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
            const isContactCanvasHit = modeRef.current === 'contact' && isMobileViewportRef.current
                ? Boolean(containerRef.current?.contains(e.target))
                : e.target === rendererRef.current.domElement;
            if (!isContactCanvasHit) return;
            pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
            if (modeRef.current === 'contact' && isMobileViewportRef.current) {
                contactDragRef.current = { active: true, lastX: e.clientX, moved: false };
                try { rendererRef.current.domElement.setPointerCapture(e.pointerId); } catch {}
            }
        };

        const handlePointerUp = (e) => {
            if (modeRef.current === 'contact' && isMobileViewportRef.current && cameraRef.current && rendererRef.current) {
                const wasDragged = contactDragRef.current.moved;
                contactDragRef.current.active = false;
                try {
                    if (rendererRef.current.domElement.hasPointerCapture(e.pointerId)) {
                        rendererRef.current.domElement.releasePointerCapture(e.pointerId);
                    }
                } catch {}
                if (wasDragged) return;
                if (!containerRef.current?.contains(e.target) && e.target !== rendererRef.current.domElement) return;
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
            if (modeRef.current !== 'project' || !cameraRef.current || !rendererRef.current) return;
            if (e.target !== rendererRef.current.domElement) return;

            const distMoved = Math.hypot(
                e.clientX - pointerDownPosRef.current.x,
                e.clientY - pointerDownPosRef.current.y
            );
            if (distMoved > 10) return;

            const nx = (e.clientX / window.innerWidth) * 2 - 1;
            const ny = -((e.clientY / window.innerHeight) * 2 - 1);
            raycasterRef.current.setFromCamera(new Vector2(nx, ny), cameraRef.current);
            const hits = raycasterRef.current.intersectObjects(chunkMeshesRef.current, false);
            if (hits.length > 0) {
                const hitChunk = chunksRef.current.find((chunk) => chunk.index === hits[0].object.userData?.chunkIndex);
                const hitProject = hitChunk?.project;
                if (hitProject?.href) {
                    activeHrefRef.current = hitProject.href;
                    window.dispatchEvent(new CustomEvent('rgb:enter-detail', { detail: { href: hitProject.href } }));
                    router.push(hitProject.href);
                }
            }
        };

        window.addEventListener('pointermove', handlePointerMove, { passive: true });
        window.addEventListener('pointerleave', clearPointerHover);
        window.addEventListener('pointerdown', handlePointerDown, { passive: true });
        const handlePointerCancel = () => {
            contactDragRef.current.active = false;
            contactDragRef.current.moved = false;
        };

        window.addEventListener('pointerup', handlePointerUp);
        window.addEventListener('pointercancel', handlePointerCancel);
        return () => {
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerleave', clearPointerHover);
            window.removeEventListener('pointerdown', handlePointerDown);
            window.removeEventListener('pointerup', handlePointerUp);
            window.removeEventListener('pointercancel', handlePointerCancel);
        };
    }, [router]);


    function init() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        layoutViewportRef.current = { width: w, height: h };
        isMobileViewportRef.current = w < 640;
        isMobileViewportRef.current = w < 640;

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
            alpha: true,
            preserveDrawingBuffer: true
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.5 : 2));
        renderer.setSize(w, h);
        renderer.domElement.dataset.rgbFractalCanvas = "1";
        rendererRef.current = renderer;

        if (containerRef.current) {
            containerRef.current.innerHTML = '';
            containerRef.current.appendChild(renderer.domElement);
            const canvas = renderer.domElement;
            canvas.style.willChange = 'transform';
            canvas.style.transform = 'translateZ(0)';
            canvas.style.backfaceVisibility = 'hidden';
            // OrbitControls sets touch-action:none on connect. Override it for
            // mobile Contact so horizontal pointer drags rotate the fractal
            // while vertical gestures remain available to the page scroller.
            if (modeRef.current === 'contact' && isMobileViewportRef.current) {
                canvas.style.pointerEvents = 'auto';
                canvas.style.touchAction = 'pan-y';
                canvas.style.width = '100%';
                canvas.style.height = '100%';
            }
        }

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.enableZoom = false;
        controls.enablePan = false;
        // Project mode supports direct one-finger/two-finger rotation on mobile.
        controls.enableRotate = modeRef.current === 'project';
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

            const chunkGeom = new BufferGeometry();
            chunkGeom.setAttribute('position', new BufferAttribute(new Float32Array(bucket.positions), 3));
            chunkGeom.setAttribute('normal', new BufferAttribute(new Float32Array(bucket.normals), 3));

            const accent = RGB_ACCENTS[c % RGB_ACCENTS.length];
            const mat = new ShaderMaterial({
                vertexShader: chunkVertexShader,
                fragmentShader: chunkFragmentShader,
                wireframe: settings.wireframe,
                uniforms: {
                    uHoverColor: { value: accent.vec.clone() },
                    uHoverMix: { value: 0.34 },
                    uBaseDim: { value: 1.0 },
                    uContactLetterMode: { value: 0.0 },
                    uActiveLetter: { value: 0.0 },
                    uPreviousLetter: { value: 0.0 },
                    uSwitchProgress: { value: 1.0 },
                    uRotAngle: { value: 0.0 },
                    uTime: { value: 0.0 },
                    uLogoCenter: { value: new Vector3() },
                    uCameraRight: { value: new Vector3(1, 0, 0) },
                    uCameraUp: { value: new Vector3(0, 1, 0) },
                    uLogoScale: { value: 1.0 },
                },
            });

            let cx = 0, cy = 0, cz = 0;
            const vCount = Math.max(1, bucket.positions.length / 3);
            for (let p = 0; p < bucket.positions.length; p += 3) {
                cx += bucket.positions[p];
                cy += bucket.positions[p + 1];
                cz += bucket.positions[p + 2];
            }
            const centroid = new Vector3(cx / vCount, cy / vCount, cz / vCount);

            const project = list[c] || null;
            const chunkMesh = new Mesh(chunkGeom, mat);
            chunkMesh.userData = { chunkIndex: c, project, accentHex: accent.hex };
            group.add(chunkMesh);

            createdChunks.push({
                index: c,
                dir: chunkDirs[c],
                centroid,
                mesh: chunkMesh,
                material: mat,
                project,
                accentHex: accent.hex,
                accentVec: accent.vec.clone(),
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

        // Build gravitational fractal node cloud for mobile /contact logos (Email, Instagram, YouTube)
        const NODE_COUNT = 420;
        const sampleSeg = (ax, ay, bx, by, t) => [ax + (bx - ax) * t, ay + (by - ay) * t];
        const sampleRoundRect = (hw, hh, r, t) => {
            const p = ((t % 1) + 1) % 1;
            const seg = Math.floor(p * 8);
            const u = (p * 8) - seg;
            const sx = hw - r, sy = hh - r;
            if (seg === 0) return sampleSeg(-sx, hh, sx, hh, u);
            if (seg === 1) { const a = Math.PI * 0.5 - u * Math.PI * 0.5; return [sx + Math.cos(a) * r, sy + Math.sin(a) * r]; }
            if (seg === 2) return sampleSeg(hw, sy, hw, -sy, u);
            if (seg === 3) { const a = -u * Math.PI * 0.5; return [sx + Math.cos(a) * r, -sy + Math.sin(a) * r]; }
            if (seg === 4) return sampleSeg(sx, -hh, -sx, -hh, u);
            if (seg === 5) { const a = -Math.PI * 0.5 - u * Math.PI * 0.5; return [-sx + Math.cos(a) * r, -sy + Math.sin(a) * r]; }
            if (seg === 6) return sampleSeg(-hw, -sy, -hw, sy, u);
            const a = Math.PI - u * Math.PI * 0.5;
            return [-sx + Math.cos(a) * r, sy + Math.sin(a) * r];
        };
        const targets0 = new Float32Array(NODE_COUNT * 3); // Email
        const targets1 = new Float32Array(NODE_COUNT * 3); // Instagram
        const targets2 = new Float32Array(NODE_COUNT * 3); // YouTube
        const curPos = new Float32Array(NODE_COUNT * 3);
        const vel = new Float32Array(NODE_COUNT * 3);
        const nodeColors = new Float32Array(NODE_COUNT * 3);
        const nodeSeeds = new Float32Array(NODE_COUNT);

        for (let n = 0; n < NODE_COUNT; n++) {
            const t = n / NODE_COUNT;
            const zJitter = ((n * 17) % 19 - 9) * 0.0055;
            const col = RGB_ACCENTS[n % 3].vec;
            nodeColors[n * 3] = col.x;
            nodeColors[n * 3 + 1] = col.y;
            nodeColors[n * 3 + 2] = col.z;
            nodeSeeds[n] = ((n * 73) % 100) / 100;

            // 0: Email (outer rounded envelope + V flap)
            let p0;
            if (t < 0.62) {
                p0 = sampleRoundRect(0.32, 0.22, 0.05, t / 0.62);
            } else if (t < 0.81) {
                p0 = sampleSeg(-0.27, 0.16, 0.0, -0.02, (t - 0.62) / 0.19);
            } else {
                p0 = sampleSeg(0.0, -0.02, 0.27, 0.16, (t - 0.81) / 0.19);
            }
            targets0[n * 3] = p0[0];
            targets0[n * 3 + 1] = p0[1];
            targets0[n * 3 + 2] = zJitter;

            // 1: Instagram (rounded frame + center lens circle + top-right dot)
            let p1;
            if (t < 0.56) {
                p1 = sampleRoundRect(0.26, 0.26, 0.075, t / 0.56);
            } else if (t < 0.92) {
                const a = ((t - 0.56) / 0.36) * Math.PI * 2;
                p1 = [Math.cos(a) * 0.115, Math.sin(a) * 0.115];
            } else {
                const a = ((t - 0.92) / 0.08) * Math.PI * 2;
                p1 = [0.165 + Math.cos(a) * 0.024, 0.165 + Math.sin(a) * 0.024];
            }
            targets1[n * 3] = p1[0];
            targets1[n * 3 + 1] = p1[1];
            targets1[n * 3 + 2] = zJitter;

            // 2: YouTube (wide rounded frame + center play triangle)
            let p2;
            if (t < 0.64) {
                p2 = sampleRoundRect(0.34, 0.23, 0.065, t / 0.64);
            } else {
                const u = (t - 0.64) / 0.36;
                if (u < 0.333) p2 = sampleSeg(-0.075, 0.105, 0.115, 0.0, u / 0.333);
                else if (u < 0.666) p2 = sampleSeg(0.115, 0.0, -0.075, -0.105, (u - 0.333) / 0.333);
                else p2 = sampleSeg(-0.075, -0.105, -0.075, 0.105, (u - 0.666) / 0.334);
            }
            targets2[n * 3] = p2[0];
            targets2[n * 3 + 1] = p2[1];
            targets2[n * 3 + 2] = zJitter;

            // Initial scattered orbit
            const initA = t * Math.PI * 2;
            curPos[n * 3] = Math.cos(initA) * 0.38;
            curPos[n * 3 + 1] = Math.sin(initA) * 0.38;
            curPos[n * 3 + 2] = zJitter;
        }

        const nodeGeom = new BufferGeometry();
        nodeGeom.setAttribute('position', new BufferAttribute(curPos, 3));
        nodeGeom.setAttribute('aColor', new BufferAttribute(nodeColors, 3));
        nodeGeom.setAttribute('aSeed', new BufferAttribute(nodeSeeds, 1));

        const nodeMat = new ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            uniforms: {
                uOpacity: { value: 0.0 },
                uTime: { value: 0.0 },
                uAccent: { value: RGB_ACCENTS[0].vec.clone() },
            },
            vertexShader: /* glsl */`
                attribute vec3 aColor;
                attribute float aSeed;
                varying vec3 vColor;
                varying float vSeed;
                uniform float uTime;
                void main() {
                    vColor = aColor;
                    vSeed = aSeed;
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    float pulse = 0.85 + 0.3 * sin(uTime * 3.0 + aSeed * 6.2831);
                    gl_PointSize = (5.2 + aSeed * 3.2) * pulse;
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: /* glsl */`
                varying vec3 vColor;
                varying float vSeed;
                uniform float uOpacity;
                uniform vec3 uAccent;
                void main() {
                    vec2 uv = gl_PointCoord - vec2(0.5);
                    float d = length(uv);
                    if (d > 0.5) discard;
                    float core = smoothstep(0.5, 0.06, d);
                    vec3 col = mix(vColor, mix(vColor, uAccent, 0.45), 0.5) + vec3(0.28) * smoothstep(0.22, 0.0, d);
                    gl_FragColor = vec4(col, core * uOpacity);
                }
            `,
        });

        const contactNodes = new Points(nodeGeom, nodeMat);
        contactNodes.visible = false;
        contactNodes.frustumCulled = false;
        group.add(contactNodes);
        contactNodesRef.current = contactNodes;
        contactNodeDataRef.current = {
            count: NODE_COUNT,
            targets: [targets0, targets1, targets2],
            curPos,
            vel,
            seeds: nodeSeeds,
        };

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
        const isMobileHome = modeRef.current === 'home' && isMobileViewportRef.current;
        const isMobileContactFrame = modeRef.current === 'contact' && isMobileViewportRef.current;
        let contactCamRight = null;
        let contactCamUp = null;
        let contactCamFwd = null;

        if (isMobileContactFrame) {
            const invQ = group.quaternion.clone().invert();
            contactCamRight = logoCameraRightRef.current.clone().applyQuaternion(invQ).normalize();
            contactCamUp = logoCameraUpRef.current.clone().applyQuaternion(invQ).normalize();
            contactCamFwd = contactCamRight.clone().cross(contactCamUp).normalize();

            const nodesMesh = contactNodesRef.current;
            const nodeData = contactNodeDataRef.current;
            if (nodesMesh && nodeData) {
                nodesMesh.visible = true;
                const elapsed = clockRef.current?.elapsedTime ?? 0;
                const currentTab = contactIndexRef.current % 3;
                const mat = nodesMesh.material;
                mat.uniforms.uOpacity.value += (0.95 - mat.uniforms.uOpacity.value) * 0.12;
                mat.uniforms.uTime.value = elapsed;
                mat.uniforms.uAccent.value.lerp(RGB_ACCENTS[currentTab].vec, 0.1);

                // Gravitational impulse when switching contact channel
                if (contactLastNodeTabRef.current !== currentTab) {
                    const prev = contactLastNodeTabRef.current;
                    contactLastNodeTabRef.current = currentTab;
                    if (prev !== -1) {
                        for (let n = 0; n < nodeData.count; n++) {
                            const i3 = n * 3;
                            const px = nodeData.curPos[i3];
                            const py = nodeData.curPos[i3 + 1];
                            const len = Math.max(0.05, Math.hypot(px, py));
                            // Swirl + radial burst before gravity pulls nodes into the next logo
                            nodeData.vel[i3] += (-py / len) * 0.038 + (px / len) * 0.022;
                            nodeData.vel[i3 + 1] += (px / len) * 0.038 + (py / len) * 0.022;
                        }
                    }
                }

                const tgt = nodeData.targets[currentTab];
                const posAttr = nodesMesh.geometry.getAttribute('position');
                for (let n = 0; n < nodeData.count; n++) {
                    const i3 = n * 3;
                    const seed = nodeData.seeds[n];
                    const tx = tgt[i3];
                    const ty = tgt[i3 + 1];
                    const tz = tgt[i3 + 2];

                    // Transform target from camera plane into group local space
                    const wx = contactCamRight.x * tx + contactCamUp.x * ty + contactCamFwd.x * (tz + 0.12);
                    const wy = contactCamRight.y * tx + contactCamUp.y * ty + contactCamFwd.y * (tz + 0.12);
                    const wz = contactCamRight.z * tx + contactCamUp.z * ty + contactCamFwd.z * (tz + 0.12);

                    const dx = wx - nodeData.curPos[i3];
                    const dy = wy - nodeData.curPos[i3 + 1];
                    const dz = wz - nodeData.curPos[i3 + 2];

                    // Gravitational pull + subtle micro-orbit breath
                    const pull = 0.095 + seed * 0.035;
                    const swirl = 0.0014 * Math.sin(elapsed * 2.2 + seed * 12.0);
                    nodeData.vel[i3] = (nodeData.vel[i3] + dx * pull - dy * swirl) * 0.74;
                    nodeData.vel[i3 + 1] = (nodeData.vel[i3 + 1] + dy * pull + dx * swirl) * 0.74;
                    nodeData.vel[i3 + 2] = (nodeData.vel[i3 + 2] + dz * pull) * 0.74;

                    nodeData.curPos[i3] += nodeData.vel[i3];
                    nodeData.curPos[i3 + 1] += nodeData.vel[i3 + 1];
                    nodeData.curPos[i3 + 2] += nodeData.vel[i3 + 2];
                }
                posAttr.needsUpdate = true;
            }
        } else if (contactNodesRef.current) {
            const nodesMesh = contactNodesRef.current;
            nodesMesh.material.uniforms.uOpacity.value += (0.0 - nodesMesh.material.uniforms.uOpacity.value) * 0.18;
            if (nodesMesh.material.uniforms.uOpacity.value < 0.01) {
                nodesMesh.visible = false;
            }
            contactLastNodeTabRef.current = -1;
        }

        if (isMobileHome) {
            homeScrollCurrentRef.current += (homeScrollTargetRef.current - homeScrollCurrentRef.current) * 0.1;
            const h = layoutViewportRef.current.height || window.innerHeight;
            const w = layoutViewportRef.current.width || window.innerWidth;
            const base = Math.min(w, h);
            const p = homeScrollCurrentRef.current;
            const enterScroll = Math.min(1, p / 0.12);
            const smoothEnter = enterScroll * enterScroll * (3 - 2 * enterScroll);
            const targetY = (-h * 0.08) * (1 - smoothEnter);
            const targetScale = base * (0.64 - 0.04 * smoothEnter);
            group.position.x += (0 - group.position.x) * 0.12;
            group.position.y += (targetY - group.position.y) * 0.12;
            const nextS = group.scale.x + (targetScale - group.scale.x) * 0.12;
            group.scale.setScalar(nextS);
        }

        for (let i = 0; i < chunks.length; i++) {
            const chunk = chunks[i];
            const isHovered = hoveredIdxRef.current === chunk.index;

            if (isMobileHome) {
                const elapsed = clockRef.current?.elapsedTime ?? 0;
                const p = homeScrollCurrentRef.current;
                const total = Math.max(1, chunks.length);
                const tNorm = total === 1 ? 0.5 : i / (total - 1);
                const smooth = (a, b, x) => {
                    const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
                    return u * u * (3 - 2 * u);
                };

                // Keyframe 1 (Works ~0.33): spiral constellation
                const spAngle = i * 0.72 + elapsed * 0.18;
                const spR = 0.42 + tNorm * 0.52;
                const k1s = 0.74;
                const k1x = Math.cos(spAngle) * spR - chunk.centroid.x * k1s;
                const k1y = Math.sin(spAngle) * spR * 0.85 - chunk.centroid.y * k1s;
                const k1z = (tNorm - 0.5) * 0.36 - chunk.centroid.z * k1s;

                // Keyframe 2 (About ~0.68): 3-ring orbital gyroscope
                const ring = chunk.index % 3;
                const ringMembers = Math.max(1, Math.ceil(total / 3));
                const posInRing = Math.floor(chunk.index / 3);
                const orbAngle = (posInRing / ringMembers) * Math.PI * 2 + elapsed * (ring === 1 ? -0.24 : 0.2);
                const orbR = 0.42 + ring * 0.22;
                const orbTilt = ring === 0 ? 0.8 : ring === 1 ? -0.75 : 1.2;
                const k2s = 0.72;
                const k2x = Math.cos(orbAngle) * orbR - chunk.centroid.x * k2s;
                const k2y = Math.sin(orbAngle) * orbR * Math.cos(orbTilt) - chunk.centroid.y * k2s;
                const k2z = Math.sin(orbAngle) * orbR * Math.sin(orbTilt) - chunk.centroid.z * k2s;

                // Keyframe 3 (Footer ~1.0): centered 3D crystalline starburst
                const k3s = 0.70;
                const lat = (tNorm - 0.5) * Math.PI * 0.85;
                const lon = i * 2.39996 + elapsed * 0.25;
                const starR = 0.62 + (i % 2 === 0 ? 0.22 : -0.10);
                const k3x = Math.cos(lat) * Math.cos(lon) * starR - chunk.centroid.x * k3s;
                const k3y = Math.sin(lat) * starR - 0.32 - chunk.centroid.y * k3s;
                const k3z = Math.cos(lat) * Math.sin(lon) * starR - chunk.centroid.z * k3s;

                const w1 = smooth(0.02, 0.33, p);
                const w2 = smooth(0.33, 0.68, p);
                const w3 = smooth(0.68, 0.98, p);

                let tx = k1x * w1;
                let ty = k1y * w1;
                let tz = k1z * w1;
                let formationScale = 1.0 + (k1s - 1.0) * w1;

                tx = tx * (1 - w2) + k2x * w2;
                ty = ty * (1 - w2) + k2y * w2;
                tz = tz * (1 - w2) + k2z * w2;
                formationScale = formationScale * (1 - w2) + k2s * w2;

                tx = tx * (1 - w3) + k3x * w3;
                ty = ty * (1 - w3) + k3y * w3;
                tz = tz * (1 - w3) + k3z * w3;
                formationScale = formationScale * (1 - w3) + k3s * w3;

                const targetHover = 0.45 * w1 + 0.58 * w2 + 0.78 * w3;
                const targetDim = 1.0 - 0.35 * w1 + 0.10 * w2 + 0.15 * w3;

                chunk.openVal += (0 - chunk.openVal) * 0.14;
                chunk.hoverMix += (targetHover - chunk.hoverMix) * 0.14;
                chunk.mesh.position.x += (tx - chunk.mesh.position.x) * 0.16;
                chunk.mesh.position.y += (ty - chunk.mesh.position.y) * 0.16;
                chunk.mesh.position.z += (tz - chunk.mesh.position.z) * 0.16;
                chunk.mesh.rotation.x += (0 - chunk.mesh.rotation.x) * 0.18;
                chunk.mesh.rotation.y += (0 - chunk.mesh.rotation.y) * 0.18;
                chunk.mesh.rotation.z += (0 - chunk.mesh.rotation.z) * 0.18;
                const nextScale = chunk.mesh.scale.x + (formationScale - chunk.mesh.scale.x) * 0.16;
                chunk.mesh.scale.setScalar(nextScale);
                chunk.mesh.visible = true;
                chunk.material.uniforms.uHoverColor.value.lerp(chunk.accentVec, 0.16);
                chunk.material.uniforms.uHoverMix.value = chunk.hoverMix;
                chunk.material.uniforms.uBaseDim.value += (targetDim - chunk.material.uniforms.uBaseDim.value) * 0.14;
                chunk.material.uniforms.uContactLetterMode.value = 0.0;
                continue;
            }

            if (expand < 0.01) {
                chunk.openVal += (0 - chunk.openVal) * 0.14;
                chunk.hoverMix += (0 - chunk.hoverMix) * 0.14;
                chunk.mesh.position.x += (0 - chunk.mesh.position.x) * 0.16;
                chunk.mesh.position.y += (0 - chunk.mesh.position.y) * 0.16;
                chunk.mesh.position.z += (0 - chunk.mesh.position.z) * 0.16;
                chunk.mesh.rotation.x += (0 - chunk.mesh.rotation.x) * 0.18;
                chunk.mesh.rotation.y += (0 - chunk.mesh.rotation.y) * 0.18;
                chunk.mesh.rotation.z += (0 - chunk.mesh.rotation.z) * 0.18;
                const nextScale = chunk.mesh.scale.x + (1 - chunk.mesh.scale.x) * 0.14;
                chunk.mesh.scale.setScalar(nextScale);
                chunk.mesh.visible = true;
                chunk.material.uniforms.uHoverMix.value = chunk.hoverMix;
                chunk.material.uniforms.uBaseDim.value += (1.0 - chunk.material.uniforms.uBaseDim.value) * 0.14;
                chunk.material.uniforms.uContactLetterMode.value = 0.0;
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

            const isMobileContact = modeRef.current === 'contact' && isMobileViewportRef.current;
            const isMobileAbout = modeRef.current === 'about' && isMobileViewportRef.current;

            // The Contact logo is a shader overlay on the shared fractal.
            // Clear it immediately on every non-Contact mode, including About's
            // dedicated animation branch, which otherwise bypasses the fade-out.
            if (!isMobileContact) {
                chunk.material.uniforms.uContactLetterMode.value = 0.0;
            }
            const isContactColorMatch = isMobileContact && (chunk.index % 3 === contactIndexRef.current);
            const isAboutColorMatch = isMobileAbout && (chunk.index % 3 === aboutIndexRef.current);
            const elapsed = clockRef.current?.elapsedTime ?? 0;
            let targetHover = isHovered ? 1.0 : (modeRef.current === 'project' ? 0.08 : 0.34);
            let formationScale = 1.0;

            if (modeRef.current === 'detail' && chunk.targetOpacity === 1) {
                targetHover = 1.0;
            }

            if (isMobileAbout) {
                // Restore each shard's canonical RGB accent after leaving the
                // Contact channel shader so About never inherits a selected channel hue.
                chunk.material.uniforms.uHoverColor.value.lerp(chunk.accentVec, 0.18);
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
                formationScale = isAboutColorMatch ? 0.68 : 0.50;
            } else if (isMobileContact) {
                // All fractal pieces revolve in 3 concentric RGB circles parallel to the camera
                // around the central gravitational node logo.
                chunk.material.uniforms.uContactLetterMode.value = 0.0;
                const ringIdx = chunk.index % 3;
                chunk.material.uniforms.uHoverColor.value.lerp(RGB_ACCENTS[ringIdx].vec, 0.18);

                const inRingIndex = Math.floor(chunk.index / 3);
                const perRingCount = Math.max(1, Math.ceil((chunks.length - ringIdx) / 3));
                const speeds = [0.36, -0.25, 0.17];
                const radii = [0.54, 0.74, 0.94];
                const angle = elapsed * speeds[ringIdx] + (inRingIndex / perRingCount) * Math.PI * 2 + ringIdx * 0.7;
                const radius = radii[ringIdx];
                const cx = Math.cos(angle) * radius;
                const cy = Math.sin(angle) * radius;
                const cz = -0.16 - ringIdx * 0.06;
                const targetX = contactCamRight.x * cx + contactCamUp.x * cy + contactCamFwd.x * cz;
                const targetY = contactCamRight.y * cx + contactCamUp.y * cy + contactCamFwd.y * cz;
                const targetZ = contactCamRight.z * cx + contactCamUp.z * cy + contactCamFwd.z * cz;
                const damping = 0.09;
                chunk.mesh.position.x += (targetX - chunk.mesh.position.x) * damping;
                chunk.mesh.position.y += (targetY - chunk.mesh.position.y) * damping;
                chunk.mesh.position.z += (targetZ - chunk.mesh.position.z) * damping;
                chunk.mesh.rotation.set(0, 0, angle + Math.PI * 0.5);
                targetHover = 0.92;
                formationScale = 0.56;
            } else {
                lastContactTabRef.current = -1;
                contactPreviousIndexRef.current = contactIndexRef.current;
                contactSwitchProgressRef.current = 1.0;
                chunk.material.uniforms.uContactLetterMode.value += (0.0 - chunk.material.uniforms.uContactLetterMode.value) * 0.16;
                chunk.material.uniforms.uHoverColor.value.lerp(chunk.accentVec, 0.16);
                chunk.material.uniforms.uTime.value = elapsed;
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
            const detailScale = detailSelected ? (isMobileViewportRef.current ? 1.32 : 1.58) : 1;
            const projectHoverScale = (modeRef.current === 'project' && isHovered) ? 1.16 : 1.0;
            chunk.mesh.scale.setScalar(detailScale * projectHoverScale * formationScale * (1 + chunk.hoverMix * 0.06));
            chunk.mesh.visible = modeRef.current !== 'detail' || chunk.targetOpacity === 1;
            chunk.material.uniforms.uHoverMix.value = chunk.hoverMix;
            chunk.material.uniforms.uBaseDim.value = (modeRef.current === 'project' || isMobileAbout || isMobileContact) ? 0.42 : 1.0;
        }
    }

    function animate() {
        if (controlsRef.current) controlsRef.current.update();

        // Keep the contact mark centred on the fractal in world space while
        // orienting its projected shape to the camera on every rendered frame.
        if (modeRef.current === 'contact' && isMobileViewportRef.current &&
            fractalGroupRef.current && cameraRef.current) {
            const group = fractalGroupRef.current;
            const camera = cameraRef.current;
            group.updateMatrixWorld(true);
            camera.updateMatrixWorld(true);
            const logoCenter = group.getWorldPosition(scratchWorldDir.current);
            const cameraRight = logoCameraRightRef.current.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
            const cameraUp = logoCameraUpRef.current.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
            const logoScale = group.getWorldScale(scratchChunkPos.current).x;
            for (const chunk of chunksRef.current) {
                const uniforms = chunk.material.uniforms;
                uniforms.uLogoCenter.value.copy(logoCenter);
                uniforms.uCameraRight.value.copy(cameraRight);
                uniforms.uCameraUp.value.copy(cameraUp);
                uniforms.uLogoScale.value = logoScale;
            }
        }

        const clock = clockRef.current;
        const delta = clock ? clock.getDelta() : 0.016;

        cursorWorldCurrentRef.current.lerp(cursorWorldTargetRef.current, 0.14);
        cursorActiveCurrentRef.current += (cursorActiveTargetRef.current - cursorActiveCurrentRef.current) * 0.12;

        if (fractalGroupRef.current && settings.autoRotate && modeRef.current === 'home') {
            fractalGroupRef.current.rotation.y += Math.PI * 0.03 * delta;
        }
        if (fractalGroupRef.current && modeRef.current === 'about') {
            fractalGroupRef.current.rotation.y += -Math.PI * 0.008 * delta;
        }

        updateSplitChunks();

        if (rendererRef.current && sceneRef.current && cameraRef.current) {
            rendererRef.current.render(sceneRef.current, cameraRef.current);
        }
    }

    useEffect(() => {
        let isStarted = false;
        const hasLoader = Boolean(document.querySelector('[data-home-loader]')) && document.documentElement.dataset.rgbLoaderRevealed !== 'true';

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
            }
            if (fractalGroupRef.current) {
                gsap.killTweensOf(fractalGroupRef.current.position);
                gsap.killTweensOf(fractalGroupRef.current.scale);
                gsap.killTweensOf(fractalGroupRef.current.rotation);
                gsap.killTweensOf(expandRef.current);
                if (cameraRef.current) gsap.killTweensOf(cameraRef.current.position);
            }
            chunksRef.current.forEach((chunk) => {
                chunk.mesh.geometry.dispose();
                chunk.material.dispose();
            });
            if (sceneRef.current) sceneRef.current.clear();
            // Release GPU resources only after geometries/materials were disposed
            // (renderer.dispose() detaches their dispose listeners).
            if (controlsRef.current) controlsRef.current.dispose();
            if (rendererRef.current) {
                rendererRef.current.dispose();
                rendererRef.current.forceContextLoss();
            }
        };
    }, []);

    return (
        <div
            style={{
                position: mode === 'contact' && isMobileViewportRef.current ? 'fixed' : 'absolute',
                inset: mode === 'contact' && isMobileViewportRef.current ? 0 : undefined,
                width: '100%',
                height: mode === 'contact' && isMobileViewportRef.current ? '100dvh' : '100%',
                display: 'flex',
                overflow: 'hidden',
                backgroundColor: 'transparent',
                willChange: 'transform',
                transform: 'translateZ(0)',
                zIndex: mode === 'contact' && isMobileViewportRef.current ? 1 : undefined,
                pointerEvents: mode === 'contact' && isMobileViewportRef.current ? 'none' : undefined,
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
                touchAction: mode === 'contact' && isMobileViewportRef.current ? 'pan-y' : 'none',
                pointerEvents: mode === 'project' || (mode === 'contact' && isMobileViewportRef.current) ? 'auto' : 'none',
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
