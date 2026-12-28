/**
 * ============================================================================
 * PROCEDURAL MULTI-THEME SOUND & BACKGROUND MUSIC ENGINE (TONE.JS)
 * Idle-preloads Tone.js so iOS Safari & mobile Chrome unlock Web Audio
 * synchronously on the very first user tap without silent first-spin lag.
 * ============================================================================
 */
import { SCALE_NOTES, BGM_PATTERNS } from './config.js';
import { state } from './state.js';

let toneScriptPromise = null;
let toneCacheWarmed = false;
let preUnlockedAudioCtx = null;
let gestureListenerAttached = false;

/**
 * Warms the browser HTTP cache for tone.min.js without executing it before a user gesture
 * (avoids Chromium's "AudioContext was not allowed to start" autoplay warning).
 */
export function warmToneCache() {
    if (toneCacheWarmed || typeof window.Tone !== 'undefined') return;
    toneCacheWarmed = true;

    try {
        fetch('/vendor/tone.min.js', { cache: 'force-cache' }).catch(() => {});
    } catch (e) {}

    if (!gestureListenerAttached && typeof window !== 'undefined') {
        gestureListenerAttached = true;
        const onFirstGesture = () => {
            window.removeEventListener('pointerdown', onFirstGesture, true);
            window.removeEventListener('keydown', onFirstGesture, true);
            unlockNativeAudioContext();
            preloadTone().catch(() => {});
        };
        window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
        window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
    }
}

function unlockNativeAudioContext() {
    if (typeof window.Tone !== 'undefined') return;
    if (preUnlockedAudioCtx) {
        if (preUnlockedAudioCtx.state === 'suspended') {
            preUnlockedAudioCtx.resume().catch(() => {});
        }
        return;
    }
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
            preUnlockedAudioCtx = new AudioCtx();
            if (preUnlockedAudioCtx.state === 'suspended') {
                preUnlockedAudioCtx.resume().catch(() => {});
            }
        }
    } catch (e) {}
}

export function preloadTone() {
    if (typeof window.Tone !== 'undefined') {
        return Promise.resolve(window.Tone);
    }
    if (toneScriptPromise) return toneScriptPromise;

    window.TONE_SILENCE_LOGGING = true;
    toneScriptPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = '/vendor/tone.min.js';
        s.async = true;
        s.onload = () => {
            try {
                if (preUnlockedAudioCtx && window.Tone && typeof window.Tone.setContext === 'function') {
                    window.Tone.setContext(preUnlockedAudioCtx, true);
                    preUnlockedAudioCtx = null;
                }
            } catch (e) {}
            resolve(window.Tone);
        };
        s.onerror = (err) => {
            toneScriptPromise = null;
            reject(err);
        };
        document.head.appendChild(s);
    });
    return toneScriptPromise;
}

class SoundEngine {
    constructor() {
        this.initialized = false;
        this.initPromise = null;
        this.tickStep = 0;
        this.lastTickTime = 0;
        this.bgmStep = 0;
        this.bgmInterval = null;
        this.woodSynth = null;
        this.bellSynth = null;
        this.cyberSynth = null;
        this.retroSynth = null;
        this.subSynth = null;
        this.winSynth = null;
        this.bgmBassSynth = null;
        this.bgmPadSynth = null;
        this.bgmLeadSynth = null;

        // Pause BGM cleanly while mobile screen/tab is backgrounded
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', () => {
                if (document.hidden) {
                    this.stopBGM();
                } else if (state.bgmEnabled && state.bgmTrack !== 'off' && this.initialized) {
                    this.startBGM();
                }
            });
        }
    }

    /**
     * Call synchronously inside click/tap handlers so mobile Safari unlocks AudioContext immediately.
     */
    unlock() {
        unlockNativeAudioContext();
        if (typeof window.Tone !== 'undefined' && window.Tone.context && window.Tone.context.state !== 'running') {
            try {
                window.Tone.start().catch(() => {});
            } catch (e) {}
        }
    }

    async init() {
        this.unlock();
        if (this.initialized) return;
        if (this.initPromise) return this.initPromise;

        this.initPromise = (async () => {
            try {
                await preloadTone();
                await Tone.start();

                // 1. Crisp percussive peg click / woodblock
                this.woodSynth = new Tone.MembraneSynth({
                    pitchDecay: 0.012,
                    octaves: 2.5,
                    oscillator: { type: 'sine' },
                    envelope: {
                        attack: 0.001,
                        decay: 0.045,
                        sustain: 0,
                        release: 0.02
                    }
                }).toDestination();
                this.woodSynth.volume.value = -8;

                // 2. Melodic FM Marimba / Chime Bell synth for musical ticks
                this.bellSynth = new Tone.PolySynth(Tone.FMSynth, {
                    harmonicity: 3,
                    modulationIndex: 8,
                    oscillator: { type: 'sine' },
                    envelope: {
                        attack: 0.001,
                        decay: 0.14,
                        sustain: 0,
                        release: 0.08
                    },
                    modulation: { type: 'triangle' },
                    modulationEnvelope: {
                        attack: 0.001,
                        decay: 0.08,
                        sustain: 0,
                        release: 0.04
                    }
                }).toDestination();
                this.bellSynth.volume.value = -9;

                // 3. Futuristic Cyber Synth for sci-fi ticks
                this.cyberSynth = new Tone.Synth({
                    oscillator: { type: 'sawtooth' },
                    envelope: {
                        attack: 0.002,
                        decay: 0.07,
                        sustain: 0,
                        release: 0.04
                    }
                }).toDestination();
                this.cyberSynth.volume.value = -13;

                // 4. 8-Bit Square Wave Retro Synth
                this.retroSynth = new Tone.Synth({
                    oscillator: { type: 'square' },
                    envelope: {
                        attack: 0.001,
                        decay: 0.06,
                        sustain: 0,
                        release: 0.02
                    }
                }).toDestination();
                this.retroSynth.volume.value = -14;

                // 5. Deep Sub-Bass Impact for dramatic lock-in & launch
                this.subSynth = new Tone.MembraneSynth({
                    pitchDecay: 0.06,
                    octaves: 4,
                    oscillator: { type: 'sine' },
                    envelope: {
                        attack: 0.002,
                        decay: 0.35,
                        sustain: 0,
                        release: 0.18
                    }
                }).toDestination();
                this.subSynth.volume.value = -5;

                // 6. Rich Polyphonic Brass/Chime Synth for Victory Fanfares
                this.winSynth = new Tone.PolySynth(Tone.Synth, {
                    oscillator: { type: 'triangle8' },
                    envelope: {
                        attack: 0.015,
                        decay: 0.35,
                        sustain: 0.25,
                        release: 0.9
                    }
                }).toDestination();
                this.winSynth.volume.value = -5;

                // 7. Background Music Synths (Bass, Chord Pad, Melody Lead)
                this.bgmBassSynth = new Tone.Synth({
                    oscillator: { type: 'triangle' },
                    envelope: { attack: 0.01, decay: 0.18, sustain: 0.1, release: 0.15 }
                }).toDestination();
                this.bgmBassSynth.volume.value = -15;

                this.bgmPadSynth = new Tone.PolySynth(Tone.Synth, {
                    oscillator: { type: 'sine' },
                    envelope: { attack: 0.04, decay: 0.3, sustain: 0.25, release: 0.5 }
                }).toDestination();
                this.bgmPadSynth.volume.value = -20;

                this.bgmLeadSynth = new Tone.Synth({
                    oscillator: { type: 'amsine' },
                    envelope: { attack: 0.005, decay: 0.15, sustain: 0.05, release: 0.2 }
                }).toDestination();
                this.bgmLeadSynth.volume.value = -16;

                this.initialized = true;
            } catch (err) {
                console.warn('Audio initialization skipped:', err);
            } finally {
                if (!this.initialized) {
                    this.initPromise = null;
                }
            }
        })();

        return this.initPromise;
    }

    async startBGM() {
        await this.init();
        this.stopBGM();
        if (!state.bgmEnabled || state.bgmTrack === 'off' || document.hidden) return;

        const pattern = BGM_PATTERNS[state.bgmTrack] || BGM_PATTERNS.showtime;
        const stepMs = Math.round((60 / pattern.bpm) * 500);
        this.bgmStep = 0;

        this.bgmInterval = setInterval(() => {
            if (!state.bgmEnabled || !this.initialized || document.hidden) return;
            try {
                const p = BGM_PATTERNS[state.bgmTrack] || BGM_PATTERNS.showtime;
                const idx = this.bgmStep % 16;
                const chordIdx = this.bgmStep % p.chords.length;

                const bassNote = p.bass[idx];
                if (bassNote) {
                    this.bgmBassSynth.triggerAttackRelease(bassNote, '16n');
                }

                const chord = p.chords[chordIdx];
                if (chord) {
                    this.bgmPadSynth.triggerAttackRelease(chord, '4n');
                }

                const leadNote = p.lead[idx];
                if (leadNote) {
                    this.bgmLeadSynth.triggerAttackRelease(leadNote, '16n');
                }

                this.bgmStep++;
            } catch (e) {}
        }, stepMs);
    }

    stopBGM() {
        if (this.bgmInterval) {
            clearInterval(this.bgmInterval);
            this.bgmInterval = null;
        }
    }

    playSpinStart() {
        if (!state.soundEnabled || !this.initialized) return;
        try {
            this.unlock();
            const now = Tone.now() + 0.005;
            this.tickStep = 0;
            this.lastTickTime = now;
            const launchNotes = ['C4', 'G4', 'C5', 'E5'];
            launchNotes.forEach((n, idx) => {
                this.bellSynth.triggerAttackRelease(n, '32n', now + idx * 0.035, 0.7);
            });
            this.subSynth.triggerAttackRelease('C2', '16n', now);
        } catch (e) {}
    }

    playTick(speedRatio = 1) {
        if (!state.soundEnabled || !this.initialized) return;
        try {
            const now = Tone.now();
            // Guarantee strictly monotonic Tone.js start times during rapid high-speed ticks
            if (now <= this.lastTickTime + 0.018) return;
            const t = Math.max(now, this.lastTickTime + 0.018);
            this.lastTickTime = t;

            const theme = state.soundTheme || 'arcade';
            const scale = SCALE_NOTES[theme] || SCALE_NOTES.arcade;
            const noteIdx = (speedRatio > 0.22)
                ? (this.tickStep++ % scale.length)
                : Math.max(0, Math.floor(speedRatio * 4.5 * scale.length) % scale.length);
            const note = scale[noteIdx];

            if (theme === 'arcade') {
                this.bellSynth.triggerAttackRelease(note, '32n', t, 0.75);
                this.woodSynth.triggerAttackRelease(speedRatio > 0.3 ? 'G3' : 'D3', '32n', t);
            } else if (theme === 'casino') {
                const clickPitch = speedRatio > 0.5 ? 'A4' : (speedRatio > 0.2 ? 'F4' : 'C4');
                this.woodSynth.triggerAttackRelease(clickPitch, '32n', t);
                if (speedRatio < 0.35 || this.tickStep % 2 === 0) {
                    this.bellSynth.triggerAttackRelease(note, '64n', t, 0.45);
                }
            } else if (theme === 'marimba') {
                this.bellSynth.triggerAttackRelease(note, '16n', t, 0.9);
            } else if (theme === 'cyber') {
                this.cyberSynth.triggerAttackRelease(note, '32n', t);
                this.woodSynth.triggerAttackRelease('C3', '32n', t);
            } else if (theme === 'retro') {
                this.retroSynth.triggerAttackRelease(note, '32n', t);
            } else if (theme === 'crystal') {
                this.bellSynth.triggerAttackRelease(note, '16n', t, 0.85);
            }
        } catch (e) {
            // Ignore rapid trigger collisions
        }
    }

    playSuspenseHeartbeat() {
        if (!state.soundEnabled || !this.initialized) return;
        try {
            const now = Tone.now() + 0.005;
            this.subSynth.triggerAttackRelease('G1', '16n', now);
            this.subSynth.triggerAttackRelease('C2', '8n', now + 0.14);
            this.bellSynth.triggerAttackRelease(['G5', 'C6'], '16n', now + 0.02, 0.8);
        } catch (e) {}
    }

    playWinFanfare() {
        if (!state.soundEnabled || !this.initialized || !this.winSynth) return;
        try {
            const now = Tone.now() + 0.005;
            const theme = state.soundTheme || 'arcade';

            if (theme === 'cyber') {
                this.winSynth.triggerAttackRelease(['A3', 'E4', 'A4', 'C5'], '16n', now);
                this.winSynth.triggerAttackRelease(['F3', 'C4', 'F4', 'A4'], '16n', now + 0.13);
                this.winSynth.triggerAttackRelease(['G3', 'D4', 'G4', 'B4'], '16n', now + 0.26);
                this.winSynth.triggerAttackRelease(['A3', 'E4', 'A4', 'C#5', 'E5', 'A5'], '2n', now + 0.40);
                this.bellSynth.triggerAttackRelease(['E6', 'A6'], '4n', now + 0.42);
            } else if (theme === 'retro') {
                ['C5', 'E5', 'G5', 'C6', 'G5', 'C6', 'E6', 'G6'].forEach((n, idx) => {
                    this.retroSynth.triggerAttackRelease(n, '16n', now + idx * 0.065);
                });
                this.winSynth.triggerAttackRelease(['C4', 'E4', 'G4', 'C5'], '2n', now + 0.52);
            } else {
                this.winSynth.triggerAttackRelease(['C4', 'E4', 'G4', 'C5'], '16n', now);
                this.winSynth.triggerAttackRelease(['D4', 'F4', 'A4', 'D5'], '16n', now + 0.11);
                this.winSynth.triggerAttackRelease(['E4', 'G4', 'B4', 'E5'], '16n', now + 0.22);
                this.winSynth.triggerAttackRelease(['C4', 'G4', 'C5', 'E5', 'G5', 'C6'], '2n', now + 0.35);

                ['C6', 'E6', 'G6', 'C7'].forEach((n, idx) => {
                    this.bellSynth.triggerAttackRelease(n, '16n', now + 0.36 + idx * 0.06, 0.65);
                });
            }
            this.subSynth.triggerAttackRelease('C2', '4n', now + 0.35);
        } catch (e) {
            console.warn(e);
        }
    }

    playBoingSound() {
        if (!state.soundEnabled || !this.initialized || !this.woodSynth) return;
        try {
            const now = Tone.now() + 0.005;
            this.woodSynth.triggerAttackRelease('C2', '8n', now);
            if (this.bellSynth) {
                this.bellSynth.triggerAttackRelease(['G5', 'E5', 'C6'], '16n', now + 0.05, 0.85);
            }
        } catch (e) {}
    }

    playAlarmSiren() {
        if (!state.soundEnabled || !this.initialized || !this.cyberSynth) return;
        try {
            const now = Tone.now() + 0.005;
            this.cyberSynth.triggerAttackRelease('F5', '32n', now);
            this.cyberSynth.triggerAttackRelease('C6', '32n', now + 0.08);
        } catch (e) {}
    }
}

export const soundEngine = new SoundEngine();
