/**
 * Main Game Controller: State Machine, Wave Progression, Game Loop & UI Binding
 * Incorporates mechanisms inspired by Thetawave:
 * - Loot / Powerup drop collection (Blaster, Rapid Fire Overdrive, Kinetic Shield, Heal, Gems)
 * - Combo kill streak multiplier (x2, x3, x4)
 * - Quick non-intrusive alert toast that only appears at the start of boss encounters
 * - Intense haptic & camera vibration in the most difficult parts (Boss enrage, bullet hell, critical health)
 */

class CosmicRushEngine {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.width = 1280;
        this.height = 720;

        // Estados del Juego: 'CINEMATIC_INTRO', 'CINEMATIC_PLAYING', 'LOGIN', 'PLAYING', 'PAUSED', 'GAME_OVER', 'VICTORY'
        this.state = 'CINEMATIC_INTRO';

        // Sistema de Cinemática y Lore de Prólogo
        this.cinematic = {
            currentSlide: 1,
            totalSlides: 10,
            fadeDuration: 1200, // 1.2s de fundido suave y fluido
            slideDuration: 5000, // 5.0s por diapositiva en modo historia (solicitado: 5 seg cada una)
            timer: null,
            transitionTimer: null,
            activeLayer: 'A',
            skipped: false,
            isFinishing: false,
            cache: {}
        };
        this.isTransitioningToGame = false;
        this.isBossTransitioning = false;

        // Modo de Juego: 'story' (Campaña con jefes y Marvin final) o 'endless' (Supervivencia infinita)
        this.gameMode = 'story';

        // Salón de la Fama: estado de filtro por modo
        this.leaderboardTab = 'local';
        this.leaderboardFilter = 'all'; // 'all' | 'story' | 'endless'

        // Easter Egg: Buffer para el Código Konami (Up Up Down Down Left Right Left Right B A)
        this.konamiBuffer = [];
        this.konamiSequence = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
        this.konamiActivated = false;

        // Dimensiones del Profesor (600x650) vs HD Arcade (16:9)
        this.isRetroProfessorMode = false;

        // Perfil del Piloto 1 (Verde) y Piloto 2 (Rosado)
        this.pilot = {
            name: 'PILOTO-01',
            avatar: 'valkyrie',
            email: ''
        };
        this.pilot2 = {
            name: 'PILOTO-02',
            avatar: 'lotus',
            email: ''
        };

        // Modo Cooperativo 2 Jugadores Local
        this.isCoopMode = false;
        this.activeSinglePlayer = 1;
        this.p1Ready = true;
        this.p2Ready = false;
        this.pendingGameMode = 'story';
        this.p1Keys = { up: false, down: false, left: false, right: false, fire: false };
        this.p2Keys = { up: false, down: false, left: false, right: false, fire: false };
        this.p1AutoTarget = null;
        this.coopAimErrorRate = 0.30; // 30% de porcentaje de error/dispersión en auto-apuntado 2P

        // Dispositivos de entrada para Jugador 1 y Jugador 2: 'keyboard' | 'gamepad'
        this.p1InputDevice = 'keyboard';
        this.p2InputDevice = 'keyboard';

        // Entidades y Sistemas
        this.player = null;
        this.player1 = null;
        this.player2 = null;
        this.playerShots = [];
        this.enemies = [];
        this.enemyShots = [];
        this.powerups = [];
        this.boss = null;
        this.background = null;

        // Economía Galáctica, Monedas y Tienda In-Game
        this.coins = 0;
        this.coinsList = [];
        this.currentStage = 1;
        this.selectedStageInModal = 1;
        this.stageWave = 1; // 1, 2, 3 dentro de cada etapa
        this.isShopOpen = false;
        this.shopUpgrades = {
            damage: 0,
            fireRate: 0,
            speed: 0,
            magnet: 0,
            repair: 0
        };
        this.selectedShopIndex = 0;
        this.shopItemTypes = ['damage', 'fireRate', 'speed', 'magnet', 'repair'];

        // ==========================================
        // POOL OFICIAL DE PERKS TÁCTICOS (MODO INFINITO · CADA 5 OLEADAS)
        // ==========================================
        this.ENDLESS_PERKS_POOL = [
            {
                id: 'ricochet_lasers',
                name: 'LÁSERES CINÉTICOS DE REBOTE',
                icon: '💫',
                rarity: 'RARO',
                color: '#00f0ff',
                desc: 'Tus proyectiles rebotan en los perímetros de la arena y cambian de trayectoria hacia los enemigos cercanos con chispas ionizadas.'
            },
            {
                id: 'plasma_nova',
                name: 'DETONACIÓN NOVA EN ÁREA',
                icon: '💥',
                rarity: 'ÉPICO',
                color: '#ff9900',
                desc: 'Cada impacto de tus cañones genera una explosión de plasma en radio (AoE) que inflige 60% de daño a todos los enemigos adyacentes.'
            },
            {
                id: 'wingman_drone',
                name: 'DRON ESCOLTA ORBITAL AVALON',
                icon: '🤖',
                rarity: 'LEGENDARIO',
                color: '#00f0ff',
                desc: 'Despliega un caza autónomo de combate que orbita permanentemente a tu piloto y ametralla objetivos cercanos a 360°.'
            },
            {
                id: 'emp_shockwave',
                name: 'ESPINA ELECTROMAGNÉTICA EMP',
                icon: '🛡️',
                rarity: 'ÉPICO',
                color: '#b026ff',
                desc: 'Al sufrir impactos o destruirse tu escudo, emite una onda expansiva de choque de 360° que evapora proyectiles hostiles y daña a la flota invasora.'
            },
            {
                id: 'piercing_antimatter',
                name: 'HACES PERFORANTES DE ANTIMATERIA',
                icon: '🔮',
                rarity: 'RARO',
                color: '#b026ff',
                desc: 'Tus disparos atraviesan hasta 3 naves enemigas en fila sin disiparse, diezmando formaciones y hordas masivas.'
            },
            {
                id: 'rear_flank_cannons',
                name: 'BATERÍAS DE RETAGUARDIA 180°',
                icon: '🔄',
                rarity: 'RARO',
                color: '#38bdf8',
                desc: 'Tu nave equipa torretas gemelas de popa que disparan automáticamente en dirección contraria, pulverizando enemigos que intenten flanquearte.'
            },
            {
                id: 'vampiric_siphon',
                name: 'NÚCLEO SIFÓN VAMPÍRICO',
                icon: '🩸',
                rarity: 'LEGENDARIO',
                color: '#39ff14',
                desc: 'Canaliza la energía vital de las naves abatidas: cada 35 bajas regenera instantáneamente 1 Corazón de vida (o despliega Escudo impenetrable).'
            },
            {
                id: 'chronos_reflex',
                name: 'REFLEJO CHRONOS (BULLET TIME)',
                icon: '⏱️',
                rarity: 'ÉPICO',
                color: '#06b6d4',
                desc: 'Si una bala o nave enemiga roza peligrosamente tu casco, activa un campo de distorsión temporal (-50% de velocidad) durante 2.5s.'
            },
            {
                id: 'homing_missiles',
                name: 'ENJAMBRE DE MICROMISILES GUÍADOS',
                icon: '🚀',
                rarity: 'ÉPICO',
                color: '#ffd700',
                desc: 'Cada 4 disparos continuos, tu arsenal lanza 2 micromisiles teledirigidos inteligentes que persiguen y destruyen al enemigo más próximo.'
            },
            {
                id: 'midas_frenzy',
                name: 'FIEBRE GALÁCTICA DE MIDAS',
                icon: '🪙',
                rarity: 'RARO',
                color: '#ffd700',
                desc: 'Los enemigos sueltan el doble de monedas espaciales (+100%), y recoger cualquier moneda otorga 2.5s de Frenesí (+30% velocidad y +40% cadencia).'
            },
            {
                id: 'plasma_fire_trail',
                name: 'ESTELA INCENDIARIA DE PLASMA',
                icon: '🔥',
                rarity: 'RARO',
                color: '#ff5500',
                desc: 'Los propulsores de tu nave expulsan un rastro continuo de fuego cósmico residual que calcina a las naves que persigan tu trayectoria.'
            },
            {
                id: 'singularity_nova',
                name: 'GENERADOR DE SINGULARIDAD',
                icon: '🌌',
                rarity: 'LEGENDARIO',
                color: '#8b5cf6',
                desc: 'Abatir un enemigo Élite o acumular Combo x4 engendra un micro agujero negro gravitatorio que absorbe disparos hostiles y tritura enemigos.'
            }
        ];

        // Estado del Sistema de Perk Drafting en Modo Infinito
        this.draftedPerks = []; // Array de IDs de perks elegidos
        this.currentDraftChoices = []; // 3 cartas sorteadas
        this.selectedCardIndex = 0; // Índice de carta enfocada con mando o teclado
        this.isPerkDrafting = false;
        this.isInitialDraft = false;
        this.wingmanDrones = [];
        this.homingMissiles = [];
        this.plasmaFirePatches = [];
        this.singularities = [];
        this.vampiricKills = 0;
        this.bulletTimeTimer = 0;
        this.chronosCooldown = 0;

        // Configuración oficial de las 7 Etapas del Modo Historia
        this.STAGES_CONFIG = [
            { id: 1, name: 'CINTURÓN DE ASTEROIDES', bossType: 'CYBER_DREADNOUGHT', bossName: 'ACORAZADO CIBERNÉTICO V-1', bossIcon: '🛰️', desc: 'Escuadrones ligeros y cazas en el cinturón de escombros inicial.', waves: 3 },
            { id: 2, name: 'NÉBULA BIOMECÁNICA', bossType: 'BIO_KRAKEN', bossName: 'BIO-KRAKEN CÓSMICO', bossIcon: '🐙', desc: 'Hordas mutantes y nubes de esporas ácidas biológicas.', waves: 3 },
            { id: 3, name: 'FRONTERA CUÁNTICA', bossType: 'PHANTOM_ECLIPSE', bossName: 'CRUCERO ESPECTRAL ECLIPSE-X', bossIcon: '🛸', desc: 'Drones kamikaze y cruceros pesados con camuflaje de sigilo.', waves: 3 },
            { id: 4, name: 'FORJA DE MAGMA VULCAN', bossType: 'VULCAN_COLOSSUS', bossName: 'MECA-COLOSO VULCAN-IV', bossIcon: '🌋', desc: 'Cruceros térmicos de alta resistencia y tormentas de magma.', waves: 3 },
            { id: 5, name: 'ÓRBITA MARCIANA', bossType: 'MARVIN_MARTIAN', bossName: 'MARVIN EL MARCIANO', bossIcon: '👽', desc: 'Enjambres acrobáticos y el modulador espacial Illudium Q-36.', waves: 3 },
            { id: 6, name: 'HORIZONTE DE SINGULARIDAD', bossType: 'SOLARIS_ZERO', bossName: 'SINGULARIDAD SOLARIS-ZERO', bossIcon: '🌌', desc: 'Distorsión del tejido hiperespacial y orbes de antimateria pura.', waves: 3 },
            { id: 7, name: 'TEMPLO CELESTIAL OMEGA', bossType: 'OMEGA_TITAN', bossName: 'OMEGA CHRONO-TITAN', bossIcon: '👑', desc: 'La confrontación cósmica suprema contra el señor del tiempo.', waves: 3 }
        ];

        // Progresión de Oleada
        this.wave = 1;
        this.score = 0;
        this.enemiesRemainingToSpawn = 0;
        this.enemySpawnTimer = 0;
        this.enemySpawnInterval = 1.4;

        // Mecanismo de Combo (Thetawave Kill Streak)
        this.combo = 0;
        this.comboTimer = 0;
        this.comboMaxTime = 3.2;

        // Dimensiones del Mundo Extendido (5760 x 3240)
        this.worldWidth = 5760;
        this.worldHeight = 3240;

        // Cámara dinámica de seguimiento centrada en el jugador
        this.camera = {
            x: (5760 - 1280) / 2,
            y: (3240 - 720) / 2,
            width: 1280,
            height: 720
        };

        // Coordenadas del ratón en espacio de mundo y ángulo de apuntado 360°
        this.mouseWorld = {
            x: 5760 / 2,
            y: 3240 / 2 - 200
        };
        this.mouseAimAngle = -Math.PI / 2;
        this.isMouseDown = false;

        // Alerta de Jefe breve
        this.bossAlertTimeout = null;

        // Entradas (Input en 8 direcciones y disparo dual)
        this.keys = {
            left: false,
            right: false,
            up: false,
            down: false,
            fire: false,
            spaceHeld: false
        };
        this.autoFire = false;

        // Tiempo
        this.lastTime = 0;

        // Elementos del DOM
        this.dom = {};
    }

    // Inicialización del sistema
    init() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        this.bindDOM();
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());

        // Cargar piloto guardado si existe
        const savedPilot = window.StorageManager.getActivePilot();
        if (savedPilot) {
            this.pilot = savedPilot;
            if (this.dom.pilotInput) this.dom.pilotInput.value = this.pilot.name;
        }
        this.updatePilotMenuDisplay();

        // Inicializar Fondo Táctico de Arena Espacial (5760 x 3240)
        this.background = new window.TacticalArenaBackground(this.worldWidth, this.worldHeight);

        // Configurar Event Listeners de forma segura
        try {
            this.setupInputListeners();
        } catch (err) {
            console.error('[CosmicRush] Error setting up input listeners:', err);
        }

        // Renderizar Récords iniciales
        try {
            this.updateLeaderboardUI();
        } catch (err) {
            console.error('[CosmicRush] Error updating leaderboard UI:', err);
        }

        // Bucle de renderizado principal (siempre garantizado)
        requestAnimationFrame(this.loop.bind(this));
    }

    // Adaptar dinámicamente la resolución del canvas y la cámara a la pantalla para evitar franjas negras
    resizeCanvas() {
        if (!this.canvas) return;
        const cabinet = this.dom.cabinet || document.querySelector('.arcade-cabinet');
        const rect = cabinet ? cabinet.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
        const displayWidth = Math.max(320, Math.floor(rect.width || window.innerWidth));
        const displayHeight = Math.max(240, Math.floor(rect.height || window.innerHeight));

        if (this.isRetroProfessorMode) {
            this.width = 600;
            this.height = 650;
        } else {
            // Modo HD dinámico: el canvas adopta exactamente el aspect ratio de la pantalla o contenedor
            // de modo que llena el 100% del área visible sin bandas negras arriba, abajo ni a los lados.
            const aspect = (displayHeight > 0) ? (displayWidth / displayHeight) : (16 / 9);
            if (aspect >= 1) {
                this.height = 720;
                this.width = Math.round(720 * aspect);
            } else {
                this.width = 720;
                this.height = Math.round(720 / aspect);
            }
        }

        if (this.canvas.width !== this.width || this.canvas.height !== this.height) {
            this.canvas.width = this.width;
            this.canvas.height = this.height;
        }

        if (this.camera) {
            this.camera.width = this.width;
            this.camera.height = this.height;
            this.camera.x = Math.max(0, Math.min(this.worldWidth - this.width, this.camera.x));
            this.camera.y = Math.max(0, Math.min(this.worldHeight - this.height, this.camera.y));
        }
    }

    bindDOM() {
        this.dom = {
            cabinet: document.querySelector('.arcade-cabinet'),
            cinematicIntroScreen: document.getElementById('cinematicIntroScreen'),
            cinematicOverlay: document.getElementById('cinematicOverlay'),
            cinematicSlideA: document.getElementById('cinematicSlideA'),
            cinematicSlideB: document.getElementById('cinematicSlideB'),

            mainMenuOverlay: document.getElementById('mainMenuOverlay'),
            mainMenuCover: document.getElementById('mainMenuCover'),
            menuImageFallback: document.getElementById('menuImageFallback'),
            btnMenuStory: document.getElementById('btnMenuStory'),
            btnMenuEndless: document.getElementById('btnMenuEndless'),
            btnMenuRanking: document.getElementById('btnMenuRanking'),
            btnMenuCode: document.getElementById('btnMenuCode'),
            btnMenuAspectToggle: document.getElementById('btnMenuAspectToggle'),
            btnMenuVolumeToggle: document.getElementById('btnMenuVolumeToggle'),
            menuVolumeIcon: document.getElementById('menuVolumeIcon'),
            menuVolumePopover: document.getElementById('menuVolumePopover'),
            menuMusicVolumeSlider: document.getElementById('menuMusicVolumeSlider'),
            menuVolumeValText: document.getElementById('menuVolumeValText'),
            btnQuickMuteToggle: document.getElementById('btnQuickMuteToggle'),

            hudOverlay: document.getElementById('hudOverlay'),
            hudModeBadge: document.getElementById('hudModeBadge'),
            btnToggleAspect: document.getElementById('btnToggleAspect'),
            btnMuteSound: document.getElementById('btnMuteSound'),
            gameOverModal: document.getElementById('gameOverModal'),
            victoryModal: document.getElementById('victoryModal'),
            leaderboardModal: document.getElementById('leaderboardModal'),
            pauseOverlay: document.getElementById('pauseOverlay'),
            bossWarningBanner: document.getElementById('bossWarningBanner'),
            dangerVignette: document.getElementById('dangerVignette'),
            konamiToast: document.getElementById('konamiToast'),

            // Submenú de Selección de Escuadrón (1P / 2P)
            playerSelectModal: document.getElementById('playerSelectModal'),
            squadModeBadge: document.getElementById('squadModeBadge'),
            cardPlayer1: document.getElementById('cardPlayer1'),
            cardPlayer2: document.getElementById('cardPlayer2'),
            statusBadgeP1: document.getElementById('statusBadgeP1'),
            statusBadgeP2: document.getElementById('statusBadgeP2'),
            canvasPreviewP2: document.getElementById('canvasPreviewP2'),
            squadP1Name: document.getElementById('squadP1Name'),
            squadP2Name: document.getElementById('squadP2Name'),
            squadP1Insignias: document.getElementById('squadP1Insignias'),
            squadP2Insignias: document.getElementById('squadP2Insignias'),
            btnToggleP1Ready: document.getElementById('btnToggleP1Ready'),
            btnToggleP2Ready: document.getElementById('btnToggleP2Ready'),
            btnTextP1Ready: document.getElementById('btnTextP1Ready'),
            btnTextP2Ready: document.getElementById('btnTextP2Ready'),
            btnLaunchSquadMission: document.getElementById('btnLaunchSquadMission'),
            btnCancelSquadSelect: document.getElementById('btnCancelSquadSelect'),
            btnOpenStageSelectFromSquad: document.getElementById('btnOpenStageSelectFromSquad'),

            // Selectores de Dispositivo & Paneles Mando Xbox
            btnDeviceP1Keyboard: document.getElementById('btnDeviceP1Keyboard'),
            btnDeviceP1Gamepad: document.getElementById('btnDeviceP1Gamepad'),
            p1ControlsKeyboard: document.getElementById('p1ControlsKeyboard'),
            p1ControlsGamepad: document.getElementById('p1ControlsGamepad'),
            btnDeviceP2Keyboard: document.getElementById('btnDeviceP2Keyboard'),
            btnDeviceP2Gamepad: document.getElementById('btnDeviceP2Gamepad'),
            p2ControlsKeyboard: document.getElementById('p2ControlsKeyboard'),
            p2ControlsGamepad: document.getElementById('p2ControlsGamepad'),
            gamepadStatusBanner: document.getElementById('gamepadStatusBanner'),
            gamepadStatusText: document.getElementById('gamepadStatusText'),
            p2MoveLabel: document.getElementById('p2MoveLabel'),
            p2KeyUp: document.getElementById('p2KeyUp'),
            p2KeyLeft: document.getElementById('p2KeyLeft'),
            p2KeyDown: document.getElementById('p2KeyDown'),
            p2KeyRight: document.getElementById('p2KeyRight'),
            p2FireKey: document.getElementById('p2FireKey'),
            p2FeatureBadge: document.getElementById('p2FeatureBadge'),
            
            // HUD Dual (P1 y P2)
            hudP1Box: document.getElementById('hudP1Box'),
            hudP1Badge: document.getElementById('hudP1Badge'),
            hudP1Name: document.getElementById('hudP1Name'),
            hudP1Hearts: document.getElementById('hudP1Hearts'),
            hudP1Powerups: document.getElementById('hudP1Powerups'),
            hudP2Box: document.getElementById('hudP2Box'),
            hudP2Badge: document.getElementById('hudP2Badge'),
            hudP2Name: document.getElementById('hudP2Name'),
            hudP2Hearts: document.getElementById('hudP2Hearts'),
            hudP2Powerups: document.getElementById('hudP2Powerups'),

            // HUD elementos compartidos
            hudPilotName: document.getElementById('hudPilotName'),
            hudPilotBadge: document.getElementById('hudPilotBadge'),
            hudScore: document.getElementById('hudScore'),
            hudHighScore: document.getElementById('hudHighScore'),
            hudWave: document.getElementById('hudWave'),
            hudHearts: document.getElementById('hudHearts'),
            hudComboBadge: document.getElementById('hudComboBadge'),
            hudPowerupsBar: document.getElementById('hudPowerupsBar'),
            bossHealthContainer: document.getElementById('bossHealthContainer'),
            bossHealthFill: document.getElementById('bossHealthFill'),
            bossHealthText: document.getElementById('bossHealthText'),

            // Modales resultados & Registro
            finalScoreText: document.getElementById('finalScoreText'),
            finalModeText: document.getElementById('finalModeText'),
            finalWaveText: document.getElementById('finalWaveText'),
            newRecordBadge: document.getElementById('newRecordBadge'),
            inputGameOverPilotName: document.getElementById('inputGameOverPilotName'),
            inputGameOverPilotEmail: document.getElementById('inputGameOverPilotEmail'),
            btnSaveGlobalScore: document.getElementById('btnSaveGlobalScore'),
            globalSaveFeedback: document.getElementById('globalSaveFeedback'),
            btnViewRankingFromGameOver: document.getElementById('btnViewRankingFromGameOver'),
            gameOverAvatarSelector: document.getElementById('gameOverAvatarSelector'),
            btnRestart: document.getElementById('btnRestart'),
            btnGameOverToStageSelect: document.getElementById('btnGameOverToStageSelect'),
            btnBackToMenu: document.getElementById('btnBackToMenu'),

            // Victoria
            victoryTitle: document.getElementById('victoryTitle'),
            victorySubtitle: document.getElementById('victorySubtitle'),
            victoryScoreText: document.getElementById('victoryScoreText'),
            victoryWaveText: document.getElementById('victoryWaveText'),
            btnNextWave: document.getElementById('btnNextWave'),
            btnVictoryToStageSelect: document.getElementById('btnVictoryToStageSelect'),
            btnVictoryToMenu: document.getElementById('btnVictoryToMenu'),

            // Salón de la Fama
            recordsList: document.getElementById('recordsList'),
            btnCloseLeaderboard: document.getElementById('btnCloseLeaderboard'),

            // Perfil de Piloto / Iniciar Sesión
            btnMenuLogin: document.getElementById('btnMenuLogin'),
            menuActivePilotTag: document.getElementById('menuActivePilotTag'),
            loginModal: document.getElementById('loginModal'),
            btnCloseLoginModal: document.getElementById('btnCloseLoginModal'),
            loginAvatarPreview: document.getElementById('loginAvatarPreview'),
            loginCallsignDisplay: document.getElementById('loginCallsignDisplay'),
            loginRankDisplay: document.getElementById('loginRankDisplay'),
            loginStatsDisplay: document.getElementById('loginStatsDisplay'),
            inputLoginPilotName: document.getElementById('inputLoginPilotName'),
            inputLoginPilotEmail: document.getElementById('inputLoginPilotEmail'),
            loginAvatarSelector: document.getElementById('loginAvatarSelector'),
            btnSavePilotProfile: document.getElementById('btnSavePilotProfile'),
            btnLogoutPilot: document.getElementById('btnLogoutPilot'),
            loginFeedback: document.getElementById('loginFeedback'),

            // Terminal de Códigos
            codeModal: document.getElementById('codeModal'),
            codeSecretInput: document.getElementById('codeSecretInput'),
            btnSubmitCode: document.getElementById('btnSubmitCode'),
            btnCloseCodeModal: document.getElementById('btnCloseCodeModal'),
            btnCloseCodeX: document.getElementById('btnCloseCodeX'),
            virtualKonamiProgress: document.getElementById('virtualKonamiProgress'),
            codeFeedbackText: document.getElementById('codeFeedbackText'),
            btnResume: document.getElementById('btnResume'),
            btnPauseToMenu: document.getElementById('btnPauseToMenu'),
            pauseMusicVolumeSlider: document.getElementById('pauseMusicVolumeSlider'),
            pauseMusicVolumeValText: document.getElementById('pauseMusicVolumeValText'),

            // Botón de Tienda y Monedas en HUD
            btnOpenShop: document.getElementById('btnOpenShop'),
            hudCoinsValue: document.getElementById('hudCoinsValue'),

            // Submenú Overlay: Selector de Etapas del Modo Historia
            stageSelectModal: document.getElementById('stageSelectModal'),
            stageCardsGrid: document.getElementById('stageCardsGrid'),
            stageProgressLabel: document.getElementById('stageProgressLabel'),
            btnLaunchSelectedStage: document.getElementById('btnLaunchSelectedStage'),
            btnBackFromStageSelect: document.getElementById('btnBackFromStageSelect'),

            // Modal Overlay: Consola de Tienda de Mejoras
            shopModal: document.getElementById('shopModal'),
            shopSubtitleText: document.getElementById('shopSubtitleText'),
            shopCoinsDisplay: document.getElementById('shopCoinsDisplay'),
            btnCloseShop: document.getElementById('btnCloseShop'),

            // Modal Overlay: Perk Drafting (Modo Infinito cada 5 oleadas)
            perkDraftModal: document.getElementById('perkDraftModal'),
            perkDraftTitle: document.getElementById('perkDraftTitle'),
            perkDraftSubtitle: document.getElementById('perkDraftSubtitle'),
            perkCardsContainer: document.getElementById('perkCardsContainer'),
            hudEndlessPerksRow: document.getElementById('hudEndlessPerksRow')
        };
    }

    setupInputListeners() {
        // Cargar preferencia de dimensiones si existía
        try {
            const savedDim = localStorage.getItem('cosmic_rush_professor_dim');
            if (savedDim === 'true') {
                this.isRetroProfessorMode = true;
                if (this.dom.cabinet) this.dom.cabinet.classList.add('retro-professor-mode');
                this.updateDimensionButtonLabels();
                this.resizeCanvas();
            }
        } catch (_) {}

        window.addEventListener('keydown', (e) => {
            window.soundEngine.init();

            // Detectar si el usuario está interactuando con un campo de texto o formulario
            const target = e.target;
            const isEditingText = !!(
                (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) ||
                (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA' || document.activeElement.isContentEditable))
            );

            // Si está escribiendo en cualquier input (ej. nombre de piloto en Game Over o perfil, código secreto),
            // NO interceptar ni bloquear las teclas de juego (A, D, W, Espacio, flechas, etc.)
            if (isEditingText) {
                if (e.key === 'Escape') {
                    if (target && typeof target.blur === 'function') target.blur();
                    if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur();
                }
                return;
            }

            // RASTREADOR DEL CÓDIGO KONAMI (Up, Up, Down, Down, Left, Right, Left, Right, B, A)
            const keyNorm = (e.key || '').toLowerCase();
            this.konamiBuffer.push(keyNorm);
            if (this.konamiBuffer.length > this.konamiSequence.length) {
                this.konamiBuffer.shift();
            }
            if (this.konamiBuffer.length === this.konamiSequence.length) {
                let match = true;
                for (let i = 0; i < this.konamiSequence.length; i++) {
                    if (this.konamiBuffer[i] !== this.konamiSequence[i]) {
                        match = false;
                        break;
                    }
                }
                if (match) {
                    this.activateKonamiCode();
                }
            }

            // Interacción durante la pantalla negra de introducción
            if (this.state === 'CINEMATIC_INTRO') {
                e.preventDefault();
                this.startCinematic();
                return;
            }

            // Interacción para omitir la cinemática en cualquier momento
            if (this.state === 'CINEMATIC_PLAYING') {
                e.preventDefault();
                this.skipCinematic();
                return;
            }

            // Interacción dentro del submenú modal de escuadrón (Lobby 1P / 2P)
            if (this.dom.playerSelectModal && !this.dom.playerSelectModal.classList.contains('hidden')) {
                const target = e.target;
                const isEditingText = !!(
                    (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) ||
                    (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA' || document.activeElement.isContentEditable))
                );
                if (e.code === 'KeyF' && !isEditingText) {
                    e.preventDefault();
                    this.toggleP1Ready();
                    return;
                }
                if (e.code === 'Space' && !isEditingText) {
                    e.preventDefault();
                    this.toggleP2Ready();
                    return;
                }
                if (e.code === 'Enter') {
                    e.preventDefault();
                    this.launchFromSquadSelect();
                    return;
                }
                if (e.code === 'Escape') {
                    e.preventDefault();
                    this.closeSquadSelectModal();
                    return;
                }
            }

            // Atajo de Tienda Espacial: B en combate o en la tienda
            if (e.code === 'KeyB') {
                const target = e.target;
                const isEditingText = !!(
                    (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) ||
                    (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA' || document.activeElement.isContentEditable))
                );
                if (!isEditingText) {
                    if (this.isShopOpen) {
                        this.closeShop();
                        e.preventDefault();
                        return;
                    } else if (this.state === 'PLAYING') {
                        this.openShop();
                        e.preventDefault();
                        return;
                    }
                }
            }

            // Atajos de navegación dentro de la Tienda de Mejoras
            if (this.isShopOpen && this.dom.shopModal && !this.dom.shopModal.classList.contains('hidden')) {
                if (e.code === 'Escape') {
                    this.closeShop();
                    e.preventDefault();
                    return;
                }
                if (e.code === 'ArrowUp' || e.code === 'KeyW') {
                    this.selectedShopIndex = Math.max(0, this.selectedShopIndex - 1);
                    this.updateShopUI();
                    if (window.soundEngine) window.soundEngine.playMenuHover();
                    e.preventDefault();
                    return;
                }
                if (e.code === 'ArrowDown' || e.code === 'KeyS') {
                    this.selectedShopIndex = Math.min(this.shopItemTypes.length - 1, this.selectedShopIndex + 1);
                    this.updateShopUI();
                    if (window.soundEngine) window.soundEngine.playMenuHover();
                    e.preventDefault();
                    return;
                }
                if (e.code === 'Enter' || e.code === 'Space') {
                    const upgradeType = this.shopItemTypes[this.selectedShopIndex];
                    if (upgradeType) {
                        this.buyUpgrade(upgradeType);
                    }
                    e.preventDefault();
                    return;
                }
            }

            // Atajos dentro del Selector de Etapas del Modo Historia
            if (this.dom.stageSelectModal && !this.dom.stageSelectModal.classList.contains('hidden')) {
                const maxUnlocked = window.StorageManager.getUnlockedStage();
                if (e.code === 'Escape') {
                    this.closeStageSelectModal(true);
                    e.preventDefault();
                    return;
                }
                if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
                    this.selectedStageInModal = Math.max(1, this.selectedStageInModal - 1);
                    this.renderStageSelectGrid();
                    e.preventDefault();
                    return;
                }
                if (e.code === 'ArrowRight' || e.code === 'ArrowDown') {
                    this.selectedStageInModal = Math.min(maxUnlocked, this.selectedStageInModal + 1);
                    this.renderStageSelectGrid();
                    e.preventDefault();
                    return;
                }
                if (e.code === 'Enter' || e.code === 'Space') {
                    if (this.selectedStageInModal <= maxUnlocked) {
                        this.startStage(this.selectedStageInModal);
                    }
                    e.preventDefault();
                    return;
                }
            }

            // Atajos dentro del Perk Drafting (Modo Infinito cada 5 oleadas)
            if (this.isPerkDrafting && this.dom.perkDraftModal && !this.dom.perkDraftModal.classList.contains('hidden')) {
                if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
                    e.preventDefault();
                    this.navigatePerkCard(-1);
                    return;
                }
                if (e.code === 'ArrowRight' || e.code === 'KeyD') {
                    e.preventDefault();
                    this.navigatePerkCard(1);
                    return;
                }
                if (e.code === 'Enter' || e.code === 'Space') {
                    e.preventDefault();
                    if (this.currentDraftChoices && this.currentDraftChoices[this.selectedCardIndex]) {
                        this.selectPerk(this.currentDraftChoices[this.selectedCardIndex].id);
                    }
                    return;
                }
            }

            // Atajos globales de modales y pausa: Escape o P
            if (e.code === 'KeyP' || e.code === 'Escape') {
                if (this.isShopOpen) {
                    this.closeShop();
                    e.preventDefault();
                    return;
                }
                if (this.dom.stageSelectModal && !this.dom.stageSelectModal.classList.contains('hidden')) {
                    this.closeStageSelectModal(true);
                    e.preventDefault();
                    return;
                }
                if (this.dom.playerSelectModal && !this.dom.playerSelectModal.classList.contains('hidden')) {
                    this.closeSquadSelectModal();
                    e.preventDefault();
                    return;
                }
                if (this.dom.loginModal && !this.dom.loginModal.classList.contains('hidden')) {
                    this.closeLoginModal();
                    e.preventDefault();
                    return;
                }
                if (this.dom.leaderboardModal && !this.dom.leaderboardModal.classList.contains('hidden')) {
                    this.closeLeaderboard();
                    e.preventDefault();
                    return;
                }
                if (this.dom.codeModal && !this.dom.codeModal.classList.contains('hidden')) {
                    this.closeCodeTerminal();
                    e.preventDefault();
                    return;
                }
                if (this.state === 'PLAYING' || this.state === 'PAUSED') {
                    this.togglePause();
                    e.preventDefault();
                    return;
                }
            }

            // CONTROLES DE LA NAVE: Exclusivamente activos durante la partida en curso
            if (this.state === 'PLAYING') {
                if (this.isCoopMode) {
                    if (this.p1InputDevice === 'gamepad') {
                        // Jugador 1 usa mando de Xbox; el Jugador 2 toma el control completo de Teclado como en singleplayer
                        if (e.code === 'KeyA' || e.code === 'ArrowLeft') { this.p2Keys.left = true; e.preventDefault(); }
                        if (e.code === 'KeyD' || e.code === 'ArrowRight') { this.p2Keys.right = true; e.preventDefault(); }
                        if (e.code === 'KeyW' || e.code === 'ArrowUp') { this.p2Keys.up = true; e.preventDefault(); }
                        if (e.code === 'KeyS' || e.code === 'ArrowDown') { this.p2Keys.down = true; e.preventDefault(); }
                        if (e.code === 'Space' || e.code === 'KeyF') { this.p2Keys.fire = true; e.preventDefault(); }
                    } else {
                        // Jugador 1 con Teclado (WASD + F)
                        if (e.code === 'KeyA') { this.p1Keys.left = true; e.preventDefault(); }
                        if (e.code === 'KeyD') { this.p1Keys.right = true; e.preventDefault(); }
                        if (e.code === 'KeyW') { this.p1Keys.up = true; e.preventDefault(); }
                        if (e.code === 'KeyS') { this.p1Keys.down = true; e.preventDefault(); }
                        if (e.code === 'KeyF') { this.p1Keys.fire = true; e.preventDefault(); }

                        // Jugador 2 con Teclado secundario (Flechas + Espacio)
                        if (this.p2InputDevice !== 'gamepad') {
                            if (e.code === 'ArrowLeft') { this.p2Keys.left = true; e.preventDefault(); }
                            if (e.code === 'ArrowRight') { this.p2Keys.right = true; e.preventDefault(); }
                            if (e.code === 'ArrowUp') { this.p2Keys.up = true; e.preventDefault(); }
                            if (e.code === 'ArrowDown') { this.p2Keys.down = true; e.preventDefault(); }
                            if (e.code === 'Space') { this.p2Keys.fire = true; e.preventDefault(); }
                        }
                    }
                } else {
                    // MODO 1 JUGADOR: Controles clásicos flexibles
                    if (e.code === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
                        this.keys.left = true;
                        e.preventDefault();
                    }
                    if (e.code === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
                        this.keys.right = true;
                        e.preventDefault();
                    }
                    if (e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
                        this.keys.up = true;
                        e.preventDefault();
                    }
                    if (e.code === 'ArrowDown' || e.key === 's' || e.key === 'S') {
                        this.keys.down = true;
                        e.preventDefault();
                    }
                    if (e.code === 'Space' || e.code === 'KeyF') {
                        this.keys.spaceHeld = true;
                        this.keys.fire = true;
                        e.preventDefault();
                    }
                }
            }
        });

        // Eventos táctiles y clic para pantalla de inicio y cinemática (compatible con Safari)
        if (this.dom.cinematicIntroScreen) {
            const handleIntroAction = (e) => {
                e.preventDefault();
                window.soundEngine.init();
                if (this.state === 'CINEMATIC_INTRO') {
                    this.startCinematic();
                }
            };
            this.dom.cinematicIntroScreen.addEventListener('click', handleIntroAction);
            this.dom.cinematicIntroScreen.addEventListener('touchstart', handleIntroAction, { passive: false });
        }

        if (this.dom.cinematicOverlay) {
            const handleCinematicSkip = (e) => {
                e.preventDefault();
                if (this.state === 'CINEMATIC_PLAYING') {
                    this.skipCinematic();
                }
            };
            this.dom.cinematicOverlay.addEventListener('click', handleCinematicSkip);
            this.dom.cinematicOverlay.addEventListener('touchstart', handleCinematicSkip, { passive: false });
        }

        // ==========================================
        // SISTEMA DE APUNTADO Y DISPARO CON RATÓN (360°)
        // ==========================================
        const updateMousePosition = (e) => {
            if (!this.canvas) return;
            const rect = this.canvas.getBoundingClientRect();
            const scaleX = this.width / (rect.width || 1);
            const scaleY = this.height / (rect.height || 1);
            this.canvasMouseX = Math.max(0, Math.min(this.width, (e.clientX - rect.left) * scaleX));
            this.canvasMouseY = Math.max(0, Math.min(this.height, (e.clientY - rect.top) * scaleY));

            this.mouseWorld.x = this.canvasMouseX + this.camera.x;
            this.mouseWorld.y = this.canvasMouseY + this.camera.y;

            // Apuntado por ratón:
            if (!this.isCoopMode && this.player) {
                const cx = this.player.x + this.player.width / 2;
                const cy = this.player.y + this.player.height / 2;
                this.mouseAimAngle = Math.atan2(this.mouseWorld.y - cy, this.mouseWorld.x - cx);
                // Si el jugador no está apuntando activamente con la palanca derecha del mando, orientar al ratón
                const isRightStickAiming = window.gamepadManager && window.gamepadManager.isConnected && window.gamepadManager.state.rightStick.magnitude > 0.20;
                if (!isRightStickAiming) {
                    this.player.aimAngle = this.mouseAimAngle;
                }
            } else if (this.isCoopMode) {
                if (this.p1InputDevice === 'gamepad' && this.player2) {
                    // Si el Jugador 1 usa el mando de Xbox, ¡el Jugador 2 tiene el ratón completo de 360° como en singleplayer!
                    const p2cx = this.player2.x + this.player2.width / 2;
                    const p2cy = this.player2.y + this.player2.height / 2;
                    this.mouseAimAngle = Math.atan2(this.mouseWorld.y - p2cy, this.mouseWorld.x - p2cx);
                    this.player2.aimAngle = this.mouseAimAngle;
                } else if (this.player1) {
                    const p1cx = this.player1.x + this.player1.width / 2;
                    const p1cy = this.player1.y + this.player1.height / 2;
                    this.mouseAimAngle = Math.atan2(this.mouseWorld.y - p1cy, this.mouseWorld.x - p1cx);
                }
            }
        };

        window.addEventListener('mousemove', (e) => {
            updateMousePosition(e);
        });

        // Disparo con clic izquierdo del ratón (en 1P o para el Jugador 2 cuando P1 usa mando)
        this.canvas.addEventListener('mousedown', (e) => {
            if (e.button === 0) { // Clic izquierdo
                window.soundEngine.init();
                updateMousePosition(e);
                if (this.state === 'PLAYING') {
                    this.isMouseDown = true;
                    if (!this.isCoopMode) {
                        this.keys.fire = true;
                    } else {
                        // En 2 Jugadores, si P1 usa mando, el clic del ratón dispara para P2!
                        if (this.p1InputDevice === 'gamepad') {
                            this.p2Keys.fire = true;
                        } else {
                            this.p1Keys.fire = true;
                        }
                    }
                }
            }
        });

        window.addEventListener('mouseup', (e) => {
            if (e.button === 0) {
                this.isMouseDown = false;
                if (!this.keys.spaceHeld && !this.isCoopMode) {
                    this.keys.fire = false;
                }
                if (this.isCoopMode) {
                    if (this.p1InputDevice === 'gamepad') {
                        if (!this.p2Keys.space) this.p2Keys.fire = false;
                    } else {
                        this.p1Keys.fire = false;
                    }
                }
            }
        });

        // Evitar menú contextual en el canvas de juego
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

        // Procesador de archivos de mapa o cinemáticas arrastrados al juego
        const handleMapImageFile = (file) => {
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                const dataUrl = ev.target.result;
                if (this.background && this.background.setCustomMapImage) {
                    this.background.setCustomMapImage(dataUrl);
                }
                try {
                    localStorage.setItem('cosmic_rush_map_img', dataUrl);
                } catch (_) {}
                fetch('/api/save-map-image', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ base64Data: dataUrl, filename: file.name })
                }).then(() => console.log('Mapa 5760x3240 sincronizado en el servidor.')).catch(() => {});
            };
            reader.readAsDataURL(file);
        };

        // Procesador de archivos de cinemática para subida en lote o arrastre
        const processCinematicFiles = (files) => {
            if (!files || !files.length) return;
            const items = [];
            let pending = 0;

            Array.from(files).forEach(file => {
                // Si es un archivo de mapa (mapa.png / mapa.jfif / mapa.jpg)
                if (/^mapa[-_]?.*\.(jfif|jpg|jpeg|png|webp)$/i.test(file.name)) {
                    handleMapImageFile(file);
                    return;
                }

                const match = file.name.match(/(?:cinematica|cinematic)[-_]?(\d+)/i);
                if (match) {
                    const idx = parseInt(match[1], 10);
                    if (idx >= 1 && idx <= 10) {
                        pending++;
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                            const dataUrl = ev.target.result;
                            try { localStorage.setItem(`cosmic_rush_cinematic_${idx}`, dataUrl); } catch (_) {}
                            items.push({ index: idx, base64Data: dataUrl });
                            pending--;
                            if (pending === 0 && items.length > 0) {
                                fetch('/api/save-batch-cinematics', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ items })
                                }).then(() => {
                                    console.log(`${items.length} imágenes sincronizadas en images/`);
                                }).catch(err => console.warn('Error al guardar lote en servidor:', err));
                            }
                        };
                        reader.readAsDataURL(file);
                    }
                }
            });
        };

        window.addEventListener('dragover', (e) => e.preventDefault());
        window.addEventListener('drop', (e) => {
            e.preventDefault();
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
                processCinematicFiles(e.dataTransfer.files);
            }
        });

        const cinematicBatchInput = document.getElementById('cinematicBatchInput');
        if (cinematicBatchInput) {
            cinematicBatchInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files.length) {
                    processCinematicFiles(e.target.files);
                }
            });
        }

        window.addEventListener('keyup', (e) => {
            const target = e.target;
            const isEditingText = !!(
                (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) ||
                (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA' || document.activeElement.isContentEditable))
            );
            if (isEditingText) return;

            if (this.isCoopMode) {
                if (this.p1InputDevice === 'gamepad') {
                    // P1 en mando, P2 en teclado completo (WASD + Flechas)
                    if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.p2Keys.left = false;
                    if (e.code === 'KeyD' || e.code === 'ArrowRight') this.p2Keys.right = false;
                    if (e.code === 'KeyW' || e.code === 'ArrowUp') this.p2Keys.up = false;
                    if (e.code === 'KeyS' || e.code === 'ArrowDown') this.p2Keys.down = false;
                    if (e.code === 'Space' || e.code === 'KeyF') this.p2Keys.fire = false;
                } else {
                    // JUGADOR 1
                    if (e.code === 'KeyA') this.p1Keys.left = false;
                    if (e.code === 'KeyD') this.p1Keys.right = false;
                    if (e.code === 'KeyW') this.p1Keys.up = false;
                    if (e.code === 'KeyS') this.p1Keys.down = false;
                    if (e.code === 'KeyF') this.p1Keys.fire = false;

                    // JUGADOR 2
                    if (e.code === 'ArrowLeft') this.p2Keys.left = false;
                    if (e.code === 'ArrowRight') this.p2Keys.right = false;
                    if (e.code === 'ArrowUp') this.p2Keys.up = false;
                    if (e.code === 'ArrowDown') this.p2Keys.down = false;
                    if (e.code === 'Space') this.p2Keys.fire = false;
                }
            } else {
                if (e.code === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
                    this.keys.left = false;
                }
                if (e.code === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
                    this.keys.right = false;
                }
                if (e.code === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
                    this.keys.up = false;
                }
                if (e.code === 'ArrowDown' || e.key === 's' || e.key === 'S') {
                    this.keys.down = false;
                }
                if (e.code === 'Space' || e.code === 'KeyF') {
                    this.keys.spaceHeld = false;
                    if (!this.isMouseDown) {
                        this.keys.fire = false;
                    }
                }
            }
        });

        // Controles táctiles (para Safari en iPad/iPhone y pantallas táctiles)
        const btnLeft = document.getElementById('touchLeft');
        const btnRight = document.getElementById('touchRight');
        const btnFire = document.getElementById('touchFire');
        const btnAutoFire = document.getElementById('btnAutoFire');

        const bindTouch = (elem, onStart, onEnd) => {
            if (!elem) return;
            const startHandler = (e) => {
                e.preventDefault();
                window.soundEngine.init();
                onStart();
            };
            const endHandler = (e) => {
                e.preventDefault();
                onEnd();
            };
            elem.addEventListener('mousedown', startHandler);
            elem.addEventListener('mouseup', endHandler);
            elem.addEventListener('mouseleave', endHandler);
            elem.addEventListener('touchstart', startHandler, { passive: false });
            elem.addEventListener('touchend', endHandler, { passive: false });
        };

        bindTouch(btnLeft, () => this.keys.left = true, () => this.keys.left = false);
        bindTouch(btnRight, () => this.keys.right = true, () => this.keys.right = false);
        bindTouch(btnFire, () => this.keys.fire = true, () => this.keys.fire = false);

        if (btnAutoFire) {
            btnAutoFire.addEventListener('click', () => {
                this.autoFire = !this.autoFire;
                btnAutoFire.classList.toggle('active', this.autoFire);
            });
        }

        // ==========================================
        // BOTONES DEL MENÚ PRINCIPAL
        // ==========================================
        const menuButtons = [
            this.dom.btnMenuStory,
            this.dom.btnMenuEndless,
            this.dom.btnMenuRanking,
            this.dom.btnMenuCode,
            this.dom.btnMenuAspectToggle
        ].filter(Boolean);

        menuButtons.forEach(btn => {
            btn.addEventListener('mouseenter', () => {
                window.soundEngine.playMenuHover();
            });
        });

        // 1. Botón HISTORIA: Abre submenú de escuadrón (1P / 2P) en modo Historia
        if (this.dom.btnMenuStory) {
            this.dom.btnMenuStory.addEventListener('click', () => {
                if (window.soundEngine) window.soundEngine.playMenuClick();
                this.openSquadSelectModal('story');
            });
        }

        // 2. Botón INFINITO: Abre submenú de escuadrón (1P / 2P) en modo Infinito
        if (this.dom.btnMenuEndless) {
            this.dom.btnMenuEndless.addEventListener('click', () => {
                if (window.soundEngine) window.soundEngine.playMenuClick();
                this.openSquadSelectModal('endless');
            });
        }

        // ==========================================
        // SUBMENÚ DE SELECCIÓN DE ESCUADRÓN (1P / 2P)
        // ==========================================
        if (this.dom.btnToggleP1Ready) {
            this.dom.btnToggleP1Ready.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleP1Ready();
            });
        }
        if (this.dom.cardPlayer1) {
            this.dom.cardPlayer1.addEventListener('click', (e) => {
                if (e.target && (e.target.tagName === 'INPUT' || e.target.classList.contains('avatar-radio-btn') || e.target.closest('.avatar-radio-btn') || e.target.closest('#btnToggleP1Ready') || e.target.closest('.squad-device-selector-row') || e.target.closest('.device-toggle-btn'))) return;
                this.toggleP1Ready();
            });
        }

        if (this.dom.btnToggleP2Ready) {
            this.dom.btnToggleP2Ready.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleP2Ready();
            });
        }
        if (this.dom.cardPlayer2) {
            this.dom.cardPlayer2.addEventListener('click', (e) => {
                if (e.target && (e.target.tagName === 'INPUT' || e.target.classList.contains('avatar-radio-btn') || e.target.closest('.avatar-radio-btn') || e.target.closest('#btnToggleP2Ready') || e.target.closest('.squad-device-selector-row') || e.target.closest('.device-toggle-btn'))) return;
                this.toggleP2Ready();
            });
        }

        if (this.dom.btnLaunchSquadMission) {
            this.dom.btnLaunchSquadMission.addEventListener('click', () => {
                this.launchFromSquadSelect();
            });
        }

        if (this.dom.btnCancelSquadSelect) {
            this.dom.btnCancelSquadSelect.addEventListener('click', () => {
                this.closeSquadSelectModal();
            });
        }

        // Botón Cambiar Etapa desde la Preparación de Escuadrón
        if (this.dom.btnOpenStageSelectFromSquad) {
            this.dom.btnOpenStageSelectFromSquad.addEventListener('click', () => {
                this.openStageSelectModal();
            });
        }

        // Botón de Apertura de Tienda en el HUD
        if (this.dom.btnOpenShop) {
            this.dom.btnOpenShop.addEventListener('click', () => {
                this.openShop();
            });
        }

        // Botón de Cierre de Tienda
        if (this.dom.btnCloseShop) {
            this.dom.btnCloseShop.addEventListener('click', () => {
                this.closeShop();
            });
        }

        // Botones de Compra de Mejoras y selección interactiva
        ['damage', 'fireRate', 'speed', 'magnet', 'repair'].forEach((type, idx) => {
            const btn = document.getElementById(`btnBuy_${type}`);
            if (btn) {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.selectedShopIndex = idx;
                    this.buyUpgrade(type);
                });
            }
            const card = document.querySelector(`.shop-item-card[data-upgrade="${type}"]`);
            if (card) {
                card.addEventListener('click', () => {
                    this.selectedShopIndex = idx;
                    this.updateShopUI();
                });
            }
        });

        // Cierre de modales al pulsar en el fondo desenfocado
        if (this.dom.shopModal) {
            this.dom.shopModal.addEventListener('click', (e) => {
                if (e.target === this.dom.shopModal) {
                    this.closeShop();
                }
            });
        }

        if (this.dom.stageSelectModal) {
            this.dom.stageSelectModal.addEventListener('click', (e) => {
                if (e.target === this.dom.stageSelectModal) {
                    this.closeStageSelectModal(true);
                }
            });
        }

        // Botones del Selector de Etapas del Modo Historia
        if (this.dom.btnLaunchSelectedStage) {
            this.dom.btnLaunchSelectedStage.addEventListener('click', () => {
                this.startStage(this.selectedStageInModal);
            });
        }

        if (this.dom.btnBackFromStageSelect) {
            this.dom.btnBackFromStageSelect.addEventListener('click', () => {
                this.closeStageSelectModal(true);
            });
        }

        // Insignias del Jugador 1
        if (this.dom.squadP1Insignias) {
            const btns = this.dom.squadP1Insignias.querySelectorAll('.avatar-radio-btn');
            btns.forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    btns.forEach(b => b.classList.remove('selected'));
                    btn.classList.add('selected');
                    this.pilot.avatar = btn.getAttribute('data-avatar') || 'valkyrie';
                    if (window.soundEngine) window.soundEngine.playMenuClick();
                });
            });
        }

        // Insignias del Jugador 2
        if (this.dom.squadP2Insignias) {
            const btns = this.dom.squadP2Insignias.querySelectorAll('.avatar-radio-btn');
            btns.forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    btns.forEach(b => b.classList.remove('selected'));
                    btn.classList.add('selected');
                    this.pilot2.avatar = btn.getAttribute('data-avatar') || 'lotus';
                    if (window.soundEngine) window.soundEngine.playMenuClick();
                });
            });
        }

        // 3. Botón RANKING: Abre el Salón de la Fama
        if (this.dom.btnMenuRanking) {
            this.dom.btnMenuRanking.addEventListener('click', () => {
                window.soundEngine.playMenuClick();
                this.openLeaderboard();
            });
        }

        // 4. Botón CÓDIGO: Abre la terminal de comandos y easter eggs
        if (this.dom.btnMenuCode) {
            this.dom.btnMenuCode.addEventListener('click', () => {
                window.soundEngine.playMenuClick();
                this.openCodeTerminal();
            });
        }

        // 5. Botón Alternar Dimensiones del Profesor (600x650)
        const toggleAspectHandler = () => {
            window.soundEngine.playMenuClick();
            this.toggleAspectMode();
        };
        if (this.dom.btnToggleAspect) this.dom.btnToggleAspect.addEventListener('click', toggleAspectHandler);
        if (this.dom.btnMenuAspectToggle) this.dom.btnMenuAspectToggle.addEventListener('click', toggleAspectHandler);

        // Control del Selector de Avatares en Game Over
        if (this.dom.gameOverAvatarSelector) {
            const avatarBtns = this.dom.gameOverAvatarSelector.querySelectorAll('.avatar-radio-btn');
            avatarBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    avatarBtns.forEach(b => b.classList.remove('selected'));
                    btn.classList.add('selected');
                    const av = btn.getAttribute('data-avatar') || 'valkyrie';
                    this.pilot.avatar = av;
                    window.soundEngine.playMenuClick();
                });
            });
        }

        // Botón Guardar en Ranking Global en Game Over
        if (this.dom.btnSaveGlobalScore) {
            this.dom.btnSaveGlobalScore.addEventListener('click', () => {
                this.submitScoreFromGameOver();
            });
        }

        // Enviar con Enter desde los inputs de Game Over
        if (this.dom.inputGameOverPilotName) {
            this.dom.inputGameOverPilotName.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.submitScoreFromGameOver();
                }
            });
        }
        if (this.dom.inputGameOverPilotEmail) {
            this.dom.inputGameOverPilotEmail.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.submitScoreFromGameOver();
                }
            });
        }

        // Botón Ver Ranking desde Game Over
        if (this.dom.btnViewRankingFromGameOver) {
            this.dom.btnViewRankingFromGameOver.addEventListener('click', () => {
                this.openLeaderboard();
            });
        }

        // Filtros del Salón de la Fama (Todos, Historia, Infinito)
        const filterPills = document.querySelectorAll('.filter-pill');
        filterPills.forEach(pill => {
            pill.addEventListener('click', () => {
                filterPills.forEach(p => p.classList.remove('active'));
                pill.classList.add('active');
                this.leaderboardFilter = pill.getAttribute('data-filter') || 'all';
                window.soundEngine.playMenuClick();
                this.renderLeaderboardUI();
            });
        });

        // 0. Botón INICIAR SESIÓN / PERFIL DE PILOTO (Superior Derecho)
        if (this.dom.btnMenuLogin) {
            this.dom.btnMenuLogin.addEventListener('click', (e) => {
                e.stopPropagation();
                window.soundEngine.playMenuClick();
                this.openLoginModal();
            });
        }

        // Control del Selector de Avatares en Login / Perfil
        if (this.dom.loginAvatarSelector) {
            const avatarBtns = this.dom.loginAvatarSelector.querySelectorAll('.avatar-radio-btn');
            avatarBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    avatarBtns.forEach(b => b.classList.remove('selected'));
                    btn.classList.add('selected');
                    const av = btn.getAttribute('data-avatar') || 'valkyrie';
                    this.pilot.avatar = av;
                    window.soundEngine.playMenuHover();
                    this.updateLoginCardInfo();
                });
            });
        }

        // Modal Login: Guardar, Cerrar, Logout
        if (this.dom.btnSavePilotProfile) {
            this.dom.btnSavePilotProfile.addEventListener('click', () => {
                this.savePilotProfileFromModal();
            });
        }
        if (this.dom.btnLogoutPilot) {
            this.dom.btnLogoutPilot.addEventListener('click', () => {
                this.logoutPilot();
            });
        }
        if (this.dom.btnCloseLoginModal) {
            this.dom.btnCloseLoginModal.addEventListener('click', () => {
                this.closeLoginModal();
            });
        }
        if (this.dom.loginModal) {
            this.dom.loginModal.addEventListener('click', (e) => {
                if (e.target === this.dom.loginModal) {
                    this.closeLoginModal();
                }
            });
        }
        if (this.dom.inputLoginPilotName) {
            this.dom.inputLoginPilotName.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.savePilotProfileFromModal();
                }
            });
        }

        // Terminal de Códigos: Enviar, Cerrar y Atajos Rápidos
        if (this.dom.btnSubmitCode) {
            this.dom.btnSubmitCode.addEventListener('click', () => {
                this.submitSecretCode();
            });
        }
        if (this.dom.codeSecretInput) {
            this.dom.codeSecretInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.submitSecretCode();
                }
            });
        }
        if (this.dom.btnCloseCodeModal) {
            this.dom.btnCloseCodeModal.addEventListener('click', () => {
                this.closeCodeTerminal();
            });
        }
        if (this.dom.btnCloseCodeX) {
            this.dom.btnCloseCodeX.addEventListener('click', () => {
                this.closeCodeTerminal();
            });
        }
        if (this.dom.codeModal) {
            this.dom.codeModal.addEventListener('click', (e) => {
                if (e.target === this.dom.codeModal) {
                    this.closeCodeTerminal();
                }
            });
        }

        // Atajos de trucos en píldoras
        const cheatPills = document.querySelectorAll('.cheat-pill-btn');
        cheatPills.forEach(pill => {
            pill.addEventListener('click', () => {
                const code = pill.getAttribute('data-code');
                if (this.dom.codeSecretInput) this.dom.codeSecretInput.value = code;
                this.submitSecretCode();
            });
        });

        // Botones del mando virtual Konami
        const gamepadBtns = document.querySelectorAll('.gamepad-key-btn');
        gamepadBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.getAttribute('data-key');
                this.handleVirtualKonamiKey(key);
            });
        });

        // Salón de la Fama: Cerrar
        if (this.dom.btnCloseLeaderboard) {
            this.dom.btnCloseLeaderboard.addEventListener('click', () => {
                this.closeLeaderboard();
            });
        }
        if (this.dom.leaderboardModal) {
            this.dom.leaderboardModal.addEventListener('click', (e) => {
                if (e.target === this.dom.leaderboardModal) {
                    this.closeLeaderboard();
                }
            });
        }

        // Victoria: Siguiente oleada o Menú
        if (this.dom.btnNextWave) {
            this.dom.btnNextWave.addEventListener('click', () => {
                this.dom.victoryModal.classList.add('hidden');
                this.nextWave();
            });
        }
        if (this.dom.btnVictoryToStageSelect) {
            this.dom.btnVictoryToStageSelect.addEventListener('click', () => {
                this.dom.victoryModal.classList.add('hidden');
                this.goToLogin();
                this.openStageSelectModal();
            });
        }
        if (this.dom.btnVictoryToMenu) {
            this.dom.btnVictoryToMenu.addEventListener('click', () => {
                this.goToLogin();
            });
        }

        // Game Over: Reintentar y Menú
        if (this.dom.btnRestart) {
            this.dom.btnRestart.addEventListener('click', () => {
                if (this.gameMode === 'story') {
                    this.startStage(this.currentStage || 1);
                } else {
                    this.startMission();
                }
            });
        }
        if (this.dom.btnGameOverToStageSelect) {
            this.dom.btnGameOverToStageSelect.addEventListener('click', () => {
                if (window.soundEngine) window.soundEngine.playMenuClick();
                this.dom.gameOverModal.classList.add('hidden');
                this.goToLogin();
                this.openStageSelectModal();
            });
        }
        if (this.dom.btnBackToMenu) {
            this.dom.btnBackToMenu.addEventListener('click', () => {
                this.goToLogin();
            });
        }

        // Pausa: Reanudar, Volver al Menú Principal y Control Deslizante de Música
        if (this.dom.btnResume) {
            this.dom.btnResume.addEventListener('click', () => {
                this.togglePause();
            });
        }

        if (this.dom.btnPauseToMenu) {
            this.dom.btnPauseToMenu.addEventListener('click', () => {
                window.soundEngine.playMenuClick();
                this.dom.pauseOverlay.classList.add('hidden');
                this.goToLogin();
            });
        }

        if (this.dom.pauseMusicVolumeSlider) {
            this.dom.pauseMusicVolumeSlider.addEventListener('input', (e) => {
                const pct = parseInt(e.target.value, 10);
                const floatVal = pct / 100;
                window.soundEngine.setMusicVolume(floatVal);
                if (this.dom.pauseMusicVolumeValText) {
                    this.dom.pauseMusicVolumeValText.innerText = `${pct}%`;
                }
                if (this.dom.menuMusicVolumeSlider) {
                    this.dom.menuMusicVolumeSlider.value = pct;
                }
                updateVolumeIcons(floatVal, window.soundEngine.enabled);
            });
            this.dom.pauseMusicVolumeSlider.addEventListener('click', (e) => e.stopPropagation());
        }

        // Asistente para seleccionar/arrastrar Main_Menu.jfif si no está aún en el servidor
        const menuFileInput = document.getElementById('menuFileInput');
        const btnSelectMenuImage = document.getElementById('btnSelectMenuImage');
        const mainMenuStage = document.getElementById('mainMenuStage');

        if (btnSelectMenuImage && menuFileInput) {
            btnSelectMenuImage.addEventListener('click', () => {
                menuFileInput.click();
            });
        }

        const handleImageFile = (file) => {
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                const dataUrl = e.target.result;
                if (this.dom.mainMenuCover) {
                    this.dom.mainMenuCover.src = dataUrl;
                }
                if (this.dom.menuImageFallback) {
                    this.dom.menuImageFallback.classList.add('hidden');
                }
                try {
                    localStorage.setItem('cosmic_rush_menu_img', dataUrl);
                } catch (_) {}

                fetch('/api/save-menu-image', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ base64Data: dataUrl })
                }).catch(err => console.warn('Could not save image to server:', err));
            };
            reader.readAsDataURL(file);
        };

        if (menuFileInput) {
            menuFileInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files[0]) {
                    handleImageFile(e.target.files[0]);
                }
            });
        }

        if (mainMenuStage) {
            mainMenuStage.addEventListener('dragover', (e) => {
                e.preventDefault();
            });
            mainMenuStage.addEventListener('drop', (e) => {
                e.preventDefault();
                if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
                    handleImageFile(e.dataTransfer.files[0]);
                }
            });
        }

        // Cargar imagen de portada guardada
        const cachedImg = localStorage.getItem('cosmic_rush_menu_img');
        if (cachedImg && this.dom.mainMenuCover) {
            this.dom.mainMenuCover.src = cachedImg;
        }

        // Gestión del volumen y silenciador
        const btnMute = document.getElementById('btnMuteSound');

        const updateVolumeIcons = (vol, isEnabled) => {
            let icon = '🔊';
            if (!isEnabled || vol <= 0.01) {
                icon = '🔇';
            } else if (vol < 0.25) {
                icon = '🔈';
            } else if (vol < 0.65) {
                icon = '🔉';
            }

            if (this.dom.menuVolumeIcon) this.dom.menuVolumeIcon.innerText = icon;
            if (this.dom.btnMenuVolumeToggle) this.dom.btnMenuVolumeToggle.classList.toggle('muted', !isEnabled || vol <= 0.01);
            if (btnMute) {
                btnMute.innerHTML = isEnabled && vol > 0.01 ? '🔊' : '🔇';
                btnMute.classList.toggle('muted', !isEnabled || vol <= 0.01);
            }
            if (this.dom.btnQuickMuteToggle) {
                this.dom.btnQuickMuteToggle.innerText = isEnabled && vol > 0.01 ? 'SILENCIAR TODO' : 'ACTIVAR SONIDO';
            }
            if (this.dom.menuVolumeValText) {
                this.dom.menuVolumeValText.innerText = `${Math.round(vol * 100)}%`;
            }
            if (this.dom.pauseMusicVolumeValText) {
                this.dom.pauseMusicVolumeValText.innerText = `${Math.round(vol * 100)}%`;
            }
            if (this.dom.pauseMusicVolumeSlider && document.activeElement !== this.dom.pauseMusicVolumeSlider) {
                this.dom.pauseMusicVolumeSlider.value = Math.round(vol * 100);
            }
        };

        const curVol = (window.soundEngine && typeof window.soundEngine.getMusicVolume === 'function')
            ? window.soundEngine.getMusicVolume()
            : 0.65;
        if (this.dom.menuMusicVolumeSlider) {
            this.dom.menuMusicVolumeSlider.value = Math.round(curVol * 100);
        }
        if (this.dom.pauseMusicVolumeSlider) {
            this.dom.pauseMusicVolumeSlider.value = Math.round(curVol * 100);
        }
        if (this.dom.pauseMusicVolumeValText) {
            this.dom.pauseMusicVolumeValText.innerText = `${Math.round(curVol * 100)}%`;
        }
        updateVolumeIcons(curVol, window.soundEngine ? window.soundEngine.enabled : true);

        if (this.dom.btnMenuVolumeToggle) {
            this.dom.btnMenuVolumeToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this.dom.menuVolumePopover) {
                    this.dom.menuVolumePopover.classList.toggle('hidden');
                }
            });
        }

        if (this.dom.menuMusicVolumeSlider) {
            this.dom.menuMusicVolumeSlider.addEventListener('input', (e) => {
                const pct = parseInt(e.target.value, 10);
                const floatVal = pct / 100;
                window.soundEngine.setMusicVolume(floatVal);
                updateVolumeIcons(floatVal, window.soundEngine.enabled);
            });
            this.dom.menuMusicVolumeSlider.addEventListener('click', (e) => e.stopPropagation());
        }

        if (this.dom.btnQuickMuteToggle) {
            this.dom.btnQuickMuteToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                const unmuted = window.soundEngine.toggleMute();
                updateVolumeIcons(window.soundEngine.getMusicVolume(), unmuted);
            });
        }

        window.addEventListener('click', (e) => {
            if (this.dom.menuVolumePopover && !this.dom.menuVolumePopover.classList.contains('hidden')) {
                if (!e.target.closest('.menu-volume-widget')) {
                    this.dom.menuVolumePopover.classList.add('hidden');
                }
            }
        });

        if (btnMute) {
            btnMute.addEventListener('click', () => {
                const unmuted = window.soundEngine.toggleMute();
                updateVolumeIcons(window.soundEngine.getMusicVolume(), unmuted);
            });
        }

        // Selectores de Dispositivo de Entrada (Mando Xbox / Teclado)
        if (this.dom.btnDeviceP1Keyboard) {
            this.dom.btnDeviceP1Keyboard.addEventListener('click', () => this.setP1Device('keyboard'));
        }
        if (this.dom.btnDeviceP1Gamepad) {
            this.dom.btnDeviceP1Gamepad.addEventListener('click', () => this.setP1Device('gamepad'));
        }
        if (this.dom.btnDeviceP2Keyboard) {
            this.dom.btnDeviceP2Keyboard.addEventListener('click', () => this.setP2Device('keyboard'));
        }
        if (this.dom.btnDeviceP2Gamepad) {
            this.dom.btnDeviceP2Gamepad.addEventListener('click', () => this.setP2Device('gamepad'));
        }

        // Detección reactiva de conexión / desconexión de mandos de Xbox
        if (window.gamepadManager) {
            window.gamepadManager.onConnect(() => {
                if (this.dom.playerSelectModal && !this.dom.playerSelectModal.classList.contains('hidden')) {
                    this.updateSquadLobbyUI();
                }
            });
            window.gamepadManager.onDisconnect(() => {
                if (this.dom.playerSelectModal && !this.dom.playerSelectModal.classList.contains('hidden')) {
                    this.updateSquadLobbyUI();
                }
            });
        }
    }

    // ==========================================
    // SISTEMA DE CINEMÁTICA Y LORE DE PRÓLOGO
    // ==========================================
    startCinematic() {
        if (this.state !== 'CINEMATIC_INTRO') return;
        this.state = 'CINEMATIC_PLAYING';
        this.cinematic.skipped = false;
        this.cinematic.isFinishing = false;
        this.cinematic.currentSlide = 1;
        this.cinematic.activeLayer = 'A';

        window.soundEngine.init();
        window.soundEngine.startCinematicMusic();

        // Precargar todas las diapositivas para que el fundido sea perfecto
        this.preloadAllCinematicSlides();

        if (this.dom.cinematicOverlay) {
            this.dom.cinematicOverlay.classList.remove('hidden');
            this.dom.cinematicOverlay.classList.remove('fade-out');
            this.dom.cinematicOverlay.classList.remove('cinematic-fade-out');
        }

        if (this.dom.cinematicIntroScreen) {
            this.dom.cinematicIntroScreen.classList.add('fade-out');
            setTimeout(() => {
                if (this.dom.cinematicIntroScreen) {
                    this.dom.cinematicIntroScreen.classList.add('hidden');
                    this.dom.cinematicIntroScreen.classList.remove('fade-out');
                }
            }, 800);
        }

        this.displayCinematicSlide(1);
    }

    preloadAllCinematicSlides() {
        for (let i = 1; i <= 10; i++) {
            this.resolveSlideImage(i).then(src => {
                const img = new Image();
                img.src = src;
            }).catch(() => {});
        }
    }

    skipCinematic() {
        if (this.cinematic.skipped || this.cinematic.isFinishing) return;
        this.cinematic.skipped = true;
        this.finishCinematic();
    }

    finishCinematic() {
        if (this.cinematic.isFinishing) return;
        this.cinematic.isFinishing = true;

        if (this.cinematic.timer) {
            clearTimeout(this.cinematic.timer);
            this.cinematic.timer = null;
        }
        if (this.cinematic.transitionTimer) {
            clearTimeout(this.cinematic.transitionTimer);
            this.cinematic.transitionTimer = null;
        }

        // Desvanecimiento suave de la música etérea
        window.soundEngine.stopCinematicMusic();

        // Mostrar menú principal con fundido suave de entrada (2.0s)
        if (this.dom.mainMenuOverlay) {
            this.dom.mainMenuOverlay.classList.remove('hidden');
            this.dom.mainMenuOverlay.classList.remove('menu-fade-out');
            this.dom.mainMenuOverlay.classList.add('menu-fade-in');
        }

        // Iniciar la música del menú principal con fundido de entrada (Into the Gravity Well)
        window.soundEngine.startMainMenuMusic(2200);

        // Fundido a transparente del reproductor de cinemáticas (2.0s)
        if (this.dom.cinematicOverlay) {
            this.dom.cinematicOverlay.classList.add('fade-out');
        }

        // Al finalizar la transición visual (2.0s), consolidar estado a LOGIN
        setTimeout(() => {
            this.state = 'LOGIN';

            if (this.dom.cinematicIntroScreen) {
                this.dom.cinematicIntroScreen.classList.add('hidden');
                this.dom.cinematicIntroScreen.classList.remove('fade-out');
            }
            if (this.dom.cinematicOverlay) {
                this.dom.cinematicOverlay.classList.add('hidden');
                this.dom.cinematicOverlay.classList.remove('fade-out');
                this.dom.cinematicOverlay.classList.remove('cinematic-fade-out');
            }
            if (this.dom.mainMenuOverlay) {
                this.dom.mainMenuOverlay.classList.remove('menu-fade-in');
            }
            this.cinematic.isFinishing = false;
        }, 2000);
    }

    createLoreFallbackDataUri(index) {
        const loreTitles = [
            "AÑO 3042: EL DESPERTAR DEL VACÍO",
            "INVASIÓN EN LA FRONTERA DE ORIÓN",
            "LA CAÍDA DE LAS ESTACIONES NAVEGADOR",
            "EL IMPERIO DE LAS SOMBRAS DIGITALES",
            "ÚLTIMA LÍNEA DE DEFENSA: COSMIC RUSH",
            "EL MOTOR HIPERESPACIAL VALKIRIA",
            "ARMAS EXPERIMENTALES DE PLASMA",
            "BATALLA EN EL SECTOR DE ASTEROIDES",
            "LA FORTALEZA DEL JEFE SUPREMO",
            "EL DESTINO DE LA GALAXIA EN TUS MANOS"
        ];
        const loreSubtitle = loreTitles[index - 1] || `TRANSMISIÓN LORE SECTOR 0${index}`;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
          <defs>
            <radialGradient id="bg" cx="50%" cy="50%" r="75%">
              <stop offset="0%" stop-color="#140f2d"/>
              <stop offset="60%" stop-color="#070a18"/>
              <stop offset="100%" stop-color="#020308"/>
            </radialGradient>
            <linearGradient id="glow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#00f0ff"/>
              <stop offset="50%" stop-color="#b026ff"/>
              <stop offset="100%" stop-color="#ff0077"/>
            </linearGradient>
          </defs>
          <rect width="1280" height="720" fill="url(#bg)"/>
          <circle cx="200" cy="180" r="1.5" fill="#ffffff" opacity="0.8"/>
          <circle cx="850" cy="140" r="2" fill="#00f0ff" opacity="0.7"/>
          <circle cx="1100" cy="300" r="1.5" fill="#ffffff" opacity="0.6"/>
          <circle cx="450" cy="500" r="2" fill="#ff0077" opacity="0.8"/>
          <circle cx="720" cy="620" r="1.5" fill="#ffffff" opacity="0.5"/>
          <circle cx="980" cy="560" r="2" fill="#ffd700" opacity="0.7"/>
          <circle cx="320" cy="340" r="2.5" fill="#ffffff" opacity="0.9"/>
          <rect x="140" y="220" width="1000" height="280" rx="12" fill="rgba(10, 16, 36, 0.65)" stroke="rgba(0, 240, 255, 0.4)" stroke-width="2"/>
          <text x="640" y="310" font-family="'Press Start 2P', monospace, sans-serif" font-size="14" fill="#00f0ff" text-anchor="middle" letter-spacing="3">TRANSMISIÓN CÓSMICA // ARCHIVO 0${index}</text>
          <text x="640" y="380" font-family="'Press Start 2P', monospace, sans-serif" font-size="20" fill="url(#glow)" text-anchor="middle" letter-spacing="2">${loreSubtitle}</text>
          <text x="640" y="440" font-family="'Rajdhani', sans-serif" font-weight="600" font-size="18" fill="#94a3b8" text-anchor="middle" letter-spacing="4">SECUENCIA CINEMÁTICA DE PRÓLOGO - DIAPOSITIVA ${index} / 10</text>
        </svg>`;
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    resolveSlideImage(slideIndex) {
        if (this.cinematic.cache && this.cinematic.cache[slideIndex]) {
            return Promise.resolve(this.cinematic.cache[slideIndex]);
        }

        return new Promise((resolve) => {
            const localCacheKey = `cosmic_rush_cinematic_${slideIndex}`;
            try {
                const cached = localStorage.getItem(localCacheKey);
                if (cached) {
                    if (!this.cinematic.cache) this.cinematic.cache = {};
                    this.cinematic.cache[slideIndex] = cached;
                    return resolve(cached);
                }
            } catch (_) {}

            const candidates = [
                `images/Cinematica_${slideIndex}.jfif`,
                `Cinematica_${slideIndex}.jfif`,
                `images/cinematica_${slideIndex}.jfif`,
                `cinematica_${slideIndex}.jfif`,
                `images/Cinematica_${slideIndex}.jpg`,
                `Cinematica_${slideIndex}.jpg`,
                `images/Cinematica_${slideIndex}.png`,
                `Cinematica_${slideIndex}.png`,
                `images/Cinematica_${slideIndex}.webp`,
                `Cinematica_${slideIndex}.webp`
            ];

            let attemptIdx = 0;

            const tryNext = () => {
                if (attemptIdx >= candidates.length) {
                    const fallback = this.createLoreFallbackDataUri(slideIndex);
                    if (!this.cinematic.cache) this.cinematic.cache = {};
                    this.cinematic.cache[slideIndex] = fallback;
                    return resolve(fallback);
                }

                const path = candidates[attemptIdx++];
                const testImg = new Image();
                testImg.onload = () => {
                    if (!this.cinematic.cache) this.cinematic.cache = {};
                    this.cinematic.cache[slideIndex] = path;
                    resolve(path);
                };
                testImg.onerror = () => tryNext();
                testImg.src = path;
            };

            tryNext();
        });
    }

    async displayCinematicSlide(slideIndex) {
        if (this.state !== 'CINEMATIC_PLAYING' || this.cinematic.skipped || this.cinematic.isFinishing) return;

        const isLayerA = this.cinematic.activeLayer === 'A';
        const targetImg = isLayerA ? this.dom.cinematicSlideA : this.dom.cinematicSlideB;
        const otherImg = isLayerA ? this.dom.cinematicSlideB : this.dom.cinematicSlideA;

        if (!targetImg) return;

        const imgSrc = await this.resolveSlideImage(slideIndex);
        if (this.state !== 'CINEMATIC_PLAYING' || this.cinematic.skipped || this.cinematic.isFinishing) return;

        // Asignar fuente y asegurar decodificación completa antes de iniciar el fundido visual
        targetImg.src = imgSrc;
        try {
            if (targetImg.decode) {
                await targetImg.decode();
            } else {
                await new Promise((resolve) => {
                    if (targetImg.complete) return resolve();
                    targetImg.onload = () => resolve();
                    targetImg.onerror = () => resolve();
                });
            }
        } catch (_) {}

        if (this.state !== 'CINEMATIC_PLAYING' || this.cinematic.skipped || this.cinematic.isFinishing) return;

        // La capa entrante se posiciona por encima (z-index 6)
        targetImg.style.zIndex = '6';
        if (otherImg) {
            // La capa previa permanece 100% visible debajo (z-index 4) para evitar cualquier salto
            otherImg.style.zIndex = '4';
        }

        // Activamos la visibilidad (fundido CSS suave de 2.8s)
        requestAnimationFrame(() => {
            if (this.state !== 'CINEMATIC_PLAYING' || this.cinematic.skipped || this.cinematic.isFinishing) return;
            targetImg.classList.add('visible');
        });

        // Al finalizar el fundido (2.8s), la nueva capa queda de base y se oculta la anterior
        if (this.cinematic.transitionTimer) clearTimeout(this.cinematic.transitionTimer);
        this.cinematic.transitionTimer = setTimeout(() => {
            if (this.state === 'CINEMATIC_PLAYING' && !this.cinematic.isFinishing) {
                targetImg.style.zIndex = '4';
                if (otherImg) {
                    otherImg.classList.remove('visible');
                    otherImg.style.zIndex = '2';
                }
            }
        }, this.cinematic.fadeDuration || 2200);

        // Pre-cargar la siguiente diapositiva en segundo plano
        if (slideIndex < this.cinematic.totalSlides) {
            this.resolveSlideImage(slideIndex + 1);
        }

        // Programar el paso a la siguiente diapositiva tras el tiempo extendido (12s)
        if (this.cinematic.timer) clearTimeout(this.cinematic.timer);
        this.cinematic.timer = setTimeout(() => {
            if (this.state !== 'CINEMATIC_PLAYING' || this.cinematic.skipped || this.cinematic.isFinishing) return;

            if (slideIndex < this.cinematic.totalSlides) {
                this.cinematic.currentSlide = slideIndex + 1;
                this.cinematic.activeLayer = isLayerA ? 'B' : 'A';
                this.displayCinematicSlide(slideIndex + 1);
            } else {
                this.finishCinematic();
            }
        }, this.cinematic.slideDuration);
    }

    // ==========================================
    // MÉTODOS DEL SUBMENÚ DE ESCUADRÓN (1P / 2P)
    // ==========================================
    openSquadSelectModal(mode = 'story') {
        this.pendingGameMode = mode;
        this.gameMode = mode;
        this.p1Ready = true;
        this.p2Ready = false;

        const maxUnlocked = window.StorageManager.getUnlockedStage();
        if (!this.currentStage || this.currentStage > maxUnlocked) {
            this.currentStage = 1;
        }

        if (this.dom.squadModeBadge) {
            if (mode === 'endless') {
                this.dom.squadModeBadge.innerText = 'MODO: INFINITO ♾️';
                this.dom.squadModeBadge.style.color = '#ffd700';
                this.dom.squadModeBadge.style.borderColor = '#ffd700';
            } else {
                const stageCfg = (this.STAGES_CONFIG && this.STAGES_CONFIG[this.currentStage - 1]) || { name: 'CINTURÓN DE ASTEROIDES' };
                this.dom.squadModeBadge.innerText = `MODO: HISTORIA (ETAPA 0${this.currentStage} · ${stageCfg.name}) 🪐`;
                this.dom.squadModeBadge.style.color = '#00f0ff';
                this.dom.squadModeBadge.style.borderColor = '#00f0ff';
            }
        }

        if (this.dom.btnOpenStageSelectFromSquad) {
            if (mode === 'story') {
                this.dom.btnOpenStageSelectFromSquad.classList.remove('hidden');
                this.dom.btnOpenStageSelectFromSquad.innerText = `🗺️ CAMBIAR ETAPA (ACTUAL: 0${this.currentStage})`;
            } else {
                this.dom.btnOpenStageSelectFromSquad.classList.add('hidden');
            }
        }

        if (this.dom.canvasPreviewP2 && window.Player && window.Player.renderPinkPreviewToCanvas) {
            window.Player.renderPinkPreviewToCanvas(this.dom.canvasPreviewP2);
        }
        if (this.dom.squadP1Name && window.StorageManager) {
            const savedPilot = window.StorageManager.getActivePilot();
            if (savedPilot && savedPilot.name && savedPilot.name !== 'PILOTO-01') {
                this.dom.squadP1Name.value = savedPilot.name;
                this.pilot.name = savedPilot.name;
            }
        }
        this.updateSquadLobbyUI();
        if (this.dom.playerSelectModal) {
            this.dom.playerSelectModal.classList.remove('hidden');
        }
    }

    closeSquadSelectModal() {
        if (this.dom.playerSelectModal) {
            this.dom.playerSelectModal.classList.add('hidden');
        }
    }

    setP1Device(device) {
        this.p1InputDevice = device;
        if (device === 'gamepad' && this.p2InputDevice === 'gamepad') {
            this.p2InputDevice = 'keyboard';
        }
        if (window.soundEngine) window.soundEngine.playMenuClick();
        if (device === 'gamepad' && window.gamepadManager) {
            window.gamepadManager.pulseLight(120);
        }
        this.updateSquadLobbyUI();
    }

    setP2Device(device) {
        this.p2InputDevice = device;
        if (device === 'gamepad' && this.p1InputDevice === 'gamepad') {
            this.p1InputDevice = 'keyboard';
        }
        if (window.soundEngine) window.soundEngine.playMenuClick();
        if (device === 'gamepad' && window.gamepadManager) {
            window.gamepadManager.pulseLight(120);
        }
        this.updateSquadLobbyUI();
    }

    toggleP1Ready() {
        this.p1Ready = !this.p1Ready;
        if (window.soundEngine) window.soundEngine.playMenuClick();
        if (this.p1InputDevice === 'gamepad' && window.gamepadManager) {
            window.gamepadManager.pulseLight(90);
        }
        this.updateSquadLobbyUI();
    }

    toggleP2Ready() {
        this.p2Ready = !this.p2Ready;
        if (window.soundEngine) {
            if (this.p2Ready) window.soundEngine.playPowerup();
            else window.soundEngine.playMenuClick();
        }
        if (this.p2InputDevice === 'gamepad' && window.gamepadManager) {
            window.gamepadManager.pulseLight(90);
        }
        this.updateSquadLobbyUI();
    }

    updateSquadLobbyUI() {
        const isGamepadConnected = window.gamepadManager && window.gamepadManager.isConnected;

        // Estado del Banner de Mando de Xbox
        if (this.dom.gamepadStatusBanner && this.dom.gamepadStatusText) {
            if (isGamepadConnected) {
                this.dom.gamepadStatusBanner.className = 'gamepad-status-bar connected';
                const gpName = window.gamepadManager.gamepadId ? window.gamepadManager.gamepadId.substring(0, 26) : 'MANDO XBOX';
                this.dom.gamepadStatusText.innerText = `🎮 MANDO VINCULADO (${gpName.toUpperCase()}) · [A]: LISTO · [START]: INICIAR MISIÓN`;
            } else {
                this.dom.gamepadStatusBanner.className = 'gamepad-status-bar disconnected';
                this.dom.gamepadStatusText.innerText = '🎮 CONECTA TU MANDO XBOX POR BLUETOOTH O USB · PULSA CUALQUIER BOTÓN PARA DETECTAR';
            }
        }

        // 1. Selector de Dispositivo - Jugador 1
        if (this.dom.btnDeviceP1Keyboard && this.dom.btnDeviceP1Gamepad) {
            this.dom.btnDeviceP1Keyboard.classList.toggle('active', this.p1InputDevice === 'keyboard');
            this.dom.btnDeviceP1Gamepad.classList.toggle('active', this.p1InputDevice === 'gamepad');
            this.dom.btnDeviceP1Gamepad.classList.toggle('xbox-active', this.p1InputDevice === 'gamepad');
        }
        if (this.dom.p1ControlsKeyboard && this.dom.p1ControlsGamepad) {
            this.dom.p1ControlsKeyboard.classList.toggle('hidden', this.p1InputDevice === 'gamepad');
            this.dom.p1ControlsGamepad.classList.toggle('hidden', this.p1InputDevice !== 'gamepad');
        }

        // 2. Selector de Dispositivo - Jugador 2
        if (this.dom.btnDeviceP2Keyboard && this.dom.btnDeviceP2Gamepad) {
            this.dom.btnDeviceP2Keyboard.classList.toggle('active', this.p2InputDevice === 'keyboard');
            this.dom.btnDeviceP2Gamepad.classList.toggle('active', this.p2InputDevice === 'gamepad');
            this.dom.btnDeviceP2Gamepad.classList.toggle('p2-xbox-active', this.p2InputDevice === 'gamepad');
        }
        if (this.dom.p2ControlsKeyboard && this.dom.p2ControlsGamepad) {
            this.dom.p2ControlsKeyboard.classList.toggle('hidden', this.p2InputDevice === 'gamepad');
            this.dom.p2ControlsGamepad.classList.toggle('hidden', this.p2InputDevice !== 'gamepad');
        }

        // Adaptar etiquetas de controles según quién use el Mando de Xbox:
        // Si el Jugador 1 usa el Mando de Xbox, el Jugador 2 toma automáticamente el Teclado y Ratón completos como en Singleplayer!
        if (this.p1InputDevice === 'gamepad') {
            if (this.dom.p2MoveLabel) this.dom.p2MoveLabel.innerText = 'WASD / FLECHAS DIRECCIONALES';
            if (this.dom.p2KeyUp) this.dom.p2KeyUp.innerText = 'W / ▲';
            if (this.dom.p2KeyLeft) this.dom.p2KeyLeft.innerText = 'A / ◀';
            if (this.dom.p2KeyDown) this.dom.p2KeyDown.innerText = 'S / ▼';
            if (this.dom.p2KeyRight) this.dom.p2KeyRight.innerText = 'D / ▶';
            if (this.dom.p2FireKey) this.dom.p2FireKey.innerText = 'CLIC RATÓN / ESPACIO';
            if (this.dom.p2FeatureBadge) {
                this.dom.p2FeatureBadge.innerHTML = '<span class="badge-icon">🖱️</span> RATÓN 360° COMPLETO (MODO SINGLEPLAYER)';
            }
            if (this.dom.btnTextP1Ready) {
                this.dom.btnTextP1Ready.innerText = this.p1Ready ? '✓ LISTO [A / F]' : '+ PONERSE LISTO [A / F]';
            }
            if (this.dom.btnTextP2Ready) {
                this.dom.btnTextP2Ready.innerText = this.p2Ready ? '✓ LISTO [ESPACIO / CLIC]' : '+ UNIRSE [ESPACIO / CLIC]';
            }
        } else {
            if (this.dom.p2MoveLabel) this.dom.p2MoveLabel.innerText = 'FLECHAS DIRECCIONALES';
            if (this.dom.p2KeyUp) this.dom.p2KeyUp.innerText = '▲';
            if (this.dom.p2KeyLeft) this.dom.p2KeyLeft.innerText = '◀';
            if (this.dom.p2KeyDown) this.dom.p2KeyDown.innerText = '▼';
            if (this.dom.p2KeyRight) this.dom.p2KeyRight.innerText = '▶';
            if (this.dom.p2FireKey) this.dom.p2FireKey.innerText = 'ESPACIO';
            if (this.dom.p2FeatureBadge) {
                this.dom.p2FeatureBadge.innerHTML = '<span class="badge-icon">🎯</span> AUTO-APUNTADO ACTIVO';
            }
            if (this.dom.btnTextP1Ready) {
                this.dom.btnTextP1Ready.innerText = this.p1Ready ? '✓ LISTO [F]' : '+ PONERSE LISTO [F]';
            }
            if (this.dom.btnTextP2Ready) {
                this.dom.btnTextP2Ready.innerText = this.p2Ready ? '✓ LISTO [ESPACIO]' : '+ UNIRSE [ESPACIO]';
            }
        }

        // Tarjeta P1
        if (this.dom.cardPlayer1) {
            this.dom.cardPlayer1.classList.toggle('ready', this.p1Ready);
            this.dom.cardPlayer1.classList.toggle('waiting', !this.p1Ready);
        }
        if (this.dom.statusBadgeP1) {
            this.dom.statusBadgeP1.className = `status-indicator ${this.p1Ready ? 'ready' : 'waiting'}`;
            this.dom.statusBadgeP1.innerText = this.p1Ready ? '¡LISTO!' : 'ESPERANDO';
        }
        if (this.dom.btnToggleP1Ready) {
            this.dom.btnToggleP1Ready.classList.toggle('ready', this.p1Ready);
        }

        // Tarjeta P2
        if (this.dom.cardPlayer2) {
            this.dom.cardPlayer2.classList.toggle('ready', this.p2Ready);
            this.dom.cardPlayer2.classList.toggle('waiting', !this.p2Ready);
        }
        if (this.dom.statusBadgeP2) {
            this.dom.statusBadgeP2.className = `status-indicator ${this.p2Ready ? 'ready' : 'waiting'}`;
            this.dom.statusBadgeP2.innerText = this.p2Ready ? '¡LISTO!' : 'ESPERANDO';
        }
        if (this.dom.btnToggleP2Ready) {
            this.dom.btnToggleP2Ready.classList.toggle('ready', this.p2Ready);
        }

        // Botón de Lanzamiento de Misión
        if (this.dom.btnLaunchSquadMission) {
            const isStory = (this.pendingGameMode === 'story' || this.gameMode === 'story');
            if (this.p1Ready && this.p2Ready) {
                this.dom.btnLaunchSquadMission.disabled = false;
                this.dom.btnLaunchSquadMission.innerText = isStory ? '🗺️ SELECCIONAR ETAPA (2P) [START]' : '⚡ DESPLEGAR ESCUADRÓN (2P) [START]';
                this.dom.btnLaunchSquadMission.classList.add('coop-active');
            } else if (this.p1Ready) {
                this.dom.btnLaunchSquadMission.disabled = false;
                this.dom.btnLaunchSquadMission.innerText = isStory ? '🗺️ SELECCIONAR ETAPA (1P) [START]' : '🚀 INICIAR MISIÓN (1 JUGADOR) [START]';
                this.dom.btnLaunchSquadMission.classList.remove('coop-active');
            } else if (this.p2Ready) {
                this.dom.btnLaunchSquadMission.disabled = false;
                this.dom.btnLaunchSquadMission.innerText = isStory ? '🗺️ SELECCIONAR ETAPA (P2) [START]' : '🚀 INICIAR MISIÓN (JUGADOR 2) [START]';
                this.dom.btnLaunchSquadMission.classList.remove('coop-active');
            } else {
                this.dom.btnLaunchSquadMission.disabled = true;
                this.dom.btnLaunchSquadMission.innerText = '⚠️ SELECCIONA 1 O 2 PILOTOS';
                this.dom.btnLaunchSquadMission.classList.remove('coop-active');
            }
        }
    }

    launchFromSquadSelect() {
        if (!this.p1Ready && !this.p2Ready) return;
        
        // Sincronizar nombres
        if (this.dom.squadP1Name && this.dom.squadP1Name.value.trim()) {
            this.pilot.name = this.dom.squadP1Name.value.trim().toUpperCase();
            if (window.StorageManager) {
                window.StorageManager.saveActivePilot(this.pilot);
            }
        }
        if (this.dom.squadP2Name && this.dom.squadP2Name.value.trim()) {
            this.pilot2.name = this.dom.squadP2Name.value.trim().toUpperCase();
        }

        this.isCoopMode = (this.p1Ready && this.p2Ready);
        this.activeSinglePlayer = this.p1Ready ? 1 : 2;
        this.gameMode = this.pendingGameMode || this.gameMode || 'story';

        this.closeSquadSelectModal();
        if (window.soundEngine) {
            window.soundEngine.playMenuClick();
        }

        // En Modo Historia: Desplegar el selector de etapas obligatorio como submenú overlay
        if (this.gameMode === 'story') {
            this.openStageSelectModal();
            return;
        }

        // En Modo Infinito: Iniciar directamente la partida
        if (window.soundEngine) {
            window.soundEngine.stopMainMenuMusic(1400);
        }
        if (window.particleSystem) {
            window.particleSystem.triggerVibrate(8, 0.45, [70, 40, 70]);
        }

        if (this.dom.mainMenuOverlay) {
            this.dom.mainMenuOverlay.classList.add('menu-fade-out');
        }

        setTimeout(() => {
            this.startMission();
        }, 450);
    }

    // ========================================================
    // SELECTOR DE ETAPAS DEL MODO HISTORIA (7 ETAPAS Y 7 JEFES ÚNICOS)
    // ========================================================
    openStageSelectModal() {
        if (!this.dom.stageSelectModal) return;
        const maxUnlocked = window.StorageManager.getUnlockedStage();
        if (!this.selectedStageInModal || this.selectedStageInModal > maxUnlocked) {
            this.selectedStageInModal = Math.min(this.currentStage || 1, maxUnlocked);
        }
        this.renderStageSelectGrid();
        this.dom.stageSelectModal.classList.remove('hidden');
    }

    closeStageSelectModal(returnToSquad = false) {
        if (this.dom.stageSelectModal) {
            this.dom.stageSelectModal.classList.add('hidden');
        }
        if (this.selectedStageInModal) {
            this.currentStage = this.selectedStageInModal;
        }
        if (returnToSquad) {
            this.openSquadSelectModal(this.pendingGameMode || 'story');
        }
    }

    renderStageSelectGrid() {
        if (!this.dom.stageCardsGrid) return;
        const maxUnlocked = window.StorageManager.getUnlockedStage();
        if (this.dom.stageProgressLabel) {
            const clearedCount = Math.max(0, maxUnlocked - 1);
            this.dom.stageProgressLabel.innerText = `PROGRESO: ${clearedCount} / 7 SECTORES SUPERADOS`;
        }

        this.dom.stageCardsGrid.innerHTML = '';
        this.STAGES_CONFIG.forEach(stage => {
            const isUnlocked = stage.id <= maxUnlocked;
            const isCleared = stage.id < maxUnlocked;
            const isSelected = stage.id === this.selectedStageInModal;

            const card = document.createElement('div');
            card.className = `stage-card ${isUnlocked ? 'unlocked' : 'locked'} ${isSelected ? 'selected' : ''}`;
            card.setAttribute('data-stage', stage.id);

            let statusHtml = '';
            if (isCleared) {
                statusHtml = '<span class="stage-status-badge cleared">COMPLETADA ⭐</span>';
            } else if (isUnlocked) {
                statusHtml = '<span class="stage-status-badge available">DISPONIBLE</span>';
            } else {
                statusHtml = '<span class="stage-status-badge locked">BLOQUEADO 🔒</span>';
            }

            card.innerHTML = `
                <div class="stage-card-top">
                    <span class="stage-number-badge">ETAPA 0${stage.id}</span>
                    ${statusHtml}
                </div>
                <h3 class="stage-sector-title">${stage.name}</h3>
                <div class="stage-boss-row">
                    <span class="stage-boss-icon">${stage.bossIcon}</span>
                    <div class="stage-boss-details">
                        <span class="stage-boss-tag">JEFE ÚNICO DE SECTOR</span>
                        <span class="stage-boss-name">${stage.bossName}</span>
                    </div>
                </div>
                <div class="stage-waves-info">⚡ 3 OLEADAS ESCALADAS</div>
            `;

            if (isUnlocked) {
                card.addEventListener('click', () => {
                    this.selectedStageInModal = stage.id;
                    this.renderStageSelectGrid();
                    if (window.soundEngine) window.soundEngine.playMenuClick();
                });
                card.addEventListener('dblclick', () => {
                    this.selectedStageInModal = stage.id;
                    this.startStage(stage.id);
                });
            }

            this.dom.stageCardsGrid.appendChild(card);
        });

        // Actualizar botón de lanzamiento
        if (this.dom.btnLaunchSelectedStage) {
            const currentSelected = this.STAGES_CONFIG.find(s => s.id === this.selectedStageInModal) || this.STAGES_CONFIG[0];
            const canLaunch = this.selectedStageInModal <= maxUnlocked;
            this.dom.btnLaunchSelectedStage.disabled = !canLaunch;
            if (canLaunch) {
                this.dom.btnLaunchSelectedStage.innerText = `⚡ DESPLEGAR EN ETAPA ${this.selectedStageInModal}: ${currentSelected.name} [A / ENTER]`;
            } else {
                this.dom.btnLaunchSelectedStage.innerText = `🔒 SUPERA LA ETAPA ${this.selectedStageInModal - 1} PARA DESBLOQUEAR`;
            }
        }
    }

    startStage(stageNumber) {
        this.gameMode = 'story';
        this.pendingGameMode = 'story';
        this.currentStage = Math.max(1, Math.min(7, parseInt(stageNumber, 10) || 1));
        this.selectedStageInModal = this.currentStage;
        this.stageWave = 1;
        this.wave = this.currentStage;
        this.coins = 0;
        this.coinsList = [];
        this.shopUpgrades = {
            damage: 0,
            fireRate: 0,
            speed: 0,
            magnet: 0,
            repair: 0
        };

        this.closeStageSelectModal(false);
        this.closeSquadSelectModal();

        if (window.soundEngine) {
            window.soundEngine.playMenuClick();
            window.soundEngine.stopMainMenuMusic(1400);
        }
        if (window.particleSystem) {
            window.particleSystem.triggerVibrate(8, 0.45, [70, 40, 70]);
        }

        if (this.dom.mainMenuOverlay) {
            this.dom.mainMenuOverlay.classList.add('menu-fade-out');
        }

        setTimeout(() => {
            this.startMission();
        }, 400);
    }

    // ========================================================
    // CONSOLA TÁCTICA DE MEJORAS Y TIENDA DE SUMINISTROS (IN-GAME)
    // ========================================================
    applyUpgradesToPlayers() {
        const dmgMult = 1.0 + (this.shopUpgrades.damage || 0) * 0.35;
        const fireInterval = Math.max(0.06, 0.16 * Math.pow(0.85, (this.shopUpgrades.fireRate || 0)));
        const playerSpeed = 6.5 * (1.0 + (this.shopUpgrades.speed || 0) * 0.18);
        const magnetDist = 130 + (this.shopUpgrades.magnet || 0) * 90;

        const pilots = [this.player, this.player1, this.player2];
        pilots.forEach(p => {
            if (p) {
                p.damageMultiplier = dmgMult;
                p.baseShotInterval = fireInterval;
                p.speed = playerSpeed;
                p.magnetRadius = magnetDist;
            }
        });
    }

    openShop() {
        if (this.state !== 'PLAYING') return;
        this.state = 'PAUSED';
        this.isShopOpen = true;
        if (this.dom.shopModal) {
            this.dom.shopModal.classList.remove('hidden');
        }
        this.updateShopUI();
        if (window.soundEngine) {
            window.soundEngine.playMenuClick();
        }
    }

    closeShop() {
        if (this.dom.shopModal) {
            this.dom.shopModal.classList.add('hidden');
        }
        this.isShopOpen = false;
        if (this.state === 'PAUSED' && (!this.dom.pauseOverlay || this.dom.pauseOverlay.classList.contains('hidden')) && !this.isPerkDrafting) {
            this.state = 'PLAYING';
        }
        if (window.soundEngine) {
            window.soundEngine.playMenuClick();
        }
    }

    updateShopUI() {
        if (!this.dom.shopModal) return;
        if (this.dom.shopCoinsDisplay) {
            this.dom.shopCoinsDisplay.innerText = String(this.coins);
        }
        if (this.dom.hudCoinsValue) {
            this.dom.hudCoinsValue.innerText = String(this.coins);
        }

        if (this.dom.shopSubtitleText) {
            if (this.gameMode === 'endless') {
                this.dom.shopSubtitleText.innerText = '♾️ MODO INFINITO: ¡Conserva tus monedas y mejoras acumuladas a lo largo de todas las oleadas!';
                this.dom.shopSubtitleText.style.color = '#ffd700';
            } else {
                this.dom.shopSubtitleText.innerText = '⚡ MODO HISTORIA: Las mejoras adquiridas potencian a ambos pilotos durante la etapa actual (reinicio por etapa)';
                this.dom.shopSubtitleText.style.color = 'rgba(255, 255, 255, 0.7)';
            }
        }

        const config = {
            damage: { max: 5, costs: [60, 130, 240, 380, 560] },
            fireRate: { max: 5, costs: [50, 110, 200, 320, 480] },
            speed: { max: 5, costs: [40, 90, 160, 260, 390] },
            magnet: { max: 3, costs: [50, 110, 190] },
            repair: { cost: 80 }
        };

        // Resaltar tarjeta enfocada para navegación con teclado y mando
        this.shopItemTypes.forEach((type, idx) => {
            const cardElem = document.querySelector(`.shop-item-card[data-upgrade="${type}"]`);
            if (cardElem) {
                cardElem.classList.toggle('focused', idx === this.selectedShopIndex);
            }
        });

        ['damage', 'fireRate', 'speed', 'magnet'].forEach(type => {
            const item = config[type];
            const lvl = this.shopUpgrades[type] || 0;
            const lvlElem = document.getElementById(`shopLevel_${type}`);
            const meterElem = document.getElementById(`shopMeter_${type}`);
            const btnElem = document.getElementById(`btnBuy_${type}`);

            if (lvlElem) {
                lvlElem.innerText = (lvl >= item.max) ? 'NIVEL MÁXIMO ★' : `NIVEL ${lvl} / ${item.max}`;
            }
            if (meterElem) {
                meterElem.style.width = `${(lvl / item.max) * 100}%`;
            }
            if (btnElem) {
                if (lvl >= item.max) {
                    btnElem.disabled = true;
                    btnElem.innerText = 'MEJORADO AL MÁX';
                } else {
                    const cost = item.costs[lvl];
                    btnElem.disabled = (this.coins < cost);
                    btnElem.innerText = `COMPRAR [ 🪙 ${cost} ]`;
                }
            }
        });

        const repairBtn = document.getElementById('btnBuy_repair');
        if (repairBtn) {
            repairBtn.disabled = (this.coins < 80);
            repairBtn.innerText = `COMPRAR [ 🪙 80 ]`;
        }
    }

    buyUpgrade(type) {
        const config = {
            damage: { max: 5, costs: [60, 130, 240, 380, 560] },
            fireRate: { max: 5, costs: [50, 110, 200, 320, 480] },
            speed: { max: 5, costs: [40, 90, 160, 260, 390] },
            magnet: { max: 3, costs: [50, 110, 190] },
            repair: { cost: 80 }
        };

        if (type === 'repair') {
            if (this.coins < 80) return;
            this.coins -= 80;
            const pilots = [this.player, this.player1, this.player2].filter(Boolean);
            pilots.forEach(p => {
                if (p.lives < p.maxLives) {
                    p.lives = Math.min(p.maxLives, p.lives + 1);
                }
                p.hasShield = true;
                p.shieldTimer = Math.max(p.shieldTimer, 16.0);
            });
            if (window.soundEngine && window.soundEngine.playBuyUpgrade) {
                window.soundEngine.playBuyUpgrade();
            }
            if (window.particleSystem) {
                window.particleSystem.triggerVibrate(6, 0.4, [60, 40, 60]);
            }
            this.updateHUD();
            this.updateShopUI();
            return;
        }

        const item = config[type];
        if (!item) return;
        const currentLvl = this.shopUpgrades[type] || 0;
        if (currentLvl >= item.max) return;
        const cost = item.costs[currentLvl];
        if (this.coins < cost) return;

        this.coins -= cost;
        this.shopUpgrades[type] = currentLvl + 1;
        this.applyUpgradesToPlayers();

        if (window.soundEngine && window.soundEngine.playBuyUpgrade) {
            window.soundEngine.playBuyUpgrade();
        }
        if (window.particleSystem) {
            window.particleSystem.triggerVibrate(6, 0.4, [60, 40, 60]);
        }
        this.updateHUD();
        this.updateShopUI();
    }

    spawnCoins(x, y, count = 1, valuePerCoin = 10) {
        if (!window.SpaceCoin) return;
        // Optimización de rendimiento: se suelta UNA SOLA moneda con el valor acumulado total
        const totalCount = Math.max(1, Math.round(count));
        const totalValue = totalCount * (valuePerCoin || 10);
        const angle = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 2.2;
        const vx = Math.cos(angle) * spd;
        const vy = Math.sin(angle) * spd;
        this.coinsList.push(new window.SpaceCoin(x, y, totalValue, vx, vy));
    }

    // ========================================================
    // SISTEMA DE PERK DRAFTING (MODO INFINITO · CADA 5 OLEADAS)
    // ========================================================
    getAvailablePerks() {
        if (this.draftedPerks.length >= 3) return [];
        return this.ENDLESS_PERKS_POOL.filter(p => !this.draftedPerks.includes(p.id));
    }

    hasPerk(id) {
        return this.draftedPerks.includes(id);
    }

    openPerkDraftModal() {
        const pool = this.getAvailablePerks();
        if (pool.length === 0 || this.draftedPerks.length >= 3) {
            // No quedan perks por elegir o se alcanzó el límite máximo de 3 perks
            if (this.isInitialDraft) {
                this.isInitialDraft = false;
                this.state = 'PLAYING';
                this.setupWave(1);
            } else {
                this.nextWave();
            }
            return;
        }

        this.state = 'PAUSED';
        this.isPerkDrafting = true;
        this.selectedCardIndex = 0;

        // Mezclar y elegir hasta 3 perks aleatorios
        const shuffled = [...pool].sort(() => 0.5 - Math.random());
        this.currentDraftChoices = shuffled.slice(0, Math.min(3, shuffled.length));

        if (this.dom.perkDraftTitle) {
            if (this.isInitialDraft) {
                this.dom.perkDraftTitle.innerText = '¡REFUERZO INICIAL · MODO INFINITO!';
            } else {
                this.dom.perkDraftTitle.innerText = `¡REFUERZO DE COMBATE · OLEADA ${this.wave}!`;
            }
        }
        if (this.dom.perkDraftSubtitle) {
            const currentSlot = this.draftedPerks.length + 1;
            if (this.isInitialDraft) {
                this.dom.perkDraftSubtitle.innerText = 'Elige tu 1er Perk táctico especial (1 de 3 equipables) antes de iniciar el combate';
            } else {
                this.dom.perkDraftSubtitle.innerText = `Elige tu ${currentSlot}º Perk táctico especial (${currentSlot} de 3 equipables permitidos)`;
            }
        }

        this.renderPerkDraftCards();

        if (this.dom.perkDraftModal) {
            this.dom.perkDraftModal.classList.remove('hidden');
        }

        if (window.soundEngine && window.soundEngine.playPerkDraft) {
            window.soundEngine.playPerkDraft();
        }
        if (window.canvasShake) {
            window.canvasShake.addTrauma(0.35);
        }
    }

    renderPerkDraftCards() {
        if (!this.dom.perkCardsContainer) return;
        this.dom.perkCardsContainer.innerHTML = '';

        this.currentDraftChoices.forEach((perk, index) => {
            const card = document.createElement('div');
            card.className = `perk-card ${index === this.selectedCardIndex ? 'gamepad-focused' : ''}`;
            card.setAttribute('data-index', String(index));
            card.setAttribute('data-perk-id', perk.id);

            card.innerHTML = `
                <span class="perk-card-rarity" style="color: ${perk.color}; border-color: ${perk.color}; background: rgba(0, 0, 0, 0.4);">${perk.rarity}</span>
                <div class="perk-card-icon">${perk.icon}</div>
                <h3 class="perk-card-name" style="color: ${perk.color};">${perk.name}</h3>
                <p class="perk-card-desc">${perk.desc}</p>
                <button class="btn-arcade gold perk-select-btn" type="button">
                    EQUIPAR PERK [ENTER / A]
                </button>
            `;

            card.addEventListener('mouseenter', () => {
                this.selectedCardIndex = index;
                this.updatePerkCardsFocus();
                if (window.soundEngine && window.soundEngine.playMenuHover) window.soundEngine.playMenuHover();
            });

            card.addEventListener('click', () => {
                this.selectPerk(perk.id);
            });

            this.dom.perkCardsContainer.appendChild(card);
        });
    }

    updatePerkCardsFocus() {
        if (!this.dom.perkCardsContainer) return;
        const cards = this.dom.perkCardsContainer.querySelectorAll('.perk-card');
        cards.forEach((c, idx) => {
            c.classList.toggle('gamepad-focused', idx === this.selectedCardIndex);
        });
    }

    navigatePerkCard(direction) {
        if (!this.currentDraftChoices || this.currentDraftChoices.length === 0) return;
        this.selectedCardIndex = Math.max(0, Math.min(this.currentDraftChoices.length - 1, this.selectedCardIndex + direction));
        this.updatePerkCardsFocus();
        if (window.soundEngine && window.soundEngine.playMenuHover) {
            window.soundEngine.playMenuHover();
        }
    }

    selectPerk(perkId) {
        if (this.draftedPerks.length >= 3) return; // Máximo 3 perks estrictamente
        const perk = this.ENDLESS_PERKS_POOL.find(p => p.id === perkId);
        if (!perk) return;

        this.draftedPerks.push(perkId);
        this.applyPerksToPlayers();

        if (this.dom.perkDraftModal) {
            this.dom.perkDraftModal.classList.add('hidden');
        }
        this.isPerkDrafting = false;

        if (window.soundEngine && window.soundEngine.playPerkSelected) {
            window.soundEngine.playPerkSelected();
        }
        if (window.particleSystem) {
            window.particleSystem.triggerVibrate(14, 0.65, [100, 50, 150]);
            window.particleSystem.createExplosion(this.width / 2, this.height / 2, 45, [perk.color, '#ffffff', '#ffd700']);
            window.particleSystem.addFloatingText(this.width / 2, this.height / 2 - 40, `¡PERK EQUIPADO (${this.draftedPerks.length}/3): ${perk.name}!`, perk.color, 24);
        }

        this.updateHUDPerks();

        const wasInitial = this.isInitialDraft;
        this.isInitialDraft = false;

        // Reanudar combate: en inicio monta oleada 1; entre oleadas avanza con nextWave
        setTimeout(() => {
            if (wasInitial) {
                this.state = 'PLAYING';
                this.setupWave(1);
            } else {
                this.nextWave();
            }
        }, 700);
    }

    applyPerksToPlayers() {
        const pilots = [this.player, this.player1, this.player2].filter(Boolean);
        pilots.forEach(p => {
            p.ricochetPerk = this.hasPerk('ricochet_lasers');
            p.piercingPerk = this.hasPerk('piercing_antimatter');
            p.plasmaNovaPerk = this.hasPerk('plasma_nova');
            p.rearFlankPerk = this.hasPerk('rear_flank_cannons');
            p.homingMissilesPerk = this.hasPerk('homing_missiles');
            p.plasmaFireTrailPerk = this.hasPerk('plasma_fire_trail');
            p.empShockwavePerk = this.hasPerk('emp_shockwave');
        });

        // Perk: Dron escolta Avalon
        if (this.hasPerk('wingman_drone') && this.wingmanDrones.length === 0) {
            if (this.isCoopMode) {
                if (this.player1) this.wingmanDrones.push(new window.WingmanDrone(this.player1, 0, '#00f0ff'));
                if (this.player2) this.wingmanDrones.push(new window.WingmanDrone(this.player2, Math.PI, '#ff007f'));
            } else if (this.player) {
                this.wingmanDrones.push(new window.WingmanDrone(this.player, 0, this.player.isPlayer2 ? '#ff007f' : '#00f0ff'));
            }
        }
    }

    updateHUDPerks() {
        if (!this.dom.hudEndlessPerksRow) return;
        if (this.gameMode !== 'endless' || this.draftedPerks.length === 0) {
            this.dom.hudEndlessPerksRow.classList.add('hidden');
            this.dom.hudEndlessPerksRow.innerHTML = '';
            return;
        }

        this.dom.hudEndlessPerksRow.classList.remove('hidden');
        this.dom.hudEndlessPerksRow.innerHTML = '';

        const slotBadge = document.createElement('div');
        slotBadge.className = 'hud-perk-badge hud-perk-counter-pill';
        slotBadge.style.borderColor = '#ffd700';
        slotBadge.innerHTML = `<span class="hud-perk-badge-name" style="color: #ffd700;">PERKS: ${this.draftedPerks.length}/3</span>`;
        this.dom.hudEndlessPerksRow.appendChild(slotBadge);

        this.draftedPerks.forEach(id => {
            const perk = this.ENDLESS_PERKS_POOL.find(p => p.id === id);
            if (perk) {
                const badge = document.createElement('div');
                badge.className = 'hud-perk-badge';
                badge.style.borderColor = perk.color;
                badge.title = `${perk.name}: ${perk.desc}`;
                badge.innerHTML = `
                    <span class="hud-perk-badge-icon">${perk.icon}</span>
                    <span class="hud-perk-badge-name" style="color: ${perk.color};">${perk.name}</span>
                `;
                this.dom.hudEndlessPerksRow.appendChild(badge);
            }
        });
    }

    triggerEMPShockwave(x, y) {
        if (window.soundEngine && window.soundEngine.playBossExplosion) {
            window.soundEngine.playBossExplosion();
        }
        if (window.canvasShake) window.canvasShake.addTrauma(0.7);
        if (window.particleSystem) {
            window.particleSystem.createExplosion(x, y, 60, ['#b026ff', '#00f0ff', '#ffffff']);
            window.particleSystem.addFloatingText(x, y - 20, '⚡ ONDA EXPANSIVA EMP', '#b026ff', 20);
        }

        for (let i = this.enemyShots.length - 1; i >= 0; i--) {
            const s = this.enemyShots[i];
            if (Math.hypot(s.x - x, s.y - y) < 450) {
                this.enemyShots.splice(i, 1);
            }
        }

        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (!e.isDying && Math.hypot(e.x + e.width / 2 - x, e.y + e.height / 2 - y) < 450) {
                e.takeHit(6);
            }
        }
        if (this.boss && !this.boss.isDying && Math.hypot(this.boss.x + this.boss.width / 2 - x, this.boss.y + this.boss.height / 2 - y) < 450) {
            this.boss.takeHit(8);
        }
    }

    triggerPlasmaNova(x, y, damage = 1.5) {
        if (window.particleSystem) {
            window.particleSystem.createExplosion(x, y, 16, ['#ff9900', '#ff3300', '#ffff00']);
        }
        const aoeRadius = 95;
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            if (!e.isDying) {
                const dist = Math.hypot(e.x + e.width / 2 - x, e.y + e.height / 2 - y);
                if (dist <= aoeRadius) {
                    e.takeHit(damage);
                }
            }
        }
    }

    getActivePlayers() {
        const list = [];
        if (this.player && (!this.player.isDead || this.player.lives > 0)) list.push(this.player);
        if (this.isCoopMode && this.player2 && (!this.player2.isDead || this.player2.lives > 0)) list.push(this.player2);
        return list;
    }

    getClosestLivingPlayer(x, y) {
        const living = this.getActivePlayers().filter(p => !p.isDead && p.lives > 0);
        if (living.length === 0) return this.player || null;
        if (living.length === 1) return living[0];
        const d1 = Math.hypot(living[0].x + living[0].width / 2 - x, living[0].y + living[0].height / 2 - y);
        const d2 = Math.hypot(living[1].x + living[1].width / 2 - x, living[1].y + living[1].height / 2 - y);
        return d1 <= d2 ? living[0] : living[1];
    }

    // Sistema de auto-apuntado: encuentra el enemigo o jefe más cercano dentro del campo de visión (área visible de la cámara)
    getClosestEnemyInViewport(player) {
        if (!player || player.isDead || player.lives <= 0) return null;

        const pcx = player.x + player.width / 2;
        const pcy = player.y + player.height / 2;

        // Campo de visión: límites visibles actuales en el viewport de la cámara con margen táctico
        const padding = 50;
        const camLeft = this.camera.x - padding;
        const camRight = this.camera.x + this.width + padding;
        const camTop = this.camera.y - padding;
        const camBottom = this.camera.y + this.height + padding;

        let closestTarget = null;
        let minDistanceSq = Infinity;

        // 1. Evaluar enemigos estándar y élites visibles en pantalla
        if (this.enemies && this.enemies.length > 0) {
            for (let i = 0; i < this.enemies.length; i++) {
                const enemy = this.enemies[i];
                if (!enemy || enemy.isDying || (typeof enemy.isDead === 'function' && enemy.isDead())) continue;

                const ew = enemy.width || 40;
                const eh = enemy.height || 40;
                const ex = enemy.x + ew / 2;
                const ey = enemy.y + eh / 2;

                // Dentro del campo de visión (en pantalla)
                if (enemy.x + ew >= camLeft && enemy.x <= camRight &&
                    enemy.y + eh >= camTop && enemy.y <= camBottom) {
                    const dx = ex - pcx;
                    const dy = ey - pcy;
                    const distSq = dx * dx + dy * dy;
                    if (distSq < minDistanceSq) {
                        minDistanceSq = distSq;
                        closestTarget = { x: ex, y: ey, angle: Math.atan2(dy, dx), distSq, entity: enemy };
                    }
                }
            }
        }

        // 2. Evaluar Jefe Final si está activo y visible en pantalla
        if (this.boss && !this.boss.isDying && (!this.boss.isDead || !this.boss.isDead())) {
            const bw = this.boss.width || 120;
            const bh = this.boss.height || 120;
            const bx = this.boss.x + bw / 2;
            const by = this.boss.y + bh / 2;

            if (this.boss.x + bw >= camLeft && this.boss.x <= camRight &&
                this.boss.y + bh >= camTop && this.boss.y <= camBottom) {
                const dx = bx - pcx;
                const dy = by - pcy;
                const distSq = dx * dx + dy * dy;
                if (distSq < minDistanceSq) {
                    minDistanceSq = distSq;
                    closestTarget = { x: bx, y: by, angle: Math.atan2(dy, dx), distSq, entity: this.boss };
                }
            }
        }

        return closestTarget;
    }

    /**
     * Calcula el ángulo de disparo con porcentaje de error balístico en Modo Cooperativo (2 Jugadores).
     * Aplica una probabilidad configurada de error/dispersión (30%) en cada disparo para evitar
     * que el auto-apuntado sea un 100% infalible, balanceando la jugabilidad.
     */
    getCoopAimAngle(target, player) {
        if (!target) {
            return player ? player.aimAngle : -Math.PI / 2;
        }

        // Calcular dinámicamente el ángulo exacto al objetivo desde la posición instantánea de la nave
        let baseAngle = target.angle;
        if (target.entity && player) {
            const pcx = player.x + player.width / 2;
            const pcy = player.y + player.height / 2;
            const ew = target.entity.width || 40;
            const eh = target.entity.height || 40;
            const ecx = target.entity.x + ew / 2;
            const ecy = target.entity.y + eh / 2;
            baseAngle = Math.atan2(ecy - pcy, ecx - pcx);
        }

        // Margen de error en auto-apuntado: probabilidad de disparo con dispersión significativa (30%)
        const errorRate = (this.coopAimErrorRate !== undefined) ? this.coopAimErrorRate : 0.30;
        const isErrorShot = Math.random() < errorRate;

        if (isErrorShot) {
            // Desviación angular aleatoria: entre ±13° y ±24° (0.22 a 0.42 radianes) hacia izquierda o derecha
            const sign = Math.random() < 0.5 ? -1 : 1;
            const spreadDeviation = 0.22 + Math.random() * 0.20;
            return baseAngle + (sign * spreadDeviation);
        }

        // Leve variación natural balística incluso en disparos precisos (±2.5° / ~0.04 rad)
        const naturalMicroSway = (Math.random() - 0.5) * 0.08;
        return baseAngle + naturalMicroSway;
    }

    // Dibuja retícula táctica de fijación sobre el enemigo apuntado (sin texto flotante superior)
    drawAutoAimLock(target, color, isDual = false) {
        if (!target || !target.entity) return;
        const e = target.entity;
        const ew = e.width || 44;
        const eh = e.height || 44;
        const ecx = e.x + ew / 2;
        const ecy = e.y + eh / 2;
        const rad = Math.max(ew, eh) * 0.6 + 8;

        this.ctx.save();
        this.ctx.strokeStyle = color;
        this.ctx.fillStyle = color;
        this.ctx.shadowColor = color;
        this.ctx.shadowBlur = 8;
        this.ctx.lineWidth = 1.8;

        const bLen = Math.min(10, rad * 0.4);
        // Bracket Superior-Izquierda
        this.ctx.beginPath();
        this.ctx.moveTo(ecx - rad, ecy - rad + bLen);
        this.ctx.lineTo(ecx - rad, ecy - rad);
        this.ctx.lineTo(ecx - rad + bLen, ecy - rad);
        this.ctx.stroke();

        // Bracket Superior-Derecha
        this.ctx.beginPath();
        this.ctx.moveTo(ecx + rad - bLen, ecy - rad);
        this.ctx.lineTo(ecx + rad, ecy - rad);
        this.ctx.lineTo(ecx + rad, ecy - rad + bLen);
        this.ctx.stroke();

        // Bracket Inferior-Izquierda
        this.ctx.beginPath();
        this.ctx.moveTo(ecx - rad, ecy + rad - bLen);
        this.ctx.lineTo(ecx - rad, ecy + rad);
        this.ctx.lineTo(ecx - rad + bLen, ecy + rad);
        this.ctx.stroke();

        // Bracket Inferior-Derecha
        this.ctx.beginPath();
        this.ctx.moveTo(ecx + rad - bLen, ecy + rad);
        this.ctx.lineTo(ecx + rad, ecy + rad);
        this.ctx.lineTo(ecx + rad, ecy + rad - bLen);
        this.ctx.stroke();

        if (isDual) {
            // Anillo exterior magenta si ambos jugadores fijan al mismo enemigo
            this.ctx.beginPath();
            this.ctx.arc(ecx, ecy, rad + 5, 0, Math.PI * 2);
            this.ctx.strokeStyle = '#ff007f';
            this.ctx.shadowColor = '#ff007f';
            this.ctx.lineWidth = 1.6;
            this.ctx.stroke();
        }

        // Se elimina completamente el texto que aparecía por arriba del enemigo
        this.ctx.restore();
    }

    startMission() {
        this.resizeCanvas();
        this.state = 'PLAYING';
        if (this.gameMode === 'story') {
            this.stageWave = this.stageWave || 1;
            this.wave = this.currentStage;
            this.isInitialDraft = false;
        } else {
            this.wave = 1;
            this.stageWave = 1;
            this.draftedPerks = [];
            this.wingmanDrones = [];
            this.homingMissiles = [];
            this.plasmaFirePatches = [];
            this.singularities = [];
            this.vampiricKills = 0;
            this.bulletTimeTimer = 0;
            this.chronosCooldown = 0;
            this.isInitialDraft = true;
            this.updateHUDPerks();
        }
        this.score = 0;
        this.combo = 0;
        this.comboTimer = 0;
        this.coins = 0;
        this.coinsList = [];
        this.isWaveClearing = false;
        this.shopUpgrades = {
            damage: 0,
            fireRate: 0,
            speed: 0,
            magnet: 0,
            repair: 0
        };

        // Iniciar la música del juego (DUMMY.mp3) con fundido suave de entrada (3.0s)
        window.soundEngine.startGameplayMusic(3000, 1600);

        if (this.dom.mainMenuOverlay) {
            this.dom.mainMenuOverlay.classList.add('hidden');
            this.dom.mainMenuOverlay.classList.remove('menu-fade-out');
        }

        this.dom.gameOverModal.classList.add('hidden');
        this.dom.victoryModal.classList.add('hidden');
        this.dom.pauseOverlay.classList.add('hidden');
        if (this.dom.codeModal) this.dom.codeModal.classList.add('hidden');
        if (this.dom.leaderboardModal) this.dom.leaderboardModal.classList.add('hidden');
        if (this.dom.loginModal) this.dom.loginModal.classList.add('hidden');
        if (this.dom.playerSelectModal) this.dom.playerSelectModal.classList.add('hidden');
        if (this.dom.stageSelectModal) this.dom.stageSelectModal.classList.add('hidden');
        if (this.dom.shopModal) this.dom.shopModal.classList.add('hidden');
        if (this.dom.perkDraftModal) this.dom.perkDraftModal.classList.add('hidden');

        this.dom.hudOverlay.classList.remove('hidden');
        this.dom.hudOverlay.classList.add('hud-fade-in');
        setTimeout(() => {
            if (this.dom.hudOverlay) this.dom.hudOverlay.classList.remove('hud-fade-in');
        }, 1500);
        if (this.dom.dangerVignette) this.dom.dangerVignette.classList.remove('active');

        const avatars = (window.StorageManager && Array.isArray(window.StorageManager.AVATARS))
            ? window.StorageManager.AVATARS
            : [{ id: 'valkyrie', name: 'Valkyrie', insignia: '⚡', color: '#00f0ff' }];
        const defaultAvatar = avatars[0] || { id: 'valkyrie', name: 'Valkyrie', insignia: '⚡', color: '#00f0ff' };
        const avatarInfoP1 = (this.pilot && this.pilot.avatar && avatars.find(a => a && a.id === this.pilot.avatar)) || defaultAvatar;
        const avatarInfoP2 = (this.pilot2 && this.pilot2.avatar && avatars.find(a => a && a.id === this.pilot2.avatar)) || { id: 'lotus', name: 'Lotus', insignia: '💖', color: '#ff007f' };

        // Generar jugadores según modo seleccionado
        this.p1AutoTarget = null;
        this.p2AutoTarget = null;
        if (this.isCoopMode) {
            this.player1 = new window.Player(this.worldWidth / 2 - 50, this.worldHeight / 2, avatarInfoP1, 1);
            this.player2 = new window.Player(this.worldWidth / 2 + 50, this.worldHeight / 2, avatarInfoP2, 2);
            this.player = this.player1;
            if (this.dom.hudP2Box) this.dom.hudP2Box.classList.remove('hidden');
        } else {
            if (this.activeSinglePlayer === 2) {
                this.player = new window.Player(this.worldWidth / 2, this.worldHeight / 2, avatarInfoP2, 2);
            } else {
                this.player = new window.Player(this.worldWidth / 2, this.worldHeight / 2, avatarInfoP1, 1);
            }
            this.player1 = this.player;
            this.player2 = null;
            if (this.dom.hudP2Box) this.dom.hudP2Box.classList.add('hidden');
        }

        // Aplicar mejoras tácticas de tienda a las naves
        this.applyUpgradesToPlayers();

        // Centrar cámara en el jugador o punto medio de ambos
        let camMidX = this.player.x + this.player.width / 2;
        let camMidY = this.player.y + this.player.height / 2;
        if (this.isCoopMode && this.player2) {
            camMidX = (this.player1.x + this.player2.x + this.player1.width) / 2;
            camMidY = (this.player1.y + this.player2.y + this.player1.height) / 2;
        }
        this.camera.x = Math.max(0, Math.min(this.worldWidth - this.width, camMidX - this.width / 2));
        this.camera.y = Math.max(0, Math.min(this.worldHeight - this.height, camMidY - this.height / 2));
        this.canvasMouseX = this.width / 2;
        this.canvasMouseY = this.height / 2 - 140;
        this.mouseWorld.x = this.camera.x + this.canvasMouseX;
        this.mouseWorld.y = this.camera.y + this.canvasMouseY;

        // Si se activó el Código Konami previamente en el menú, recompensar a ambos
        if (this.konamiActivated) {
            [this.player1, this.player2].filter(Boolean).forEach(p => {
                p.lives = 30;
                p.blasterLevel = 3;
                p.tripleShotTimer = 999;
                p.hasShield = true;
                p.shieldTimer = 999;
                p.rapidFireTimer = 999;
            });
            this.showKonamiToast('⭐ ¡CÓDIGO KONAMI: 30 VIDAS & ARMAS AL MÁXIMO! ⭐');
        } else {
            if (this.dom.konamiToast) {
                this.dom.konamiToast.classList.add('hidden');
                this.dom.konamiToast.style.display = 'none';
            }
        }

        this.playerShots = [];
        this.enemies = [];
        this.enemyShots = [];
        this.powerups = [];
        this.boss = null;
        window.particleSystem.clear();
        if (window.canvasShake) window.canvasShake.reset();

        if (this.isCoopMode) {
            const p1Icon = (this.p1InputDevice === 'gamepad') ? '🎮 ' : '⌨️ ';
            const p2Icon = (this.p2InputDevice === 'gamepad') ? '🎮 ' : '⌨️ ';
            if (this.dom.hudP1Name) this.dom.hudP1Name.innerText = `${p1Icon}${this.pilot.name}`;
            if (this.dom.hudP2Name) this.dom.hudP2Name.innerText = `${p2Icon}${this.pilot2.name}`;
        } else {
            const dev = (this.activeSinglePlayer === 2 ? this.p2InputDevice : this.p1InputDevice);
            const devIcon = (dev === 'gamepad') ? '🎮 ' : '';
            const pName = (this.activeSinglePlayer === 2 ? this.pilot2 : this.pilot).name;
            if (this.dom.hudP1Name) this.dom.hudP1Name.innerText = `${devIcon}${pName}`;
        }
        if (this.dom.hudP1Badge) {
            this.dom.hudP1Badge.innerText = avatarInfoP1.insignia;
            this.dom.hudP1Badge.style.color = avatarInfoP1.color;
        }
        if (this.dom.hudP2Badge) {
            this.dom.hudP2Badge.innerText = avatarInfoP2.insignia;
            this.dom.hudP2Badge.style.color = avatarInfoP2.color;
        }

        this.updateHUD();
        if (this.gameMode === 'endless') {
            this.openPerkDraftModal();
        } else {
            this.setupWave(this.stageWave || 1);
        }
    }

    setupWave(w) {
        this.wave = (this.gameMode === 'story') ? this.currentStage : w;
        this.stageWave = (this.gameMode === 'story') ? Math.max(1, Math.min(3, w)) : w;
        this.isWaveClearing = false;

        this.boss = null;
        this.background.setBossMode(false);
        if (this.dom.bossHealthContainer) this.dom.bossHealthContainer.classList.add('hidden');
        if (this.dom.bossWarningBanner) this.dom.bossWarningBanner.classList.add('hidden');
        if (this.bossAlertTimeout) clearTimeout(this.bossAlertTimeout);

        // Reaparición de refuerzos cooperativos entre oleadas si un piloto fue derribado
        if (this.isCoopMode) {
            [this.player1, this.player2].forEach((p, idx) => {
                if (p && (p.lives <= 0 || p.isDead)) {
                    p.lives = 2; // Vuelve al combate con 2 vidas de refuerzo
                    p.isDead = false;
                    p.invulnerableTimer = 3.0; // 3s de escudo invulnerable
                    const cam = this.camera || { x: this.worldWidth / 2 - this.width / 2, y: this.worldHeight / 2 - this.height / 2 };
                    p.x = cam.x + (idx === 0 ? this.width / 2 - 60 : this.width / 2 + 60);
                    p.y = cam.y + this.height / 2;
                }
            });
        }

        if (this.gameMode === 'story') {
            const stageCfg = this.STAGES_CONFIG[this.currentStage - 1] || this.STAGES_CONFIG[0];

            if (this.dom.hudModeBadge) {
                this.dom.hudModeBadge.innerText = `ETAPA 0${this.currentStage} // ${stageCfg.name}`;
                this.dom.hudModeBadge.style.borderColor = '#b026ff';
                this.dom.hudModeBadge.style.color = '#d8b4fe';
            }

            if (this.stageWave === 1) {
                // OLEADA 1: Escuadrones de reconocimiento y cazas ligeros
                const baseEnemies = 8 + this.currentStage * 2;
                this.enemiesRemainingToSpawn = this.isCoopMode ? Math.round(baseEnemies * 1.5) : baseEnemies;
                this.spawnedCountInWave = 0;
                this.enemySpawnTimer = 0.5;
                this.enemySpawnInterval = this.isCoopMode ? 0.9 : 1.2;

                this.updateHUD();
                window.soundEngine.startGameplayMusic(2600, 1400);
                window.particleSystem.addFloatingText(this.width / 2, this.height / 2 - 40, `¡ETAPA ${this.currentStage} · OLEADA 1/3: RECONOCIMIENTO!`, '#00f0ff', 24);
            } else if (this.stageWave === 2) {
                // OLEADA 2: Horda pesada con cruceros blindados, drones kamikaze y enemigos élite (+30% dificultad y densidad)
                const baseEnemies = 12 + this.currentStage * 3;
                this.enemiesRemainingToSpawn = this.isCoopMode ? Math.round(baseEnemies * 1.6) : baseEnemies;
                this.spawnedCountInWave = 0;
                this.enemySpawnTimer = 0.4;
                this.enemySpawnInterval = this.isCoopMode ? 0.6 : 0.85;

                this.updateHUD();
                window.soundEngine.startGameplayMusic(2600, 1400);
                window.particleSystem.addFloatingText(this.width / 2, this.height / 2 - 40, `¡ETAPA ${this.currentStage} · OLEADA 2/3: HORDA PESADA!`, '#ffd700', 24);
            } else {
                // OLEADA 3: Enfrentamiento contra el Jefe Final Único de la Etapa
                this.enemiesRemainingToSpawn = 0;
                this.spawnedCountInWave = 0;
                this.enemies = []; // Limpiar enemigos rezagados para la batalla épica

                this.updateHUD();
                window.particleSystem.addFloatingText(this.width / 2, this.height / 2 - 40, `¡ETAPA ${this.currentStage} · OLEADA 3/3: ${stageCfg.bossName}!`, '#ff0055', 24);

                // Activar fase cinematográfica del jefe
                this.triggerBossPhase();
            }
        } else {
            // MODO INFINITO
            const baseEnemies = 10 + w * 4;
            this.enemiesRemainingToSpawn = this.isCoopMode ? Math.round(baseEnemies * 1.55) : baseEnemies;
            this.spawnedCountInWave = 0;
            this.enemySpawnTimer = 0.5;
            const baseInterval = Math.max(0.6, 1.5 - w * 0.12);
            this.enemySpawnInterval = this.isCoopMode ? Math.max(0.45, baseInterval * 0.75) : baseInterval;

            if (this.dom.hudModeBadge) {
                this.dom.hudModeBadge.innerText = `INFINITO ♾️`;
                this.dom.hudModeBadge.style.borderColor = '#ffd700';
                this.dom.hudModeBadge.style.color = '#ffd700';
            }

            this.updateHUD();
            window.soundEngine.startGameplayMusic(2600, 1400);
            window.particleSystem.addFloatingText(this.width / 2, this.height / 2 - 40, `¡OLEADA ${this.wave}!`, '#00f0ff', 24);
        }
    }

    nextWave() {
        this.state = 'PLAYING';
        this.playerShots = [];
        this.enemyShots = [];
        this.powerups = [];
        if (this.gameMode === 'story') {
            if (this.stageWave < 3) {
                this.setupWave(this.stageWave + 1);
            } else {
                this.startStage(Math.min(7, this.currentStage + 1));
            }
        } else {
            this.applyUpgradesToPlayers();
            this.applyPerksToPlayers();
            this.updateHUDPerks();
            this.setupWave(this.wave + 1);
        }
    }

    // Activación del Jefe con transición y banner cinematográfico
    triggerBossPhase() {
        if (this.isBossTransitioning || this.boss) return;
        this.isBossTransitioning = true;
        this.background.setBossMode(true);
        window.soundEngine.playBossAlarm();
        window.particleSystem.triggerVibrate(14, 0.6, [120, 60, 120]);
        if (window.gamepadManager) {
            window.gamepadManager.vibrate(600, 0.7, 0.6);
        }

        window.soundEngine.startBossMusic(3200, 1800);

        // Obtener identidad y alerta cinematográfica del jefe según su tipo y etapa
        const stageOrWave = (this.gameMode === 'story') ? this.currentStage : this.wave;
        const bossInfo = window.FinalBoss.getBossInfo(stageOrWave, this.gameMode);
        if (this.dom.bossWarningBanner) {
            const titleElem = this.dom.bossWarningBanner.querySelector('.boss-warning-title');
            const subElem = this.dom.bossWarningBanner.querySelector('.boss-warning-subtitle');
            if (titleElem && subElem) {
                titleElem.innerText = bossInfo.warningTitle;
                subElem.innerText = bossInfo.warningSubtitle;
            }
            this.dom.bossWarningBanner.classList.remove('hidden');
            this.dom.bossWarningBanner.classList.remove('fading-out');
        }

        setTimeout(() => {
            if (this.dom.bossWarningBanner) {
                this.dom.bossWarningBanner.classList.add('fading-out');
                setTimeout(() => {
                    if (this.dom.bossWarningBanner) {
                        this.dom.bossWarningBanner.classList.add('hidden');
                        this.dom.bossWarningBanner.classList.remove('fading-out');
                    }
                }, 700);
            }
            this.spawnBoss();
            this.isBossTransitioning = false;
        }, 2200);
    }

    spawnBoss() {
        const pX = this.player ? this.player.x : this.worldWidth / 2;
        const pY = this.player ? this.player.y : this.worldHeight / 2;
        const cam = this.camera || { x: pX - this.width / 2, y: pY - this.height / 2, width: this.width, height: this.height };
        const bX = Math.max(cam.x + 80, Math.min(cam.x + this.width - 200, pX - 50));
        const bY = Math.max(cam.y + 60, Math.min(cam.y + this.height - 220, pY - 240));
        const stageOrWave = (this.gameMode === 'story') ? this.currentStage : this.wave;
        this.boss = new window.FinalBoss(this.width, stageOrWave, this.gameMode, bX, bY, this.worldWidth, this.worldHeight);
        this.boss.camera = this.camera;
        this.boss.viewW = this.width;
        this.boss.viewH = this.height;
        // Escalado de dificultad: en cooperativo la vida del jefe se multiplica por 1.8x
        if (this.isCoopMode) {
            this.boss.maxLife = Math.round(this.boss.maxLife * 1.8);
            this.boss.life = this.boss.maxLife;
        }
        if (this.dom.bossHealthName) {
            this.dom.bossHealthName.innerText = this.boss.bossName;
        }
        if (this.dom.bossHealthContainer) {
            this.dom.bossHealthContainer.classList.remove('hidden');
            this.updateBossHealthUI();
        }
    }

    updateBossHealthUI() {
        if (!this.boss || !this.dom.bossHealthFill || !this.dom.bossHealthText) return;
        const pct = Math.max(0, Math.min(100, (this.boss.life / this.boss.maxLife) * 100));
        this.dom.bossHealthFill.style.width = `${pct}%`;
        this.dom.bossHealthText.innerText = `${Math.ceil(this.boss.life)} / ${this.boss.maxLife} HP`;
    }

    // Bucle Principal
    loop(timestamp) {
        if (!this.lastTime) this.lastTime = timestamp;
        const dt = Math.min(0.1, (timestamp - this.lastTime) / 1000);
        this.lastTime = timestamp;

        // Sondeo y navegación reactiva con mando de Xbox
        this.handleGamepadInput(dt);

        if (this.state === 'PLAYING') {
            this.update(dt);
        } else if (this.state === 'LOGIN') {
            if (this.background) {
                this.background.update(dt * 0.4);
            }
        }

        this.draw();

        requestAnimationFrame(this.loop.bind(this));
    }

    // Navegación en menús y atajos globales con mando de Xbox (Bluetooth / USB)
    handleGamepadInput(dt) {
        if (!window.gamepadManager) return;
        window.gamepadManager.update();
        if (!window.gamepadManager.isConnected) return;

        const gp = window.gamepadManager;
        const jp = gp.state.justPressed;

        // 1. PANTALLA INTRO O CINEMÁTICA LORE
        if (this.state === 'CINEMATIC_INTRO') {
            if (jp.a || jp.b || jp.x || jp.y || jp.start || jp.rt || gp.state.triggerRT > 0.3) {
                this.startCinematic();
            }
            return;
        }

        if (this.state === 'CINEMATIC_PLAYING') {
            if (jp.a || jp.b || jp.x || jp.y || jp.start || jp.rt || gp.state.triggerRT > 0.3) {
                this.skipCinematic();
            }
            return;
        }

        // 2. SUBMENÚ MODAL DE ESCUADRÓN (LOBBY 1P / 2P)
        if (this.dom.playerSelectModal && !this.dom.playerSelectModal.classList.contains('hidden')) {
            // Botón [A]: Marcar Listo o asignar mando
            if (jp.a) {
                if (this.p1InputDevice === 'gamepad') {
                    this.toggleP1Ready();
                } else if (this.p2InputDevice === 'gamepad') {
                    this.toggleP2Ready();
                } else {
                    this.setP1Device('gamepad');
                    this.p1Ready = true;
                    this.updateSquadLobbyUI();
                    if (window.soundEngine) window.soundEngine.playMenuClick();
                }
            }

            // Botón [Start]: Iniciar misión directamente
            if (jp.start) {
                if (this.p1Ready || this.p2Ready) {
                    this.launchFromSquadSelect();
                }
            }

            // Botón [B]: Cancelar y volver al Menú Principal
            if (jp.b) {
                this.closeSquadSelectModal();
                if (window.soundEngine) window.soundEngine.playMenuClick();
            }

            // Botón [X]: Alternar o asignar Jugador 2 con mando
            if (jp.x) {
                if (this.p2InputDevice !== 'gamepad') {
                    this.setP2Device('gamepad');
                    this.toggleP2Ready();
                } else {
                    this.toggleP2Ready();
                }
            }

            // Botón [Y]: Alternar Jugador 1 entre teclado y mando
            if (jp.y) {
                this.setP1Device(this.p1InputDevice === 'gamepad' ? 'keyboard' : 'gamepad');
            }
            return;
        }

        // 2.3. SUBMENÚ OVERLAY: SELECTOR DE ETAPAS DEL MODO HISTORIA
        if (this.dom.stageSelectModal && !this.dom.stageSelectModal.classList.contains('hidden')) {
            const maxUnlocked = window.StorageManager.getUnlockedStage();
            if (jp.dpadLeft || (gp.state.leftStick && gp.state.leftStick.x < -0.4 && !this._gpNavMoved)) {
                this._gpNavMoved = true;
                this.selectedStageInModal = Math.max(1, this.selectedStageInModal - 1);
                this.renderStageSelectGrid();
                if (window.soundEngine) window.soundEngine.playMenuHover();
            } else if (jp.dpadRight || (gp.state.leftStick && gp.state.leftStick.x > 0.4 && !this._gpNavMoved)) {
                this._gpNavMoved = true;
                this.selectedStageInModal = Math.min(maxUnlocked, this.selectedStageInModal + 1);
                this.renderStageSelectGrid();
                if (window.soundEngine) window.soundEngine.playMenuHover();
            } else if (gp.state.leftStick && Math.abs(gp.state.leftStick.x) < 0.2) {
                this._gpNavMoved = false;
            }

            if (jp.a || jp.start) {
                if (this.selectedStageInModal <= maxUnlocked) {
                    this.startStage(this.selectedStageInModal);
                }
            } else if (jp.b) {
                this.closeStageSelectModal(true);
                if (window.soundEngine) window.soundEngine.playMenuClick();
            }
            return;
        }

        // 2.5. MODAL DE SELECCIÓN DE PERKS (MODO INFINITO · CADA 5 OLEADAS)
        if (this.isPerkDrafting && this.dom.perkDraftModal && !this.dom.perkDraftModal.classList.contains('hidden')) {
            if (jp.dpadLeft || (gp.state.leftStick && gp.state.leftStick.x < -0.4 && !this._gpNavMoved)) {
                this._gpNavMoved = true;
                this.navigatePerkCard(-1);
            } else if (jp.dpadRight || (gp.state.leftStick && gp.state.leftStick.x > 0.4 && !this._gpNavMoved)) {
                this._gpNavMoved = true;
                this.navigatePerkCard(1);
            } else if (gp.state.leftStick && Math.abs(gp.state.leftStick.x) < 0.2) {
                this._gpNavMoved = false;
            }

            if (jp.a || jp.rt || jp.start) {
                if (this.currentDraftChoices && this.currentDraftChoices[this.selectedCardIndex]) {
                    this.selectPerk(this.currentDraftChoices[this.selectedCardIndex].id);
                }
            }
            return;
        }

        // 3. TIENDA ESPACIAL (PAUSA CON CONSOLA DE MEJORAS)
        if (this.isShopOpen) {
            if (jp.b || jp.start || jp.lb) {
                this.closeShop();
                return;
            }
            if (jp.dpadUp || (gp.state.leftStick && gp.state.leftStick.y < -0.4 && !this._gpNavMoved)) {
                this._gpNavMoved = true;
                this.selectedShopIndex = Math.max(0, this.selectedShopIndex - 1);
                this.updateShopUI();
                if (window.soundEngine) window.soundEngine.playMenuHover();
            } else if (jp.dpadDown || (gp.state.leftStick && gp.state.leftStick.y > 0.4 && !this._gpNavMoved)) {
                this._gpNavMoved = true;
                this.selectedShopIndex = Math.min(this.shopItemTypes.length - 1, this.selectedShopIndex + 1);
                this.updateShopUI();
                if (window.soundEngine) window.soundEngine.playMenuHover();
            } else if (gp.state.leftStick && Math.abs(gp.state.leftStick.y) < 0.2) {
                this._gpNavMoved = false;
            }

            if (jp.a) {
                const upgradeType = this.shopItemTypes[this.selectedShopIndex];
                if (upgradeType) {
                    this.buyUpgrade(upgradeType);
                }
            }
            return;
        }

        if (this.state === 'PAUSED') {
            if (jp.start || jp.a) {
                this.togglePause();
            } else if (jp.b) {
                this.dom.pauseOverlay.classList.add('hidden');
                this.goToLogin();
            }
            return;
        }

        // 4. PANTALLA GAME OVER
        if (this.state === 'GAME_OVER') {
            if (jp.a || jp.start) {
                this.startMission();
            } else if (jp.b) {
                this.goToLogin();
            }
            return;
        }

        // 5. PANTALLA DE VICTORIA
        if (this.dom.victoryModal && !this.dom.victoryModal.classList.contains('hidden')) {
            if (jp.a || jp.start) {
                if (this.dom.btnNextWave) {
                    this.dom.btnNextWave.click();
                } else {
                    this.dom.victoryModal.classList.add('hidden');
                    this.nextWave();
                }
            } else if (jp.b) {
                this.goToLogin();
            }
            return;
        }

        // 6. MODALES SECUNDARIOS: LEADERBOARD, LOGIN, CÓDIGOS SECRETOS
        if (this.dom.leaderboardModal && !this.dom.leaderboardModal.classList.contains('hidden')) {
            if (jp.b || jp.a || jp.start) {
                this.closeLeaderboard();
            }
            return;
        }

        if (this.dom.loginModal && !this.dom.loginModal.classList.contains('hidden')) {
            if (jp.b) {
                this.closeLoginModal();
            }
            return;
        }

        if (this.dom.codeModal && !this.dom.codeModal.classList.contains('hidden')) {
            if (jp.b) {
                this.closeCodeTerminal();
            }
            return;
        }

        // 7. MENÚ PRINCIPAL (SIN MODALES ABIERTOS)
        if (this.state === 'LOGIN') {
            if (jp.a || jp.start) {
                this.openSquadSelectModal('story');
            } else if (jp.x) {
                this.openSquadSelectModal('endless');
            } else if (jp.y) {
                this.openLeaderboard();
            }
            return;
        }

        // 8. EN COMBATE (PLAYING)
        if (this.state === 'PLAYING') {
            if (jp.lb || jp.b) {
                this.openShop();
                return;
            }
            if (jp.start) {
                this.togglePause();
                return;
            }
        }
    }

    update(dt) {
        // Distorsión temporal si el Perk Reflejo Chronos está activo
        if (this.chronosCooldown > 0) this.chronosCooldown -= dt;
        if (this.bulletTimeTimer > 0) {
            this.bulletTimeTimer -= dt;
            dt *= 0.55; // Desaceleración temporal al 55% para esquiva acrobática
        }

        this.background.update(dt);
        window.particleSystem.update(dt);
        if (window.canvasShake) {
            window.canvasShake.update(dt);
        }

        // 1. CÁMARA DINÁMICA DE SEGUIMIENTO (Bifocal centrada en punto medio si son 2 jugadores)
        if (this.isCoopMode && this.player1 && this.player2) {
            const p1Active = !this.player1.isDead || this.player1.lives > 0;
            const p2Active = !this.player2.isDead || this.player2.lives > 0;
            let targetCamX = this.camera.x;
            let targetCamY = this.camera.y;

            if (p1Active && p2Active) {
                const midX = (this.player1.x + this.player2.x + this.player1.width) / 2;
                const midY = (this.player1.y + this.player2.y + this.player1.height) / 2;
                targetCamX = midX - this.width / 2;
                targetCamY = midY - this.height / 2;
            } else if (p1Active) {
                targetCamX = this.player1.x + this.player1.width / 2 - this.width / 2;
                targetCamY = this.player1.y + this.player1.height / 2 - this.height / 2;
            } else if (p2Active) {
                targetCamX = this.player2.x + this.player2.width / 2 - this.width / 2;
                targetCamY = this.player2.y + this.player2.height / 2 - this.height / 2;
            }

            this.camera.x += (targetCamX - this.camera.x) * Math.min(1, dt * 8);
            this.camera.y += (targetCamY - this.camera.y) * Math.min(1, dt * 8);
            this.camera.x = Math.max(0, Math.min(this.worldWidth - this.width, this.camera.x));
            this.camera.y = Math.max(0, Math.min(this.worldHeight - this.height, this.camera.y));

            // Confinamiento en pantalla compartida (Leash para que ambos pilotos permanezcan siempre visibles)
            const margin = 28;
            [this.player1, this.player2].forEach(p => {
                if (!p.isDead || p.lives > 0) {
                    p.x = Math.max(this.camera.x + margin, Math.min(this.camera.x + this.width - p.width - margin, p.x));
                    p.y = Math.max(this.camera.y + margin, Math.min(this.camera.y + this.height - p.height - margin, p.y));
                }
            });
        } else if (this.player) {
            const targetCamX = this.player.x + this.player.width / 2 - this.width / 2;
            const targetCamY = this.player.y + this.player.height / 2 - this.height / 2;
            this.camera.x += (targetCamX - this.camera.x) * Math.min(1, dt * 10);
            this.camera.y += (targetCamY - this.camera.y) * Math.min(1, dt * 10);
            this.camera.x = Math.max(0, Math.min(this.worldWidth - this.width, this.camera.x));
            this.camera.y = Math.max(0, Math.min(this.worldHeight - this.height, this.camera.y));
        }

        // 2. RECALCULAR COORDENADAS DEL RATÓN Y ÁNGULO DE PUNTERÍA 360° (En 1 Jugador)
        if (this.canvasMouseX !== undefined && this.canvasMouseY !== undefined) {
            this.mouseWorld.x = this.canvasMouseX + this.camera.x;
            this.mouseWorld.y = this.canvasMouseY + this.camera.y;
        }
        if (!this.isCoopMode && this.player) {
            const pcx = this.player.x + this.player.width / 2;
            const pcy = this.player.y + this.player.height / 2;
            this.mouseAimAngle = Math.atan2(this.mouseWorld.y - pcy, this.mouseWorld.x - pcx);
            this.player.aimAngle = this.mouseAimAngle;
        }

        // Actualizar combo de bajas (Thetawave kill streak)
        if (this.comboTimer > 0) {
            this.comboTimer -= dt;
            if (this.comboTimer <= 0) {
                this.combo = 0;
                this.updateHUD();
            }
        }

        // Detección de momentos difíciles para vibración visual / viñeta de peligro
        const isCriticalLife = (this.player && this.player.lives === 1) || (this.isCoopMode && this.player2 && this.player2.lives === 1);
        const isBossEnraged = this.boss && this.boss.enraged;
        if (this.dom.dangerVignette) {
            if (isCriticalLife || isBossEnraged) {
                this.dom.dangerVignette.classList.add('active');
            } else {
                this.dom.dangerVignette.classList.remove('active');
            }
        }

        // 3. JUGADORES: ACTUALIZACIÓN Y DISPARO
        const gp = (window.gamepadManager && window.gamepadManager.isConnected) ? window.gamepadManager : null;

        if (this.isCoopMode) {
            // Sistema de auto-apuntado: fijación de objetivos independiente para Jugador 1 y Jugador 2
            const p1Target = this.getClosestEnemyInViewport(this.player1);
            const p2Target = this.getClosestEnemyInViewport(this.player2);
            this.p1AutoTarget = p1Target;
            this.p2AutoTarget = p2Target;

            // ==========================================
            // JUGADOR 1 (ALFA)
            // ==========================================
            if (this.player1) {
                let p1KeysInput = this.p1Keys;
                let aim1 = p1Target ? p1Target.angle : undefined;
                let p1WantsShoot = this.p1Keys.fire;
                let isTwinStickAiming1 = false;

                if (this.p1InputDevice === 'gamepad' && gp) {
                    p1KeysInput = {
                        analogX: gp.state.leftStick.x,
                        analogY: gp.state.leftStick.y,
                        fire: gp.state.triggerRT > 0.20 || gp.state.buttons.a || gp.state.buttons.rb
                    };
                    p1WantsShoot = p1KeysInput.fire;
                    if (gp.state.rightStick.magnitude > 0.18 && gp.state.rightStick.angle !== null) {
                        aim1 = gp.state.rightStick.angle;
                        isTwinStickAiming1 = true;
                    }
                }

                this.player1.update(dt, p1KeysInput, this.worldWidth, this.worldHeight, aim1);
                if (aim1 !== undefined) {
                    this.player1.aimAngle = aim1;
                }

                if (p1WantsShoot && this.player1.canShoot()) {
                    let coopAim1;
                    if (isTwinStickAiming1) {
                        coopAim1 = aim1; // Puntería analógica 360° precisa de la palanca derecha
                    } else if (p1Target) {
                        coopAim1 = this.getCoopAimAngle(p1Target, this.player1);
                    } else {
                        coopAim1 = this.player1.aimAngle;
                    }
                    const shots = this.player1.shoot(coopAim1);
                    if (shots && shots.length > 0) {
                        this.playerShots.push(...shots);
                    }
                }
            }

            // ==========================================
            // JUGADOR 2 (BETA)
            // ==========================================
            if (this.player2) {
                let p2KeysInput = this.p2Keys;
                let aim2 = p2Target ? p2Target.angle : undefined;
                let p2WantsShoot = this.p2Keys.fire;
                let isTwinStickAiming2 = false;

                if (this.p1InputDevice === 'gamepad') {
                    // Si el Jugador 1 usa el mando de Xbox, ¡el Jugador 2 toma automáticamente el control completo de Teclado y Ratón 360°!
                    aim2 = this.mouseAimAngle;
                    p2WantsShoot = this.p2Keys.fire || this.isMouseDown;
                } else if (this.p2InputDevice === 'gamepad' && gp) {
                    // Si el Jugador 2 usa el mando de Xbox
                    p2KeysInput = {
                        analogX: gp.state.leftStick.x,
                        analogY: gp.state.leftStick.y,
                        fire: gp.state.triggerRT > 0.20 || gp.state.buttons.a || gp.state.buttons.rb
                    };
                    p2WantsShoot = p2KeysInput.fire;
                    if (gp.state.rightStick.magnitude > 0.18 && gp.state.rightStick.angle !== null) {
                        aim2 = gp.state.rightStick.angle;
                        isTwinStickAiming2 = true;
                    }
                }

                this.player2.update(dt, p2KeysInput, this.worldWidth, this.worldHeight, aim2);
                if (aim2 !== undefined) {
                    this.player2.aimAngle = aim2;
                }

                if (p2WantsShoot && this.player2.canShoot()) {
                    let coopAim2;
                    if (this.p1InputDevice === 'gamepad') {
                        coopAim2 = this.mouseAimAngle; // Apuntado 360° analógico directo con ratón (experiencia completa singleplayer)
                    } else if (isTwinStickAiming2) {
                        coopAim2 = aim2;
                    } else if (p2Target) {
                        coopAim2 = this.getCoopAimAngle(p2Target, this.player2);
                    } else {
                        coopAim2 = this.player2.aimAngle;
                    }
                    const shots = this.player2.shoot(coopAim2);
                    if (shots && shots.length > 0) {
                        this.playerShots.push(...shots);
                    }
                }
            }

            // Reaparición táctica cerca del compañero vivo
            if (this.player1 && this.player1.isDead && this.player1.lives > 0 && this.player2 && !this.player2.isDead) {
                this.player1.x = this.player2.x - 40;
                this.player1.y = this.player2.y;
            }
            if (this.player2 && this.player2.isDead && this.player2.lives > 0 && this.player1 && !this.player1.isDead) {
                this.player2.x = this.player1.x + 40;
                this.player2.y = this.player1.y;
            }

            // Game Over en cooperativo: ocurre únicamente si AMBOS jugadores se quedan sin vidas
            const p1Dead = (!this.player1 || (this.player1.lives <= 0 && this.player1.isDead));
            const p2Dead = (!this.player2 || (this.player2.lives <= 0 && this.player2.isDead));
            if (p1Dead && p2Dead && this.state !== 'GAME_OVER') {
                this.gameOver();
                return;
            }
        } else if (this.player) {
            // MODO 1 JUGADOR (Con soporte twin-stick completo para Mando de Xbox o Teclado/Ratón)
            const isSingleGamepad = ((this.activeSinglePlayer === 2 ? this.p2InputDevice : this.p1InputDevice) === 'gamepad') && !!gp;
            let playerInput = this.keys;
            let aimAngle = this.mouseAimAngle;
            let isShooting = this.keys.fire || this.autoFire;

            if (isSingleGamepad) {
                playerInput = {
                    ...this.keys,
                    analogX: gp.state.leftStick.x,
                    analogY: gp.state.leftStick.y
                };
                if (gp.state.rightStick.magnitude > 0.18 && gp.state.rightStick.angle !== null) {
                    aimAngle = gp.state.rightStick.angle;
                }
                if (gp.state.triggerRT > 0.20 || gp.state.buttons.a || gp.state.buttons.rb) {
                    isShooting = true;
                }
            }

            this.player.update(dt, playerInput, this.worldWidth, this.worldHeight, aimAngle);

            // Disparo continuo al mantener pulsado el gatillo RT, botón A, clic izquierdo o barra espaciadora
            if (isShooting && this.player.canShoot()) {
                const shots = this.player.shoot(this.player.aimAngle);
                if (shots && shots.length > 0) {
                    this.playerShots.push(...shots);
                }
            }

            if (this.player.lives <= 0 && this.state !== 'GAME_OVER') {
                this.gameOver();
                return;
            }
        }

        // 3.5. DRENAR Y ACTUALIZAR PERKS ESPECIALES DEL MODO INFINITO
        const activePilotsForPerks = this.getActivePlayers();
        activePilotsForPerks.forEach(p => {
            if (p.pendingMissiles && p.pendingMissiles.length > 0) {
                this.homingMissiles.push(...p.pendingMissiles);
                p.pendingMissiles = [];
            }
            if (p.pendingFirePatches && p.pendingFirePatches.length > 0) {
                this.plasmaFirePatches.push(...p.pendingFirePatches);
                p.pendingFirePatches = [];
            }
            if (p.pendingEMP) {
                p.pendingEMP = false;
                this.triggerEMPShockwave(p.x + p.width / 2, p.y + p.height / 2);
            }
        });

        // Perk Reflejo Chronos: detectar si balas o enemigos pasan a menos de 55px
        if (this.hasPerk('chronos_reflex') && this.chronosCooldown <= 0 && this.bulletTimeTimer <= 0) {
            let nearMiss = false;
            for (const p of activePilotsForPerks) {
                if (p.isDead || p.lives <= 0) continue;
                const pcx = p.x + p.width / 2;
                const pcy = p.y + p.height / 2;
                for (let k = 0; k < this.enemyShots.length; k++) {
                    const es = this.enemyShots[k];
                    if (Math.hypot(es.x - pcx, es.y - pcy) < 55) {
                        nearMiss = true;
                        break;
                    }
                }
                if (!nearMiss) {
                    for (let k = 0; k < this.enemies.length; k++) {
                        const e = this.enemies[k];
                        if (!e.isDying && Math.hypot(e.x + e.width / 2 - pcx, e.y + e.height / 2 - pcy) < 70) {
                            nearMiss = true;
                            break;
                        }
                    }
                }
                if (nearMiss) break;
            }
            if (nearMiss) {
                this.bulletTimeTimer = 2.5;
                this.chronosCooldown = 14.0;
                window.particleSystem.addFloatingText(this.width / 2, 85, '⏱️ ¡REFLEJO CHRONOS ACTIVADO!', '#00f0ff', 24);
                if (window.soundEngine && window.soundEngine.playCupheadDash) window.soundEngine.playCupheadDash();
                if (window.canvasShake) window.canvasShake.addTrauma(0.4);
            }
        }

        // Actualizar Drones Escolta Avalon
        for (let i = 0; i < this.wingmanDrones.length; i++) {
            const drone = this.wingmanDrones[i];
            const dShot = drone.update(dt, this.enemies, this.boss);
            if (dShot) {
                this.playerShots.push(dShot);
            }
        }

        // Actualizar Micromisiles Guiados
        for (let i = this.homingMissiles.length - 1; i >= 0; i--) {
            const missile = this.homingMissiles[i];
            const alive = missile.update(dt, this.enemies, this.boss);
            if (!alive) {
                this.homingMissiles.splice(i, 1);
                continue;
            }
            let mHit = false;
            for (let j = this.enemies.length - 1; j >= 0; j--) {
                const enemy = this.enemies[j];
                if (!enemy.isDying && this.checkCollision(missile, enemy)) {
                    enemy.takeHit(missile.damage);
                    window.particleSystem.createExplosion(missile.x, missile.y, 22, ['#ffd700', '#ff5500', '#ffffff']);
                    if (window.soundEngine && window.soundEngine.playBossHit) window.soundEngine.playBossHit();
                    this.homingMissiles.splice(i, 1);
                    mHit = true;
                    break;
                }
            }
            if (mHit) continue;
            if (this.boss && !this.boss.isDying && this.checkCollision(missile, this.boss)) {
                this.boss.takeHit(missile.damage);
                window.particleSystem.createExplosion(missile.x, missile.y, 22, ['#ffd700', '#ff5500', '#ffffff']);
                this.score += 20;
                this.updateHUD();
                this.homingMissiles.splice(i, 1);
            }
        }

        // Actualizar Estelas Incendiarias de Plasma
        for (let i = this.plasmaFirePatches.length - 1; i >= 0; i--) {
            const patch = this.plasmaFirePatches[i];
            const alive = patch.update(dt);
            if (!alive) {
                this.plasmaFirePatches.splice(i, 1);
                continue;
            }
            if (patch.burnCooldown <= 0) {
                for (let j = 0; j < this.enemies.length; j++) {
                    const enemy = this.enemies[j];
                    if (!enemy.isDying) {
                        const dist = Math.hypot(enemy.x + enemy.width / 2 - patch.x, enemy.y + enemy.height / 2 - patch.y);
                        if (dist < patch.radius + 15) {
                            enemy.takeHit(0.5);
                            patch.burnCooldown = 0.25;
                            window.particleSystem.createLaserSparks(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, '#ff5500');
                            break;
                        }
                    }
                }
            }
        }

        // Actualizar Singularidades Gravitatorias
        for (let i = this.singularities.length - 1; i >= 0; i--) {
            const s = this.singularities[i];
            const alive = s.update(dt, this.enemies, this.enemyShots);
            if (!alive) {
                this.singularities.splice(i, 1);
            }
        }

        // 4. PROYECTILES DEL JUGADOR
        for (let i = this.playerShots.length - 1; i >= 0; i--) {
            const shot = this.playerShots[i];
            shot.update(dt, this.worldWidth, this.worldHeight);
            if (shot.isOffScreen(this.worldWidth, this.worldHeight, this.camera)) {
                this.playerShots.splice(i, 1);
            }
        }

        // 5. SPAWNING OMNIDIRECCIONAL DESDE LOS CUATRO BORDES (360°)
        if (this.enemiesRemainingToSpawn > 0) {
            this.enemySpawnTimer -= dt;
            if (this.enemySpawnTimer <= 0) {
                this.enemySpawnTimer = this.enemySpawnInterval;
                this.spawnedCountInWave++;

                // Elegir aleatoriamente uno de los cuatro lados exteriores a la cámara
                const side = Math.floor(Math.random() * 4);
                let spawnX, spawnY;
                const cam = this.camera;
                const margin = 80;

                switch (side) {
                    case 0:
                        spawnX = cam.x + Math.random() * this.width;
                        spawnY = cam.y - margin;
                        break;
                    case 1:
                        spawnX = cam.x + Math.random() * this.width;
                        spawnY = cam.y + this.height + margin;
                        break;
                    case 2:
                        spawnX = cam.x - margin;
                        spawnY = cam.y + Math.random() * this.height;
                        break;
                    case 3:
                    default:
                        spawnX = cam.x + this.width + margin;
                        spawnY = cam.y + Math.random() * this.height;
                        break;
                }

                spawnX = Math.max(20, Math.min(this.worldWidth - 80, spawnX));
                spawnY = Math.max(20, Math.min(this.worldHeight - 80, spawnY));

                if (this.gameMode === 'story' && this.stageWave === 1) {
                    // OLEADA 1: Cazas básicos y exploradores
                    if (Math.random() < 0.45) {
                        this.enemies.push(new window.ScoutEnemy(spawnX, spawnY, this.currentStage));
                    } else {
                        this.enemies.push(new window.Enemy(spawnX, spawnY, this.currentStage));
                    }
                } else if (this.gameMode === 'story' && this.stageWave === 2) {
                    // OLEADA 2: Horda pesada (Drones Kamikaze, Cruceros Pesados, Elites y Exploradores)
                    const r = Math.random();
                    if (r < 0.28) {
                        this.enemies.push(new window.EliteEnemy(spawnX, spawnY, this.currentStage + 1));
                    } else if (r < 0.55) {
                        this.enemies.push(new window.HeavyCruiserEnemy(spawnX, spawnY, this.currentStage + 1));
                    } else if (r < 0.78) {
                        this.enemies.push(new window.KamikazeDrone(spawnX, spawnY, this.currentStage + 1));
                    } else {
                        this.enemies.push(new window.ScoutEnemy(spawnX, spawnY, this.currentStage + 1));
                    }
                } else {
                    // Modo Infinito
                    if (this.spawnedCountInWave % 4 === 0) {
                        this.enemies.push(new window.EliteEnemy(spawnX, spawnY, this.wave));
                        if (window.soundEngine.playBossHit) window.soundEngine.playBossHit();
                    } else if (this.wave >= 3 && Math.random() < 0.28) {
                        this.enemies.push(new window.KamikazeDrone(spawnX, spawnY, this.wave));
                    } else if (this.wave >= 2 && Math.random() < 0.35) {
                        this.enemies.push(new window.HeavyCruiserEnemy(spawnX, spawnY, this.wave));
                    } else if (this.wave >= 1 && Math.random() < 0.35) {
                        this.enemies.push(new window.ScoutEnemy(spawnX, spawnY, this.wave));
                    } else {
                        this.enemies.push(new window.Enemy(spawnX, spawnY, this.wave));
                    }
                }
                this.enemiesRemainingToSpawn--;
            }
        }

        // 6. ACTUALIZAR ENEMIGOS OMNIDIRECCIONALES (Persiguen al piloto vivo más cercano)
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const enemy = this.enemies[i];
            const targetP = this.getClosestLivingPlayer(enemy.x, enemy.y);
            const tX = targetP ? targetP.x + targetP.width / 2 : this.worldWidth / 2;
            const tY = targetP ? targetP.y + targetP.height / 2 : this.worldHeight / 2;

            enemy.update(dt, tX, tY, this.worldWidth, this.worldHeight);

            if (enemy.canShoot()) {
                const eShot = enemy.shoot(tX, tY);
                if (Array.isArray(eShot)) {
                    this.enemyShots.push(...eShot);
                } else if (eShot) {
                    this.enemyShots.push(eShot);
                }
            }

            if (enemy.isOffScreen(this.worldWidth, this.worldHeight, this.camera)) {
                this.enemies.splice(i, 1);
                continue;
            }

            // Enemigo destruido
            if (enemy.isDead()) {
                this.combo++;
                this.comboTimer = this.comboMaxTime;
                const comboMult = Math.min(4, 1 + Math.floor(this.combo / 3));
                this.score += enemy.points * comboMult;
                if (comboMult > 1) {
                    window.particleSystem.addFloatingText(enemy.x + enemy.width / 2, enemy.y - 12, `COMBO x${comboMult}!`, '#ffd700');
                }

                // Perk: Sifón Vampírico (1 Corazón cada 35 bajas en modo infinito)
                if (this.hasPerk('vampiric_siphon')) {
                    this.vampiricKills++;
                    if (this.vampiricKills >= 35) {
                        this.vampiricKills = 0;
                        const pilots = this.getActivePlayers();
                        pilots.forEach(p => {
                            if (p.lives < p.maxLives) {
                                p.lives++;
                            } else {
                                p.hasShield = true;
                                p.shieldTimer = Math.max(p.shieldTimer, 16.0);
                            }
                        });
                        if (window.soundEngine && window.soundEngine.playPowerup) window.soundEngine.playPowerup();
                        window.particleSystem.createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, 35, ['#39ff14', '#ffffff']);
                        window.particleSystem.addFloatingText(enemy.x + enemy.width / 2, enemy.y - 18, '🩸 SIFÓN VAMPÍRICO (+VIDA/ESCUDO)', '#39ff14', 16);
                    }
                }

                // Perk: Generador de Singularidad (en élites o combo >= 4)
                if (this.hasPerk('singularity_nova')) {
                    if (enemy instanceof window.EliteEnemy || this.combo >= 4) {
                        this.singularities.push(new window.GravitationalSingularity(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2));
                        if (window.soundEngine && window.soundEngine.playBossHit) window.soundEngine.playBossHit();
                        window.particleSystem.addFloatingText(enemy.x + enemy.width / 2, enemy.y - 15, '🌌 SINGULARIDAD', '#8b5cf6', 16);
                    }
                }

                // Generar botín físico de monedas galácticas (duplicado si está activo el perk Midas)
                const coinMult = this.hasPerk('midas_frenzy') ? 2 : 1;
                if (enemy instanceof window.EliteEnemy) {
                    this.spawnCoins(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, (8 + Math.floor(Math.random() * 5)) * coinMult, 10);
                } else if (enemy instanceof window.HeavyCruiserEnemy || enemy instanceof window.KamikazeDrone) {
                    this.spawnCoins(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, (3 + Math.floor(Math.random() * 3)) * coinMult, 10);
                } else {
                    this.spawnCoins(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, (1 + Math.floor(Math.random() * 2)) * coinMult, 10);
                }

                this.updateHUD();
                this.enemies.splice(i, 1);
                continue;
            }

            // Colisión directa con naves del jugador
            const activePilots = this.getActivePlayers();
            for (const pilot of activePilots) {
                if (!enemy.isDying && !pilot.isDead && pilot.lives > 0 && this.checkCollision(enemy, pilot)) {
                    pilot.takeDamage();
                    this.combo = 0;
                    enemy.takeHit();
                    this.updateHUD();
                    break;
                }
            }
        }

        // Comprobar si la horda fue derrotada y avanzar de oleada o activar el Jefe
        if (this.enemiesRemainingToSpawn === 0 && this.enemies.length === 0 && !this.boss && this.state === 'PLAYING' && !this.isWaveClearing) {
            if (this.gameMode === 'story') {
                if (this.stageWave === 1) {
                    this.isWaveClearing = true;
                    if (window.soundEngine) window.soundEngine.playVictory();
                    window.particleSystem.addFloatingText(this.width / 2, this.height / 2 - 30, '¡OLEADA 1 SUPERADA!', '#39ff14', 28);
                    setTimeout(() => {
                        this.isWaveClearing = false;
                        if (this.state === 'PLAYING') {
                            this.setupWave(2);
                        }
                    }, 2200);
                    return;
                } else if (this.stageWave === 2) {
                    this.isWaveClearing = true;
                    if (window.soundEngine) window.soundEngine.playVictory();
                    window.particleSystem.addFloatingText(this.width / 2, this.height / 2 - 30, '¡OLEADA 2 SUPERADA!', '#ffd700', 28);
                    setTimeout(() => {
                        this.isWaveClearing = false;
                        if (this.state === 'PLAYING') {
                            this.setupWave(3);
                        }
                    }, 2200);
                    return;
                }
            } else {
                // En modo infinito: activar jefe
                this.triggerBossPhase();
                return;
            }
        }

        // 7. ACTUALIZAR JEFE FINAL EN LA ARENA
        if (this.boss) {
            const bossTarget = this.getClosestLivingPlayer(this.boss.x, this.boss.y);
            const bTargetX = bossTarget ? bossTarget.x + bossTarget.width / 2 : this.worldWidth / 2;
            const bTargetY = bossTarget ? bossTarget.y + bossTarget.height / 2 : this.worldHeight / 2;

            const bossShots = this.boss.update(dt, bTargetX, bTargetY, this.worldWidth, this.worldHeight, this.camera, this.width, this.height);
            if (bossShots && bossShots.length > 0) {
                this.enemyShots.push(...bossShots);
            }
            this.updateBossHealthUI();

            const activePilots = this.getActivePlayers();
            for (const pilot of activePilots) {
                if (!this.boss.isDying && !pilot.isDead && pilot.lives > 0 && this.checkCollision(this.boss, pilot)) {
                    if (this.boss.actionState === 'DASH' || this.boss.actionState === 'DIVE') {
                        pilot.takeDamage();
                        this.combo = 0;
                        this.updateHUD();
                    } else {
                        const bCx = this.boss.x + this.boss.width / 2;
                        const bCy = this.boss.y + this.boss.height / 2;
                        const pCx = pilot.x + pilot.width / 2;
                        const pCy = pilot.y + pilot.height / 2;
                        const angle = Math.atan2(bCy - pCy, bCx - pCx);
                        const pushDist = 12;
                        this.boss.x += Math.cos(angle) * pushDist;
                        this.boss.y += Math.sin(angle) * pushDist;
                        if (this.boss.pickRandomWaypoint) {
                            this.boss.pickRandomWaypoint(pCx, pCy, this.camera, this.width, this.height);
                        }
                    }
                    break;
                }
            }

            // Jefe derrotado
            if (this.boss.isDead()) {
                if (window.gamepadManager) {
                    window.gamepadManager.vibrate(550, 0.65, 0.85);
                }
                this.score += this.boss.points;
                const totalLives = (this.player ? this.player.lives : 0) + (this.isCoopMode && this.player2 ? this.player2.lives : 0);
                const lifeBonus = totalLives * 250;
                this.score += lifeBonus;

                // Recompensa consolidada de monedas galácticas por abatir al jefe (una sola moneda con valor de 35 a 50 monedas juntas)
                const bossCoinMult = this.hasPerk('midas_frenzy') ? 2 : 1;
                this.spawnCoins(this.boss.x + this.boss.width / 2, this.boss.y + this.boss.height / 2, (35 + Math.floor(Math.random() * 15)) * bossCoinMult, 10);

                this.powerups.push(new window.Powerup(this.boss.x + 10, this.boss.y, 'BLASTER'));
                this.powerups.push(new window.Powerup(this.boss.x + 35, this.boss.y, 'SHIELD'));
                this.powerups.push(new window.Powerup(this.boss.x + 60, this.boss.y, 'HEAL'));
                if (this.isCoopMode) {
                    this.powerups.push(new window.Powerup(this.boss.x - 20, this.boss.y + 15, 'TRIPLE_SHOT'));
                    this.powerups.push(new window.Powerup(this.boss.x + 85, this.boss.y + 15, 'RAPID'));
                }

                this.boss = null;
                if (this.dom.bossHealthContainer) this.dom.bossHealthContainer.classList.add('hidden');
                this.updateHUD();
                this.waveVictory(lifeBonus);
                return;
            }
        }

        // 8. ACTUALIZAR PROYECTILES ENEMIGOS
        for (let i = this.enemyShots.length - 1; i >= 0; i--) {
            const eShot = this.enemyShots[i];
            eShot.update(dt);

            let hit = false;
            const activePilots = this.getActivePlayers();
            for (const pilot of activePilots) {
                if (!pilot.isDead && pilot.lives > 0 && this.checkCollision(eShot, pilot)) {
                    pilot.takeDamage();
                    this.combo = 0;
                    this.enemyShots.splice(i, 1);
                    this.updateHUD();
                    hit = true;
                    break;
                }
            }
            if (hit) continue;

            if (eShot.isOffScreen(this.worldWidth, this.worldHeight, this.camera)) {
                this.enemyShots.splice(i, 1);
            }
        }

        // 9. COLISIÓN: PROYECTILES DEL JUGADOR VS ENEMIGOS
        for (let i = this.playerShots.length - 1; i >= 0; i--) {
            const pShot = this.playerShots[i];
            let hit = false;

            for (let j = this.enemies.length - 1; j >= 0; j--) {
                const enemy = this.enemies[j];
                if (!enemy.isDying && this.checkCollision(pShot, enemy)) {
                    // Soporte de Proyectiles Perforantes
                    if (pShot.piercesRemaining > 0) {
                        if (!pShot.hitEntities.has(enemy)) {
                            pShot.hitEntities.add(enemy);
                            pShot.piercesRemaining--;
                            const drop = enemy.takeHit(pShot.damage || 1);
                            if (drop instanceof window.Powerup) {
                                this.powerups.push(drop);
                            }
                            if (pShot.isExplosive) {
                                this.triggerPlasmaNova(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, pShot.damage * 0.6);
                            }
                            if (pShot.piercesRemaining <= 0) {
                                this.playerShots.splice(i, 1);
                            }
                            hit = true;
                            break;
                        }
                    } else {
                        const drop = enemy.takeHit(pShot.damage || 1);
                        if (drop instanceof window.Powerup) {
                            this.powerups.push(drop);
                        }
                        if (pShot.isExplosive) {
                            this.triggerPlasmaNova(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, pShot.damage * 0.6);
                        }
                        this.playerShots.splice(i, 1);
                        hit = true;
                        break;
                    }
                }
            }

            if (hit) continue;

            // Colisión con el Jefe Final
            if (this.boss && !this.boss.isDying && this.checkCollision(pShot, this.boss)) {
                this.boss.takeHit(pShot.damage || 1);
                if (pShot.isExplosive) {
                    this.triggerPlasmaNova(this.boss.x + this.boss.width / 2, this.boss.y + this.boss.height / 2, pShot.damage * 0.6);
                }
                this.score += 15;
                this.updateHUD();
                this.playerShots.splice(i, 1);
            }
        }

        // 10. POWER-UPS: ATRACCIÓN MAGNÉTICA Y RECOLECCIÓN
        for (let i = this.powerups.length - 1; i >= 0; i--) {
            const p = this.powerups[i];
            const targetP = this.getClosestLivingPlayer(p.x, p.y);
            const targetX = targetP ? targetP.x + targetP.width / 2 : this.worldWidth / 2;
            const targetY = targetP ? targetP.y + targetP.height / 2 : this.worldHeight / 2;
            p.update(dt, targetX, targetY);

            let collected = false;
            const activePilots = this.getActivePlayers();
            for (const pilot of activePilots) {
                if (!pilot.isDead && pilot.lives > 0 && this.checkCollision(p, pilot)) {
                    pilot.applyPowerup(p);
                    this.score += 200;
                    this.updateHUD();
                    this.powerups.splice(i, 1);
                    collected = true;
                    break;
                }
            }
            if (collected) continue;

            if (p.isOffScreen(this.worldWidth, this.worldHeight, this.camera)) {
                this.powerups.splice(i, 1);
            }
        }

        // 11. MONEDAS ESPACIALES: ATRACCIÓN MAGNÉTICA Y RECOGIDA FÍSICA
        const activePilotsForCoins = this.getActivePlayers();
        const magnetUpgradeLvl = (this.shopUpgrades && this.shopUpgrades.magnet) || 0;
        const defaultMagnet = 130 + magnetUpgradeLvl * 90;

        for (let i = this.coinsList.length - 1; i >= 0; i--) {
            const coin = this.coinsList[i];
            coin.update(dt, activePilotsForCoins, defaultMagnet);

            let collected = false;
            for (const pilot of activePilotsForCoins) {
                if (!pilot.isDead && pilot.lives > 0 && this.checkCollision(coin, pilot)) {
                    this.coins += coin.value;
                    if (window.soundEngine && window.soundEngine.playCoin) {
                        window.soundEngine.playCoin();
                    }
                    const isHighVal = coin.value >= 80;
                    const textLabel = isHighVal ? `+🪙 MEGA BOTÍN (${coin.value})` : `+🪙 ${coin.value}`;
                    const textColor = coin.value >= 250 ? '#ffb703' : '#ffd700';
                    const textSize = coin.value >= 250 ? 20 : (isHighVal ? 16 : 14);
                    window.particleSystem.createLaserSparks(coin.x + coin.width / 2, coin.y + coin.height / 2, textColor);
                    window.particleSystem.addFloatingText(coin.x + coin.width / 2, coin.y - 12, textLabel, textColor, textSize);
                    if (this.hasPerk('midas_frenzy')) {
                        pilot.frenzyTimer = 2.5;
                        window.particleSystem.addFloatingText(pilot.x + pilot.width / 2, pilot.y - 18, '⚡ FRENESÍ DE MIDAS!', '#ffd700', 13);
                    }
                    this.coinsList.splice(i, 1);
                    this.updateHUD();
                    if (this.isShopOpen) this.updateShopUI();
                    collected = true;
                    break;
                }
            }
            if (collected) continue;

            if (coin.isOffScreen(this.worldWidth, this.worldHeight, this.camera)) {
                this.coinsList.splice(i, 1);
            }
        }
    }

    checkCollision(rect1, rect2) {
        const padding = 6;
        return (
            rect1.x + padding < rect2.x + rect2.width - padding &&
            rect1.x + rect1.width - padding > rect2.x + padding &&
            rect1.y + padding < rect2.y + rect2.height - padding &&
            rect1.y + rect1.height - padding > rect2.y + padding
        );
    }

    draw() {
        // Desplazamiento global del contexto del canvas basado en canvasShake (trauma²)
        const shake = window.canvasShake ? window.canvasShake.getDisplacement() : window.particleSystem.getShakeOffset();
        this.ctx.save();
        this.ctx.translate(shake.x, shake.y);

        // Limpieza y llenado previo del lienzo
        this.ctx.fillStyle = '#030511';
        this.ctx.fillRect(0, 0, this.width, this.height);

        // Renderizar Fondo Táctico de Arena Espacial 5760 x 3240
        this.background.draw(this.ctx, this.camera, this.width, this.height);

        if (this.state !== 'LOGIN') {
            // Aplicar traslación de cámara para el renderizado en espacio de coordenadas del mundo
            this.ctx.save();
            this.ctx.translate(-Math.round(this.camera.x), -Math.round(this.camera.y));

            // Estelas incendiarias y Singularidades en el suelo espacial
            this.plasmaFirePatches.forEach(f => f.draw(this.ctx));
            this.singularities.forEach(s => s.draw(this.ctx));

            // Monedas espaciales holográficas
            this.coinsList.forEach(c => c.draw(this.ctx));

            // Power-ups en el espacio
            this.powerups.forEach(p => p.draw(this.ctx));

            // Proyectiles y Micromisiles guiados
            this.playerShots.forEach(s => s.draw(this.ctx));
            this.homingMissiles.forEach(m => m.draw(this.ctx));
            this.enemyShots.forEach(s => s.draw(this.ctx));

            // Drones escolta Avalon
            this.wingmanDrones.forEach(d => d.draw(this.ctx));

            // Enemigos estándar y élites
            this.enemies.forEach(e => e.draw(this.ctx));

            // Jefe Final
            if (this.boss) {
                this.boss.draw(this.ctx);
            }

            // Jugadores (Soporte individual 1P y cooperativo 2P con nave rosada para P2)
            if (this.isCoopMode) {
                if (this.player1) this.player1.draw(this.ctx);
                if (this.player2) this.player2.draw(this.ctx);

                // Retículas tácticas de fijación de disparo para Jugador 1 y Jugador 2 (sin texto superior)
                const p1HasTarget = this.p1AutoTarget && this.player1 && !this.player1.isDead;
                const p2HasTarget = this.p2AutoTarget && this.player2 && !this.player2.isDead;

                if (p1HasTarget && p2HasTarget) {
                    if (this.p1AutoTarget.entity === this.p2AutoTarget.entity) {
                        // Ambos jugadores fijan el mismo objetivo: retícula dual (cian con anillo magenta)
                        this.drawAutoAimLock(this.p1AutoTarget, '#00f0ff', true);
                    } else {
                        // Objetivos diferentes para cada jugador
                        this.drawAutoAimLock(this.p1AutoTarget, '#00f0ff', false);
                        this.drawAutoAimLock(this.p2AutoTarget, '#ff007f', false);
                    }
                } else if (p1HasTarget) {
                    this.drawAutoAimLock(this.p1AutoTarget, '#00f0ff', false);
                } else if (p2HasTarget) {
                    this.drawAutoAimLock(this.p2AutoTarget, '#ff007f', false);
                }
            } else if (this.player) {
                this.player.draw(this.ctx);
            }

            // Partículas y textos flotantes
            window.particleSystem.draw(this.ctx);

            this.ctx.restore();

            // Distorsión visual de Reflejo Chronos (Vignette de dilatación temporal)
            if (this.bulletTimeTimer > 0) {
                this.ctx.save();
                this.ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
                this.ctx.lineWidth = 6;
                this.ctx.strokeRect(3, 3, this.width - 6, this.height - 6);
                this.ctx.restore();
            }

            // 11. MINIMAPA / RADAR TÁCTICO HOLOGRÁFICO (5760 x 3240)
            if (this.state === 'PLAYING') {
                this.drawTacticalRadar();
            }
        }

        this.ctx.restore();
    }

    // Radar holográfico de navegación en tiempo real
    drawTacticalRadar() {
        const rw = 136;
        const rh = Math.round(rw * (this.worldHeight / this.worldWidth)); // 136 x 76 (16:9)
        const rx = this.width - rw - 14;
        const ry = this.height - rh - 14;

        this.ctx.save();
        // Marco de fondo del radar
        this.ctx.fillStyle = 'rgba(5, 8, 20, 0.78)';
        this.ctx.fillRect(rx, ry, rw, rh);

        // Si la imagen oficial del mapa está cargada, dibujar miniatura con opacidad
        if (this.background && this.background.isImageLoaded && this.background.mapImage.complete) {
            this.ctx.globalAlpha = 0.55;
            this.ctx.drawImage(this.background.mapImage, rx, ry, rw, rh);
            this.ctx.globalAlpha = 1.0;
        }

        // Borde del radar
        this.ctx.strokeStyle = this.boss ? '#ff0055' : 'rgba(0, 240, 255, 0.6)';
        this.ctx.lineWidth = 1.5;
        this.ctx.strokeRect(rx, ry, rw, rh);

        // Cruz tenue en el centro del radar
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        this.ctx.lineWidth = 0.8;
        this.ctx.beginPath();
        this.ctx.moveTo(rx + rw / 2, ry); this.ctx.lineTo(rx + rw / 2, ry + rh);
        this.ctx.moveTo(rx, ry + rh / 2); this.ctx.lineTo(rx + rw, ry + rh / 2);
        this.ctx.stroke();

        // Rectángulo de la cámara (área visible actual)
        const camX = rx + (this.camera.x / this.worldWidth) * rw;
        const camY = ry + (this.camera.y / this.worldHeight) * rh;
        const camW = (this.width / this.worldWidth) * rw;
        const camH = (this.height / this.worldHeight) * rh;
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(camX, camY, camW, camH);

        // Power-ups en el radar (puntos dorados)
        this.ctx.fillStyle = '#ffd700';
        for (let i = 0; i < this.powerups.length; i++) {
            const p = this.powerups[i];
            const px = rx + (p.x / this.worldWidth) * rw;
            const py = ry + (p.y / this.worldHeight) * rh;
            this.ctx.fillRect(px - 1, py - 1, 2, 2);
        }

        // Enemigos en el radar (puntos rojos)
        this.ctx.fillStyle = '#ff0055';
        for (let i = 0; i < this.enemies.length; i++) {
            const e = this.enemies[i];
            const ex = rx + (e.x / this.worldWidth) * rw;
            const ey = ry + (e.y / this.worldHeight) * rh;
            this.ctx.fillRect(ex - 1, ey - 1, 2, 2);
        }

        // Jefe en el radar (punto magenta brillante)
        if (this.boss) {
            const bx = rx + (this.boss.x / this.worldWidth) * rw;
            const by = ry + (this.boss.y / this.worldHeight) * rh;
            this.ctx.fillStyle = '#ff00aa';
            this.ctx.beginPath();
            this.ctx.arc(bx, by, 3, 0, Math.PI * 2);
            this.ctx.fill();
        }

        // Jugadores en el radar
        if (this.isCoopMode) {
            // Jugador 1 (punto cian brillante)
            if (this.player1 && (!this.player1.isDead || this.player1.lives > 0)) {
                const px1 = rx + ((this.player1.x + this.player1.width / 2) / this.worldWidth) * rw;
                const py1 = ry + ((this.player1.y + this.player1.height / 2) / this.worldHeight) * rh;
                this.ctx.fillStyle = '#00f0ff';
                this.ctx.shadowColor = '#00f0ff';
                this.ctx.shadowBlur = 6;
                this.ctx.beginPath();
                this.ctx.arc(px1, py1, 2.5, 0, Math.PI * 2);
                this.ctx.fill();
            }
            // Jugador 2 (punto rosado neón brillante)
            if (this.player2 && (!this.player2.isDead || this.player2.lives > 0)) {
                const px2 = rx + ((this.player2.x + this.player2.width / 2) / this.worldWidth) * rw;
                const py2 = ry + ((this.player2.y + this.player2.height / 2) / this.worldHeight) * rh;
                this.ctx.fillStyle = '#ff007f';
                this.ctx.shadowColor = '#ff007f';
                this.ctx.shadowBlur = 6;
                this.ctx.beginPath();
                this.ctx.arc(px2, py2, 2.5, 0, Math.PI * 2);
                this.ctx.fill();
            }
        } else if (this.player) {
            const px = rx + ((this.player.x + this.player.width / 2) / this.worldWidth) * rw;
            const py = ry + ((this.player.y + this.player.height / 2) / this.worldHeight) * rh;
            this.ctx.fillStyle = '#00f0ff';
            this.ctx.shadowColor = '#00f0ff';
            this.ctx.shadowBlur = 6;
            this.ctx.beginPath();
            this.ctx.arc(px, py, 2.5, 0, Math.PI * 2);
            this.ctx.fill();
        }

        // Etiqueta mínima
        this.ctx.font = '7px monospace';
        this.ctx.fillStyle = 'rgba(0, 240, 255, 0.7)';
        this.ctx.fillText('MAPA 5760x3240', rx + 4, ry - 3);

        this.ctx.restore();
    }

    formatPowerupsHtml(targetPlayer, isP2 = false) {
        if (!targetPlayer) return '';
        let pillsHtml = '';
        const themeColor = isP2 ? '#ff007f' : '#00f0ff';
        if (targetPlayer.blasterLevel === 3) {
            const sec = Math.ceil(targetPlayer.tripleShotTimer || 0);
            pillsHtml += `<span class="powerup-pill" style="color: ${themeColor}; border-color: ${themeColor}; text-shadow: 0 0 6px ${themeColor};">🔱 TRIPLE ${sec > 0 ? `(${sec}s)` : ''}</span>`;
        } else if (targetPlayer.blasterLevel === 2) {
            pillsHtml += `<span class="powerup-pill" style="color: ${themeColor}; border-color: ${themeColor};">⚡ DOBLE</span>`;
        }

        if (targetPlayer.hasShield) {
            const sec = Math.ceil(targetPlayer.shieldTimer || 0);
            pillsHtml += `<span class="powerup-pill" style="color: #39ff14; border-color: #39ff14; text-shadow: 0 0 6px #39ff14;">🛡️ ESCUDO ${sec > 0 ? `(${sec}s)` : ''}</span>`;
        }

        if (targetPlayer.rapidFireTimer > 0) {
            const sec = Math.ceil(targetPlayer.rapidFireTimer);
            pillsHtml += `<span class="powerup-pill" style="color: #ff9900; border-color: #ff9900; text-shadow: 0 0 6px #ff9900;">⏱️ RÁPIDO (${sec}s)</span>`;
        }
        return pillsHtml;
    }

    updateHUD() {
        if (!this.dom.hudScore) return;
        this.dom.hudScore.innerText = String(this.score).padStart(6, '0');
        if (this.gameMode === 'story') {
            this.dom.hudWave.innerText = `ETAPA 0${this.currentStage} · OLEADA ${this.stageWave}/3`;
        } else {
            this.dom.hudWave.innerText = `OLEADA ${this.wave}`;
        }

        if (this.dom.hudModeBadge) {
            if (this.gameMode === 'endless') {
                this.dom.hudModeBadge.innerText = 'INFINITO ♾️';
                this.dom.hudModeBadge.style.borderColor = '#ffd700';
                this.dom.hudModeBadge.style.color = '#ffd700';
                this.dom.hudModeBadge.style.textShadow = '0 0 8px rgba(255, 215, 0, 0.6)';
            } else {
                const stageCfg = (this.STAGES_CONFIG && this.STAGES_CONFIG[this.currentStage - 1]) || { name: 'SECTOR' };
                this.dom.hudModeBadge.innerText = `HISTORIA // ETAPA 0${this.currentStage}`;
                this.dom.hudModeBadge.style.borderColor = '#b026ff';
                this.dom.hudModeBadge.style.color = '#d8b4fe';
                this.dom.hudModeBadge.style.textShadow = '0 0 8px rgba(176, 38, 255, 0.6)';
            }
        }

        if (this.dom.hudCoinsValue) {
            this.dom.hudCoinsValue.innerText = String(this.coins);
        }

        // HUD MODO COOPERATIVO (2 JUGADORES)
        if (this.isCoopMode) {
            // JUGADOR 1 (Alfa / Verde)
            if (this.player1 && this.dom.hudP1Hearts) {
                let heartsStr = '';
                for (let i = 0; i < 3; i++) {
                    heartsStr += (i < this.player1.lives) ? '❤️ ' : '🖤 ';
                }
                if (this.player1.lives <= 0) {
                    heartsStr = '💀 CAÍDO';
                }
                this.dom.hudP1Hearts.innerText = heartsStr.trim();
                if (this.dom.hudP1Powerups) {
                    this.dom.hudP1Powerups.innerHTML = this.formatPowerupsHtml(this.player1, false);
                }
            }

            // JUGADOR 2 (Beta / Rosado)
            if (this.player2 && this.dom.hudP2Hearts) {
                let heartsStr = '';
                for (let i = 0; i < 3; i++) {
                    heartsStr += (i < this.player2.lives) ? '💖 ' : '🖤 ';
                }
                if (this.player2.lives <= 0) {
                    heartsStr = '💀 CAÍDO';
                }
                this.dom.hudP2Hearts.innerText = heartsStr.trim();
                if (this.dom.hudP2Powerups) {
                    this.dom.hudP2Powerups.innerHTML = this.formatPowerupsHtml(this.player2, true);
                }
            }
        } else if (this.player) {
            // MODO 1 JUGADOR
            let heartsStr = '';
            const heartIcon = (this.activeSinglePlayer === 2 || this.player.isPlayer2) ? '💖 ' : '❤️ ';
            for (let i = 0; i < 3; i++) {
                heartsStr += (i < this.player.lives) ? heartIcon : '🖤 ';
            }
            if (this.dom.hudP1Hearts) this.dom.hudP1Hearts.innerText = heartsStr.trim();
            if (this.dom.hudHearts) this.dom.hudHearts.innerText = heartsStr.trim();

            const isP2 = (this.activeSinglePlayer === 2 || this.player.isPlayer2);
            const pills = this.formatPowerupsHtml(this.player, isP2);
            if (this.dom.hudP1Powerups) this.dom.hudP1Powerups.innerHTML = pills;
            if (this.dom.hudPowerupsBar) this.dom.hudPowerupsBar.innerHTML = pills;
        }

        // Medidor de Combo de Bajas
        if (this.dom.hudComboBadge) {
            if (this.combo >= 2) {
                const mult = Math.min(4, 1 + Math.floor(this.combo / 3));
                this.dom.hudComboBadge.innerText = `🔥 COMBO x${mult} (${this.combo})`;
                this.dom.hudComboBadge.classList.remove('hidden');
            } else {
                this.dom.hudComboBadge.classList.add('hidden');
            }
        }

        // Récord
        const scores = window.StorageManager.getHighScores();
        const topScore = scores.length > 0 ? scores[0].score : 0;
        this.dom.hudHighScore.innerText = String(Math.max(this.score, topScore)).padStart(6, '0');
    }

    waveVictory(bonus) {
        this.state = 'VICTORY';
        this.keys.left = false;
        this.keys.right = false;
        this.keys.fire = false;
        window.soundEngine.stopAllMusic(400);
        window.soundEngine.playVictory();
        window.particleSystem.triggerVibrate(18, 0.9, [150, 70, 200, 70, 250]);

        this.dom.victoryModal.classList.remove('hidden');
        this.dom.victoryScoreText.innerText = `${this.score} PTS`;

        // Registrar puntaje de misión superada automáticamente en el Ranking Global (Story y Endless)
        const stageOrWave = (this.gameMode === 'story') ? this.currentStage : this.wave;
        const currentPilotName = (this.pilot && this.pilot.name) ? this.pilot.name : 'PILOTO';
        const currentPilotAvatar = (this.pilot && this.pilot.avatar) ? this.pilot.avatar : 'valkyrie';
        const email = window.StorageManager ? window.StorageManager.getPilotEmail() : '';
        if (window.StorageManager) {
            window.StorageManager.saveScore(currentPilotName, currentPilotAvatar, this.score, stageOrWave, this.gameMode, email);
        }

        if (this.gameMode === 'story') {
            const stageCfg = this.STAGES_CONFIG[this.currentStage - 1] || this.STAGES_CONFIG[0];
            const nextStage = this.currentStage + 1;
            window.StorageManager.setUnlockedStage(nextStage);

            this.dom.victoryWaveText.innerText = `Etapa 0${this.currentStage} Superada · 3 Oleadas Completadas (Bonus Vidas: +${bonus})`;

            if (this.currentStage >= 7) {
                if (this.dom.victoryTitle) this.dom.victoryTitle.innerText = '👑 ¡CAMPAÑA COMPLETADA!';
                if (this.dom.victorySubtitle) this.dom.victorySubtitle.innerText = '¡Has destruido al OMEGA CHRONO-TITAN y liberado todos los sectores de la galaxia!';
                if (this.dom.btnNextWave) {
                    this.dom.btnNextWave.innerText = '🗺️ SELECTOR DE ETAPAS';
                    this.dom.btnNextWave.onclick = () => {
                        this.dom.victoryModal.classList.add('hidden');
                        this.goToLogin();
                        this.openStageSelectModal();
                    };
                }
                if (this.dom.btnVictoryToStageSelect) this.dom.btnVictoryToStageSelect.classList.add('hidden');
                if (this.dom.btnVictoryToMenu) this.dom.btnVictoryToMenu.classList.remove('hidden');
            } else {
                const nextStageCfg = this.STAGES_CONFIG[nextStage - 1] || { name: `SECTOR 0${nextStage}` };
                if (this.dom.victoryTitle) this.dom.victoryTitle.innerText = `¡ETAPA 0${this.currentStage} COMPLETADA!`;
                if (this.dom.victorySubtitle) this.dom.victorySubtitle.innerText = `${stageCfg.name} DESPEJADO · ${stageCfg.bossName} DERROTADO`;
                if (this.dom.btnNextWave) {
                    this.dom.btnNextWave.innerText = `⚡ SIGUIENTE ETAPA: 0${nextStage} ➔`;
                    this.dom.btnNextWave.onclick = () => {
                        this.dom.victoryModal.classList.add('hidden');
                        this.startStage(nextStage);
                    };
                }
                if (this.dom.btnVictoryToStageSelect) {
                    this.dom.btnVictoryToStageSelect.classList.remove('hidden');
                    this.dom.btnVictoryToStageSelect.onclick = () => {
                        this.dom.victoryModal.classList.add('hidden');
                        this.goToLogin();
                        this.openStageSelectModal();
                    };
                }
                if (this.dom.btnVictoryToMenu) this.dom.btnVictoryToMenu.classList.remove('hidden');
            }
        } else {
            // MODO INFINITO
            const bossInfo = window.FinalBoss.getBossInfo(this.wave, this.gameMode);
            this.dom.victoryWaveText.innerText = `Superada Oleada ${this.wave} (Bonus Vidas: +${bonus})`;
            if (this.dom.victoryTitle) this.dom.victoryTitle.innerText = '¡JEFE DERROTADO!';
            if (this.dom.victorySubtitle) this.dom.victorySubtitle.innerText = `${bossInfo.name} DESTRUIDO`;
            if (this.dom.btnNextWave) {
                const availablePerks = this.getAvailablePerks();
                if (this.wave % 5 === 0 && this.draftedPerks.length < 3 && availablePerks.length > 0) {
                    const nextSlot = this.draftedPerks.length + 1;
                    this.dom.btnNextWave.innerText = `⭐ ELEGIR PERK ESPECIAL (${nextSlot}/3) [ENTER / A] ➔`;
                    this.dom.btnNextWave.onclick = () => {
                        this.dom.victoryModal.classList.add('hidden');
                        this.openPerkDraftModal();
                    };
                } else {
                    this.dom.btnNextWave.innerText = 'SIGUIENTE OLEADA ➔';
                    this.dom.btnNextWave.onclick = () => {
                        this.dom.victoryModal.classList.add('hidden');
                        this.nextWave();
                    };
                }
            }
            if (this.dom.btnVictoryToStageSelect) this.dom.btnVictoryToStageSelect.classList.add('hidden');
            if (this.dom.btnVictoryToMenu) this.dom.btnVictoryToMenu.classList.add('hidden');
        }
    }

    gameOver() {
        this.state = 'GAME_OVER';
        this.keys.left = false;
        this.keys.right = false;
        this.keys.fire = false;
        // Reproducir el sonido de muerte original manteniendo la música sonando a menor volumen
        window.soundEngine.attenuateMusicForGameOver(0.28, 650);
        window.soundEngine.playGameOver();
        window.particleSystem.triggerVibrate(18, 0.8, [180, 80, 240]);

        // Guardar inicialmente en local y en segundo plano
        const email = window.StorageManager.getPilotEmail();
        const result = window.StorageManager.saveScore(this.pilot.name, this.pilot.avatar, this.score, this.wave, this.gameMode, email);

        this.dom.gameOverModal.classList.remove('hidden');
        if (this.dom.finalScoreText) this.dom.finalScoreText.innerText = `${this.score} PTS`;
        if (this.dom.finalModeText) this.dom.finalModeText.innerText = (this.gameMode === 'endless') ? 'INFINITO' : 'HISTORIA';
        if (this.dom.finalWaveText) this.dom.finalWaveText.innerText = (this.gameMode === 'story') ? `Etapa 0${this.currentStage} (Oleada ${this.stageWave}/3)` : `Oleada ${this.wave}`;

        if (this.dom.btnGameOverToStageSelect) {
            this.dom.btnGameOverToStageSelect.classList.toggle('hidden', this.gameMode !== 'story');
        }

        // Prellenar campos del formulario de registro
        if (this.dom.inputGameOverPilotName) this.dom.inputGameOverPilotName.value = this.pilot.name || 'PILOTO-01';
        if (this.dom.inputGameOverPilotEmail) this.dom.inputGameOverPilotEmail.value = email || '';

        // Preseleccionar avatar actual
        if (this.dom.gameOverAvatarSelector) {
            const btns = this.dom.gameOverAvatarSelector.querySelectorAll('.avatar-radio-btn');
            btns.forEach(b => {
                b.classList.toggle('selected', b.getAttribute('data-avatar') === (this.pilot.avatar || 'valkyrie'));
            });
        }

        if (this.dom.globalSaveFeedback) {
            this.dom.globalSaveFeedback.classList.add('hidden');
        }

        if (result && result.isNewHigh) {
            if (this.dom.newRecordBadge) this.dom.newRecordBadge.classList.remove('hidden');
        } else {
            if (this.dom.newRecordBadge) this.dom.newRecordBadge.classList.add('hidden');
        }
    }

    async submitScoreFromGameOver() {
        const nameInput = this.dom.inputGameOverPilotName ? this.dom.inputGameOverPilotName.value.trim() : '';
        const emailInput = this.dom.inputGameOverPilotEmail ? this.dom.inputGameOverPilotEmail.value.trim() : '';
        const pilotName = nameInput || this.pilot.name || 'PILOTO';

        this.pilot.name = pilotName.toUpperCase();
        this.pilot.email = emailInput;

        // Guardar perfil localmente y sincronizar
        window.StorageManager.syncPilotProfile(this.pilot);

        if (this.dom.btnSaveGlobalScore) {
            this.dom.btnSaveGlobalScore.disabled = true;
            this.dom.btnSaveGlobalScore.innerHTML = '<span class="btn-icon">⏳</span> <span class="btn-text">REGISTRANDO...</span>';
        }

        try {
            const res = await window.StorageManager.submitGlobalScore({
                name: this.pilot.name,
                email: emailInput,
                score: this.score,
                wave: this.wave,
                mode: this.gameMode,
                avatar: this.pilot.avatar || 'valkyrie'
            });

            if (this.dom.globalSaveFeedback) {
                this.dom.globalSaveFeedback.classList.remove('hidden');
                if (res && res.rank) {
                    this.dom.globalSaveFeedback.innerText = `⭐ ¡REGISTRADO! PUESTO #${res.rank} EN EL SALÓN DE LA FAMA`;
                    window.soundEngine.playVictory();
                } else {
                    this.dom.globalSaveFeedback.innerText = `✅ ¡PUNTAJE REGISTRADO EN EL SALÓN DE LA FAMA!`;
                }
            }
        } catch (e) {
            if (this.dom.globalSaveFeedback) {
                this.dom.globalSaveFeedback.classList.remove('hidden');
                this.dom.globalSaveFeedback.innerText = `💾 Guardado localmente con éxito`;
            }
        } finally {
            if (this.dom.btnSaveGlobalScore) {
                this.dom.btnSaveGlobalScore.disabled = false;
                this.dom.btnSaveGlobalScore.innerHTML = '<span class="btn-icon">✅</span> <span class="btn-text">PUNTAJE ACTUALIZADO</span>';
            }
        }
    }

    // ==========================================
    // ALTERNAR DIMENSIONES DEL PROFESOR (600x650)
    // ==========================================
    toggleAspectMode() {
        this.isRetroProfessorMode = !this.isRetroProfessorMode;
        if (this.dom.cabinet) {
            this.dom.cabinet.classList.toggle('retro-professor-mode', this.isRetroProfessorMode);
        }
        try {
            localStorage.setItem('cosmic_rush_professor_dim', String(this.isRetroProfessorMode));
        } catch (_) {}

        this.updateDimensionButtonLabels();
        this.resizeCanvas();
        const msg = this.isRetroProfessorMode 
            ? '🖥️ DIMENSIONES PROFESOR: 600x650 ACTIVADAS' 
            : '🖥️ DIMENSIONES HD PANTALLA COMPLETA ACTIVADAS';
        window.particleSystem.addFloatingText(this.width / 2, 80, msg, '#00f0ff', 24);
    }

    updateDimensionButtonLabels() {
        const label = this.isRetroProfessorMode ? '🖥️ 600x650 (PROF)' : '🖥️ 16:9 (HD)';
        if (this.dom.btnToggleAspect) this.dom.btnToggleAspect.innerText = label;
        if (this.dom.btnMenuAspectToggle) this.dom.btnMenuAspectToggle.innerText = label;
    }

    // ==========================================
    // EASTER EGG: CÓDIGO KONAMI & TERMINAL
    // ==========================================
    activateKonamiCode() {
        this.konamiActivated = true;
        window.soundEngine.playKonamiSuccess();
        if (window.canvasShake) window.canvasShake.addTrauma(0.8);
        window.particleSystem.createExplosion(this.width / 2, this.height / 2, 50, ['#ffd700', '#ff0077', '#00f0ff', '#ffffff']);

        // Si el juego está en curso, otorga las vidas y mejoras inmediatamente
        if (this.player && !this.player.isDead) {
            this.player.lives += 30;
            this.player.blasterLevel = 3;
            this.player.tripleShotTimer = 999;
            this.player.hasShield = true;
            this.player.shieldTimer = 999;
            this.player.rapidFireTimer = 999;
            this.updateHUD();
        }

        this.showKonamiToast('⭐ ¡CÓDIGO KONAMI ACTIVADO! +30 VIDAS & ARMAS AL MÁXIMO ⭐');
    }

    showKonamiToast(message) {
        if (!this.dom.konamiToast) return;
        this.dom.konamiToast.innerText = message;
        this.dom.konamiToast.style.display = 'block';
        this.dom.konamiToast.classList.remove('hidden');
        if (this.konamiToastTimeout) clearTimeout(this.konamiToastTimeout);
        this.konamiToastTimeout = setTimeout(() => {
            if (this.dom.konamiToast) {
                this.dom.konamiToast.classList.add('hidden');
                this.dom.konamiToast.style.display = 'none';
            }
        }, 4000);
    }

    openCodeTerminal() {
        if (!this.dom.codeModal) return;
        window.soundEngine.playMenuClick();
        this.virtualKonamiSeq = [];
        if (this.dom.virtualKonamiProgress) {
            this.dom.virtualKonamiProgress.innerText = '';
        }
        if (this.dom.codeSecretInput) {
            this.dom.codeSecretInput.value = '';
        }
        if (this.dom.codeFeedbackText) {
            this.dom.codeFeedbackText.innerText = '';
        }
        this.dom.codeModal.classList.remove('hidden');
        if (this.dom.codeSecretInput) this.dom.codeSecretInput.focus();
    }

    closeCodeTerminal() {
        if (this.dom.codeModal) this.dom.codeModal.classList.add('hidden');
    }

    handleVirtualKonamiKey(key) {
        window.soundEngine.playMenuHover();
        if (!this.virtualKonamiSeq) this.virtualKonamiSeq = [];
        this.virtualKonamiSeq.push(key);
        
        const symbols = {
            arrowup: '⬆️',
            arrowdown: '⬇️',
            arrowleft: '⬅️',
            arrowright: '➡️',
            b: 'B',
            a: 'A'
        };
        
        if (this.dom.virtualKonamiProgress) {
            this.dom.virtualKonamiProgress.innerText = this.virtualKonamiSeq.map(k => symbols[k] || k).join(' ');
        }

        const target = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
        if (this.virtualKonamiSeq.length >= target.length) {
            const slice = this.virtualKonamiSeq.slice(-target.length);
            let match = true;
            for (let i = 0; i < target.length; i++) {
                if (slice[i] !== target[i]) {
                    match = false;
                    break;
                }
            }
            if (match) {
                this.activateKonamiCode();
                if (this.dom.codeFeedbackText) {
                    this.dom.codeFeedbackText.style.color = '#ffd700';
                    this.dom.codeFeedbackText.innerText = '⭐ ¡CÓDIGO KONAMI ACEPTADO! +30 VIDAS';
                }
                setTimeout(() => this.closeCodeTerminal(), 1600);
            }
        }
    }

    submitSecretCode() {
        if (!this.dom.codeSecretInput) return;
        const code = this.dom.codeSecretInput.value.trim().toUpperCase();
        if (!code) return;

        if (code === 'KONAMI' || code === '1985' || code === 'VIDAS' || code === 'VIDAS30' || code === 'GODMODE') {
            this.activateKonamiCode();
            if (this.dom.codeFeedbackText) {
                this.dom.codeFeedbackText.style.color = '#ffd700';
                this.dom.codeFeedbackText.innerText = '⭐ ¡CÓDIGO KONAMI ACEPTADO! +30 VIDAS Y OVERDRIVE';
            }
            setTimeout(() => this.closeCodeTerminal(), 1600);
        } else if (code === 'VULCAN' || code === 'VOLCAN') {
            if (window.soundEngine.playMagmaBurst) window.soundEngine.playMagmaBurst();
            if (this.dom.codeFeedbackText) {
                this.dom.codeFeedbackText.style.color = '#ff5500';
                this.dom.codeFeedbackText.innerText = '🌋 ¡MECA-COLOSO TECTÓNICO VULCAN-IV DESBLOQUEADO!';
            }
            this.showKonamiToast('🌋 ¡ENCUENTRO CON VULCAN-IV LISTO!');
            this.wave = 4;
            setTimeout(() => this.closeCodeTerminal(), 1600);
        } else if (code === 'MARVIN' || code === 'LOONEY') {
            window.soundEngine.playMarvinZap();
            if (this.dom.codeFeedbackText) {
                this.dom.codeFeedbackText.style.color = '#39ff14';
                this.dom.codeFeedbackText.innerText = '👽 ¡MARVIN EL MARCIANO: MODULADOR Q-36 DESBLOQUEADO!';
            }
            this.showKonamiToast('👽 ¡ENCUENTRO CON MARVIN EL MARCIANO LISTO!');
            this.wave = 5; // Salto directo a Marvin
            setTimeout(() => this.closeCodeTerminal(), 1600);
        } else if (code === 'SOLARIS' || code === 'SINGULARIDAD') {
            if (window.soundEngine.playVoidWarp) window.soundEngine.playVoidWarp();
            if (this.dom.codeFeedbackText) {
                this.dom.codeFeedbackText.style.color = '#c084fc';
                this.dom.codeFeedbackText.innerText = '🌌 ¡NÉMESIS CUÁNTICA SOLARIS-ZERO DESBLOQUEADA!';
            }
            this.showKonamiToast('🌌 ¡ENCUENTRO CON SOLARIS-ZERO LISTO!');
            this.wave = 6;
            setTimeout(() => this.closeCodeTerminal(), 1600);
        } else if (code === 'OMEGA' || code === 'TITAN') {
            window.soundEngine.playVictory();
            if (this.dom.codeFeedbackText) {
                this.dom.codeFeedbackText.style.color = '#ffd700';
                this.dom.codeFeedbackText.innerText = '👑 ¡COLOSO CELESTIAL OMEGA CHRONO-TITAN DESBLOQUEADO!';
            }
            this.showKonamiToast('👑 ¡ENCUENTRO CON OMEGA TITAN LISTO!');
            this.wave = 7;
            setTimeout(() => this.closeCodeTerminal(), 1600);
        } else if (code === 'ESCUDO' || code === 'SHIELD') {
            window.soundEngine.playPowerup();
            if (this.player && !this.player.isDead) {
                this.player.hasShield = true;
                this.player.shieldTimer = 999;
                this.updateHUD();
            }
            if (this.dom.codeFeedbackText) {
                this.dom.codeFeedbackText.style.color = '#00f0ff';
                this.dom.codeFeedbackText.innerText = '🛡️ ¡ESCUDO CUÁNTICO INFINITO ACTIVADO!';
            }
            this.showKonamiToast('🛡️ ¡ESCUDO CUÁNTICO INFINITO ACTIVADO!');
            setTimeout(() => this.closeCodeTerminal(), 1600);
        } else if (code === 'CUPHEAD' || code === 'DASH') {
            window.soundEngine.playCupheadDash();
            if (this.dom.codeFeedbackText) {
                this.dom.codeFeedbackText.style.color = '#ff0077';
                this.dom.codeFeedbackText.innerText = '🏃 ¡MODO CUPHEAD: DASH Y AGILIDAD EXTREMA!';
            }
            if (this.player && !this.player.isDead) {
                this.player.tripleShotTimer = 999;
                this.player.rapidFireTimer = 999;
                this.updateHUD();
            }
            this.showKonamiToast('🏃 ¡MODO CUPHEAD Y DASH ACTIVADO!');
            setTimeout(() => this.closeCodeTerminal(), 1600);
        } else {
            if (this.dom.codeFeedbackText) {
                this.dom.codeFeedbackText.style.color = '#ff0055';
                this.dom.codeFeedbackText.innerText = '❌ CÓDIGO INVÁLIDO. PRUEBA: "KONAMI", "MARVIN" O "ESCUDO"';
            }
        }
    }

    // ==========================================
    // SISTEMA DE AUTENTICACIÓN Y PERFIL DE PILOTO
    // ==========================================
    openLoginModal() {
        if (!this.dom.loginModal) return;
        window.soundEngine.playMenuClick();
        
        if (this.dom.inputLoginPilotName) {
            this.dom.inputLoginPilotName.value = this.pilot.name || 'PILOTO-01';
        }
        if (this.dom.inputLoginPilotEmail) {
            this.dom.inputLoginPilotEmail.value = this.pilot.email || window.StorageManager.getPilotEmail() || '';
        }
        if (this.dom.loginFeedback) {
            this.dom.loginFeedback.innerText = '';
        }

        if (this.dom.loginAvatarSelector) {
            const btns = this.dom.loginAvatarSelector.querySelectorAll('.avatar-radio-btn');
            btns.forEach(b => {
                const avId = b.getAttribute('data-avatar');
                b.classList.toggle('selected', avId === this.pilot.avatar);
            });
        }

        this.updateLoginCardInfo();
        this.dom.loginModal.classList.remove('hidden');
        if (this.dom.inputLoginPilotName) this.dom.inputLoginPilotName.focus();
    }

    closeLoginModal() {
        if (this.dom.loginModal) {
            this.dom.loginModal.classList.add('hidden');
        }
    }

    updateLoginCardInfo() {
        const avatars = (window.StorageManager && Array.isArray(window.StorageManager.AVATARS))
            ? window.StorageManager.AVATARS
            : [{ id: 'valkyrie', name: 'Valkyrie', insignia: '⚡', color: '#00f0ff' }];
        const av = avatars.find(a => a && a.id === this.pilot.avatar) || avatars[0];
        
        if (this.dom.loginAvatarPreview) {
            this.dom.loginAvatarPreview.innerText = av.insignia;
            this.dom.loginAvatarPreview.style.borderColor = av.color;
            this.dom.loginAvatarPreview.style.boxShadow = `0 0 14px ${av.color}`;
        }
        if (this.dom.loginCallsignDisplay) {
            this.dom.loginCallsignDisplay.innerText = this.pilot.name;
        }

        const scores = window.StorageManager.getHighScores();
        const topScore = (scores && scores[0] && scores[0].score) || 0;
        let rankTitle = 'RECLUTA ESPACIAL';
        if (topScore >= 50000) rankTitle = '👑 LEYENDA CÓSMICA VIVIENTE';
        else if (topScore >= 30000) rankTitle = '⚡ AS DE LA GALAXIA';
        else if (topScore >= 15000) rankTitle = '⚔️ COMANDANTE DE ASALTO';
        else if (topScore >= 5000) rankTitle = '🎖️ CADETE DE COMBATE';

        if (this.dom.loginRankDisplay) {
            this.dom.loginRankDisplay.innerText = `RANGO: ${rankTitle}`;
        }
        if (this.dom.loginStatsDisplay) {
            this.dom.loginStatsDisplay.innerText = `Mejor Récord: ${topScore.toLocaleString()} PTS | Misiones: ${scores.length}`;
        }
    }

    async savePilotProfileFromModal() {
        const name = (this.dom.inputLoginPilotName ? this.dom.inputLoginPilotName.value : '').trim().toUpperCase() || 'PILOTO-01';
        const email = (this.dom.inputLoginPilotEmail ? this.dom.inputLoginPilotEmail.value : '').trim();
        
        this.pilot.name = name;
        this.pilot.email = email;
        
        // Guardar local y sincronizar con backend
        window.StorageManager.saveActivePilot(this.pilot);
        window.StorageManager.syncPilotProfile(this.pilot);

        window.soundEngine.playPowerup();
        this.updatePilotMenuDisplay();
        this.updateLoginCardInfo();

        if (this.dom.loginFeedback) {
            this.dom.loginFeedback.style.color = '#39ff14';
            this.dom.loginFeedback.innerText = `✅ ¡SESIÓN ACTIVA COMO ${name}! DATOS REGISTRADOS`;
        }

        setTimeout(() => {
            this.closeLoginModal();
        }, 1100);
    }

    logoutPilot() {
        window.soundEngine.playMenuClick();
        this.pilot = {
            name: 'PILOTO-01',
            avatar: 'valkyrie',
            email: ''
        };
        window.StorageManager.saveActivePilot(this.pilot);
        if (this.dom.inputLoginPilotName) this.dom.inputLoginPilotName.value = 'PILOTO-01';
        if (this.dom.inputLoginPilotEmail) this.dom.inputLoginPilotEmail.value = '';
        
        this.updatePilotMenuDisplay();
        this.updateLoginCardInfo();

        if (this.dom.loginFeedback) {
            this.dom.loginFeedback.style.color = '#ffd700';
            this.dom.loginFeedback.innerText = 'ℹ️ SESIÓN CERRADA. INDICATIVO REINICIADO A PILOTO-01';
        }
    }

    updatePilotMenuDisplay() {
        const avatars = (window.StorageManager && Array.isArray(window.StorageManager.AVATARS))
            ? window.StorageManager.AVATARS
            : [{ id: 'valkyrie', name: 'Valkyrie', insignia: '⚡', color: '#00f0ff' }];
        const av = avatars.find(a => a && a.id === this.pilot.avatar) || avatars[0];
        
        if (this.dom.menuActivePilotTag) {
            this.dom.menuActivePilotTag.innerText = `${av.insignia} ${this.pilot.name}`;
            this.dom.menuActivePilotTag.style.borderColor = av.color;
            this.dom.menuActivePilotTag.style.color = av.color;
        }
        if (this.dom.hudPilotName) this.dom.hudPilotName.innerText = this.pilot.name;
        if (this.dom.hudPilotBadge) {
            this.dom.hudPilotBadge.innerText = av.insignia;
            this.dom.hudPilotBadge.style.color = av.color;
        }
        if (this.dom.inputGameOverPilotName) {
            this.dom.inputGameOverPilotName.value = this.pilot.name;
        }
    }

    // ==========================================
    // SALÓN DE LA FAMA (RÉCORDS LOCALES)
    // ==========================================
    openLeaderboard() {
        if (!this.dom.leaderboardModal) return;
        window.soundEngine.playMenuClick();
        this.dom.leaderboardModal.classList.remove('hidden');
        this.renderLeaderboardUI();
    }

    closeLeaderboard() {
        if (this.dom.leaderboardModal) {
            this.dom.leaderboardModal.classList.add('hidden');
        }
    }

    async renderLeaderboardUI() {
        if (!this.dom.recordsList) return;
        let list = await window.StorageManager.fetchGlobalScores(this.leaderboardFilter);
        this.renderScoresList(list);
    }

    renderScoresList(list) {
        if (!this.dom.recordsList) return;
        this.dom.recordsList.innerHTML = '';

        if (!list || list.length === 0) {
            this.dom.recordsList.innerHTML = `
                <div style="text-align: center; padding: 32px 16px; color: #94a3b8; font-family: var(--arcade-font); line-height: 1.6;">
                    <div style="font-size: 1.8rem; margin-bottom: 8px;">🛸</div>
                    <div style="color: #ffd700; font-size: 0.75rem; margin-bottom: 6px; letter-spacing: 0.5px;">AÚN NO HAY RÉCORDS REGISTRADOS</div>
                    <div style="font-size: 0.62rem; color: #64748b; max-width: 380px; margin: 0 auto;">¡Completa una misión para ser el primer piloto en grabar tu nombre en el Salón de la Fama!</div>
                </div>
            `;
            return;
        }

        const avatars = (window.StorageManager && Array.isArray(window.StorageManager.AVATARS))
            ? window.StorageManager.AVATARS
            : [{ id: 'valkyrie', name: 'Valkyrie', insignia: '⚡', color: '#00f0ff' }];
        const defaultAvatar = avatars[0];

        list.slice(0, 50).forEach((item, idx) => {
            const row = document.createElement('div');
            row.className = 'record-item-grid';

            const rankNum = idx + 1;
            const rankBadge = rankNum === 1 ? '🥇' : rankNum === 2 ? '🥈' : rankNum === 3 ? '🥉' : `#${rankNum}`;
            const rankColor = rankNum === 1 ? '#ffd700' : rankNum === 2 ? '#cbd5e1' : rankNum === 3 ? '#cd7f32' : '#94a3b8';

            const avatarId = item.pilotAvatar || item.avatar || 'valkyrie';
            const avatarInfo = avatars.find(a => a.id === avatarId) || defaultAvatar;

            const name = item.pilotName || item.name || 'PILOTO';
            const mode = (item.mode === 'endless') ? 'INFINITO' : 'HISTORIA';
            const date = item.date || '';

            row.innerHTML = `
                <span class="record-rank" style="color: ${rankColor};">${rankBadge}</span>
                <div class="record-pilot">
                    <span class="record-pilot-name">
                        <span style="color: ${avatarInfo.color}; margin-right: 4px;">${avatarInfo.insignia}</span>
                        ${name}
                    </span>
                    <span class="record-pilot-meta">${mode} ${date ? '• ' + date : ''}</span>
                </div>
                <span class="record-score">${(item.score || 0).toLocaleString()} PTS</span>
                <span class="record-wave">OL. ${item.wave || 1}</span>
            `;
            this.dom.recordsList.appendChild(row);
        });
    }

    updateLeaderboardUI() {
        this.renderLeaderboardUI();
    }

    togglePause() {
        if (this.state === 'PLAYING') {
            this.state = 'PAUSED';
            this.dom.pauseOverlay.classList.remove('hidden');
            const curVol = window.soundEngine.getMusicVolume();
            const curVolPct = Math.round(curVol * 100);
            if (this.dom.pauseMusicVolumeSlider) {
                this.dom.pauseMusicVolumeSlider.value = curVolPct;
            }
            if (this.dom.pauseMusicVolumeValText) {
                this.dom.pauseMusicVolumeValText.innerText = `${curVolPct}%`;
            }
            window.soundEngine.pauseMusic();
        } else if (this.state === 'PAUSED') {
            this.state = 'PLAYING';
            this.dom.pauseOverlay.classList.add('hidden');
            window.soundEngine.resumeMusic();
        }
    }

    goToLogin() {
        this.state = 'LOGIN';
        this.keys.left = false;
        this.keys.right = false;
        this.keys.fire = false;
        this.player = null;
        this.enemies = [];
        this.playerShots = [];
        this.enemyShots = [];
        this.powerups = [];
        this.boss = null;
        if (this.dom.bossHealthContainer) this.dom.bossHealthContainer.classList.add('hidden');
        if (this.dom.bossWarningBanner) this.dom.bossWarningBanner.classList.add('hidden');
        this.dom.gameOverModal.classList.add('hidden');
        this.dom.victoryModal.classList.add('hidden');
        this.dom.pauseOverlay.classList.add('hidden');
        this.dom.hudOverlay.classList.add('hidden');
        if (this.dom.codeModal) this.dom.codeModal.classList.add('hidden');
        if (this.dom.leaderboardModal) this.dom.leaderboardModal.classList.add('hidden');
        if (this.dom.loginModal) this.dom.loginModal.classList.add('hidden');
        if (this.dom.playerSelectModal) this.dom.playerSelectModal.classList.add('hidden');
        if (this.dom.stageSelectModal) this.dom.stageSelectModal.classList.add('hidden');
        if (this.dom.shopModal) this.dom.shopModal.classList.add('hidden');
        if (this.dom.perkDraftModal) this.dom.perkDraftModal.classList.add('hidden');
        if (this.dom.mainMenuOverlay) this.dom.mainMenuOverlay.classList.remove('hidden');
        if (this.dom.dangerVignette) this.dom.dangerVignette.classList.remove('active');
        if (window.canvasShake) window.canvasShake.reset();
        this.updatePilotMenuDisplay();
        this.updateLeaderboardUI();
        this.resizeCanvas();
        window.soundEngine.startMainMenuMusic();
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.gameEngine = new CosmicRushEngine();
    window.gameEngine.init();
});
