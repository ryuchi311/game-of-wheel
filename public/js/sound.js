/**
 * ============================================================================
 * PROCEDURAL MULTI-THEME SOUND & BACKGROUND MUSIC ENGINE (NATIVE WEB AUDIO)
 * Uses pure Web Audio API with synchronous iOS Safari & Android Chrome unlock
 * (1-sample silent buffer + resume inside user gesture) so sound plays
 * reliably on the very first tap with zero external script delay.
 * ============================================================================
 */
import { SCALE_NOTES, BGM_PATTERNS } from './config.js';
import { state } from './state.js';

const NOTE_OFFSETS = {
    C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11
};

const freqCache = new Map();

function noteToFreq(note) {
    if (typeof note === 'number') return note;
    if (!note || typeof note !== 'string') return 440;
    const cached = freqCache.get(note);
    if (cached) return cached;

    const match = note.trim().match(/^([A-Ga-g])([#b]?)(-?\d)$/);
    if (!match) return 440;
    let semitone = NOTE_OFFSETS[match[1].toUpperCase()];
    if (match[2] === '#') semitone += 1;
    else if (match[2] === 'b') semitone -= 1;
    const octave = parseInt(match[3], 10);
    const midi = (octave + 1) * 12 + semitone;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    freqCache.set(note, freq);
    return freq;
}

class SoundEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.initialized = false;
        this.iosUnlocked = false;
        this.tickStep = 0;
        this.lastTickAt = 0;
        this.bgmStep = 0;
        this.bgmInterval = null;
        this.gestureBound = false;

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

    bindFirstGestureUnlock() {
        if (this.gestureBound || typeof window === 'undefined') return;
        this.gestureBound = true;
        const onGesture = () => {
            this.unlock();
            if (this.ctx && this.ctx.state === 'running') {
                window.removeEventListener('touchstart', onGesture, true);
                window.removeEventListener('pointerdown', onGesture, true);
                window.removeEventListener('click', onGesture, true);
                window.removeEventListener('keydown', onGesture, true);
            }
        };
        window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
        window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
        window.addEventListener('click', onGesture, { capture: true, passive: true });
        window.addEventListener('keydown', onGesture, { capture: true, passive: true });
    }

    /**
     * Synchronously creates & unlocks AudioContext inside a user gesture
     * (required for iPhone/iPad Safari & Android Chrome audio output).
     */
    unlock() {
        try {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return null;
                this.ctx = new AudioCtx();
                this.masterGain = this.ctx.createGain();
                this.masterGain.gain.value = 0.85;
                this.masterGain.connect(this.ctx.destination);
                this.initialized = true;
            }
            if (this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            if (!this.iosUnlocked && this.ctx) {
                const buf = this.ctx.createBuffer(1, 1, 22050);
                const src = this.ctx.createBufferSource();
                src.buffer = buf;
                src.connect(this.ctx.destination);
                src.start(0);
                this.iosUnlocked = true;
            }
            return this.ctx;
        } catch (err) {
            return null;
        }
    }

    async init() {
        const ctx = this.unlock();
        if (ctx && ctx.state === 'suspended') {
            try {
                await ctx.resume();
            } catch (e) {}
        }
        return this.initialized;
    }

    playTone(noteOrFreq, opts = {}) {
        const ctx = this.ctx;
        if (!ctx || !this.masterGain) return;
        try {
            if (ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }
            const now = Math.max(ctx.currentTime, opts.startTime || ctx.currentTime);
            const freq = noteToFreq(noteOrFreq);
            const type = opts.type || 'sine';
            const attack = opts.attack ?? 0.003;
            const duration = opts.duration ?? 0.09;
            const peakGain = opts.gain ?? 0.22;

            const osc = ctx.createOscillator();
            const gainNode = ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            if (opts.pitchEnd) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.pitchEnd), now + duration);
            }

            gainNode.gain.setValueAtTime(0.0001, now);
            gainNode.gain.linearRampToValueAtTime(peakGain, now + attack);
            gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

            osc.connect(gainNode);
            gainNode.connect(this.masterGain);

            osc.start(now);
            osc.stop(now + duration + 0.02);
        } catch (e) {}
    }

    playChord(notes, opts = {}) {
        if (!Array.isArray(notes) || notes.length === 0) return;
        const perNoteGain = (opts.gain ?? 0.2) / Math.sqrt(notes.length);
        notes.forEach((n) => {
            this.playTone(n, { ...opts, gain: perNoteGain });
        });
    }

    async startBGM() {
        await this.init();
        this.stopBGM();
        if (!state.bgmEnabled || state.bgmTrack === 'off' || document.hidden) return;

        const pattern = BGM_PATTERNS[state.bgmTrack] || BGM_PATTERNS.showtime;
        const stepMs = Math.round((60 / pattern.bpm) * 500);
        this.bgmStep = 0;

        this.bgmInterval = setInterval(() => {
            if (!state.bgmEnabled || !this.ctx || document.hidden) return;
            try {
                const p = BGM_PATTERNS[state.bgmTrack] || BGM_PATTERNS.showtime;
                const idx = this.bgmStep % 16;
                const chordIdx = this.bgmStep % p.chords.length;

                const bassNote = p.bass[idx];
                if (bassNote) {
                    this.playTone(bassNote, { type: 'triangle', duration: 0.16, gain: 0.12 });
                }

                const chord = p.chords[chordIdx];
                if (chord) {
                    this.playChord(chord, { type: 'sine', attack: 0.025, duration: 0.36, gain: 0.09 });
                }

                const leadNote = p.lead[idx];
                if (leadNote) {
                    this.playTone(leadNote, { type: 'sine', duration: 0.14, gain: 0.1 });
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
        if (!state.soundEnabled) return;
        const ctx = this.unlock();
        if (!ctx) return;
        const now = ctx.currentTime + 0.005;
        this.tickStep = 0;
        this.lastTickAt = 0;
        const launchNotes = ['C4', 'G4', 'C5', 'E5'];
        launchNotes.forEach((n, idx) => {
            this.playTone(n, {
                type: 'triangle',
                startTime: now + idx * 0.035,
                duration: 0.1,
                gain: 0.22
            });
        });
        this.playTone(130, {
            type: 'sine',
            startTime: now,
            duration: 0.22,
            pitchEnd: 48,
            gain: 0.32
        });
    }

    playTick(speedRatio = 1) {
        if (!state.soundEnabled) return;
        const ctx = this.ctx;
        if (!ctx) return;

        const nowMs = performance.now();
        if (nowMs - this.lastTickAt < 22) return;
        this.lastTickAt = nowMs;

        const theme = state.soundTheme || 'arcade';
        const scale = SCALE_NOTES[theme] || SCALE_NOTES.arcade;
        const noteIdx = (speedRatio > 0.22)
            ? (this.tickStep++ % scale.length)
            : Math.max(0, Math.floor(speedRatio * 4.5 * scale.length) % scale.length);
        const note = scale[noteIdx];

        if (theme === 'arcade') {
            this.playTone(note, { type: 'triangle', duration: 0.085, gain: 0.2 });
            this.playTone(speedRatio > 0.3 ? 210 : 155, { type: 'sine', duration: 0.045, pitchEnd: 75, gain: 0.18 });
        } else if (theme === 'casino') {
            const clickPitch = speedRatio > 0.5 ? 460 : (speedRatio > 0.2 ? 340 : 250);
            this.playTone(clickPitch, { type: 'triangle', duration: 0.035, pitchEnd: 110, gain: 0.24 });
            if (speedRatio < 0.35 || this.tickStep % 2 === 0) {
                this.playTone(note, { type: 'sine', duration: 0.055, gain: 0.12 });
            }
        } else if (theme === 'marimba') {
            this.playTone(note, { type: 'sine', duration: 0.13, gain: 0.26 });
        } else if (theme === 'cyber') {
            this.playTone(note, { type: 'sawtooth', duration: 0.065, gain: 0.12 });
            this.playTone(140, { type: 'sine', duration: 0.04, pitchEnd: 65, gain: 0.15 });
        } else if (theme === 'retro') {
            this.playTone(note, { type: 'square', duration: 0.055, gain: 0.11 });
        } else if (theme === 'crystal') {
            this.playTone(note, { type: 'sine', duration: 0.14, gain: 0.22 });
            this.playTone(noteToFreq(note) * 2, { type: 'sine', duration: 0.08, gain: 0.08 });
        }
    }

    playSuspenseHeartbeat() {
        if (!state.soundEnabled) return;
        const ctx = this.ctx;
        if (!ctx) return;
        const now = ctx.currentTime + 0.005;
        this.playTone(110, { type: 'sine', startTime: now, duration: 0.16, pitchEnd: 42, gain: 0.34 });
        this.playTone(130, { type: 'sine', startTime: now + 0.14, duration: 0.22, pitchEnd: 46, gain: 0.36 });
        this.playChord(['G5', 'C6'], { type: 'triangle', startTime: now + 0.02, duration: 0.18, gain: 0.2 });
    }

    playWinFanfare() {
        if (!state.soundEnabled) return;
        const ctx = this.ctx;
        if (!ctx) return;
        const now = ctx.currentTime + 0.005;
        const theme = state.soundTheme || 'arcade';

        if (theme === 'cyber') {
            this.playChord(['A3', 'E4', 'A4', 'C5'], { type: 'sawtooth', startTime: now, duration: 0.14, gain: 0.18 });
            this.playChord(['F3', 'C4', 'F4', 'A4'], { type: 'sawtooth', startTime: now + 0.13, duration: 0.14, gain: 0.18 });
            this.playChord(['G3', 'D4', 'G4', 'B4'], { type: 'sawtooth', startTime: now + 0.26, duration: 0.14, gain: 0.18 });
            this.playChord(['A3', 'E4', 'A4', 'C#5', 'E5', 'A5'], { type: 'triangle', startTime: now + 0.4, duration: 0.7, gain: 0.32 });
        } else if (theme === 'retro') {
            ['C5', 'E5', 'G5', 'C6', 'G5', 'C6', 'E6', 'G6'].forEach((n, idx) => {
                this.playTone(n, { type: 'square', startTime: now + idx * 0.065, duration: 0.09, gain: 0.14 });
            });
            this.playChord(['C4', 'E4', 'G4', 'C5'], { type: 'triangle', startTime: now + 0.52, duration: 0.6, gain: 0.26 });
        } else {
            this.playChord(['C4', 'E4', 'G4', 'C5'], { type: 'triangle', startTime: now, duration: 0.13, gain: 0.24 });
            this.playChord(['D4', 'F4', 'A4', 'D5'], { type: 'triangle', startTime: now + 0.11, duration: 0.13, gain: 0.24 });
            this.playChord(['E4', 'G4', 'B4', 'E5'], { type: 'triangle', startTime: now + 0.22, duration: 0.13, gain: 0.24 });
            this.playChord(['C4', 'G4', 'C5', 'E5', 'G5', 'C6'], { type: 'triangle', startTime: now + 0.35, duration: 0.75, gain: 0.34 });

            ['C6', 'E6', 'G6', 'C7'].forEach((n, idx) => {
                this.playTone(n, { type: 'sine', startTime: now + 0.36 + idx * 0.06, duration: 0.2, gain: 0.16 });
            });
        }
        this.playTone(130, { type: 'sine', startTime: now + 0.35, duration: 0.38, pitchEnd: 52, gain: 0.32 });
    }

    playBoingSound() {
        if (!state.soundEnabled || !this.ctx) return;
        const now = this.ctx.currentTime + 0.005;
        this.playTone(150, { type: 'sine', startTime: now, duration: 0.18, pitchEnd: 420, gain: 0.26 });
        this.playChord(['G5', 'E5', 'C6'], { type: 'triangle', startTime: now + 0.05, duration: 0.12, gain: 0.18 });
    }

    playAlarmSiren() {
        if (!state.soundEnabled || !this.ctx) return;
        const now = this.ctx.currentTime + 0.005;
        this.playTone('F5', { type: 'sawtooth', startTime: now, duration: 0.075, gain: 0.14 });
        this.playTone('C6', { type: 'sawtooth', startTime: now + 0.08, duration: 0.075, gain: 0.14 });
    }
}

export const soundEngine = new SoundEngine();

export function warmToneCache() {
    soundEngine.bindFirstGestureUnlock();
}
