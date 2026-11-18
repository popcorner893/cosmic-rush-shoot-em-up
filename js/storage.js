/**
 * LocalStorage Pilot Profiles and Leaderboard Manager
 * Persists pilot authentication, profiles and high scores locally
 */
const StorageManager = {
    PILOT_STORAGE_KEY: 'cosmic_rush_active_pilot',
    SCORES_STORAGE_KEY: 'cosmic_rush_highscores_v2',
    STORY_STAGE_KEY: 'cosmic_rush_story_unlocked_stage_v1',

    // Obtener la etapa máxima desbloqueada (por defecto 1, máximo 7)
    getUnlockedStage() {
        try {
            const raw = localStorage.getItem(this.STORY_STAGE_KEY);
            const val = parseInt(raw, 10);
            if (!isNaN(val) && val >= 1) {
                return Math.min(7, Math.max(1, val));
            }
        } catch (_) {}
        return 1;
    },

    // Guardar etapa desbloqueada (si es superior a la actual)
    setUnlockedStage(stage) {
        try {
            const current = this.getUnlockedStage();
            const next = Math.max(current, Math.min(7, Math.max(1, parseInt(stage, 10) || 1)));
            localStorage.setItem(this.STORY_STAGE_KEY, String(next));
            return next;
        } catch (_) {
            return 1;
        }
    },

    // Available pilot insignias and colors
    AVATARS: [
        { id: 'valkyrie', name: 'Valkyrie', insignia: '⚡', color: '#00f0ff' },
        { id: 'phoenix', name: 'Phoenix', insignia: '🔥', color: '#ff5533' },
        { id: 'spectre', name: 'Spectre', insignia: '🔮', color: '#b344ff' },
        { id: 'titan', name: 'Titan', insignia: '🛡️', color: '#00ff88' },
        { id: 'nova', name: 'Nova', insignia: '⭐', color: '#ffd700' },
        { id: 'ghost', name: 'Ghost', insignia: '🌀', color: '#38bdf8' },
        { id: 'solaris', name: 'Solaris', insignia: '👑', color: '#ffd700' },
        { id: 'lotus', name: 'Lotus', insignia: '💖', color: '#ff007f' }
    ],

    // Leaderboard limpio sin puntuaciones ficticias
    DEFAULT_SCORES: [],
    FAKE_SEEDS: ['CAPTAIN-SOLO', 'STAR-LORD', 'CYBER-VALK', 'NOVA-HUNTER', 'ROOKIE-PILOT', 'MARVIN-LOONEY', 'CUPHEAD-PRO', 'NOVA-COMMANDER', 'RETRO-PILOT-85', 'VANGUARD-01'],

    // Load active pilot
    getActivePilot() {
        try {
            const raw = localStorage.getItem(this.PILOT_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                return { 
                    name: parsed.name || 'PILOTO-01',
                    avatar: parsed.avatar || 'valkyrie'
                };
            }
        } catch (e) {
            console.warn('Storage read error:', e);
        }
        return { name: 'PILOTO-01', avatar: 'valkyrie' };
    },

    // Save active pilot
    saveActivePilot(pilot) {
        try {
            const name = typeof pilot === 'string' ? pilot : (pilot && pilot.name ? pilot.name : 'PILOTO-01');
            const avatar = (pilot && pilot.avatar) ? pilot.avatar : 'valkyrie';
            localStorage.setItem(this.PILOT_STORAGE_KEY, JSON.stringify({ 
                name: name.toUpperCase().trim(),
                avatar: avatar
            }));
        } catch (e) {
            console.warn('Storage write error:', e);
        }
    },

    // Retrieve sorted high scores (filtrando estrictamente cualquier dato ficticio antiguo)
    getHighScores() {
        try {
            const raw = localStorage.getItem(this.SCORES_STORAGE_KEY);
            if (raw) {
                const list = JSON.parse(raw);
                if (Array.isArray(list) && list.length > 0) {
                    const validRealScores = list
                        .filter(item => {
                            if (!item) return false;
                            const pName = String(item.pilotName || item.name || '').trim().toUpperCase();
                            return pName && !this.FAKE_SEEDS.includes(pName);
                        })
                        .map(item => ({
                            pilotName: (item && (item.pilotName || item.name)) || 'PILOTO',
                            pilotAvatar: (item && (item.pilotAvatar || item.avatar)) || 'valkyrie',
                            score: Math.max(0, parseInt(item && item.score, 10) || 0),
                            wave: Math.max(1, parseInt(item && item.wave, 10) || 1),
                            mode: (item && item.mode) || 'story',
                            date: (item && item.date) || ''
                        }))
                        .sort((a, b) => b.score - a.score);

                    return validRealScores;
                }
            }
        } catch (e) {
            console.warn('Highscore read error:', e);
        }

        return [];
    },

    // Save a score entry (Local & Optional Local Server Sync)
    saveScore(pilotName, pilotAvatar, score, wave, mode = 'story', email = '', syncServer = true) {
        const scores = this.getHighScores();
        const now = new Date();
        const dateStr = 
            String(now.getDate()).padStart(2, '0') + '/' +
            String(now.getMonth() + 1).padStart(2, '0') + '/' +
            now.getFullYear() + ' ' +
            String(now.getHours()).padStart(2, '0') + ':' +
            String(now.getMinutes()).padStart(2, '0');

        const cleanName = (pilotName || 'PILOTO').toUpperCase().trim();
        const cleanMode = (mode === 'endless') ? 'endless' : 'story';
        const numScore = Math.max(0, parseInt(score, 10) || 0);
        const numWave = Math.max(1, parseInt(wave, 10) || 1);

        const newEntry = {
            pilotName: cleanName,
            pilotAvatar: pilotAvatar || 'valkyrie',
            score: numScore,
            wave: numWave,
            mode: cleanMode,
            date: dateStr
        };

        scores.push(newEntry);
        scores.sort((a, b) => b.score - a.score);

        // Keep top 20
        const trimmed = scores.slice(0, 20);

        try {
            localStorage.setItem(this.SCORES_STORAGE_KEY, JSON.stringify(trimmed));
        } catch (e) {
            console.warn('Highscore write error:', e);
        }

        // Sincronización opcional con servidor local (node server.js) si está activo
        if (syncServer) {
            this.submitLocalServerScore({
                name: cleanName,
                email: email,
                score: numScore,
                wave: numWave,
                mode: cleanMode,
                avatar: pilotAvatar || 'valkyrie'
            }).catch(() => {});
        }

        const rank = trimmed.findIndex(e => e === newEntry);
        return {
            isNewHigh: rank === 0,
            rank: rank !== -1 ? rank + 1 : null,
            list: trimmed
        };
    },

    // Consultar récords desde el servidor local (si está activo) o LocalStorage
    async fetchGlobalScores(mode = 'all') {
        try {
            const query = mode && mode !== 'all' ? `?mode=${encodeURIComponent(mode)}` : '';
            const res = await fetch(`/api/scores${query}`, {
                headers: { 'Accept': 'application/json' },
                cache: 'no-cache'
            });
            const ct = res.headers.get('content-type') || '';
            if (res.ok && ct.includes('application/json')) {
                const data = await res.json();
                if (data && Array.isArray(data.scores) && data.scores.length > 0) {
                    return data.scores;
                }
            }
        } catch (_) {
            // Modo estático sin backend Node: usar LocalStorage sin ruido en consola
        }

        let localList = this.getHighScores();
        if (mode && mode !== 'all') {
            localList = localList.filter(item => (item.mode || 'story').toLowerCase() === mode.toLowerCase());
        }
        return localList;
    },

    // Guardar puntaje en servidor local (si está activo) sin duplicar en LocalStorage
    async submitLocalServerScore(scoreData) {
        try {
            const res = await fetch('/api/scores', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(scoreData)
            });
            const ct = res.headers.get('content-type') || '';
            if (res.ok && ct.includes('application/json')) {
                return await res.json();
            }
        } catch (_) {
            // Modo estático (ej. Vercel) usa LocalStorage directamente
        }
        return null;
    },

    // Registrar o actualizar puntaje manualmente desde Game Over (LocalStorage + servidor local opcional)
    async submitGlobalScore(scoreData) {
        const cleanName = String(scoreData.name || 'PILOTO').toUpperCase().trim();
        const saved = this.saveScore(
            cleanName,
            scoreData.avatar || 'valkyrie',
            scoreData.score,
            scoreData.wave,
            scoreData.mode || 'story',
            scoreData.email || '',
            false
        );

        const serverRes = await this.submitLocalServerScore(scoreData);
        if (serverRes && serverRes.success) {
            return serverRes;
        }
        return { success: true, source: 'local', rank: saved.rank };
    },

    // Register or Sync Pilot Profile with Backend
    async syncPilotProfile(pilot) {
        this.saveActivePilot(pilot);
        try {
            if (pilot && pilot.email) {
                localStorage.setItem('cosmic_rush_pilot_email', pilot.email);
            }
            await fetch('/api/auth/pilot', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(pilot)
            });
        } catch (e) {
            // offline fallback is ok
        }
    },

    getPilotEmail() {
        try {
            return localStorage.getItem('cosmic_rush_pilot_email') || '';
        } catch (_) {
            return '';
        }
    },

    // Clear leaderboard
    clearHighScores() {
        try {
            localStorage.removeItem(this.SCORES_STORAGE_KEY);
        } catch (e) {
            console.warn('Storage clear error:', e);
        }
    }
};

window.StorageManager = StorageManager;
