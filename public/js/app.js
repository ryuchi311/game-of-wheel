/**
 * ============================================================================
 * GAME OF WHEEL - MAIN APPLICATION CONTROLLER & PHYSICS LOOP
 * Optimized for mobile touch UX, zero-bug state handling, offscreen canvas
 * sync, lazy networking, and instant Web Audio unlock.
 * ============================================================================
 */
import { PRESETS, THEMES } from './config.js';
import { state, saveStateToStorage, loadStateFromStorage, getActivePalette } from './state.js';
import { soundEngine, warmToneCache } from './sound.js';
import { resizeCanvas, getWinningSliceIndex, drawWheel, isLightHexColor, invalidateWheelCache } from './wheel.js';
import { launchJackpotConfetti, clearCelebrationTimeouts } from './confetti.js';

/**
 * DOM Elements & References
 */
const canvas = document.getElementById('wheelCanvas');
const wheelWrapper = document.getElementById('wheelWrapper');

const mainSpinBtn = document.getElementById('mainSpinBtn');
const centerHubBtn = document.getElementById('centerHubBtn');
const currentSliceLabel = document.getElementById('currentSliceLabel');
const statusIndicator = document.getElementById('statusIndicator');
const spinDurationRange = document.getElementById('spinDurationRange');
const spinDurationInput = document.getElementById('spinDurationInput');
const spinTimePresetBtns = document.querySelectorAll('.spin-time-preset');
const eliminateWinnerToggle = document.getElementById('eliminateWinnerToggle');
const lastManStandingToggle = document.getElementById('lastManStandingToggle');
const modalWinnerCrestIcon = document.getElementById('modalWinnerCrestIcon');
const modalWinnerBadge = document.getElementById('modalWinnerBadge');
const modalWinnerBadgeText = document.getElementById('modalWinnerBadgeText');

// Drama & Atmosphere Checkboxes & Collapse Controls
const modeDramatic = document.getElementById('modeDramatic');
const modeIntense = document.getElementById('modeIntense');
const modeThrill = document.getElementById('modeThrill');
const modeSurprise = document.getElementById('modeSurprise');
const modePanic = document.getElementById('modePanic');
const modeFunny = document.getElementById('modeFunny');
const toggleDramaCollapseBtn = document.getElementById('toggleDramaCollapseBtn');
const dramaCheckboxesContainer = document.getElementById('dramaCheckboxesContainer');
const dramaCollapseIcon = document.getElementById('dramaCollapseIcon');
const dramaCollapseLabel = document.getElementById('dramaCollapseLabel');

// Wheel Refresh Rate (FPS) Toggle Buttons
const fps60Btn = document.getElementById('fps60Btn');
const fps30Btn = document.getElementById('fps30Btn');

const presetSelect = document.getElementById('presetSelect');
const mobilePresetSelect = document.getElementById('mobilePresetSelect');
const soundThemeSelect = document.getElementById('soundThemeSelect');
const panelSoundThemeSelect = document.getElementById('panelSoundThemeSelect');
const bgmTrackSelect = document.getElementById('bgmTrackSelect');
const panelBgmTrackSelect = document.getElementById('panelBgmTrackSelect');
const bgmToggleBtn = document.getElementById('bgmToggleBtn');
const bgmIcon = document.getElementById('bgmIcon');
const bgmStatusLabel = document.getElementById('bgmStatusLabel');
const panelBgmToggleBtn = document.getElementById('panelBgmToggleBtn');
const panelBgmToggleIcon = document.getElementById('panelBgmToggleIcon');
const panelBgmToggleText = document.getElementById('panelBgmToggleText');
const soundToggleBtn = document.getElementById('soundToggleBtn');
const soundIcon = document.getElementById('soundIcon');
const stageModeBtn = document.getElementById('stageModeBtn');
const stageModeIcon = document.getElementById('stageModeIcon');
const stageModeText = document.getElementById('stageModeText');
const stageWinnersList = document.getElementById('stageWinnersList');

const tabOptionsBtn = document.getElementById('tabOptionsBtn');
const tabHistoryBtn = document.getElementById('tabHistoryBtn');
const optionsTabPanel = document.getElementById('optionsTabPanel');
const historyTabPanel = document.getElementById('historyTabPanel');
const optionCountBadge = document.getElementById('optionCountBadge');
const historyCountBadge = document.getElementById('historyCountBadge');

// Mobile Navigation & Quick-Info Elements
const mobileNavBtns = document.querySelectorAll('[data-mobile-nav]');
const mobileJumpTabBtns = document.querySelectorAll('[data-jump-tab]');
const mobileEntriesBadge = document.getElementById('mobileEntriesBadge');
const mobileHistoryBadge = document.getElementById('mobileHistoryBadge');
const mobileQuickDuration = document.getElementById('mobileQuickDuration');
const mobileQuickModePill = document.getElementById('mobileQuickModePill');
const mobileQuickLatestWinner = document.getElementById('mobileQuickLatestWinner');
const mobileQuickSpinFromEntriesBtn = document.getElementById('mobileQuickSpinFromEntriesBtn');

const addOptionForm = document.getElementById('addOptionForm');
const newOptionInput = document.getElementById('newOptionInput');
const optionsListContainer = document.getElementById('optionsListContainer');
const historyListContainer = document.getElementById('historyListContainer');
const validationToast = document.getElementById('validationToast');
const validationToastText = document.getElementById('validationToastText');

const shuffleOptionsBtn = document.getElementById('shuffleOptionsBtn');
const sortOptionsBtn = document.getElementById('sortOptionsBtn');
const resetOptionsBtn = document.getElementById('resetOptionsBtn');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const copyHistoryBtn = document.getElementById('copyHistoryBtn');
const downloadHistoryBtn = document.getElementById('downloadHistoryBtn');
const leaderboardContainer = document.getElementById('leaderboardContainer');
const leaderboardPills = document.getElementById('leaderboardPills');
const recentWinnersStrip = document.getElementById('recentWinnersStrip');
const viewAllWinnersBtn = document.getElementById('viewAllWinnersBtn');

const bulkPasteToggleBtn = document.getElementById('bulkPasteToggleBtn');
const bulkPasteDrawer = document.getElementById('bulkPasteDrawer');
const closeBulkDrawerBtn = document.getElementById('closeBulkDrawerBtn');
const bulkNamesTextarea = document.getElementById('bulkNamesTextarea');
const bulkCountPreview = document.getElementById('bulkCountPreview');
const bulkAppendBtn = document.getElementById('bulkAppendBtn');
const bulkReplaceBtn = document.getElementById('bulkReplaceBtn');

const winnerModal = document.getElementById('winnerModal');
const modalAmbientGlow = document.getElementById('modalAmbientGlow');
const closeModalBtn = document.getElementById('closeModalBtn');
const modalWinnerBanner = document.getElementById('modalWinnerBanner');
const modalWinnerText = document.getElementById('modalWinnerText');
const modalSpinStats = document.getElementById('modalSpinStats');
const modalRemoveWinnerBtn = document.getElementById('modalRemoveWinnerBtn');
const modalSpinAgainBtn = document.getElementById('modalSpinAgainBtn');

const donateBtn = document.getElementById('donateBtn');
const sideDonateBtn = document.getElementById('sideDonateBtn');
const footerDonateBtn = document.getElementById('footerDonateBtn');
const donateModal = document.getElementById('donateModal');
const closeDonateModalBtn = document.getElementById('closeDonateModalBtn');

const footerFeedbackBtn = document.getElementById('footerFeedbackBtn');
const feedbackModal = document.getElementById('feedbackModal');
const closeFeedbackModalBtn = document.getElementById('closeFeedbackModalBtn');
const feedbackForm = document.getElementById('feedbackForm');
const feedbackRatingGroup = document.getElementById('feedbackRatingGroup');
const feedbackCategory = document.getElementById('feedbackCategory');
const feedbackMessage = document.getElementById('feedbackMessage');
const feedbackContact = document.getElementById('feedbackContact');
const feedbackStatus = document.getElementById('feedbackStatus');
const submitFeedbackBtn = document.getElementById('submitFeedbackBtn');

const installAppBtn = document.getElementById('installAppBtn');
const footerInstallBtn = document.getElementById('footerInstallBtn');
const installAppModal = document.getElementById('installAppModal');
const closeInstallAppModalBtn = document.getElementById('closeInstallAppModalBtn');
const nativeInstallSection = document.getElementById('nativeInstallSection');
const triggerNativeInstallBtn = document.getElementById('triggerNativeInstallBtn');
const iosInstallSteps = document.getElementById('iosInstallSteps');
const androidInstallSteps = document.getElementById('androidInstallSteps');

const themePickerBtn = document.getElementById('themePickerBtn');
const openThemeGalleryBtn = document.getElementById('openThemeGalleryBtn');
const activeThemeSwatches = document.getElementById('activeThemeSwatches');
const activeThemeLabel = document.getElementById('activeThemeLabel');
const themeModal = document.getElementById('themeModal');
const closeThemeModalBtn = document.getElementById('closeThemeModalBtn');
const themeCardsGrid = document.getElementById('themeCardsGrid');

// Live QR Host Room DOM Elements
const hostLiveBtn = document.getElementById('hostLiveBtn');
const hostLiveCountBadge = document.getElementById('hostLiveCountBadge');
const hostQrModal = document.getElementById('hostQrModal');
const closeHostQrModalBtn = document.getElementById('closeHostQrModalBtn');
const hostRoomCodeDisplay = document.getElementById('hostRoomCodeDisplay');
const hostQrCodeContainer = document.getElementById('hostQrCodeContainer');
const hostJoinUrlInput = document.getElementById('hostJoinUrlInput');
const copyJoinUrlBtn = document.getElementById('copyJoinUrlBtn');
const replaceWithParticipantsToggle = document.getElementById('replaceWithParticipantsToggle');
const strictDeviceLockToggle = document.getElementById('strictDeviceLockToggle');
const lockRoomToggleBtn = document.getElementById('lockRoomToggleBtn');
const lockRoomIcon = document.getElementById('lockRoomIcon');
const lockRoomText = document.getElementById('lockRoomText');
const newRoomBtn = document.getElementById('newRoomBtn');
const hostJoinedCountLabel = document.getElementById('hostJoinedCountLabel');
const hostParticipantsList = document.getElementById('hostParticipantsList');
const stageCornerQrWidget = document.getElementById('stageCornerQrWidget');
const stageCornerQrCode = document.getElementById('stageCornerQrCode');
const stageCornerRoomCode = document.getElementById('stageCornerRoomCode');

/**
 * Helpers
 */
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

let validationToastTimer = null;
function showValidationNotice(msg) {
    if (!validationToast || !validationToastText) return;
    validationToastText.textContent = msg;
    validationToast.classList.remove('hidden');
    clearTimeout(validationToastTimer);
    validationToastTimer = setTimeout(() => {
        validationToast.classList.add('hidden');
    }, 3200);
}

function triggerHaptic(pattern) {
    try {
        if (navigator && typeof navigator.vibrate === 'function') {
            navigator.vibrate(pattern);
        }
    } catch (e) {}
}

/**
 * Reliable cross-browser clipboard copy (works on HTTPS, localhost, AND HTTP LAN mobile)
 */
async function copyTextToClipboard(text) {
    if (!text) return false;
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (e) {}
    }
    try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
    } catch (e) {
        return false;
    }
}

function syncModalBodyLock() {
    const anyModalOpen = [winnerModal, donateModal, feedbackModal, themeModal, hostQrModal, installAppModal].some(
        (el) => el && !el.classList.contains('hidden')
    );
    document.body.classList.toggle('modal-open', anyModalOpen);
}

function ensureNotSpinning() {
    if (state.isSpinning || state.isRevealingWinner) {
        showValidationNotice('Wait for the current spin to finish before editing entries.');
        return false;
    }
    return true;
}

function easeOutQuart(t) {
    return 1 - Math.pow(1 - t, 4);
}

/**
 * ============================================================================
 * MOBILE TAB NAVIGATION & QUICK-STATUS SYNC (< 1024px)
 * ============================================================================
 */
function activateDesktopTab(tabName) {
    if (tabName === 'history') {
        historyTabPanel.classList.remove('hidden');
        optionsTabPanel.classList.add('hidden');
        tabHistoryBtn.className = 'game-btn game-btn-blue py-2 px-3 text-xs flex items-center justify-center gap-2';
        tabOptionsBtn.className = 'game-btn game-btn-slate py-2 px-3 text-xs flex items-center justify-center gap-2 opacity-85';
    } else {
        optionsTabPanel.classList.remove('hidden');
        historyTabPanel.classList.add('hidden');
        tabOptionsBtn.className = 'game-btn game-btn-blue py-2 px-3 text-xs flex items-center justify-center gap-2';
        tabHistoryBtn.className = 'game-btn game-btn-slate py-2 px-3 text-xs flex items-center justify-center gap-2 opacity-85';
    }
}

function setMobileTab(tabName) {
    const validTabs = ['wheel', 'entries', 'history', 'setup'];
    const nextTab = validTabs.includes(tabName) ? tabName : 'wheel';

    document.body.setAttribute('data-mobile-tab', nextTab);

    mobileNavBtns.forEach((btn) => {
        const isTarget = btn.getAttribute('data-mobile-nav') === nextTab;
        btn.classList.toggle('is-active', isTarget);
        if (isTarget) {
            btn.setAttribute('aria-current', 'page');
        } else {
            btn.removeAttribute('aria-current');
        }
    });

    if (nextTab === 'entries') {
        activateDesktopTab('entries');
    } else if (nextTab === 'history') {
        activateDesktopTab('history');
    } else if (nextTab === 'wheel') {
        armSpinGuard(450);
        requestAnimationFrame(() => {
            resizeCanvas();
            ensureAnimationLoopRunning();
        });
    }

    if (window.innerWidth < 1024) {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }
}

function updateMobileQuickStatus() {
    if (mobileQuickDuration) {
        const sec = parseInt(spinDurationInput.value, 10) || parseInt(spinDurationRange.value, 10) || 8;
        mobileQuickDuration.textContent = `${sec}s`;
    }
    if (mobileQuickModePill) {
        if (lastManStandingToggle && lastManStandingToggle.checked) {
            mobileQuickModePill.textContent = 'LMS';
            mobileQuickModePill.classList.remove('hidden');
        } else if (eliminateWinnerToggle && eliminateWinnerToggle.checked) {
            mobileQuickModePill.textContent = 'AUTO-RM';
            mobileQuickModePill.classList.remove('hidden');
        } else {
            mobileQuickModePill.classList.add('hidden');
        }
    }
}

mobileNavBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-mobile-nav');
        if (target) setMobileTab(target);
    });
});

mobileJumpTabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-jump-tab');
        if (target) setMobileTab(target);
    });
});

if (mobileQuickSpinFromEntriesBtn) {
    mobileQuickSpinFromEntriesBtn.addEventListener('click', () => {
        soundEngine.unlock();
        soundEngine.init();
        setMobileTab('wheel');
        spinGuardUntil = 0;
        setTimeout(() => {
            if (state.options.length >= 2) {
                triggerSpin();
            } else {
                showValidationNotice('Add at least 2 entries on the wheel to spin.');
            }
        }, 60);
    });
}

/**
 * ============================================================================
 * PHYSICS & ANIMATION LOOP (PAUSES AUTOMATICALLY WHEN BACKGROUNDED)
 * ============================================================================
 */
const FUNNY_WINNER_QUOTES = [
    'Unanimous decision',
    'Defying statistical probability',
    'Angular momentum approved',
    'No recounts permitted',
    'Precision landed',
    'Officially certified'
];

let rafId = null;
let lastWheelRenderTime = 0;
let spinGuardUntil = 0;

function armSpinGuard(ms = 500) {
    spinGuardUntil = Math.max(spinGuardUntil, performance.now() + ms);
}

function ensureAnimationLoopRunning() {
    if (rafId === null) {
        state.lastFrameTime = 0;
        rafId = requestAnimationFrame(updatePhysics);
    }
}

function triggerSpin() {
    if (state.isSpinning || state.isRevealingWinner) return;
    if (performance.now() < spinGuardUntil) return;
    if (state.options.length < 2) {
        const msg = state.options.length === 1
            ? `Only "${state.options[0].text}" remains! Add entries or load a preset to spin again.`
            : 'Add at least 2 entries on the wheel to spin.';
        showValidationNotice(msg);
        if (currentSliceLabel) {
            currentSliceLabel.textContent = msg;
        }
        return;
    }

    // Unlock Web Audio synchronously inside user tap gesture for iOS Safari / Android Chrome
    soundEngine.unlock();
    soundEngine.init().then(() => {
        soundEngine.playSpinStart();
    });

    triggerHaptic(18);
    notifyLiveRoomState({ status: 'spinning', lastWinner: null });

    state.isSpinning = true;
    state.isIdleMoving = false;
    state.isRevealingWinner = false;
    state.suspenseIntensity = 0;
    mainSpinBtn.disabled = true;
    centerHubBtn.disabled = true;
    statusIndicator.className = 'w-2.5 h-2.5 rounded-full bg-[#FF69A4] animate-ping shrink-0';

    // Clear previous visual effect classes
    wheelWrapper.classList.remove('panic-shake', 'funny-wobble');
    document.body.classList.remove('intense-alarm-border');

    // Sync active modifiers from checkboxes
    state.modes.dramatic = modeDramatic ? modeDramatic.checked : true;
    state.modes.intense = modeIntense ? modeIntense.checked : false;
    state.modes.thrill = modeThrill ? modeThrill.checked : false;
    state.modes.surprise = modeSurprise ? modeSurprise.checked : false;
    state.modes.panic = modePanic ? modePanic.checked : false;
    state.modes.funny = modeFunny ? modeFunny.checked : false;

    if (state.modes.intense) {
        document.body.classList.add('intense-alarm-border');
    }
    if (state.modes.funny) {
        wheelWrapper.classList.add('funny-wobble');
    }

    const customSec = parseFloat(spinDurationInput.value);
    let durationSec = (!isNaN(customSec) && customSec >= 1) ? Math.min(300, customSec) : (parseInt(spinDurationRange.value, 10) || 8);

    if (state.modes.thrill) {
        durationSec = Math.max(durationSec, 9);
    }

    state.spinDuration = durationSec * 1000;
    state.spinStartTime = performance.now();
    state.startAngle = state.currentAngle;

    let baseRotations = Math.max(6, Math.round(durationSec * 1.4));
    if (state.modes.panic) baseRotations += 4;
    const extraSpins = (baseRotations + Math.random() * 4) * Math.PI * 2;
    const randomStopOffset = Math.random() * Math.PI * 2;
    state.targetAngle = state.startAngle + extraSpins + randomStopOffset;

    state.lastSegmentIndex = getWinningSliceIndex(state.currentAngle);
    ensureAnimationLoopRunning();
}

function updatePhysics(now) {
    rafId = null;

    // Pause idle animation when tab is hidden to save mobile battery/GPU
    if (document.hidden && !state.isSpinning && !state.isRevealingWinner) {
        state.lastFrameTime = 0;
        return;
    }

    // Throttle wheel canvas rendering to selected wheelFps (60 or 30 FPS)
    const fpsInterval = (state.wheelFps === 30) ? (1000 / 30) : (1000 / 60);
    const elapsedSinceLastRender = now - lastWheelRenderTime;

    if (elapsedSinceLastRender < fpsInterval - 1) {
        rafId = requestAnimationFrame(updatePhysics);
        return;
    }
    lastWheelRenderTime = now - (elapsedSinceLastRender % fpsInterval);

    if (state.isSpinning) {
        const elapsed = now - state.spinStartTime;
        const progress = Math.min(1, elapsed / state.spinDuration);

        // Late Hesitation fake-out modifier
        let easedProgress = progress;
        if (state.modes.surprise && progress > 0.84 && progress < 0.98) {
            const fakeOutDip = Math.sin((progress - 0.84) / 0.14 * Math.PI) * 0.022;
            easedProgress = Math.max(0, easeOutQuart(progress) - fakeOutDip);
        } else {
            easedProgress = easeOutQuart(progress);
        }

        const prevAngle = state.currentAngle;
        state.currentAngle = state.startAngle + (state.targetAngle - state.startAngle) * easedProgress;
        const deltaAngle = state.currentAngle - prevAngle;

        state.suspenseIntensity = progress > 0.65 ? (progress - 0.65) / 0.35 : 0;

        // Kinetic Shake on wheelWrapper (never on document.body so fixed UI stays rock-solid)
        if (state.modes.panic && progress > 0.60 && !wheelWrapper.classList.contains('panic-shake')) {
            wheelWrapper.classList.add('panic-shake');
        }

        // Dynamic camera zoom & glow intensification (capped gently on mobile to prevent edge clipping)
        if (state.suspenseIntensity > 0) {
            const isCompact = window.innerWidth < 768;
            const maxZoom = state.modes.dramatic ? (isCompact ? 0.04 : 0.075) : (isCompact ? 0.025 : 0.045);
            const scale = 1 + state.suspenseIntensity * maxZoom;
            const glowColor = state.modes.panic
                ? 'rgba(239, 68, 68,'
                : (state.modes.intense ? 'rgba(59, 130, 246,' : 'rgba(245, 158, 11,');
            const glowPx = Math.round((isCompact ? 20 : 32) + state.suspenseIntensity * (state.modes.dramatic ? 38 : 24));
            wheelWrapper.style.transform = `scale(${scale.toFixed(4)})`;
            wheelWrapper.style.filter = `drop-shadow(0 0 ${glowPx}px ${glowColor} ${(0.35 + state.suspenseIntensity * 0.42).toFixed(2)}))`;
        }

        const currentSliceIdx = getWinningSliceIndex(state.currentAngle);
        if (currentSliceIdx !== -1 && currentSliceIdx !== state.lastSegmentIndex) {
            state.lastSegmentIndex = currentSliceIdx;

            const speedFactor = Math.min(1, Math.abs(deltaAngle) * 14);
            state.pointerAngle = -0.45 * Math.max(0.35, speedFactor);

            if (state.modes.intense && progress > 0.85) {
                soundEngine.playAlarmSiren();
            } else if (state.modes.funny && progress > 0.90) {
                soundEngine.playBoingSound();
            } else {
                soundEngine.playTick(1 - progress);
            }

            const activeOption = state.options[currentSliceIdx];
            if (activeOption) {
                if (state.modes.panic && progress > 0.70) {
                    currentSliceLabel.innerHTML = `<span class="text-[#FFE066] font-bold">Decelerating: ${escapeHtml(activeOption.text)}</span>`;
                } else if (state.modes.surprise && progress > 0.85) {
                    currentSliceLabel.innerHTML = `<span class="text-[#FFE066] font-bold">Approaching: ${escapeHtml(activeOption.text)}</span>`;
                } else if (state.modes.thrill && progress > 0.88) {
                    currentSliceLabel.innerHTML = `<span class="text-[#FFE066] font-bold">Final crawl: ${escapeHtml(activeOption.text)}</span>`;
                } else if (state.modes.funny && progress > 0.75) {
                    currentSliceLabel.innerHTML = `<span class="text-[#FFE066] font-bold">Passing: ${escapeHtml(activeOption.text)}</span>`;
                } else if (progress > 0.78) {
                    currentSliceLabel.innerHTML = `Settling on <span class="text-[#FFE066] font-bold">${escapeHtml(activeOption.text)}</span>...`;
                } else if (progress > 0.55) {
                    currentSliceLabel.innerHTML = `Slowing down · <span class="text-white font-bold">${escapeHtml(activeOption.text)}</span>`;
                } else {
                    currentSliceLabel.textContent = `Spinning · ${activeOption.text}`;
                }
            }
        }

        if (progress >= 1) {
            state.isSpinning = false;
            state.currentAngle = ((state.targetAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
            state.isRevealingWinner = true;
            state.revealStartTime = now;
            soundEngine.playSuspenseHeartbeat();

            wheelWrapper.classList.remove('panic-shake');

            const winnerIdx = getWinningSliceIndex(state.currentAngle);
            const winner = state.options[winnerIdx];
            if (winner) {
                const isLms = lastManStandingToggle && lastManStandingToggle.checked;
                currentSliceLabel.innerHTML = isLms
                    ? `Eliminated: <strong class="text-[#FB7185] font-bold">${escapeHtml(winner.text)}</strong>`
                    : `Winner: <strong class="text-[#FFE066] font-bold">${escapeHtml(winner.text)}</strong>`;
            }
        }
    } else if (state.isRevealingWinner) {
        const revealElapsed = now - state.revealStartTime;
        const revealHoldTime = state.modes.dramatic ? 900 : 650;
        if (revealElapsed >= revealHoldTime) {
            state.isRevealingWinner = false;
            state.suspenseIntensity = 0;
            wheelWrapper.style.transform = '';
            wheelWrapper.style.filter = '';
            wheelWrapper.classList.remove('funny-wobble', 'panic-shake');
            document.body.classList.remove('intense-alarm-border');
            mainSpinBtn.disabled = false;
            centerHubBtn.disabled = false;
            statusIndicator.className = 'w-2.5 h-2.5 rounded-full bg-[#22C55E] border border-white/80 shadow-[0_0_8px_#22C55E] shrink-0';

            const winnerIdx = getWinningSliceIndex(state.currentAngle);
            handleSpinWinner(winnerIdx);
        }
    } else if (state.isIdleMoving) {
        const dt = state.lastFrameTime ? Math.min(50, now - state.lastFrameTime) : 16.67;
        state.currentAngle = (state.currentAngle + state.idleSpeed * (dt / 16.67)) % (Math.PI * 2);

        const currentSliceIdx = getWinningSliceIndex(state.currentAngle);
        if (currentSliceIdx !== -1 && currentSliceIdx !== state.lastSegmentIndex) {
            state.lastSegmentIndex = currentSliceIdx;
            state.pointerAngle = -0.14;
        }
    }
    state.lastFrameTime = now;

    // Spring physics return for the top pointer flapper
    if (Math.abs(state.pointerAngle) > 0.001 || Math.abs(state.pointerVelocity) > 0.001) {
        const springStiffness = 0.25;
        const damping = 0.75;
        const force = -springStiffness * state.pointerAngle;
        state.pointerVelocity = (state.pointerVelocity + force) * damping;
        state.pointerAngle += state.pointerVelocity;
    } else {
        state.pointerAngle = 0;
        state.pointerVelocity = 0;
    }

    drawWheel();
    rafId = requestAnimationFrame(updatePhysics);
}

/**
 * ============================================================================
 * WINNER HANDLING & MODAL CONTROLS
 * ============================================================================
 */
function handleSpinWinner(winnerIdx) {
    const winner = state.options[winnerIdx];
    if (!winner) return;

    state.lastWinnerIndex = winnerIdx;

    const isLastManStanding = !!(lastManStandingToggle && lastManStandingToggle.checked);
    let displayEntry = winner;
    let lmsStatus = 'normal'; // 'normal' | 'eliminated' | 'survivor'

    if (isLastManStanding && state.options.length > 2) {
        state.options.splice(winnerIdx, 1);
        lmsStatus = 'eliminated';
    } else if (isLastManStanding && state.options.length === 2) {
        state.options.splice(winnerIdx, 1);
        displayEntry = state.options[0];
        lmsStatus = 'survivor';
    } else if (eliminateWinnerToggle && eliminateWinnerToggle.checked && state.options.length > 2) {
        state.options.splice(winnerIdx, 1);
    }

    // Play victory fanfare & haptic celebration
    soundEngine.playWinFanfare();
    triggerHaptic(lmsStatus === 'eliminated' ? [25, 40, 25] : [40, 50, 80]);

    // Launch jackpot confetti (skip heavy celebratory fireworks on non-final eliminations)
    if (lmsStatus !== 'eliminated') {
        launchJackpotConfetti(displayEntry.color);
    }

    if (lmsStatus === 'survivor') {
        currentSliceLabel.innerHTML = `Last Man Standing: <strong class="text-[#4ADE80] font-bold">${escapeHtml(displayEntry.text)}</strong>`;
    } else if (lmsStatus === 'eliminated') {
        currentSliceLabel.innerHTML = `Eliminated: <strong class="text-[#FB7185] font-bold">${escapeHtml(winner.text)}</strong> · ${state.options.length} left`;
    } else {
        currentSliceLabel.innerHTML = `Winner: <strong class="text-[#FFE066] font-bold">${escapeHtml(winner.text)}</strong>`;
    }

    // Record in History Log & Persist to localStorage
    const nowDate = new Date();
    const timestamp = nowDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = nowDate.toLocaleDateString();
    const nextSpinNum = state.history.length > 0 ? (Math.max(...state.history.map(h => h.spinNumber || 0)) + 1) : 1;
    const recordEntry = lmsStatus === 'survivor' ? displayEntry : winner;
    const matchedParticipant = Array.isArray(liveRoom.participants)
        ? liveRoom.participants.find(p => p.name.trim().toLowerCase() === recordEntry.text.trim().toLowerCase())
        : null;

    state.history.unshift({
        id: Date.now(),
        text: recordEntry.text,
        lmsStatus,
        eliminatedText: lmsStatus === 'survivor' ? winner.text : '',
        email: matchedParticipant ? (matchedParticipant.email || '') : '',
        phone: matchedParticipant ? (matchedParticipant.phone || '') : '',
        device: matchedParticipant ? (matchedParticipant.device || '') : '',
        ip: matchedParticipant ? (matchedParticipant.ip || '') : '',
        color: recordEntry.color,
        time: timestamp,
        date: dateStr,
        spinNumber: nextSpinNum
    });

    saveStateToStorage();
    renderOptionsList();
    renderHistoryList();
    invalidateWheelCache();
    drawWheel();

    // Broadcast accurate result (normal winner vs LMS eliminated vs LMS survivor) to connected QR phones
    notifyLiveRoomState({
        status: 'winner',
        lastWinner: {
            text: displayEntry.text,
            eliminatedText: lmsStatus === 'survivor' ? winner.text : '',
            color: displayEntry.color,
            spinNumber: state.history[0].spinNumber,
            time: timestamp,
            mode: lmsStatus,
            remainingCount: state.options.length
        }
    });

    const winCount = state.history.filter(h => h.text === displayEntry.text && h.lmsStatus !== 'eliminated').length;
    let streakBadge = (lmsStatus === 'normal' && winCount > 1) ? ` · ${winCount}× selected` : '';

    if (state.modes.funny && lmsStatus !== 'eliminated') {
        const randomQuote = FUNNY_WINNER_QUOTES[Math.floor(Math.random() * FUNNY_WINNER_QUOTES.length)];
        streakBadge += ` · ${randomQuote}`;
    }

    // Update modal crest & badge for Last Man Standing vs Normal mode
    if (modalWinnerCrestIcon && modalWinnerBadgeText && modalWinnerBadge) {
        if (lmsStatus === 'eliminated') {
            modalWinnerCrestIcon.className = 'fa-solid fa-skull text-2xl';
            modalWinnerBadgeText.textContent = 'Eliminated!';
            modalWinnerBadge.className = 'relative z-10 inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F43F5E]/15 border border-[#F43F5E]/40 text-[#FB7185] text-[11px] font-mono font-bold uppercase tracking-widest mb-4 shadow-sm';
        } else if (lmsStatus === 'survivor') {
            modalWinnerCrestIcon.className = 'fa-solid fa-crown text-2xl';
            modalWinnerBadgeText.textContent = 'Last Man Standing!';
            modalWinnerBadge.className = 'relative z-10 inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#4ADE80] text-[11px] font-mono font-bold uppercase tracking-widest mb-4 shadow-sm';
        } else {
            modalWinnerCrestIcon.className = 'fa-solid fa-trophy text-2xl';
            modalWinnerBadgeText.textContent = 'Selected Winner';
            modalWinnerBadge.className = 'relative z-10 inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#FF9419]/15 border border-[#FF9419]/40 text-[#FFB800] text-[11px] font-mono font-bold uppercase tracking-widest mb-4 shadow-sm';
        }
    }

    // Populate & Show Winner Modal with automatic high-contrast text color
    const isLightBanner = isLightHexColor(displayEntry.color);
    modalWinnerBanner.style.background = `linear-gradient(180deg, ${displayEntry.color} 0%, ${displayEntry.color}E6 100%)`;
    modalWinnerBanner.style.borderColor = '#FFFFFF';
    modalWinnerBanner.style.boxShadow = `0 6px 0 rgba(0, 0, 0, 0.35), 0 0 34px ${displayEntry.color}90, inset 0 2px 0 rgba(255, 255, 255, 0.55)`;
    if (modalAmbientGlow) {
        modalAmbientGlow.style.setProperty('--winner-glow-color', displayEntry.color);
    }
    modalWinnerText.textContent = displayEntry.text;
    modalWinnerText.style.color = isLightBanner ? '#0F172A' : '#FFFFFF';
    modalWinnerText.style.textShadow = isLightBanner
        ? '0 1px 0 rgba(255, 255, 255, 0.75)'
        : '0 3px 0 rgba(0, 0, 0, 0.38), 0 6px 14px rgba(0, 0, 0, 0.35)';

    if (lmsStatus === 'eliminated') {
        modalSpinStats.textContent = `Spin #${state.history[0].spinNumber} · ${state.options.length} remaining · ${timestamp}`;
    } else if (lmsStatus === 'survivor') {
        modalSpinStats.textContent = `Champion! · Eliminated: ${winner.text} · ${timestamp}`;
    } else {
        modalSpinStats.textContent = `Spin #${state.history[0].spinNumber} · ${timestamp}${streakBadge}`;
    }

    if (isLastManStanding || (eliminateWinnerToggle && eliminateWinnerToggle.checked) || state.options.length <= 2) {
        modalRemoveWinnerBtn.classList.add('hidden');
    } else {
        modalRemoveWinnerBtn.classList.remove('hidden');
    }

    resetModalRemoveConfirmState();
    winnerModal.classList.remove('hidden');
    winnerModal.classList.add('flex');
    syncModalBodyLock();
}

let modalRemoveTimeout = null;
function resetModalRemoveConfirmState() {
    clearTimeout(modalRemoveTimeout);
    modalRemoveTimeout = null;
    if (modalRemoveWinnerBtn) {
        modalRemoveWinnerBtn.removeAttribute('data-confirming');
        modalRemoveWinnerBtn.innerHTML = '<i class="fa-solid fa-trash-can text-xs"></i><span>Remove Entry</span>';
    }
}

function closeWinnerModal() {
    clearCelebrationTimeouts();
    resetModalRemoveConfirmState();
    winnerModal.classList.add('hidden');
    winnerModal.classList.remove('flex');
    syncModalBodyLock();
    armSpinGuard(550);
    state.isIdleMoving = true;
    ensureAnimationLoopRunning();
}

/**
 * ============================================================================
 * OPTIONS & HISTORY UI RENDERING
 * ============================================================================
 */
function deduplicateCurrentOptions() {
    if (!Array.isArray(state.options)) return 0;
    const seen = new Set();
    const unique = [];
    let removed = 0;

    for (const opt of state.options) {
        const norm = normalizeEntryName(opt.text);
        const key = norm || String(opt.text || '').trim().toLowerCase();
        if (!key || seen.has(key)) {
            removed++;
            continue;
        }
        seen.add(key);
        unique.push(opt);
    }

    if (removed > 0) {
        state.options = unique;
    }
    return removed;
}

function renderOptionsList() {
    deduplicateCurrentOptions();
    saveStateToStorage();
    const count = state.options.length;
    if (optionCountBadge) optionCountBadge.textContent = count;
    if (mobileEntriesBadge) mobileEntriesBadge.textContent = count;
    optionsListContainer.innerHTML = '';

    state.options.forEach((opt, idx) => {
        const row = document.createElement('div');
        row.className = 'flex items-center gap-2 bg-[#1A1730] hover:bg-[#221E3D] border border-white/10 rounded-xl px-2.5 py-2 sm:py-1.5 shadow-[0_2px_0_rgba(0,0,0,0.4)] transition group';

        // Color Picker Swatch (comfortable touch target on mobile)
        const colorInput = document.createElement('input');
        colorInput.type = 'color';
        colorInput.value = opt.color;
        colorInput.title = 'Customize slice color';
        colorInput.setAttribute('aria-label', `Slice ${idx + 1} color`);
        colorInput.className = 'w-8 h-8 sm:w-6 sm:h-6 rounded-lg cursor-pointer bg-transparent border-0 shrink-0';
        colorInput.addEventListener('input', (e) => {
            state.options[idx].color = e.target.value;
            saveStateToStorage();
            invalidateWheelCache();
            drawWheel();
        });

        // Editable Text Input with Live Duplicate Prevention
        const textInput = document.createElement('input');
        textInput.type = 'text';
        textInput.value = opt.text;
        textInput.maxLength = 40;
        textInput.setAttribute('aria-label', `Entry ${idx + 1} text`);
        textInput.className = 'flex-1 min-w-0 bg-transparent text-base sm:text-sm font-medium text-slate-100 focus:outline-none focus:bg-[#131122] px-2 py-1 rounded-lg transition';

        let lastValidText = opt.text;

        textInput.addEventListener('input', (e) => {
            const val = e.target.value.trim();
            if (!val) return;
            const norm = normalizeEntryName(val);
            const isDup = state.options.some((o, otherIdx) =>
                otherIdx !== idx &&
                (normalizeEntryName(o.text) === norm || o.text.trim().toLowerCase() === val.toLowerCase())
            );
            if (isDup) {
                textInput.classList.add('border', 'border-[#F43F5E]', 'text-[#F43F5E]');
                showValidationNotice(`"${val}" is already on the wheel — duplicates are not allowed!`);
                return;
            }
            textInput.classList.remove('border', 'border-[#F43F5E]', 'text-[#F43F5E]');
            lastValidText = val;
            state.options[idx].text = val;
            saveStateToStorage();
            invalidateWheelCache();
            drawWheel();
        });

        textInput.addEventListener('blur', () => {
            const val = textInput.value.trim();
            const norm = normalizeEntryName(val);
            const isDup = !val || state.options.some((o, otherIdx) =>
                otherIdx !== idx &&
                (normalizeEntryName(o.text) === norm || o.text.trim().toLowerCase() === val.toLowerCase())
            );
            if (isDup) {
                textInput.value = lastValidText;
                textInput.classList.remove('border', 'border-[#F43F5E]', 'text-[#F43F5E]');
                state.options[idx].text = lastValidText;
                saveStateToStorage();
                invalidateWheelCache();
                drawWheel();
            }
        });

        // Delete Option Button with comfortable touch area & two-step confirmation safeguard
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.title = 'Remove entry';
        delBtn.setAttribute('aria-label', `Remove ${opt.text}`);
        delBtn.className = 'w-9 h-9 sm:w-7 sm:h-7 rounded-lg text-slate-400 hover:text-white hover:bg-[#F43F5E] flex items-center justify-center transition shrink-0 text-sm sm:text-xs';
        delBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';

        let confirmTimeout = null;
        delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!ensureNotSpinning()) return;
            if (state.options.length <= 2) {
                showValidationNotice('Minimum of 2 entries required on the wheel.');
                return;
            }

            if (delBtn.getAttribute('data-confirming') === 'true') {
                clearTimeout(confirmTimeout);
                const removedEntry = state.options[idx];
                state.options.splice(idx, 1);
                renderOptionsList();
                invalidateWheelCache();
                drawWheel();
                if (removedEntry && removedEntry.text) {
                    notifyLiveRoomState({ removeParticipantName: removedEntry.text });
                }
            } else {
                delBtn.setAttribute('data-confirming', 'true');
                delBtn.className = 'game-btn game-btn-red px-3 h-9 sm:px-2.5 sm:h-7 text-xs sm:text-[11px] flex items-center gap-1 shrink-0';
                delBtn.innerHTML = 'Confirm';

                confirmTimeout = setTimeout(() => {
                    delBtn.removeAttribute('data-confirming');
                    delBtn.className = 'w-9 h-9 sm:w-7 sm:h-7 rounded-lg text-slate-400 hover:text-white hover:bg-[#F43F5E] flex items-center justify-center transition shrink-0 text-sm sm:text-xs';
                    delBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
                }, 2800);
            }
        });

        row.appendChild(colorInput);
        row.appendChild(textInput);
        row.appendChild(delBtn);
        optionsListContainer.appendChild(row);
    });
}

function renderHistoryList() {
    const historyLen = state.history.length;
    if (historyCountBadge) historyCountBadge.textContent = historyLen;
    if (mobileHistoryBadge) {
        if (historyLen > 0) {
            mobileHistoryBadge.textContent = historyLen > 99 ? '99+' : historyLen;
            mobileHistoryBadge.classList.remove('hidden');
        } else {
            mobileHistoryBadge.classList.add('hidden');
        }
    }

    if (mobileQuickLatestWinner) {
        if (historyLen === 0) {
            mobileQuickLatestWinner.textContent = 'No spins yet';
        } else {
            const latest = state.history[0];
            const prefix = latest.lmsStatus === 'eliminated' ? 'Out: ' : `#${latest.spinNumber} `;
            mobileQuickLatestWinner.textContent = `${prefix}${latest.text}`;
        }
    }

    historyListContainer.innerHTML = '';

    // Update Recent Results Strip & Stage Mode Winners Ticker
    if (recentWinnersStrip) {
        if (historyLen === 0) {
            recentWinnersStrip.innerHTML = '<span class="text-xs text-slate-400">No results recorded yet.</span>';
        } else {
            recentWinnersStrip.innerHTML = '';
            state.history.slice(0, 20).forEach((item) => {
                const badge = document.createElement('div');
                badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1A1730] border border-white/15 text-xs';
                badge.innerHTML = `
                    <span class="font-mono text-[10px] font-bold text-[#FF9419]">#${item.spinNumber}</span>
                    <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${item.color}"></span>
                    <span class="font-semibold text-slate-100 max-w-[130px] truncate">${escapeHtml(item.text)}</span>
                `;
                recentWinnersStrip.appendChild(badge);
            });
        }
    }

    if (stageWinnersList) {
        if (historyLen === 0) {
            stageWinnersList.innerHTML = '<span class="text-xs text-slate-400">Tap the wheel or press Space to begin</span>';
        } else {
            stageWinnersList.innerHTML = '';
            state.history.slice(0, 20).forEach((item) => {
                const badge = document.createElement('div');
                badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1A1730] border border-white/20 text-xs shrink-0';
                badge.innerHTML = `
                    <span class="font-mono text-[11px] font-bold text-[#FF9419]">#${item.spinNumber}</span>
                    <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${item.color}"></span>
                    <span class="font-semibold text-white max-w-[160px] truncate">${escapeHtml(item.text)}</span>
                `;
                stageWinnersList.appendChild(badge);
            });
        }
    }

    if (historyLen === 0) {
        leaderboardContainer.classList.add('hidden');
        historyListContainer.innerHTML = `
            <div class="h-full flex flex-col items-center justify-center text-center py-12 text-slate-400">
                <i class="fa-solid fa-trophy text-xl text-slate-600 mb-2"></i>
                <p class="text-xs font-semibold text-slate-200">No spin results yet</p>
                <p class="text-[11px] text-slate-400 mt-0.5">Completed spins are logged automatically.</p>
            </div>
        `;
        return;
    }

    // Compute Win Counts per Winner Name for Frequency Summary
    const countsMap = new Map();
    state.history.forEach((item) => {
        const prev = countsMap.get(item.text) || { count: 0, color: item.color };
        prev.count += 1;
        countsMap.set(item.text, prev);
    });
    const sortedLeaders = Array.from(countsMap.entries()).sort((a, b) => b[1].count - a[1].count);

    leaderboardContainer.classList.remove('hidden');
    leaderboardPills.innerHTML = '';
    sortedLeaders.forEach(([name, info]) => {
        const pill = document.createElement('div');
        pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#231F3D] border border-white/10 text-xs';
        pill.innerHTML = `
            <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${info.color}"></span>
            <span class="text-slate-100 font-medium max-w-[125px] truncate">${escapeHtml(name)}</span>
            <span class="px-1.5 rounded bg-[#2B99F2]/25 text-[#8BBBE0] font-mono font-bold text-[10px]">${info.count}×</span>
        `;
        leaderboardPills.appendChild(pill);
    });

    state.history.forEach((item, idx) => {
        const card = document.createElement('div');
        card.className = 'flex items-center justify-between gap-2 bg-[#1A1730] border border-white/10 rounded-xl p-2.5 shadow-[0_2px_0_rgba(0,0,0,0.35)] group';
        const roleTag = item.lmsStatus === 'eliminated'
            ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-[#F43F5E]/20 text-[#FB7185] font-mono text-[9px] uppercase">Out</span>'
            : (item.lmsStatus === 'survivor'
                ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-[#22C55E]/20 text-[#4ADE80] font-mono text-[9px] uppercase">LMS</span>'
                : '');

        card.innerHTML = `
            <div class="flex items-center gap-2.5 min-w-0">
                <span class="px-2 py-0.5 rounded-md bg-[#FF9419]/15 text-[#FF9419] font-mono font-bold text-[11px] shrink-0">
                    #${item.spinNumber}
                </span>
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${item.color}"></span>
                <div class="min-w-0 truncate">
                    <p class="text-xs sm:text-sm font-semibold text-white truncate flex items-center">${escapeHtml(item.text)}${roleTag}</p>
                    <p class="text-[11px] font-mono text-slate-400">${item.date ? item.date + ' · ' : ''}${item.time}</p>
                </div>
            </div>
            <button type="button" data-del-history="${idx}" aria-label="Remove history entry" class="w-9 h-9 sm:w-7 sm:h-7 rounded-lg text-slate-400 hover:text-white hover:bg-[#F43F5E] flex items-center justify-center transition shrink-0 text-sm sm:text-xs" title="Remove entry">
                <i class="fa-solid fa-xmark"></i>
            </button>
        `;
        const delEntryBtn = card.querySelector('[data-del-history]');
        let historyConfirmTimeout = null;
        delEntryBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (delEntryBtn.getAttribute('data-confirming') === 'true') {
                clearTimeout(historyConfirmTimeout);
                state.history.splice(idx, 1);
                saveStateToStorage();
                renderHistoryList();
            } else {
                delEntryBtn.setAttribute('data-confirming', 'true');
                delEntryBtn.className = 'game-btn game-btn-red px-3 h-9 sm:px-2.5 sm:h-7 text-xs sm:text-[10px] flex items-center gap-1 shrink-0';
                delEntryBtn.innerHTML = 'Confirm';
                historyConfirmTimeout = setTimeout(() => {
                    delEntryBtn.removeAttribute('data-confirming');
                    delEntryBtn.className = 'w-9 h-9 sm:w-7 sm:h-7 rounded-lg text-slate-400 hover:text-white hover:bg-[#F43F5E] flex items-center justify-center transition shrink-0 text-sm sm:text-xs';
                    delEntryBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
                }, 2800);
            }
        });
        historyListContainer.appendChild(card);
    });
}

/**
 * ============================================================================
 * EVENT LISTENERS & SMART TOUCH INTERACTIONS
 * ============================================================================
 */
// Only explicit Spin controls (Spin button & Center SPIN hub) trigger a spin.
// Tapping or scrolling across the outer wheel canvas will never accidentally spin.
mainSpinBtn.addEventListener('click', triggerSpin);
centerHubBtn.addEventListener('click', triggerSpin);

// Spin Duration Slider, Custom Number Input & Quick Preset Pills
function setSpinDurationSeconds(sec) {
    const clamped = Math.max(1, Math.min(300, Math.round(Number(sec) || 8)));
    spinDurationInput.value = clamped;
    spinDurationRange.value = Math.min(60, Math.max(3, clamped));
    updateMobileQuickStatus();
}

spinDurationRange.addEventListener('input', (e) => {
    spinDurationInput.value = e.target.value;
    updateMobileQuickStatus();
});

spinDurationInput.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val) && val >= 1) {
        spinDurationRange.value = Math.min(60, Math.max(3, val));
        updateMobileQuickStatus();
    }
});

spinDurationInput.addEventListener('change', (e) => {
    setSpinDurationSeconds(e.target.value);
});

spinTimePresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
        setSpinDurationSeconds(btn.getAttribute('data-spin-time'));
    });
});

if (lastManStandingToggle) {
    lastManStandingToggle.addEventListener('change', updateMobileQuickStatus);
}
if (eliminateWinnerToggle) {
    eliminateWinnerToggle.addEventListener('change', updateMobileQuickStatus);
}

// Add New Option Form (supports single item or multi-item paste)
function parseBulkNames(rawText) {
    if (!rawText) return [];
    let parts = rawText.split(/\r?\n/);
    if (parts.length === 1 && /[,;\t]/.test(rawText)) {
        parts = rawText.split(/[,;\t]+/);
    }
    return parts
        .map(s => s.trim().slice(0, 40))
        .filter(Boolean);
}

function normalizeEntryName(str) {
    return String(str || '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

function addBulkItems(names, replaceAll = false) {
    if (!ensureNotSpinning()) return;
    if (names.length === 0) {
        showValidationNotice('Paste or enter at least 1 name first!');
        return;
    }

    const uniqueIncoming = [];
    const seenNormalized = new Set();
    let skippedDuplicates = 0;

    for (const raw of names) {
        const norm = normalizeEntryName(raw);
        if (!norm) continue;
        if (seenNormalized.has(norm)) {
            skippedDuplicates++;
            continue;
        }
        seenNormalized.add(norm);
        uniqueIncoming.push(raw);
    }

    if (replaceAll && uniqueIncoming.length < 2) {
        showValidationNotice('Need at least 2 unique names to replace the whole wheel!');
        return;
    }

    const palette = getActivePalette();
    if (replaceAll) {
        state.options = uniqueIncoming.map((text, i) => ({
            text,
            color: palette[i % palette.length]
        }));
    } else {
        const existingNorms = new Set(state.options.map(o => normalizeEntryName(o.text)));
        let addedCount = 0;
        uniqueIncoming.forEach((text) => {
            const norm = normalizeEntryName(text);
            if (existingNorms.has(norm)) {
                skippedDuplicates++;
                return;
            }
            existingNorms.add(norm);
            const nextColor = palette[state.options.length % palette.length];
            state.options.push({ text, color: nextColor });
            addedCount++;
        });
        if (addedCount === 0 && skippedDuplicates > 0) {
            showValidationNotice('Duplicate entry blocked — that name is already on the wheel!');
            return;
        }
    }

    if (skippedDuplicates > 0) {
        showValidationNotice(`Skipped ${skippedDuplicates} duplicate ${skippedDuplicates === 1 ? 'name' : 'names'}.`);
    }

    renderOptionsList();
    invalidateWheelCache();
    drawWheel();
    optionsListContainer.scrollTop = optionsListContainer.scrollHeight;
    if (window.innerWidth < 1024 && optionsListContainer.lastElementChild) {
        optionsListContainer.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

newOptionInput.addEventListener('paste', (e) => {
    const pastedText = (e.clipboardData || window.clipboardData).getData('text');
    const names = parseBulkNames(pastedText);
    if (names.length > 1) {
        e.preventDefault();
        addBulkItems(names, false);
        newOptionInput.value = '';
    }
});

addOptionForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const names = parseBulkNames(newOptionInput.value);
    if (names.length === 0) return;

    addBulkItems(names, false);
    newOptionInput.value = '';
});

// Wheel Refresh Rate (FPS) Selector Controls
function setWheelFps(fps) {
    state.wheelFps = fps;
    if (fps === 30) {
        if (fps30Btn) {
            fps30Btn.className = 'px-2.5 py-1 sm:py-0.5 rounded-lg font-semibold bg-gradient-to-b from-[#2B99F2] to-[#1675C9] text-white border border-white/30 shadow-sm transition';
        }
        if (fps60Btn) {
            fps60Btn.className = 'px-2.5 py-1 sm:py-0.5 rounded-lg font-medium text-slate-400 hover:text-slate-200 transition';
        }
    } else {
        state.wheelFps = 60;
        if (fps60Btn) {
            fps60Btn.className = 'px-2.5 py-1 sm:py-0.5 rounded-lg font-semibold bg-gradient-to-b from-[#2B99F2] to-[#1675C9] text-white border border-white/30 shadow-sm transition';
        }
        if (fps30Btn) {
            fps30Btn.className = 'px-2.5 py-1 sm:py-0.5 rounded-lg font-medium text-slate-400 hover:text-slate-200 transition';
        }
    }
}

if (fps60Btn) fps60Btn.addEventListener('click', () => setWheelFps(60));
if (fps30Btn) fps30Btn.addEventListener('click', () => setWheelFps(30));

// Bulk Paste Drawer Controls
function toggleBulkDrawer(forceShow) {
    const isHidden = bulkPasteDrawer.classList.contains('hidden');
    const shouldShow = typeof forceShow === 'boolean' ? forceShow : isHidden;
    if (shouldShow) {
        bulkPasteDrawer.classList.remove('hidden');
        bulkPasteDrawer.classList.add('flex');
        bulkNamesTextarea.focus();
    } else {
        bulkPasteDrawer.classList.add('hidden');
        bulkPasteDrawer.classList.remove('flex');
    }
}

// Drama & Atmosphere Checkboxes Collapse / Expand Toggle
if (toggleDramaCollapseBtn && dramaCheckboxesContainer) {
    toggleDramaCollapseBtn.addEventListener('click', () => {
        const isCollapsed = dramaCheckboxesContainer.classList.contains('hidden');
        if (isCollapsed) {
            dramaCheckboxesContainer.classList.remove('hidden');
            dramaCheckboxesContainer.classList.add('grid');
            if (dramaCollapseIcon) dramaCollapseIcon.className = 'fa-solid fa-chevron-up text-[9px] transition-transform duration-200';
            if (dramaCollapseLabel) dramaCollapseLabel.textContent = 'Collapse';
        } else {
            dramaCheckboxesContainer.classList.add('hidden');
            dramaCheckboxesContainer.classList.remove('grid');
            if (dramaCollapseIcon) dramaCollapseIcon.className = 'fa-solid fa-chevron-down text-[9px] transition-transform duration-200';
            if (dramaCollapseLabel) dramaCollapseLabel.textContent = 'Expand';
        }
    });
}

bulkPasteToggleBtn.addEventListener('click', () => toggleBulkDrawer());
closeBulkDrawerBtn.addEventListener('click', () => toggleBulkDrawer(false));

bulkNamesTextarea.addEventListener('input', () => {
    const count = parseBulkNames(bulkNamesTextarea.value).length;
    bulkCountPreview.textContent = `${count} ${count === 1 ? 'entry' : 'entries'} detected`;
});

bulkAppendBtn.addEventListener('click', () => {
    const names = parseBulkNames(bulkNamesTextarea.value);
    if (names.length === 0) {
        showValidationNotice('Paste at least one entry first.');
        return;
    }
    addBulkItems(names, false);
    bulkNamesTextarea.value = '';
    bulkCountPreview.textContent = '0 entries detected';
    toggleBulkDrawer(false);
});

bulkReplaceBtn.addEventListener('click', () => {
    const names = parseBulkNames(bulkNamesTextarea.value);
    if (names.length < 2) {
        showValidationNotice('Please provide at least 2 entries to replace the wheel.');
        return;
    }
    addBulkItems(names, true);
    bulkNamesTextarea.value = '';
    bulkCountPreview.textContent = '0 entries detected';
    toggleBulkDrawer(false);
});

// Shuffle, Sort & Reset Buttons
shuffleOptionsBtn.addEventListener('click', () => {
    if (!ensureNotSpinning()) return;
    for (let i = state.options.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [state.options[i], state.options[j]] = [state.options[j], state.options[i]];
    }
    renderOptionsList();
    invalidateWheelCache();
    drawWheel();
});

sortOptionsBtn.addEventListener('click', () => {
    if (!ensureNotSpinning()) return;
    state.options.sort((a, b) => a.text.localeCompare(b.text));
    renderOptionsList();
    invalidateWheelCache();
    drawWheel();
});

resetOptionsBtn.addEventListener('click', () => {
    if (!ensureNotSpinning()) return;
    const palette = getActivePalette();
    state.options = PRESETS.prizes.map((item, i) => ({
        text: item.text,
        color: palette[i % palette.length]
    }));
    if (presetSelect) presetSelect.value = 'prizes';
    if (mobilePresetSelect) mobilePresetSelect.value = 'prizes';
    renderOptionsList();
    invalidateWheelCache();
    drawWheel();
});

// Preset Selector (Desktop Header + Mobile Entries Tab synced)
function applyPresetSelection(key) {
    if (!ensureNotSpinning()) return;
    if (PRESETS[key]) {
        const palette = getActivePalette();
        state.options = PRESETS[key].map((item, i) => ({
            text: item.text,
            color: palette[i % palette.length]
        }));
        if (presetSelect) presetSelect.value = key;
        if (mobilePresetSelect) mobilePresetSelect.value = key;
        renderOptionsList();
        invalidateWheelCache();
        drawWheel();
    }
}

if (presetSelect) {
    presetSelect.addEventListener('change', (e) => applyPresetSelection(e.target.value));
}
if (mobilePresetSelect) {
    mobilePresetSelect.addEventListener('change', (e) => applyPresetSelection(e.target.value));
}

// Sound Theme Selector & Preview Chime
function setSoundTheme(theme) {
    state.soundTheme = theme;
    if (soundThemeSelect) soundThemeSelect.value = theme;
    if (panelSoundThemeSelect) panelSoundThemeSelect.value = theme;
    soundEngine.unlock();
    soundEngine.init().then(() => {
        soundEngine.playTick(0.8);
    });
}

if (soundThemeSelect) soundThemeSelect.addEventListener('change', (e) => setSoundTheme(e.target.value));
if (panelSoundThemeSelect) panelSoundThemeSelect.addEventListener('change', (e) => setSoundTheme(e.target.value));

// Background Music Controls
function updateBgmUI() {
    if (state.bgmEnabled) {
        if (bgmToggleBtn) {
            bgmToggleBtn.className = 'hidden md:flex game-btn game-btn-blue h-9 px-3 items-center gap-1.5 text-xs shrink-0';
            if (bgmIcon) bgmIcon.className = 'fa-solid fa-compact-disc animate-spin text-white text-[11px]';
            if (bgmStatusLabel) bgmStatusLabel.textContent = 'BGM On';
        }
        if (panelBgmToggleIcon) panelBgmToggleIcon.className = 'fa-solid fa-pause text-[9px]';
        if (panelBgmToggleText) panelBgmToggleText.textContent = 'Stop';
        if (panelBgmTrackSelect) panelBgmTrackSelect.value = state.bgmTrack;
        if (bgmTrackSelect) bgmTrackSelect.value = state.bgmTrack;
    } else {
        if (bgmToggleBtn) {
            bgmToggleBtn.className = 'hidden md:flex game-btn game-btn-slate h-9 px-3 items-center gap-1.5 text-xs shrink-0';
            if (bgmIcon) bgmIcon.className = 'fa-solid fa-music text-[#8BBBE0] text-[11px]';
            if (bgmStatusLabel) bgmStatusLabel.textContent = 'BGM Off';
        }
        if (panelBgmToggleIcon) panelBgmToggleIcon.className = 'fa-solid fa-play text-[9px]';
        if (panelBgmToggleText) panelBgmToggleText.textContent = 'Play';
        if (panelBgmTrackSelect) panelBgmTrackSelect.value = 'off';
    }
}

function toggleBackgroundMusic(forceState) {
    soundEngine.unlock();
    state.bgmEnabled = typeof forceState === 'boolean' ? forceState : !state.bgmEnabled;
    if (state.bgmEnabled && (!state.bgmTrack || state.bgmTrack === 'off')) {
        state.bgmTrack = (panelBgmTrackSelect && panelBgmTrackSelect.value !== 'off')
            ? panelBgmTrackSelect.value
            : 'showtime';
    }
    updateBgmUI();
    if (state.bgmEnabled) {
        soundEngine.startBGM();
    } else {
        soundEngine.stopBGM();
    }
}

if (bgmToggleBtn) bgmToggleBtn.addEventListener('click', () => toggleBackgroundMusic());
if (panelBgmToggleBtn) panelBgmToggleBtn.addEventListener('click', () => toggleBackgroundMusic());

if (bgmTrackSelect) {
    bgmTrackSelect.addEventListener('change', (e) => {
        state.bgmTrack = e.target.value;
        toggleBackgroundMusic(true);
    });
}

if (panelBgmTrackSelect) {
    panelBgmTrackSelect.addEventListener('change', (e) => {
        const val = e.target.value;
        if (val === 'off') {
            toggleBackgroundMusic(false);
        } else {
            state.bgmTrack = val;
            toggleBackgroundMusic(true);
        }
    });
}

// Sound Mute Toggle
soundToggleBtn.addEventListener('click', () => {
    soundEngine.unlock();
    state.soundEnabled = !state.soundEnabled;
    if (state.soundEnabled) {
        soundIcon.className = 'fa-solid fa-volume-high text-xs';
        soundToggleBtn.className = 'game-btn game-btn-orange game-circle-btn w-9 h-9 flex items-center justify-center shrink-0';
    } else {
        soundIcon.className = 'fa-solid fa-volume-xmark text-xs';
        soundToggleBtn.className = 'game-btn game-btn-slate game-circle-btn w-9 h-9 flex items-center justify-center shrink-0';
    }
});

// Desktop Tab Switching (Entries vs History)
tabOptionsBtn.addEventListener('click', () => {
    activateDesktopTab('entries');
});

tabHistoryBtn.addEventListener('click', () => {
    activateDesktopTab('history');
});

// Clear, Copy & Export History
clearHistoryBtn.addEventListener('click', () => {
    state.history = [];
    saveStateToStorage();
    renderHistoryList();
});

viewAllWinnersBtn.addEventListener('click', () => {
    activateDesktopTab('history');
    if (window.innerWidth < 1024) {
        setMobileTab('history');
    }
});

copyHistoryBtn.addEventListener('click', async () => {
    if (state.history.length === 0) {
        showValidationNotice('No winners to copy yet!');
        return;
    }
    const lines = state.history
        .slice()
        .reverse()
        .map(h => `Spin #${h.spinNumber}: ${h.text} (${h.date ? h.date + ' ' : ''}${h.time})`);
    const copied = await copyTextToClipboard(lines.join('\n'));
    if (copied) {
        const origHTML = copyHistoryBtn.innerHTML;
        copyHistoryBtn.innerHTML = '<i class="fa-solid fa-check text-emerald-400"></i> Copied!';
        setTimeout(() => { copyHistoryBtn.innerHTML = origHTML; }, 1800);
    } else {
        showValidationNotice('Could not access clipboard on this browser.');
    }
});

downloadHistoryBtn.addEventListener('click', () => {
    if (state.history.length === 0) {
        showValidationNotice('No winners to export yet!');
        return;
    }
    const csvRows = ['Spin Number,Winner,Email,Phone Number,Device,IP Address,Date,Time'];
    state.history.slice().reverse().forEach((h) => {
        const safeText = `"${String(h.text).replace(/"/g, '""')}"`;
        const safeEmail = `"${String(h.email || '').replace(/"/g, '""')}"`;
        const safePhone = `"${String(h.phone || '').replace(/"/g, '""')}"`;
        const safeDevice = `"${String(h.device || '').replace(/"/g, '""')}"`;
        const safeIp = `"${String(h.ip || '').replace(/"/g, '""')}"`;
        csvRows.push(`${h.spinNumber},${safeText},${safeEmail},${safePhone},${safeDevice},${safeIp},${h.date || ''},${h.time}`);
    });
    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `game-of-wheel-winners-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
});

// Modal Actions
closeModalBtn.addEventListener('click', closeWinnerModal);
modalSpinAgainBtn.addEventListener('click', closeWinnerModal);
winnerModal.addEventListener('click', (e) => {
    if (e.target === winnerModal) closeWinnerModal();
});

// Donation Modal Controls
function openDonateModal() {
    if (!donateModal) return;
    donateModal.classList.remove('hidden');
    donateModal.classList.add('flex');
    syncModalBodyLock();
}

function closeDonateModal() {
    if (!donateModal) return;
    donateModal.classList.add('hidden');
    donateModal.classList.remove('flex');
    syncModalBodyLock();
    armSpinGuard(450);
}

if (donateBtn) donateBtn.addEventListener('click', openDonateModal);
if (sideDonateBtn) sideDonateBtn.addEventListener('click', openDonateModal);
if (footerDonateBtn) footerDonateBtn.addEventListener('click', openDonateModal);
if (closeDonateModalBtn) closeDonateModalBtn.addEventListener('click', closeDonateModal);
if (donateModal) {
    donateModal.addEventListener('click', (e) => {
        if (e.target === donateModal) closeDonateModal();
    });
}

let selectedFeedbackRating = null;

function setFeedbackRating(rating) {
    selectedFeedbackRating = rating;
    if (!feedbackRatingGroup) return;
    feedbackRatingGroup.querySelectorAll('.feedback-star-btn').forEach((btn) => {
        const val = Number(btn.dataset.rating);
        const active = rating !== null && val <= rating;
        btn.classList.toggle('text-[#FF9419]', active);
        btn.classList.toggle('border-[#FF9419]/60', active);
        btn.classList.toggle('text-slate-400', !active);
        btn.classList.toggle('border-white/15', !active);
    });
}

function openFeedbackModal() {
    if (!feedbackModal) return;
    if (feedbackStatus) {
        feedbackStatus.classList.add('hidden');
        feedbackStatus.textContent = '';
    }
    feedbackModal.classList.remove('hidden');
    feedbackModal.classList.add('flex');
    syncModalBodyLock();
    if (feedbackMessage) feedbackMessage.focus();
}

function closeFeedbackModal() {
    if (!feedbackModal) return;
    feedbackModal.classList.add('hidden');
    feedbackModal.classList.remove('flex');
    syncModalBodyLock();
    armSpinGuard(450);
}

if (footerFeedbackBtn) footerFeedbackBtn.addEventListener('click', openFeedbackModal);
if (closeFeedbackModalBtn) closeFeedbackModalBtn.addEventListener('click', closeFeedbackModal);
if (feedbackModal) {
    feedbackModal.addEventListener('click', (e) => {
        if (e.target === feedbackModal) closeFeedbackModal();
    });
}
if (feedbackRatingGroup) {
    feedbackRatingGroup.addEventListener('click', (e) => {
        const btn = e.target.closest('.feedback-star-btn');
        if (!btn) return;
        const val = Number(btn.dataset.rating);
        setFeedbackRating(selectedFeedbackRating === val ? null : val);
    });
}
if (feedbackForm) {
    feedbackForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const message = feedbackMessage ? feedbackMessage.value.trim() : '';
        if (!message) return;

        if (submitFeedbackBtn) submitFeedbackBtn.disabled = true;
        if (feedbackStatus) {
            feedbackStatus.classList.add('hidden');
            feedbackStatus.textContent = '';
        }

        try {
            const res = await fetch('/api/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    rating: selectedFeedbackRating,
                    category: feedbackCategory ? feedbackCategory.value : 'general',
                    message,
                    contact: feedbackContact ? feedbackContact.value.trim() : ''
                })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Failed to submit feedback.');

            feedbackForm.reset();
            setFeedbackRating(null);
            if (feedbackStatus) {
                feedbackStatus.textContent = 'Thank you! Your feedback has been saved.';
                feedbackStatus.className = 'text-xs font-medium rounded-lg px-3 py-2 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
            }
            setTimeout(closeFeedbackModal, 1200);
        } catch (err) {
            if (feedbackStatus) {
                feedbackStatus.textContent = err.message || 'Could not send feedback. Please try again.';
                feedbackStatus.className = 'text-xs font-medium rounded-lg px-3 py-2 bg-rose-500/15 text-rose-300 border border-rose-500/30';
            }
        } finally {
            if (submitFeedbackBtn) submitFeedbackBtn.disabled = false;
        }
    });
}

// ============================================================================
// PWA INSTALL APP FLOW (ANDROID NATIVE PROMPT + IPHONE SAFARI GUIDE)
// ============================================================================
let deferredInstallPrompt = null;

function isRunningStandaloneApp() {
    return (
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        window.navigator.standalone === true
    );
}

function updateInstallButtonsVisibility() {
    const hide = isRunningStandaloneApp();
    if (installAppBtn) installAppBtn.classList.toggle('hidden', hide);
    if (footerInstallBtn) footerInstallBtn.classList.toggle('hidden', hide);
    if (nativeInstallSection) {
        nativeInstallSection.classList.toggle('hidden', !deferredInstallPrompt || hide);
    }
}

function openInstallAppModal() {
    if (!installAppModal) return;
    const isIos = /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(navigator.userAgent);

    if (iosInstallSteps && androidInstallSteps) {
        iosInstallSteps.classList.toggle('border-[#8BBBE0]/60', isIos);
        androidInstallSteps.classList.toggle('border-[#4ADE80]/60', isAndroid);
    }

    updateInstallButtonsVisibility();
    installAppModal.classList.remove('hidden');
    installAppModal.classList.add('flex');
    syncModalBodyLock();
}

function closeInstallAppModal() {
    if (!installAppModal) return;
    installAppModal.classList.add('hidden');
    installAppModal.classList.remove('flex');
    syncModalBodyLock();
    armSpinGuard(450);
}

async function handleInstallAppClick() {
    if (deferredInstallPrompt) {
        try {
            deferredInstallPrompt.prompt();
            const choice = await deferredInstallPrompt.userChoice;
            if (choice && choice.outcome === 'accepted') {
                deferredInstallPrompt = null;
                closeInstallAppModal();
                updateInstallButtonsVisibility();
                return;
            }
        } catch (e) {}
    }
    openInstallAppModal();
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateInstallButtonsVisibility();
});

window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    closeInstallAppModal();
    updateInstallButtonsVisibility();
});

if (installAppBtn) installAppBtn.addEventListener('click', handleInstallAppClick);
if (footerInstallBtn) footerInstallBtn.addEventListener('click', handleInstallAppClick);
if (triggerNativeInstallBtn) triggerNativeInstallBtn.addEventListener('click', handleInstallAppClick);
if (closeInstallAppModalBtn) closeInstallAppModalBtn.addEventListener('click', closeInstallAppModal);
if (installAppModal) {
    installAppModal.addEventListener('click', (e) => {
        if (e.target === installAppModal) closeInstallAppModal();
    });
}

if ('serviceWorker' in navigator && (window.isSecureContext || window.location.hostname === 'localhost')) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
}

// Theme / Color Palette Gallery Controls
function applyTheme(themeId, recolorExistingSlices = true) {
    const themeObj = THEMES[themeId] || THEMES.sunset;
    state.theme = themeObj.id;

    const root = document.documentElement;
    root.style.setProperty('--theme-accent-1', themeObj.accent1);
    root.style.setProperty('--theme-accent-2', themeObj.accent2);
    root.style.setProperty('--theme-accent-3', themeObj.accent3);
    root.style.setProperty('--theme-accent-4', themeObj.accent4);
    root.style.setProperty('--bg-base', themeObj.bgBase);
    root.style.setProperty('--bg-panel', themeObj.bgPanel);

    const btnNeedsDarkText = isLightHexColor(themeObj.accent1) || isLightHexColor(themeObj.accent2);
    root.style.setProperty('--theme-btn-text', btnNeedsDarkText ? '#0F172A' : '#FFFFFF');

    if (activeThemeSwatches) {
        activeThemeSwatches.innerHTML = themeObj.colors.slice(0, 3).map(c =>
            `<span class="w-2.5 h-2.5 rounded-full border border-white/80 shadow-sm" style="background:${c}"></span>`
        ).join('');
    }
    if (activeThemeLabel) {
        activeThemeLabel.textContent = themeObj.name;
    }

    if (recolorExistingSlices && Array.isArray(state.options)) {
        state.options.forEach((opt, i) => {
            opt.color = themeObj.colors[i % themeObj.colors.length];
        });
        renderOptionsList();
    } else {
        saveStateToStorage();
    }

    renderThemeCards();
    invalidateWheelCache();
    drawWheel();
}

function renderThemeCards() {
    if (!themeCardsGrid) return;
    themeCardsGrid.innerHTML = '';

    Object.values(THEMES).forEach((t) => {
        const isSelected = state.theme === t.id;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `text-left p-3.5 rounded-xl border transition-all flex flex-col gap-2.5 cursor-pointer group ${
            isSelected
                ? 'bg-white/[0.1] border-white/50 shadow-lg'
                : 'bg-black/30 hover:bg-white/[0.06] border-white/10 hover:border-white/25'
        }`;

        const swatchBlocks = t.colors.map(hex => `
            <div class="flex-1 h-11 first:rounded-l-lg last:rounded-r-lg transition-transform" style="background-color: ${hex}" title="${hex}"></div>
        `).join('');

        const hexLabels = t.colors.map(hex => `
            <span class="flex-1 text-center font-mono text-[9px] text-slate-400 truncate">${hex}</span>
        `).join('');

        card.innerHTML = `
            <div class="flex items-center justify-between gap-2">
                <div>
                    <div class="flex items-center gap-2">
                        <span class="text-xs sm:text-sm font-bold text-white">${escapeHtml(t.name)}</span>
                        ${isSelected ? '<span class="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/20 text-white">Active</span>' : ''}
                    </div>
                    <p class="text-[11px] text-slate-400">${escapeHtml(t.subtitle)}</p>
                </div>
            </div>
            <div class="w-full flex overflow-hidden rounded-lg p-1 bg-white/[0.06] border border-white/10 shadow-inner">
                ${swatchBlocks}
            </div>
            <div class="w-full flex items-center justify-between px-0.5">
                ${hexLabels}
            </div>
        `;

        card.addEventListener('click', () => {
            soundEngine.unlock();
            applyTheme(t.id, true);
            if (state.soundEnabled) {
                soundEngine.init().then(() => soundEngine.playTick(0.95));
            }
        });

        themeCardsGrid.appendChild(card);
    });
}

function openThemeModal() {
    if (!themeModal) return;
    renderThemeCards();
    themeModal.classList.remove('hidden');
    themeModal.classList.add('flex');
    syncModalBodyLock();
}

function closeThemeModal() {
    if (!themeModal) return;
    themeModal.classList.add('hidden');
    themeModal.classList.remove('flex');
    syncModalBodyLock();
    armSpinGuard(450);
}

function switchRandomNextTheme() {
    soundEngine.unlock();
    const allThemeIds = Object.keys(THEMES);
    const otherThemes = allThemeIds.filter(id => id !== state.theme);
    const nextThemeId = otherThemes.length > 0
        ? otherThemes[Math.floor(Math.random() * otherThemes.length)]
        : allThemeIds[0];

    applyTheme(nextThemeId, true);

    if (state.soundEnabled) {
        soundEngine.init().then(() => {
            soundEngine.playTick(0.95);
        });
    }
}

if (themePickerBtn) themePickerBtn.addEventListener('click', switchRandomNextTheme);
if (openThemeGalleryBtn) openThemeGalleryBtn.addEventListener('click', openThemeModal);
if (closeThemeModalBtn) closeThemeModalBtn.addEventListener('click', closeThemeModal);
if (themeModal) {
    themeModal.addEventListener('click', (e) => {
        if (e.target === themeModal) closeThemeModal();
    });
}

modalRemoveWinnerBtn.addEventListener('click', () => {
    if (modalRemoveWinnerBtn.getAttribute('data-confirming') === 'true') {
        resetModalRemoveConfirmState();
        if (state.lastWinnerIndex !== null && state.options.length > 2) {
            const removed = state.options[state.lastWinnerIndex];
            state.options.splice(state.lastWinnerIndex, 1);
            state.lastWinnerIndex = null;
            renderOptionsList();
            invalidateWheelCache();
            drawWheel();
            if (removed && removed.text) {
                notifyLiveRoomState({ removeParticipantName: removed.text });
            }
        }
        closeWinnerModal();
    } else {
        modalRemoveWinnerBtn.setAttribute('data-confirming', 'true');
        modalRemoveWinnerBtn.innerHTML = '<span>Confirm Remove?</span>';
        modalRemoveTimeout = setTimeout(resetModalRemoveConfirmState, 3200);
    }
});

// Responsive ResizeObserver + Window Resize Listener for crisp canvas after rotation/tab switch
let resizeRaf = null;
function scheduleCanvasResize() {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        resizeCanvas();
    });
}

if (typeof ResizeObserver !== 'undefined' && wheelWrapper) {
    const ro = new ResizeObserver(scheduleCanvasResize);
    ro.observe(wheelWrapper);
}
window.addEventListener('resize', scheduleCanvasResize);

/**
 * ============================================================================
 * LIVE QR HOST GAME ENGINE (HTTP DURABLE OBJECTS / NODE API + LAZY P2P FALLBACK)
 * Only activates networking when the host opens Host QR (or resumes an active
 * room), pauses polling in background tabs, and lazy-loads PeerJS only if
 * the HTTP API is unavailable.
 * ============================================================================
 */
const PEER_PREFIX = 'gow-room-v1-';
let peerScriptPromise = null;

function ensurePeerJsLoaded() {
    if (typeof window.Peer === 'function') {
        return Promise.resolve(window.Peer);
    }
    if (peerScriptPromise) return peerScriptPromise;
    peerScriptPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = '/vendor/peerjs.min.js';
        s.async = true;
        s.onload = () => resolve(window.Peer);
        s.onerror = (err) => {
            peerScriptPromise = null;
            reject(err);
        };
        document.head.appendChild(s);
    });
    return peerScriptPromise;
}

function generateClientRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
}

let liveRoom = {
    code: localStorage.getItem('gow_host_room_code') || null,
    hostToken: localStorage.getItem('gow_host_room_token') || null,
    isActive: localStorage.getItem('gow_host_room_active') === 'true',
    isOpen: true,
    strictOnePerDevice: true,
    status: 'waiting',
    lastWinner: null,
    participants: [],
    hasClearedDefaultsOnFirstJoin: false,
    suggestedOrigin: window.location.origin,
    mode: null,        // 'api' | 'p2p'
    peer: null,
    peerConns: new Set(),
    eventSource: null
};

async function fetchSuggestedOrigin() {
    const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isLocalHost) {
        liveRoom.suggestedOrigin = window.location.origin;
        return;
    }
    try {
        const res = await fetch('/api/network-info');
        if (res.ok) {
            const info = await res.json();
            if (info && info.suggestedOrigin) {
                liveRoom.suggestedOrigin = info.suggestedOrigin;
            }
        }
    } catch (e) {}
}

function renderQrCodeInto(container, text, size) {
    if (!container || !text) return;
    container.innerHTML = '';

    let rendered = false;
    if (typeof window.QRCode === 'function') {
        try {
            new window.QRCode(container, {
                text,
                width: size,
                height: size,
                colorDark: '#0F172A',
                colorLight: '#FFFFFF',
                correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0
            });
            rendered = container.querySelector('canvas, img') !== null;
        } catch (e) {
            rendered = false;
        }
    }

    if (!rendered) {
        const img = document.createElement('img');
        img.src = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(text)}`;
        img.alt = 'Join QR Code';
        img.className = 'w-full h-full object-contain';
        container.appendChild(img);
    }
}

function updateQrCodeGraphics(joinUrl) {
    const mainQrSize = window.innerWidth < 640 ? 166 : 186;
    const cornerQrSize = window.innerWidth < 640 ? 66 : 100;
    renderQrCodeInto(hostQrCodeContainer, joinUrl, mainQrSize);
    renderQrCodeInto(stageCornerQrCode, joinUrl, cornerQrSize);
}

function getPublicRoomSnapshot() {
    return {
        code: liveRoom.code,
        isOpen: liveRoom.isOpen,
        strictOnePerDevice: liveRoom.strictOnePerDevice,
        status: liveRoom.status,
        lastWinner: liveRoom.lastWinner,
        participants: liveRoom.participants.map(p => ({
            id: p.id,
            name: p.name,
            joinedAt: p.joinedAt
        }))
    };
}

function broadcastPeerState(eventType = 'room_state', extra = {}) {
    if (liveRoom.peerConns.size === 0) return;
    const payload = {
        type: eventType,
        room: getPublicRoomSnapshot(),
        ...extra
    };
    for (const conn of liveRoom.peerConns) {
        try {
            if (conn.open) conn.send(payload);
        } catch (e) {
            liveRoom.peerConns.delete(conn);
        }
    }
}

function updateLiveHostUI() {
    if (!liveRoom.code) return;
    if (hostRoomCodeDisplay) hostRoomCodeDisplay.textContent = liveRoom.code;
    if (stageCornerRoomCode) stageCornerRoomCode.textContent = liveRoom.code;

    const count = liveRoom.participants.length;
    if (hostJoinedCountLabel) {
        hostJoinedCountLabel.textContent = `${count} ${count === 1 ? 'participant' : 'participants'} joined`;
    }
    if (hostLiveCountBadge) {
        if (count > 0) {
            hostLiveCountBadge.textContent = count;
            hostLiveCountBadge.classList.remove('hidden');
        } else {
            hostLiveCountBadge.classList.add('hidden');
        }
    }

    if (lockRoomIcon && lockRoomText) {
        if (liveRoom.isOpen) {
            lockRoomIcon.className = 'fa-solid fa-lock-open text-[10px] text-[#4ADE80]';
            lockRoomText.textContent = 'Open';
        } else {
            lockRoomIcon.className = 'fa-solid fa-lock text-[10px] text-[#F43F5E]';
            lockRoomText.textContent = 'Locked';
        }
    }

    if (hostParticipantsList) {
        if (count === 0) {
            hostParticipantsList.innerHTML = '<span class="text-xs text-slate-500 m-auto">Waiting for players to scan the QR code...</span>';
        } else {
            hostParticipantsList.innerHTML = '';
            const palette = getActivePalette();
            liveRoom.participants.slice().reverse().forEach((p, idx) => {
                const color = palette[(count - 1 - idx) % palette.length];
                const pill = document.createElement('div');
                pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1C1933] border border-white/15 text-xs';
                pill.innerHTML = `
                    <span class="w-2 h-2 rounded-full shrink-0" style="background:${color}"></span>
                    <span class="font-semibold text-white max-w-[140px] truncate">${escapeHtml(p.name)}</span>
                `;
                hostParticipantsList.appendChild(pill);
            });
        }
    }

    if (stageCornerQrWidget) {
        if (document.body.classList.contains('stage-mode') && liveRoom.code && liveRoom.isActive) {
            stageCornerQrWidget.classList.remove('hidden');
            stageCornerQrWidget.classList.add('flex');
        } else {
            stageCornerQrWidget.classList.add('hidden');
            stageCornerQrWidget.classList.remove('flex');
        }
    }
}

function isUsingDefaultPresetOptions() {
    if (state.options.length !== PRESETS.prizes.length) return false;
    return state.options.every((opt, i) => opt.text === PRESETS.prizes[i].text);
}

function addParticipantToWheel(participantName, isRename = false, oldName = null) {
    if (!participantName) return false;
    const palette = getActivePalette();
    const incomingNorm = normalizeEntryName(participantName);

    if (isRename && oldName) {
        const oldNorm = normalizeEntryName(oldName);
        const existingOpt = state.options.find(
            o => normalizeEntryName(o.text) === oldNorm || o.text.toLowerCase() === oldName.toLowerCase()
        );
        if (existingOpt) {
            existingOpt.text = participantName;
            renderOptionsList();
            invalidateWheelCache();
            drawWheel();
            return true;
        }
    }

    const alreadyOnWheel = state.options.some(
        o => normalizeEntryName(o.text) === incomingNorm || o.text.trim().toLowerCase() === participantName.trim().toLowerCase()
    );

    if (
        replaceWithParticipantsToggle &&
        replaceWithParticipantsToggle.checked &&
        !liveRoom.hasClearedDefaultsOnFirstJoin &&
        (liveRoom.participants.length <= 1 || isUsingDefaultPresetOptions())
    ) {
        liveRoom.hasClearedDefaultsOnFirstJoin = true;
        state.options = [
            { text: participantName, color: palette[0] }
        ];
    } else if (alreadyOnWheel) {
        return false;
    } else {
        const nextColor = palette[state.options.length % palette.length];
        state.options.push({ text: participantName, color: nextColor });
    }

    renderOptionsList();
    invalidateWheelCache();
    drawWheel();
    if (optionsListContainer) {
        optionsListContainer.scrollTop = optionsListContainer.scrollHeight;
    }

    if (state.soundEnabled && !state.isSpinning) {
        soundEngine.init().then(() => {
            soundEngine.playTick(0.9);
        });
    }
    return true;
}

function handlePeerClientMessage(conn, msg) {
    if (!msg || typeof msg !== 'object') return;

    const clientId = String(msg.clientId || '').trim().slice(0, 64);

    if (msg.type === 'check_status') {
        const myEntry = (liveRoom.strictOnePerDevice !== false && clientId)
            ? liveRoom.participants.find(p => p.clientId === clientId)
            : null;
        conn.send({
            type: 'status_response',
            room: getPublicRoomSnapshot(),
            myParticipant: myEntry ? { id: myEntry.id, name: myEntry.name, joinedAt: myEntry.joinedAt } : null
        });
        return;
    }

    if (msg.type === 'join_request') {
        if (!liveRoom.isOpen) {
            conn.send({
                type: 'join_error',
                error: 'This room is currently locked by the host.'
            });
            return;
        }

        const rawName = String(msg.name || '')
            .replace(/[\u200B-\u200D\uFEFF]/g, '')
            .trim()
            .replace(/\s+/g, ' ')
            .slice(0, 40);
        const normName = normalizeEntryName(rawName);

        if (!rawName || normName.length < 1) {
            conn.send({
                type: 'join_error',
                error: 'Please enter a valid display name.'
            });
            return;
        }

        const existingTabEntry = (liveRoom.strictOnePerDevice !== false && clientId)
            ? liveRoom.participants.find(p => p.clientId === clientId)
            : null;
        if (existingTabEntry) {
            conn.send({
                type: 'join_error',
                alreadyJoined: true,
                participant: { id: existingTabEntry.id, name: existingTabEntry.name, joinedAt: existingTabEntry.joinedAt },
                room: getPublicRoomSnapshot(),
                error: `You already joined in another tab as "${existingTabEntry.name}". Multiple tabs are not allowed!`
            });
            return;
        }

        const dupInRoom = liveRoom.participants.find(
            p => p.normName === normName || p.name.toLowerCase() === rawName.toLowerCase()
        );
        const dupOnWheel = (
            !(replaceWithParticipantsToggle && replaceWithParticipantsToggle.checked && !liveRoom.hasClearedDefaultsOnFirstJoin && liveRoom.participants.length === 0)
        ) && state.options.find(
            o => normalizeEntryName(o.text) === normName || o.text.trim().toLowerCase() === rawName.toLowerCase()
        );

        if (dupInRoom || dupOnWheel) {
            const existingLabel = dupInRoom ? dupInRoom.name : dupOnWheel.text;
            conn.send({
                type: 'join_error',
                error: `"${existingLabel}" is already on the wheel! Duplicate or lookalike names are blocked.`
            });
            return;
        }

        const participant = {
            id: 'p_' + Math.random().toString(36).slice(2, 10),
            name: rawName,
            normName,
            email: String(msg.email || '').trim().slice(0, 80),
            phone: String(msg.phone || '').trim().slice(0, 24),
            clientId,
            joinedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        };
        liveRoom.participants.push(participant);

        addParticipantToWheel(participant.name);
        updateLiveHostUI();

        if (!state.isSpinning && currentSliceLabel) {
            currentSliceLabel.innerHTML = `<span class="text-[#4ADE80] font-bold">👋 ${escapeHtml(participant.name)} joined the wheel!</span>`;
        }

        conn.send({
            type: 'join_success',
            participant: { id: participant.id, name: participant.name, joinedAt: participant.joinedAt },
            room: getPublicRoomSnapshot()
        });

        broadcastPeerState('participant_joined', {
            participant: { id: participant.id, name: participant.name, joinedAt: participant.joinedAt }
        });
    }
}

async function initPeerHostRoom(code) {
    try {
        await ensurePeerJsLoaded();
    } catch (e) {
        return false;
    }
    if (typeof window.Peer !== 'function') return false;
    if (liveRoom.peer) {
        try { liveRoom.peer.destroy(); } catch (e) {}
        liveRoom.peer = null;
        liveRoom.peerConns.clear();
    }

    const peerId = `${PEER_PREFIX}${code}`;
    const peer = new window.Peer(peerId);
    liveRoom.peer = peer;

    peer.on('open', () => {
        liveRoom.mode = 'p2p';
        updateLiveHostUI();
    });

    peer.on('connection', (conn) => {
        liveRoom.peerConns.add(conn);
        conn.on('open', () => {
            conn.send({
                type: 'room_state',
                room: getPublicRoomSnapshot()
            });
        });
        conn.on('data', (data) => {
            handlePeerClientMessage(conn, data);
        });
        conn.on('close', () => {
            liveRoom.peerConns.delete(conn);
        });
        conn.on('error', () => {
            liveRoom.peerConns.delete(conn);
        });
    });

    peer.on('error', (err) => {
        if (liveRoom.mode === 'api') return;
        if (err && err.type === 'unavailable-id') {
            const nextCode = generateClientRoomCode();
            liveRoom.code = nextCode;
            localStorage.setItem('gow_host_room_code', nextCode);
            const joinUrl = `${liveRoom.suggestedOrigin}/join?room=${nextCode}`;
            if (hostJoinUrlInput) hostJoinUrlInput.value = joinUrl;
            updateQrCodeGraphics(joinUrl);
            initPeerHostRoom(nextCode);
        }
    });

    return true;
}

function teardownHostSyncConnections() {
    if (hostPollInterval) {
        clearInterval(hostPollInterval);
        hostPollInterval = null;
    }
    if (liveRoom.eventSource) {
        try { liveRoom.eventSource.close(); } catch (e) {}
        liveRoom.eventSource = null;
    }
    if (liveRoom.peer) {
        try { liveRoom.peer.destroy(); } catch (e) {}
        liveRoom.peer = null;
        liveRoom.peerConns.clear();
    }
}

function connectHostRoomStream(code) {
    if (liveRoom.eventSource) {
        liveRoom.eventSource.close();
    }
    const es = new EventSource(`/api/rooms/${encodeURIComponent(code)}/events`);
    liveRoom.eventSource = es;

    es.addEventListener('room_state', (e) => {
        try {
            const data = JSON.parse(e.data);
            liveRoom.isOpen = data.isOpen;
            liveRoom.participants = data.participants || [];
            updateLiveHostUI();
        } catch (err) {}
    });

    es.addEventListener('participant_joined', (e) => {
        try {
            const { participant, room } = JSON.parse(e.data);
            liveRoom.participants = room.participants || [];
            liveRoom.isOpen = room.isOpen;
            addParticipantToWheel(participant.name);
            updateLiveHostUI();
            if (!state.isSpinning && currentSliceLabel) {
                currentSliceLabel.innerHTML = `<span class="text-[#4ADE80] font-bold">👋 ${escapeHtml(participant.name)} joined the wheel!</span>`;
            }
        } catch (err) {}
    });

    es.addEventListener('participant_updated', (e) => {
        try {
            const { participant, room } = JSON.parse(e.data);
            liveRoom.participants = room.participants || [];
            addParticipantToWheel(participant.name);
            updateLiveHostUI();
        } catch (err) {}
    });
}

let hostPollInterval = null;

async function pollHostRoomOnce(code) {
    if (!liveRoom.code || liveRoom.code !== code) return;
    try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(code)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!data || !Array.isArray(data.participants)) return;

        liveRoom.isOpen = data.isOpen;
        const existingNames = new Set(liveRoom.participants.map(p => p.name.toLowerCase()));
        let addedNew = false;

        data.participants.forEach((p) => {
            if (!existingNames.has(p.name.toLowerCase())) {
                liveRoom.participants.push(p);
                existingNames.add(p.name.toLowerCase());
                addParticipantToWheel(p.name);
                addedNew = true;
                if (!state.isSpinning && currentSliceLabel) {
                    currentSliceLabel.innerHTML = `<span class="text-[#4ADE80] font-bold">👋 ${escapeHtml(p.name)} joined the wheel!</span>`;
                }
            }
        });

        if (addedNew || liveRoom.participants.length !== data.participants.length) {
            liveRoom.participants = data.participants;
            updateLiveHostUI();
        }
    } catch (e) {}
}

function startHostRoomPolling(code) {
    if (hostPollInterval) {
        clearInterval(hostPollInterval);
    }
    hostPollInterval = setInterval(() => {
        if (document.hidden) return;
        pollHostRoomOnce(code);
    }, 1800);
}

async function ensureHostRoom(forceNew = false) {
    teardownHostSyncConnections();
    await fetchSuggestedOrigin();

    liveRoom.isActive = true;
    localStorage.setItem('gow_host_room_active', 'true');

    // 1. Primary: HTTP /api/rooms (Cloudflare Worker Durable Objects & local Node server)
    try {
        const res = await fetch('/api/rooms', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(
                forceNew
                    ? {}
                    : { code: liveRoom.code, hostToken: liveRoom.hostToken }
            )
        });
        if (res.ok) {
            const roomData = await res.json();
            liveRoom.mode = 'api';
            liveRoom.code = roomData.code;
            liveRoom.hostToken = roomData.hostToken;
            liveRoom.isOpen = roomData.isOpen;
            liveRoom.participants = roomData.participants || [];
            if (forceNew) {
                liveRoom.hasClearedDefaultsOnFirstJoin = false;
            } else {
                liveRoom.participants.forEach(p => addParticipantToWheel(p.name));
            }

            localStorage.setItem('gow_host_room_code', liveRoom.code);
            localStorage.setItem('gow_host_room_token', liveRoom.hostToken);

            const joinUrl = `${liveRoom.suggestedOrigin}/join?room=${liveRoom.code}`;
            if (hostJoinUrlInput) hostJoinUrlInput.value = joinUrl;
            updateQrCodeGraphics(joinUrl);
            updateLiveHostUI();

            // Use SSE on local Node server (instant, zero polling) and visibility-aware HTTP polling on Cloudflare Edge
            if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
                connectHostRoomStream(liveRoom.code);
            } else {
                startHostRoomPolling(liveRoom.code);
            }
            return;
        }
    } catch (e) {}

    // 2. Fallback Serverless P2P WebRTC Mode (only when HTTP /api/rooms is absent, e.g. pure static host)
    if (forceNew || !liveRoom.code) {
        liveRoom.code = generateClientRoomCode();
        liveRoom.participants = [];
        liveRoom.isOpen = true;
        liveRoom.status = 'waiting';
        liveRoom.lastWinner = null;
        liveRoom.hasClearedDefaultsOnFirstJoin = false;
        localStorage.setItem('gow_host_room_code', liveRoom.code);
    }

    const joinUrl = `${liveRoom.suggestedOrigin}/join?room=${liveRoom.code}`;
    if (hostJoinUrlInput) {
        hostJoinUrlInput.value = joinUrl;
    }
    updateQrCodeGraphics(joinUrl);
    updateLiveHostUI();
    await initPeerHostRoom(liveRoom.code);
}

async function notifyLiveRoomState(payload) {
    if (!liveRoom.code || !liveRoom.isActive) return;

    if (typeof payload.isOpen === 'boolean') {
        liveRoom.isOpen = payload.isOpen;
    }
    if (typeof payload.strictOnePerDevice === 'boolean') {
        liveRoom.strictOnePerDevice = payload.strictOnePerDevice;
    }
    if (payload.status) {
        liveRoom.status = payload.status;
    }
    if (payload.lastWinner !== undefined) {
        liveRoom.lastWinner = payload.lastWinner;
    }
    if (payload.removeParticipantName) {
        const target = String(payload.removeParticipantName).toLowerCase();
        liveRoom.participants = liveRoom.participants.filter(p => p.name.toLowerCase() !== target);
    }

    updateLiveHostUI();
    broadcastPeerState('room_state');

    if (liveRoom.mode === 'api') {
        try {
            await fetch(`/api/rooms/${encodeURIComponent(liveRoom.code)}/state`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        } catch (e) {}
    }
}

async function openHostQrModal() {
    if (!hostQrModal) return;
    hostQrModal.classList.remove('hidden');
    hostQrModal.classList.add('flex');
    syncModalBodyLock();

    if (!liveRoom.mode || !liveRoom.code) {
        await ensureHostRoom(false);
    } else {
        updateLiveHostUI();
    }
}

function closeHostQrModal() {
    if (!hostQrModal) return;
    hostQrModal.classList.add('hidden');
    hostQrModal.classList.remove('flex');
    syncModalBodyLock();
    armSpinGuard(450);
}

if (hostLiveBtn) hostLiveBtn.addEventListener('click', openHostQrModal);
if (stageCornerQrWidget) stageCornerQrWidget.addEventListener('click', openHostQrModal);
if (closeHostQrModalBtn) closeHostQrModalBtn.addEventListener('click', closeHostQrModal);
if (hostQrModal) {
    hostQrModal.addEventListener('click', (e) => {
        if (e.target === hostQrModal) closeHostQrModal();
    });
}

if (hostJoinUrlInput) {
    hostJoinUrlInput.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        if (val) updateQrCodeGraphics(val);
    });
}

if (copyJoinUrlBtn && hostJoinUrlInput) {
    copyJoinUrlBtn.addEventListener('click', async () => {
        const ok = await copyTextToClipboard(hostJoinUrlInput.value);
        if (ok) {
            const orig = copyJoinUrlBtn.innerHTML;
            copyJoinUrlBtn.innerHTML = '<i class="fa-solid fa-check text-white text-[11px]"></i><span>Copied!</span>';
            setTimeout(() => { copyJoinUrlBtn.innerHTML = orig; }, 1600);
        }
    });
}

if (lockRoomToggleBtn) {
    lockRoomToggleBtn.addEventListener('click', async () => {
        const nextOpen = !liveRoom.isOpen;
        await notifyLiveRoomState({ isOpen: nextOpen });
    });
}

if (newRoomBtn) {
    newRoomBtn.addEventListener('click', async () => {
        await ensureHostRoom(true);
    });
}

if (strictDeviceLockToggle) {
    strictDeviceLockToggle.addEventListener('change', async (e) => {
        await notifyLiveRoomState({ strictOnePerDevice: e.target.checked });
    });
}

// Stage Big-Screen Fullscreen Mode & Keyboard Shortcuts
function updateStageModeUI(isStage) {
    if (isStage) {
        document.body.classList.add('stage-mode');
        stageModeIcon.className = 'fa-solid fa-compress text-xs sm:text-[11px]';
        stageModeText.textContent = 'Exit Stage';
    } else {
        document.body.classList.remove('stage-mode');
        stageModeIcon.className = 'fa-solid fa-expand text-xs sm:text-[11px]';
        stageModeText.textContent = 'Stage Mode';
    }
    updateLiveHostUI();
    requestAnimationFrame(() => {
        resizeCanvas();
        setTimeout(resizeCanvas, 80);
    });
}

async function toggleStageMode() {
    const isCurrentlyStage = document.body.classList.contains('stage-mode');
    if (!isCurrentlyStage) {
        updateStageModeUI(true);
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            try {
                await document.documentElement.requestFullscreen();
            } catch (e) {}
        }
    } else {
        updateStageModeUI(false);
        if (document.fullscreenElement && document.exitFullscreen) {
            try {
                await document.exitFullscreen();
            } catch (e) {}
        }
    }
}

stageModeBtn.addEventListener('click', toggleStageMode);

document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && document.body.classList.contains('stage-mode')) {
        updateStageModeUI(false);
    }
});

// Resume animation & catch up live room polling when returning from background tab/lockscreen
document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
        ensureAnimationLoopRunning();
        if (liveRoom.isActive && liveRoom.mode === 'api' && liveRoom.code && hostPollInterval) {
            pollHostRoomOnce(liveRoom.code);
        }
    }
});

// Keyboard Shortcuts: [SPACE] Spin / Close Modal, [F] Stage Fullscreen, [Q] Host QR
window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    if (e.code === 'Space') {
        e.preventDefault();
        if (installAppModal && !installAppModal.classList.contains('hidden')) {
            closeInstallAppModal();
        } else if (hostQrModal && !hostQrModal.classList.contains('hidden')) {
            closeHostQrModal();
        } else if (themeModal && !themeModal.classList.contains('hidden')) {
            closeThemeModal();
        } else if (donateModal && !donateModal.classList.contains('hidden')) {
            closeDonateModal();
        } else if (!winnerModal.classList.contains('hidden')) {
            closeWinnerModal();
        } else {
            triggerSpin();
        }
    } else if (e.key === 'Escape') {
        if (installAppModal && !installAppModal.classList.contains('hidden')) {
            closeInstallAppModal();
        } else if (hostQrModal && !hostQrModal.classList.contains('hidden')) {
            closeHostQrModal();
        } else if (themeModal && !themeModal.classList.contains('hidden')) {
            closeThemeModal();
        } else if (donateModal && !donateModal.classList.contains('hidden')) {
            closeDonateModal();
        } else if (!winnerModal.classList.contains('hidden')) {
            closeWinnerModal();
        } else if (document.body.classList.contains('stage-mode') && !document.fullscreenElement) {
            updateStageModeUI(false);
        }
    } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleStageMode();
    } else if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        openHostQrModal();
    }
});

// Initialize Application on Load
function initApp() {
    loadStateFromStorage();
    applyTheme(state.theme, false);
    renderOptionsList();
    renderHistoryList();
    updateMobileQuickStatus();
    updateInstallButtonsVisibility();
    resizeCanvas();
    ensureAnimationLoopRunning();

    // Only auto-resume a host room if the host previously activated Host QR
    if (liveRoom.isActive && liveRoom.code) {
        ensureHostRoom(false);
    }

    // Warm Tone.js HTTP cache on idle without instantiating AudioContext before user gesture
    if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(() => warmToneCache(), { timeout: 2000 });
    } else {
        setTimeout(() => warmToneCache(), 1000);
    }
}

if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}
