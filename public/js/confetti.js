/**
 * ============================================================================
 * WINNER CELEBRATION & MOBILE-OPTIMIZED FIREWORKS ENGINE
 * Adapts particle density and cadence for smooth 60 FPS celebrations on phones,
 * respects prefers-reduced-motion, and pauses cleanly when backgrounded.
 * ============================================================================
 */
import { getActivePalette } from './state.js';

let celebrationTimeouts = [];
let celebrationInterval = null;

export function clearCelebrationTimeouts() {
    celebrationTimeouts.forEach(t => clearTimeout(t));
    celebrationTimeouts = [];

    if (celebrationInterval) {
        clearInterval(celebrationInterval);
        celebrationInterval = null;
    }

    if (typeof confetti === 'function' && typeof confetti.reset === 'function') {
        confetti.reset();
    }
}

export function launchJackpotConfetti(winnerColor) {
    if (typeof confetti !== 'function') return;

    clearCelebrationTimeouts();

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768;
    const density = prefersReducedMotion ? 0.35 : (isMobile ? 0.55 : 1);
    const scaleCount = (n) => Math.max(12, Math.round(n * density));

    const activeColors = getActivePalette();
    const colors = [
        winnerColor || activeColors[0],
        ...activeColors,
        '#FFD700',
        '#FFFFFF'
    ];

    // 1. Opening Dual Side Cannons
    confetti({
        particleCount: scaleCount(80),
        angle: 60,
        spread: 68,
        startVelocity: isMobile ? 48 : 58,
        origin: { x: 0.04, y: 0.68 },
        colors,
        zIndex: 9999
    });
    confetti({
        particleCount: scaleCount(80),
        angle: 120,
        spread: 68,
        startVelocity: isMobile ? 48 : 58,
        origin: { x: 0.96, y: 0.68 },
        colors,
        zIndex: 9999
    });

    if (prefersReducedMotion) return;

    // 2. Center Golden Star Burst (260ms)
    celebrationTimeouts.push(setTimeout(() => {
        if (document.hidden) return;
        confetti({
            particleCount: scaleCount(65),
            spread: 360,
            ticks: 95,
            gravity: 0.55,
            decay: 0.92,
            startVelocity: isMobile ? 30 : 38,
            shapes: ['star'],
            scalar: isMobile ? 1.15 : 1.35,
            origin: { x: 0.5, y: 0.36 },
            colors,
            zIndex: 9999
        });
    }, 260));

    // 3. Twin High Aerial Shells (650ms)
    celebrationTimeouts.push(setTimeout(() => {
        if (document.hidden) return;
        confetti({
            particleCount: scaleCount(55),
            spread: 360,
            startVelocity: isMobile ? 28 : 34,
            ticks: 85,
            origin: { x: 0.22, y: 0.28 },
            colors,
            zIndex: 9999
        });
        confetti({
            particleCount: scaleCount(55),
            spread: 360,
            startVelocity: isMobile ? 28 : 34,
            ticks: 85,
            origin: { x: 0.78, y: 0.28 },
            colors,
            zIndex: 9999
        });
    }, 650));

    // 4. Continuous Looping Fireworks Until Modal Closes
    let burstStep = 0;
    const loopCadenceMs = isMobile ? 1150 : 840;
    celebrationInterval = setInterval(() => {
        if (document.hidden) return;
        burstStep++;
        const currentPalette = getActivePalette();
        const loopColors = [
            winnerColor || currentPalette[0],
            ...currentPalette,
            '#FFD700',
            '#FFFFFF'
        ];

        if (burstStep % 3 === 1) {
            const leftX = 0.14 + Math.random() * 0.2;
            const rightX = 0.66 + Math.random() * 0.2;
            const highY = 0.18 + Math.random() * 0.22;

            confetti({
                particleCount: scaleCount(44),
                spread: 360,
                startVelocity: isMobile ? 26 : 32,
                ticks: 80,
                gravity: 0.65,
                scalar: 1.0,
                origin: { x: leftX, y: highY },
                colors: loopColors,
                zIndex: 9999
            });
            confetti({
                particleCount: scaleCount(44),
                spread: 360,
                startVelocity: isMobile ? 26 : 32,
                ticks: 80,
                gravity: 0.65,
                scalar: 1.0,
                origin: { x: rightX, y: highY },
                colors: loopColors,
                zIndex: 9999
            });
        } else if (burstStep % 3 === 2) {
            confetti({
                particleCount: scaleCount(48),
                spread: 360,
                startVelocity: isMobile ? 25 : 30,
                ticks: 90,
                gravity: 0.55,
                shapes: ['star', 'circle'],
                scalar: isMobile ? 1.1 : 1.25,
                origin: {
                    x: 0.3 + Math.random() * 0.4,
                    y: 0.16 + Math.random() * 0.18
                },
                colors: loopColors,
                zIndex: 9999
            });
        } else {
            confetti({
                particleCount: scaleCount(38),
                angle: 58,
                spread: 55,
                startVelocity: isMobile ? 42 : 50,
                origin: { x: 0.02, y: 0.72 },
                colors: loopColors,
                zIndex: 9999
            });
            confetti({
                particleCount: scaleCount(38),
                angle: 122,
                spread: 55,
                startVelocity: isMobile ? 42 : 50,
                origin: { x: 0.98, y: 0.72 },
                colors: loopColors,
                zIndex: 9999
            });
        }
    }, loopCadenceMs);
}
