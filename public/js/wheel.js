/**
 * ============================================================================
 * CANVAS RESIZING & HIGH-PERFORMANCE WHEEL GEOMETRY RENDERING
 * Uses offscreen canvas caching for static wheel slices & metallic bezel so
 * 60 FPS animations on mobile devices only composite a cached bitmap + pointer.
 * ============================================================================
 */
import { THEMES } from './config.js';
import { state, getActivePalette } from './state.js';

const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d', { alpha: true });
const wheelWrapper = document.getElementById('wheelWrapper');

// Offscreen caches for static metallic bezel & rotating wheel disk
let bezelCacheCanvas = null;
let diskCacheCanvas = null;
let cachedBezelKey = '';
let cachedDiskKey = '';
let cachedWidth = 0;
let cachedHeight = 0;
let cachedDpr = 1;

// Memoize luminance calculations per hex string
const lightHexCache = new Map();

export function invalidateWheelCache() {
    cachedBezelKey = '';
    cachedDiskKey = '';
}

export function resizeCanvas() {
    if (!wheelWrapper || !canvas) return;
    const rect = wheelWrapper.getBoundingClientRect();
    // Guard against zero-size measurements when hidden (e.g. mobile non-wheel tab)
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH || cachedDpr !== dpr) {
        canvas.width = targetW;
        canvas.height = targetH;
        cachedWidth = rect.width;
        cachedHeight = rect.height;
        cachedDpr = dpr;
        invalidateWheelCache();
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWheel();
}

/**
 * Computes WCAG relative luminance of a hex color to pick dark vs light text
 */
export function isLightHexColor(hex) {
    if (!hex || typeof hex !== 'string') return false;
    const cached = lightHexCache.get(hex);
    if (cached !== undefined) return cached;

    const clean = hex.replace('#', '').trim();
    if (clean.length !== 6) return false;
    const sRGB = [
        parseInt(clean.slice(0, 2), 16) / 255,
        parseInt(clean.slice(2, 4), 16) / 255,
        parseInt(clean.slice(4, 6), 16) / 255
    ].map(c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    const lum = 0.2126 * sRGB[0] + 0.7152 * sRGB[1] + 0.0722 * sRGB[2];
    const result = lum > 0.36;
    lightHexCache.set(hex, result);
    return result;
}

/**
 * Computes which slice index is currently under the top pointer (12 o'clock = -PI/2)
 */
export function getWinningSliceIndex(angle) {
    const count = state.options.length;
    if (count === 0) return -1;
    const arc = (Math.PI * 2) / count;
    const pointerPos = (Math.PI * 1.5 - (angle % (Math.PI * 2)) + Math.PI * 4) % (Math.PI * 2);
    return Math.floor(pointerPos / arc) % count;
}

function getOptionsSignature() {
    let sig = `${state.theme}|${state.options.length}`;
    for (let i = 0; i < state.options.length; i++) {
        const o = state.options[i];
        sig += `|${o.text}~${o.color || ''}`;
    }
    return sig;
}

function ensureOffscreenCanvas(existing, pixelW, pixelH) {
    const c = existing || document.createElement('canvas');
    if (c.width !== pixelW || c.height !== pixelH) {
        c.width = pixelW;
        c.height = pixelH;
    }
    return c;
}

function buildBezelCache(width, height, dpr, outerRadius, activeTheme) {
    const pixelW = Math.round(width * dpr);
    const pixelH = Math.round(height * dpr);
    bezelCacheCanvas = ensureOffscreenCanvas(bezelCacheCanvas, pixelW, pixelH);
    const bctx = bezelCacheCanvas.getContext('2d');
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;

    bctx.beginPath();
    bctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
    const rimGrad = bctx.createLinearGradient(0, 0, width, height);
    rimGrad.addColorStop(0, '#2A2546');
    rimGrad.addColorStop(0.5, activeTheme.bgBase || '#131122');
    rimGrad.addColorStop(1, '#19162D');
    bctx.fillStyle = rimGrad;
    bctx.fill();

    const strokeGrad = bctx.createLinearGradient(0, 0, width, height);
    strokeGrad.addColorStop(0, activeTheme.accent1);
    strokeGrad.addColorStop(0.5, activeTheme.accent2);
    strokeGrad.addColorStop(1, activeTheme.accent3);
    bctx.lineWidth = 3;
    bctx.strokeStyle = strokeGrad;
    bctx.stroke();
}

function buildDiskCache(width, height, dpr, wheelRadius, activeTheme, palette) {
    const pixelW = Math.round(width * dpr);
    const pixelH = Math.round(height * dpr);
    diskCacheCanvas = ensureOffscreenCanvas(diskCacheCanvas, pixelW, pixelH);
    const dctx = diskCacheCanvas.getContext('2d');
    dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const count = state.options.length;
    if (count === 0) return;

    const arc = (Math.PI * 2) / count;

    dctx.save();
    dctx.translate(cx, cy);

    // Precompute shared satin gradient once instead of per-slice per-frame
    const wedgeGrad = dctx.createRadialGradient(0, 0, wheelRadius * 0.1, 0, 0, wheelRadius);
    wedgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
    wedgeGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0)');
    wedgeGrad.addColorStop(1, 'rgba(15, 14, 23, 0.14)');

    // Compute readable text dimensions with guaranteed clearance from center SPIN hub
    const outerTextPad = Math.max(12, wheelRadius * 0.085);
    const hubClearance = Math.max(38, wheelRadius * 0.25);
    const maxTextWidth = Math.max(24, wheelRadius - outerTextPad - hubClearance);
    const arcChordMax = arc * wheelRadius * 0.44;
    const baseFontSize = Math.max(
        8.5,
        Math.min(16, arcChordMax, (wheelRadius * 0.095) - (count * 0.14))
    );
    const fontStr = `700 ${baseFontSize.toFixed(1)}px "Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, sans-serif`;

    for (let i = 0; i < count; i++) {
        const startAngle = i * arc;
        const endAngle = startAngle + arc;
        const option = state.options[i];
        const sliceColor = option.color || palette[i % palette.length];

        // Slice Wedge
        dctx.beginPath();
        dctx.moveTo(0, 0);
        dctx.arc(0, 0, wheelRadius, startAngle, endAngle);
        dctx.closePath();

        dctx.fillStyle = sliceColor;
        dctx.fill();

        dctx.fillStyle = wedgeGrad;
        dctx.fill();

        // Crisp Slice Divider
        dctx.lineWidth = count > 36 ? 1.1 : 1.85;
        dctx.strokeStyle = 'rgba(19, 17, 34, 0.78)';
        dctx.stroke();

        // Slice Label Text (auto-contrasted & safely truncated inside cache)
        const useDarkText = isLightHexColor(sliceColor);
        dctx.save();
        dctx.rotate(startAngle + arc / 2);
        dctx.textAlign = 'right';
        dctx.textBaseline = 'middle';
        dctx.fillStyle = useDarkText ? '#0F172A' : '#FFFFFF';
        dctx.font = fontStr;
        dctx.shadowColor = useDarkText ? 'rgba(255, 255, 255, 0.45)' : 'rgba(15, 14, 23, 0.65)';
        dctx.shadowBlur = useDarkText ? 1 : 3;
        dctx.shadowOffsetX = 0;
        dctx.shadowOffsetY = 1;

        let label = option.text;
        if (dctx.measureText(label).width > maxTextWidth) {
            while (label.length > 2 && dctx.measureText(label + '…').width > maxTextWidth) {
                label = label.slice(0, -1);
            }
            label += '…';
        }

        dctx.fillText(label, wheelRadius - outerTextPad, 0);
        dctx.restore();
    }

    // Polished Boundary Pegs (scaled cleanly when slice count is high)
    const pegRadius = count > 40 ? 2.2 : (count > 24 ? 3 : 3.8);
    const pegStep = count > 72 ? 2 : 1;
    for (let i = 0; i < count; i += pegStep) {
        const pegAngle = i * arc;
        const px = Math.cos(pegAngle) * (wheelRadius - 1.5);
        const py = Math.sin(pegAngle) * (wheelRadius - 1.5);
        dctx.beginPath();
        dctx.arc(px, py, pegRadius, 0, Math.PI * 2);
        dctx.fillStyle = '#FFFFFF';
        dctx.fill();
        dctx.lineWidth = 1.4;
        dctx.strokeStyle = activeTheme.bgBase || '#131122';
        dctx.stroke();
    }

    // Inner Rim Highlight Ring
    dctx.beginPath();
    dctx.arc(0, 0, wheelRadius, 0, Math.PI * 2);
    dctx.lineWidth = 2;
    dctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    dctx.stroke();

    dctx.restore();
}

/**
 * Renders the cached wheel disk, bezel accent lights, active-slice spotlight, and top pointer
 */
export function drawWheel() {
    if (!wheelWrapper || !canvas) return;
    const width = cachedWidth || wheelWrapper.clientWidth;
    const height = cachedHeight || wheelWrapper.clientHeight;
    if (width < 10 || height < 10) return;

    const count = state.options.length;
    if (count === 0) return;

    const dpr = cachedDpr || Math.min(window.devicePixelRatio || 1, 2);
    const cx = width / 2;
    const cy = height / 2;
    const outerRadius = Math.min(cx, cy) - 14;
    const wheelRadius = outerRadius - 12;
    if (wheelRadius <= 10) return;

    const activeTheme = THEMES[state.theme] || THEMES.sunset;
    const palette = getActivePalette();

    // 1. Rebuild static bezel/disk offscreen caches only when dimensions, theme, or options change
    const bezelKey = `${width}x${height}@${dpr}|${state.theme}`;
    if (bezelKey !== cachedBezelKey) {
        buildBezelCache(width, height, dpr, outerRadius, activeTheme);
        cachedBezelKey = bezelKey;
    }

    const diskKey = `${bezelKey}|${getOptionsSignature()}`;
    if (diskKey !== cachedDiskKey) {
        buildDiskCache(width, height, dpr, wheelRadius, activeTheme, palette);
        cachedDiskKey = diskKey;
    }

    ctx.clearRect(0, 0, width, height);

    // 2. Draw Cached Metallic Bezel
    ctx.drawImage(bezelCacheCanvas, 0, 0, width, height);

    // 3. Composite Rotated Cached Wheel Disk + Dynamic Spotlight & Rim Lights
    const arc = (Math.PI * 2) / count;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.currentAngle);

    ctx.drawImage(diskCacheCanvas, -cx, -cy, width, height);

    // Spotlight Highlight on active slice during final suspense or reveal
    if (state.suspenseIntensity > 0.1 || state.isRevealingWinner) {
        const activeSliceIdx = getWinningSliceIndex(state.currentAngle);
        if (activeSliceIdx >= 0) {
            const startAngle = activeSliceIdx * arc;
            const endAngle = startAngle + arc;
            const glowAlpha = state.isRevealingWinner
                ? 0.28 + 0.14 * Math.sin(Date.now() / 65)
                : state.suspenseIntensity * 0.24;

            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, wheelRadius, startAngle, endAngle);
            ctx.closePath();
            ctx.fillStyle = `rgba(255, 255, 255, ${glowAlpha.toFixed(3)})`;
            ctx.fill();

            if (state.isRevealingWinner) {
                ctx.lineWidth = 3;
                ctx.strokeStyle = '#FFFFFF';
                ctx.stroke();
            }
        }
    }

    // Animated Bezel Accent Lights (capped to max 32 dots for ultra-fast mobile rendering)
    const dotCount = Math.min(count, 32);
    const dotArc = (Math.PI * 2) / dotCount;
    const lightTick = Math.floor(Date.now() / (state.isSpinning ? 140 : 450));
    const dotOrbit = wheelRadius + 6;
    for (let i = 0; i < dotCount; i++) {
        const midAngle = i * dotArc + dotArc / 2;
        const bx = Math.cos(midAngle) * dotOrbit;
        const by = Math.sin(midAngle) * dotOrbit;
        ctx.beginPath();
        ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = ((lightTick + i) % 2 === 0) ? activeTheme.accent1 : 'rgba(255, 255, 255, 0.42)';
        ctx.fill();
    }

    ctx.restore();

    // 4. Draw Top Pointer (12 o'clock 3D Tactile Flapper)
    ctx.save();
    ctx.translate(cx, cy - outerRadius + 3);
    ctx.rotate(state.pointerAngle);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;

    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(12, -8);
    ctx.lineTo(0, 24);
    ctx.closePath();
    const pointerGrad = ctx.createLinearGradient(0, -8, 0, 24);
    pointerGrad.addColorStop(0, activeTheme.accent1);
    pointerGrad.addColorStop(1, activeTheme.accent2);
    ctx.fillStyle = pointerGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    // Center Pivot Pin
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, -3, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.restore();
}
