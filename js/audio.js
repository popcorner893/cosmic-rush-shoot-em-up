/**
 * Retro Arcade Audio Synthesizer (Web Audio API)
 * 100% compatible with Google Chrome and Safari (WebKit)
 * No external audio files needed - pure mathematical synthesis
 */
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.volume = 0.4; // Volumen de efectos de sonido
        this.musicVolume = 0.65; // Volumen de la música (0.0 a 1.0)

        // Cargar volumen guardado en localStorage
        try {
            const savedMusicVol = localStorage.getItem('cosmic_rush_music_volume');
            if (savedMusicVol !== null) {
                const parsed = parseFloat(savedMusicVol);
                if (!isNaN(parsed)) {
                    this.musicVolume = Math.max(0, Math.min(1, parsed));
                }
            }
        } catch (_) {}

        // Sistema de pistas musicales (Menú, Juego normal, Batalla contra jefe)
        this.tracks = {
            menu: null,
            game: null,
            boss: null
        };
        this.currentTrack = null;
        this.musicFadeInterval = null;

        // Cinemática de prólogo sintetizada
        this.cinematicMusicActive = false;
        this.cinematicOscs = [];
        this.cinematicInterval = null;
        this.cinematicGain = null;
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                this.ctx = new AudioContext();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        // Precargar pistas de audio
        try {
            this.getTrack('menu');
            this.getTrack('game');
            this.getTrack('boss');
        } catch (_) {}
    }

    toggleMute() {
        this.enabled = !this.enabled;
        Object.values(this.tracks).forEach(audio => {
            if (audio) {
                audio.muted = !this.enabled;
            }
        });

        if (this.enabled && this.currentTrack && this.tracks[this.currentTrack]) {
            const curAudio = this.tracks[this.currentTrack];
            if (curAudio.paused) {
                curAudio.play().catch(() => {});
            }
        }
        return this.enabled;
    }

    // Helper: Master Gain
    getMasterGain(duration) {
        if (!this.ctx || !this.enabled) return null;
        this.init();
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
        gain.connect(this.ctx.destination);
        return gain;
    }

    // Player Laser shot: fast frequency drop (Pew!)
    playPlayerShoot() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);

        gain.gain.setValueAtTime(this.volume * 0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.12);
    }

    // Enemy shot: deeper buzzing laser
    playEnemyShoot() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);

        gain.gain.setValueAtTime(this.volume * 0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.14);
    }

    // Boss heavy laser barrage
    playBossShoot() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.2);

        gain.gain.setValueAtTime(this.volume * 0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.2);
    }

    // Standard enemy hit / spark
    playEnemyHit() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.setValueAtTime(450, now + 0.03);

        gain.gain.setValueAtTime(this.volume * 0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.06);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.06);
    }

    // Standard Enemy Explosion (White noise burst + low tone)
    playEnemyExplode() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const bufferSize = this.ctx.sampleRate * 0.25;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1000, now);
        filter.frequency.linearRampToValueAtTime(150, now + 0.25);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(this.volume * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start(now);
    }

    // Player Hit sound: Warning alarm crunch
    playPlayerHit() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.linearRampToValueAtTime(60, now + 0.3);

        gain.gain.setValueAtTime(this.volume * 0.7, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.35);
    }

    // Boss Entrance Warning Klaxon
    playBossAlarm() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        for (let i = 0; i < 3; i++) {
            const start = now + i * 0.35;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(480, start);
            osc.frequency.linearRampToValueAtTime(680, start + 0.25);

            gain.gain.setValueAtTime(this.volume * 0.5, start);
            gain.gain.exponentialRampToValueAtTime(0.01, start + 0.28);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(start);
            osc.stop(start + 0.28);
        }
    }

    // Boss Defeated: Long rumbling multi-explosion
    playBossExplosion() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const duration = 1.6;
        const bufferSize = Math.floor(this.ctx.sampleRate * duration);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.sin(i / 100);
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(600, now);
        filter.frequency.linearRampToValueAtTime(80, now + duration);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(this.volume * 0.9, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        noise.start(now);
    }

    // Victory fanfare (8-bit arpeggio)
    playVictory() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99]; // C4, E4, G4, C5, E5, G5
        notes.forEach((freq, idx) => {
            const start = now + idx * 0.12;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, start);

            gain.gain.setValueAtTime(this.volume * 0.45, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + (idx === notes.length - 1 ? 0.6 : 0.15));

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(start);
            osc.stop(start + (idx === notes.length - 1 ? 0.6 : 0.15));
        });
    }

    // Game Over descending jingle
    playGameOver() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const notes = [392.00, 369.99, 349.23, 311.13, 246.94]; // G4, F#4, F4, D#4, B3
        notes.forEach((freq, idx) => {
            const start = now + idx * 0.22;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, start);

            gain.gain.setValueAtTime(this.volume * 0.4, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(start);
            osc.stop(start + 0.25);
        });
    }

    // Powerup collected (cheerful ascending 3-note chime)
    playPowerup() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        notes.forEach((freq, idx) => {
            const start = now + idx * 0.06;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, start);

            gain.gain.setValueAtTime(this.volume * 0.4, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(start);
            osc.stop(start + 0.12);
        });
    }

    // Kinetic shield deflects an incoming projectile
    playShieldDeflect() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.exponentialRampToValueAtTime(300, now + 0.2);

        gain.gain.setValueAtTime(this.volume * 0.5, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.2);
    }

    // Critical low health heartbeat warning
    playCriticalWarning() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(80, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.18);

        gain.gain.setValueAtTime(this.volume * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.18);
    }

    // Boss Enrage roar/tremor sound
    playBossEnrage() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.linearRampToValueAtTime(70, now + 0.5);

        gain.gain.setValueAtTime(this.volume * 0.7, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.55);
    }

    // Fanfarria retro al activar el Código Konami (8-bit celebratory arpeggio)
    playKonamiSuccess() {
        if (!this.ctx || !this.enabled) return;
        this.init();
        const now = this.ctx.currentTime;
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50, 1318.51]; // C4 major arpeggio up to E6
        notes.forEach((freq, idx) => {
            const start = now + idx * 0.08;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, start);

            gain.gain.setValueAtTime(this.volume * 0.45, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(start);
            osc.stop(start + 0.16);
        });
    }

    // Señal de advertencia previa a la arremetida / dash del jefe (Telegraphing)
    playDashWarning() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        
        // 3 pulsos agudos de alerta creciente
        [0, 0.45, 0.95].forEach((offset, idx) => {
            const start = now + offset;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sawtooth';
            const freq = 480 + idx * 260; // 480Hz, 740Hz, 1000Hz
            osc.frequency.setValueAtTime(freq, start);
            osc.frequency.exponentialRampToValueAtTime(freq + 140, start + 0.14);

            gain.gain.setValueAtTime(this.volume * (0.4 + idx * 0.15), start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.15);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(start);
            osc.stop(start + 0.15);
        });
    }

    // Sonido de arremetida / dash estilo Cuphead para el jefe
    playCupheadDash() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.28);

        gain.gain.setValueAtTime(this.volume * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.3);
    }

    // Disparo del rayo desintegrador marciano de Marvin
    playMarvinZap() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(950, now);
        osc.frequency.linearRampToValueAtTime(220, now + 0.18);

        gain.gain.setValueAtTime(this.volume * 0.5, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.18);
    }

    // Erupción de magma y meteoros de Vulcan-IV
    playMagmaBurst() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(45, now + 0.35);

        gain.gain.setValueAtTime(this.volume * 0.65, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.38);
    }

    // Distorsión dimensional / vórtice de singularidad de Solaris-Zero
    playVoidWarp() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.35);

        gain.gain.setValueAtTime(this.volume * 0.55, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.35);
    }

    // Alarma rápida de picado de dron Kamikaze
    playKamikazeAlarm() {
        if (!this.ctx || !this.enabled) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.setValueAtTime(1600, now + 0.05);
        osc.frequency.setValueAtTime(1200, now + 0.1);

        gain.gain.setValueAtTime(this.volume * 0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.16);
    }

    // Sonido sutil de sintetizador al pasar el cursor sobre los botones del menú
    playMenuHover() {
        if (!this.ctx || !this.enabled) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.05);

        gain.gain.setValueAtTime(this.volume * 0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.05);
    }

    // Sonido retro de confirmación al pulsar un botón del menú
    playMenuClick() {
        if (!this.ctx || !this.enabled) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(660, now + 0.04);
        osc.frequency.setValueAtTime(880, now + 0.08);

        gain.gain.setValueAtTime(this.volume * 0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.16);
    }

    // ==========================================
    // BANDA SONORA CALMADA DE LA CINEMÁTICA
    // Síntesis atmosférica espacial retro (Web Audio API)
    // ==========================================
    startCinematicMusic() {
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        // Si ya hay música sonando, no duplicar
        if (this.cinematicMusicActive) return;
        this.cinematicMusicActive = true;

        const now = this.ctx.currentTime;

        // Ganancia principal de la cinemática con fade-in suave
        this.cinematicGain = this.ctx.createGain();
        this.cinematicGain.gain.setValueAtTime(0.001, now);
        this.cinematicGain.gain.exponentialRampToValueAtTime(this.volume * 0.45, now + 2.5);
        this.cinematicGain.connect(this.ctx.destination);

        // Filtro paso bajo suave para tono relajante y etéreo
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(380, now);
        filter.Q.setValueAtTime(1.8, now);
        filter.connect(this.cinematicGain);

        // LFO sutil para modular el filtro lentamente (efecto de respiración cósmica)
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.12, now); // Ciclo lento de ~8 segundos
        lfoGain.gain.setValueAtTime(140, now);
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start(now);

        // Tríada ambiental espacial calmada (Re menor cósmico: D2, A2, F3)
        const freqs = [73.42, 110.00, 174.61, 220.00];
        this.cinematicOscs = [lfo];

        freqs.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const oscGain = this.ctx.createGain();
            osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(freq, now);

            // Sutil desafinación para textura analógica retro cálida
            const detune = (idx - 1.5) * 4.5;
            osc.detune.setValueAtTime(detune, now);

            oscGain.gain.setValueAtTime(0.25, now);
            osc.connect(oscGain);
            oscGain.connect(filter);
            osc.start(now);

            this.cinematicOscs.push(osc);
        });

        // Bucle melódico sutil de campanillas estelares lentas
        this.cinematicInterval = setInterval(() => {
            if (!this.cinematicMusicActive || !this.ctx) return;
            const t = this.ctx.currentTime;
            const bellFreqs = [440, 523.25, 659.25, 880, 587.33];
            const randomNote = bellFreqs[Math.floor(Math.random() * bellFreqs.length)];

            const bellOsc = this.ctx.createOscillator();
            const bellGain = this.ctx.createGain();
            bellOsc.type = 'sine';
            bellOsc.frequency.setValueAtTime(randomNote, t);

            bellGain.gain.setValueAtTime(this.volume * 0.08, t);
            bellGain.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);

            bellOsc.connect(bellGain);
            bellGain.connect(this.cinematicGain);

            bellOsc.start(t);
            bellOsc.stop(t + 2.8);
        }, 3800);
    }

    stopCinematicMusic() {
        if (!this.cinematicMusicActive) return;
        this.cinematicMusicActive = false;

        if (this.cinematicInterval) {
            clearInterval(this.cinematicInterval);
            this.cinematicInterval = null;
        }

        if (this.cinematicGain && this.ctx) {
            const now = this.ctx.currentTime;
            this.cinematicGain.gain.cancelScheduledValues(now);
            this.cinematicGain.gain.setValueAtTime(this.cinematicGain.gain.value, now);
            this.cinematicGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);

            setTimeout(() => {
                if (this.cinematicOscs) {
                    this.cinematicOscs.forEach(osc => {
                        try { osc.stop(); osc.disconnect(); } catch (_) {}
                    });
                    this.cinematicOscs = [];
                }
            }, 1300);
        }
    }

    // ==========================================
    // SISTEMA DE SOUNDTRACK: MENÚ, JUEGO (DUMMY) Y JEFE (MEGALOVANIA)
    // ==========================================
    getTrack(name) {
        if (!name) return null;
        if (!this.tracks[name]) {
            const fileMap = {
                menu: 'Into_the_Gravity_Well.mp3',
                game: 'DUMMY.mp3',
                boss: 'MEGALOVANIA.mp3'
            };
            const filename = fileMap[name];
            if (!filename) return null;

            const audio = new Audio(filename);
            audio.loop = true;
            audio.preload = 'auto';

            // Soporte fallback robusto para imágenes o subcarpetas
            audio.addEventListener('error', () => {
                if (audio && !audio.src.includes('images/')) {
                    audio.src = `images/${filename}`;
                    if (this.currentTrack === name && this.enabled) {
                        audio.play().catch(() => {});
                    }
                }
            });

            this.tracks[name] = audio;
        }
        return this.tracks[name];
    }

    fadeTrack(audio, targetVol, duration, onComplete) {
        if (!audio) {
            if (onComplete) onComplete();
            return;
        }

        if (audio._fadeTimer) {
            clearInterval(audio._fadeTimer);
            audio._fadeTimer = null;
        }

        if (duration <= 0) {
            audio.volume = targetVol;
            if (onComplete) onComplete();
            return;
        }

        const startVol = audio.volume;
        const totalSteps = 25;
        const stepTime = Math.max(25, Math.floor(duration / totalSteps));
        const volDiff = targetVol - startVol;
        let step = 0;

        audio._fadeTimer = setInterval(() => {
            step++;
            const progress = step / totalSteps;
            const newVol = Math.max(0, Math.min(1, startVol + volDiff * progress));
            audio.volume = newVol;

            if (step >= totalSteps) {
                clearInterval(audio._fadeTimer);
                audio._fadeTimer = null;
                audio.volume = targetVol;
                if (onComplete) onComplete();
            }
        }, stepTime);
    }

    playMusic(trackName, fadeOutDuration = 1200, fadeInDuration = 3000) {
        if (this.currentTrack === trackName && trackName !== null) {
            const currentAudio = this.tracks[trackName];
            if (currentAudio && !currentAudio.paused) return;
        }

        const prevTrackName = this.currentTrack;
        const prevAudio = prevTrackName ? this.tracks[prevTrackName] : null;

        this.currentTrack = trackName;
        const nextAudio = trackName ? this.getTrack(trackName) : null;

        const targetVolume = this.enabled ? this.musicVolume : 0;

        // 1. Desvanecimiento suave (Fade-Out) de la pista anterior
        if (prevAudio && !prevAudio.paused) {
            this.fadeTrack(prevAudio, 0, fadeOutDuration, () => {
                prevAudio.pause();
                prevAudio.currentTime = 0;
            });
        }

        // 2. Fundido suave de entrada (Fade-In) de la pista nueva
        if (nextAudio) {
            nextAudio.muted = !this.enabled;
            if (!this.enabled || targetVolume <= 0.001) {
                nextAudio.volume = 0;
                nextAudio.play().catch(() => {});
                return;
            }

            // Iniciar en silencio absoluto y elevar gradualmente
            nextAudio.volume = 0;
            const playPromise = nextAudio.play();

            const startFade = () => {
                this.fadeTrack(nextAudio, targetVolume, fadeInDuration);
            };

            if (playPromise !== undefined) {
                playPromise.then(() => {
                    startFade();
                }).catch(err => {
                    console.warn(`Reproducción de ${trackName} en espera de interacción:`, err);
                });
            } else {
                startFade();
            }
        }
    }

    startMainMenuMusic(fadeInDuration = 2200) {
        this.playMusic('menu', 1000, fadeInDuration);
    }

    startGameplayMusic(fadeInDuration = 3000, fadeOutDuration = 1600) {
        this.playMusic('game', fadeOutDuration, fadeInDuration);
    }

    startBossMusic(fadeInDuration = 3200, fadeOutDuration = 1800) {
        this.playMusic('boss', fadeOutDuration, fadeInDuration);
    }

    stopAllMusic(fadeDuration = 800) {
        this.playMusic(null, fadeDuration, 0);
    }

    stopMainMenuMusic(fadeDuration = 1600) {
        if (this.currentTrack === 'menu') {
            this.stopAllMusic(fadeDuration);
        }
    }

    pauseMusic() {
        if (this.currentTrack && this.tracks[this.currentTrack]) {
            this.tracks[this.currentTrack].pause();
        }
    }

    resumeMusic() {
        if (this.currentTrack && this.tracks[this.currentTrack] && this.enabled) {
            this.tracks[this.currentTrack].play().catch(() => {});
        }
    }

    // Atenuar el volumen de la música para la pantalla de muerte / Game Over (la música continúa a menor volumen)
    attenuateMusicForGameOver(reducedRatio = 0.28, duration = 650) {
        if (!this.enabled) return;
        const currentAudio = this.currentTrack ? this.tracks[this.currentTrack] : null;
        if (currentAudio) {
            if (currentAudio.paused) {
                currentAudio.play().catch(() => {});
            }
            const duckedVol = Math.max(0.04, Math.min(1, this.musicVolume * reducedRatio));
            this.fadeTrack(currentAudio, duckedVol, duration);
        }
    }

    // Restaurar volumen normal configurado
    restoreMusicVolume(duration = 650) {
        if (!this.enabled) return;
        const currentAudio = this.currentTrack ? this.tracks[this.currentTrack] : null;
        if (currentAudio) {
            this.fadeTrack(currentAudio, this.musicVolume, duration);
        }
    }

    getMusicVolume() {
        return this.musicVolume !== undefined ? this.musicVolume : 0.65;
    }

    setMusicVolume(vol) {
        this.musicVolume = Math.max(0, Math.min(1, vol));
        try {
            localStorage.setItem('cosmic_rush_music_volume', this.musicVolume.toFixed(2));
        } catch (_) {}

        Object.values(this.tracks).forEach(audio => {
            if (audio) {
                if (audio._fadeTimer) {
                    clearInterval(audio._fadeTimer);
                    audio._fadeTimer = null;
                }
                audio.volume = this.enabled ? this.musicVolume : 0;
            }
        });
    }

    // Sonido de recogida de moneda espacial (campanilla cristalina brillante)
    playCoin() {
        if (!this.ctx || !this.enabled) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(987.77, now); // Nota B5
        osc.frequency.setValueAtTime(1318.51, now + 0.05); // Nota E6

        gain.gain.setValueAtTime(this.volume * 0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.18);
    }

    // Sonido de compra de mejora en la tienda (arpegio ascendente tecnológico triunfal)
    playBuyUpgrade() {
        if (!this.ctx || !this.enabled) return;
        this.init();
        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // Acorde C Mayor ascendente
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const noteStart = now + idx * 0.05;

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, noteStart);

            gain.gain.setValueAtTime(this.volume * 0.4, noteStart);
            gain.gain.exponentialRampToValueAtTime(0.001, noteStart + 0.16);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(noteStart);
            osc.stop(noteStart + 0.16);
        });
    }

    // Sonido de error o fondos insuficientes
    playErrorTone() {
        if (!this.ctx || !this.enabled) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.setValueAtTime(110, now + 0.08);

        gain.gain.setValueAtTime(this.volume * 0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.18);
    }

    // Sonido de aparición de cartas de perks tácticos
    playPerkDraft() {
        if (!this.ctx || !this.enabled) return;
        this.init();
        const now = this.ctx.currentTime;
        const chord = [440, 554.37, 659.25, 880, 1108.73]; // A Mayor etéreo
        chord.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const delay = now + idx * 0.04;

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, delay);

            gain.gain.setValueAtTime(this.volume * 0.28, delay);
            gain.gain.exponentialRampToValueAtTime(0.001, delay + 0.32);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(delay);
            osc.stop(delay + 0.32);
        });
    }

    // Sonido triunfal al elegir y equipar un Perk legendario
    playPerkSelected() {
        if (!this.ctx || !this.enabled) return;
        this.init();
        const now = this.ctx.currentTime;
        const notes = [587.33, 739.99, 880, 1174.66, 1479.98]; // D Mayor resplandeciente
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const delay = now + idx * 0.06;

            osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(freq, delay);

            gain.gain.setValueAtTime(this.volume * 0.42, delay);
            gain.gain.exponentialRampToValueAtTime(0.001, delay + 0.38);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(delay);
            osc.stop(delay + 0.38);
        });
    }
}

window.soundEngine = new SoundEngine();


