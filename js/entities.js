/**
 * Game Entities: Player ("La Medusa"), Bullets, Enemies, Boss, Powerups & Parallax
 * Incorporates mechanisms inspired by Thetawave:
 * - Loot / Powerup drops (Blaster upgrades, Rapid Fire Overdrive, Kinetic Shield, Nanobot repairs, Energy Gems)
 * - Dynamic haptic/screen vibrations during difficult phases (Boss enrage, bullet hell, critical health)
 */

// ==========================================
// 1. PROTAGONISTA: LA MEDUSA (PLAYER)
// ==========================================
// ==========================================
// 1. PROTAGONISTA: LA MEDUSA (PLAYER 1 VERDE & PLAYER 2 ROSADO)
// ==========================================
class Player {
    // Generación dinámica y caché de sprites recoloreados en rosado para el Jugador 2
    static initPinkSprites() {
        if (Player.pinkSpritesInitialized) return;
        Player.pinkSpritesInitialized = true;
        Player.cachedPinkSprite = new Image();
        Player.cachedPinkKilledSprite = new Image();
        Player.cachedPinkSpriteReady = false;

        const baseImg = new Image();
        baseImg.crossOrigin = 'anonymous';
        baseImg.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = baseImg.naturalWidth || baseImg.width || 56;
                canvas.height = baseImg.naturalHeight || baseImg.height || 66;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(baseImg, 0, 0);
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imgData.data;
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    const a = data[i + 3];
                    if (a < 12) continue;
                    // Detectar tonos verdes característicos del casco de La Medusa
                    if (g > 35 && g >= r * 0.75) {
                        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
                        // Transformar a rosado neón / magenta vibrante (#ff007f a #ff3399)
                        data[i] = Math.min(255, Math.round(255 * (0.55 + 0.45 * lum)));       // Rojo intenso
                        data[i + 1] = Math.min(255, Math.round(42 * lum + (r > g ? 30 : 5)));   // Verde atenuado
                        data[i + 2] = Math.min(255, Math.round(160 + 95 * lum));              // Azul / Magenta
                    } else if (r > 160 && g > 160 && b > 160) {
                        // Reflejos de cabina: brillo blanco-rosáceo suave
                        data[i] = 255;
                        data[i + 1] = 190;
                        data[i + 2] = 230;
                    }
                }
                ctx.putImageData(imgData, 0, 0);
                Player.cachedPinkSprite.onload = () => {
                    Player.cachedPinkSpriteReady = true;
                };
                Player.cachedPinkSprite.src = canvas.toDataURL();
            } catch (_) {
                Player.cachedPinkSprite.src = 'images/bueno.png';
            }
        };
        baseImg.src = 'images/bueno.png';

        const deadImg = new Image();
        deadImg.crossOrigin = 'anonymous';
        deadImg.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = deadImg.naturalWidth || deadImg.width || 56;
                canvas.height = deadImg.naturalHeight || deadImg.height || 66;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(deadImg, 0, 0);
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imgData.data;
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    const a = data[i + 3];
                    if (a < 12) continue;
                    if (g > 30 && g >= r * 0.75) {
                        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
                        data[i] = Math.min(255, Math.round(255 * (0.55 + 0.45 * lum)));
                        data[i + 1] = Math.min(255, Math.round(40 * lum));
                        data[i + 2] = Math.min(255, Math.round(160 + 95 * lum));
                    }
                }
                ctx.putImageData(imgData, 0, 0);
                Player.cachedPinkKilledSprite.src = canvas.toDataURL();
            } catch (_) {
                Player.cachedPinkKilledSprite.src = 'images/bueno_muerto.png';
            }
        };
        deadImg.src = 'images/bueno_muerto.png';
    }

    // Previsualización para el submenú de selección de escuadrón
    static renderPinkPreviewToCanvas(targetCanvas) {
        if (!targetCanvas) return;
        const ctx = targetCanvas.getContext('2d');
        ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
        
        const drawPreview = (img) => {
            ctx.save();
            ctx.shadowColor = '#ff007f';
            ctx.shadowBlur = 10;
            ctx.drawImage(img, (targetCanvas.width - 50) / 2, (targetCanvas.height - 58) / 2, 50, 58);
            ctx.restore();
        };

        if (Player.cachedPinkSpriteReady && Player.cachedPinkSprite.complete && Player.cachedPinkSprite.naturalWidth > 0) {
            drawPreview(Player.cachedPinkSprite);
        } else {
            const temp = new Image();
            temp.onload = () => {
                ctx.save();
                ctx.filter = 'hue-rotate(275deg) saturate(1.9) brightness(1.05)';
                ctx.shadowColor = '#ff007f';
                ctx.shadowBlur = 10;
                ctx.drawImage(temp, (targetCanvas.width - 50) / 2, (targetCanvas.height - 58) / 2, 50, 58);
                ctx.restore();
            };
            temp.src = 'images/bueno.png';
        }
    }

    constructor(x, y, avatarConfig, playerIndex = 1) {
        Player.initPinkSprites();
        this.width = 56;
        this.height = 66;
        this.x = x - this.width / 2;
        this.y = y - this.height - 20;
        this.speed = 6.5;
        this.lives = 3;
        this.maxLives = 3;
        this.invulnerableTimer = 0;
        this.playerIndex = playerIndex;
        this.isPlayer2 = (playerIndex === 2);
        
        const defaultColor = this.isPlayer2 ? '#ff007f' : '#00f0ff';
        const defaultInsignia = this.isPlayer2 ? '💖' : '⚡';
        const defaultName = this.isPlayer2 ? 'PILOTO-02' : 'PILOTO-01';
        this.avatarConfig = avatarConfig || { color: defaultColor, insignia: defaultInsignia, name: defaultName };
        if (!this.avatarConfig.color) this.avatarConfig.color = defaultColor;

        // Cooldown y Mecánicas de Disparo (Thetawave Blaster System)
        this.shotCooldown = 0;
        this.baseShotInterval = 0.16;
        this.blasterLevel = 1; // 1: Simple, 2: Doble paralelo, 3: Triple abanico
        this.tripleShotTimer = 0;
        this.rapidFireTimer = 0;
        this.hasShield = false;
        this.shieldTimer = 0;
        this.damageMultiplier = 1.0;
        this.magnetRadius = 130;

        // Perks Especiales del Modo Infinito
        this.ricochetPerk = false;
        this.piercingPerk = false;
        this.plasmaNovaPerk = false;
        this.rearFlankPerk = false;
        this.homingMissilesPerk = false;
        this.plasmaFireTrailPerk = false;
        this.empShockwavePerk = false;
        this.pendingEMP = false;
        this.frenzyTimer = 0;
        this.salvoCount = 0;
        this.pendingMissiles = [];
        this.pendingFirePatches = [];
        this.fireTrailTimer = 0;

        // Puntería en 360° (Vector orbital de apuntado)
        this.aimAngle = -Math.PI / 2;

        // Sprites según jugador
        this.sprite = new Image();
        this.sprite.src = 'images/bueno.png';
        this.killedSprite = new Image();
        this.killedSprite.src = 'images/bueno_muerto.png';

        this.isDead = false;
        this.respawnTimer = 0;
        this.thrusterTimer = 0;
        this.criticalHeartbeatTimer = 0;
    }

    drawSpritePink(ctx, sprite, x, y, w, h) {
        if (Player.cachedPinkSpriteReady && Player.cachedPinkSprite.complete && Player.cachedPinkSprite.naturalWidth > 0 && sprite === this.sprite) {
            ctx.drawImage(Player.cachedPinkSprite, x, y, w, h);
        } else if (Player.cachedPinkKilledSprite && Player.cachedPinkKilledSprite.complete && Player.cachedPinkKilledSprite.naturalWidth > 0 && sprite === this.killedSprite) {
            ctx.drawImage(Player.cachedPinkKilledSprite, x, y, w, h);
        } else {
            ctx.save();
            ctx.filter = 'hue-rotate(275deg) saturate(1.9) brightness(1.05)';
            ctx.drawImage(sprite, x, y, w, h);
            ctx.restore();
        }
    }

    update(dt, keys, worldWidth = 5760, worldHeight = 3240, aimAngle) {
        if (aimAngle !== undefined && !isNaN(aimAngle)) {
            this.aimAngle = aimAngle;
        }

        if (this.isDead) {
            if (this.lives > 0) {
                this.respawnTimer -= dt;
                if (this.respawnTimer <= 0) {
                    this.isDead = false;
                    this.invulnerableTimer = 2.0; // 2s de escudo protector tras reaparecer
                }
            }
            return;
        }

        // Movimiento omnidireccional en 8 direcciones o analógico con mando
        let moveX = 0;
        let moveY = 0;
        if (keys && typeof keys.analogX === 'number' && typeof keys.analogY === 'number' && (keys.analogX !== 0 || keys.analogY !== 0)) {
            moveX = keys.analogX;
            moveY = keys.analogY;
            const mag = Math.hypot(moveX, moveY);
            if (mag > 1) {
                moveX /= mag;
                moveY /= mag;
            }
        } else {
            if (keys && keys.left) moveX -= 1;
            if (keys && keys.right) moveX += 1;
            if (keys && keys.up) moveY -= 1;
            if (keys && keys.down) moveY += 1;

            if (moveX !== 0 && moveY !== 0) {
                const norm = 1 / Math.SQRT2;
                moveX *= norm;
                moveY *= norm;
            }
        }

        // Si se provee ángulo de apuntado (ratón, stick derecho o fijación táctica), adoptarlo; sino seguir vector de movimiento
        if (aimAngle !== undefined && !isNaN(aimAngle)) {
            this.aimAngle = aimAngle;
        } else if (moveX !== 0 || moveY !== 0) {
            this.aimAngle = Math.atan2(moveY, moveX);
        }

        // Perk Midas: Frenesí de oro
        if (this.frenzyTimer > 0) this.frenzyTimer -= dt;
        const frenzySpeed = this.frenzyTimer > 0 ? 1.30 : 1.0;
        const moveSpeed = this.speed * frenzySpeed * dt * 60;
        this.x += moveX * moveSpeed;
        this.y += moveY * moveSpeed;

        // Perk: Estela incendiaria de plasma al moverse
        if (this.plasmaFireTrailPerk && (moveX !== 0 || moveY !== 0)) {
            this.fireTrailTimer += dt;
            if (this.fireTrailTimer >= 0.12) {
                this.fireTrailTimer = 0;
                const fireCol = this.isPlayer2 ? '#ff007f' : '#ff5500';
                this.pendingFirePatches.push(new window.PlasmaFirePatch(this.x + this.width / 2, this.y + this.height / 2, fireCol));
            }
        }

        // Delimitación al mapa extendido (5760 x 3240)
        this.x = Math.max(16, Math.min(worldWidth - this.width - 16, this.x));
        this.y = Math.max(16, Math.min(worldHeight - this.height - 16, this.y));

        // Partículas del propulsor de energía (Cian/Verde para P1, Rosado/Magenta para P2)
        this.thrusterTimer += dt;
        if (this.thrusterTimer > 0.04) {
            this.thrusterTimer = 0;
            const cx = this.x + this.width / 2;
            const cy = this.y + this.height - 4;
            const col1 = this.isPlayer2 ? '#ff007f' : '#00f0ff';
            const col2 = this.isPlayer2 ? '#ff3399' : '#0077ff';
            if (window.particleSystem && window.particleSystem.createThrusterFlame) {
                window.particleSystem.createThrusterFlame(cx, cy, col1, col2);
            }
        }

        // Temporizadores de powerups
        if (this.shotCooldown > 0) this.shotCooldown -= dt;
        if (this.invulnerableTimer > 0) this.invulnerableTimer -= dt;
        if (this.rapidFireTimer > 0) this.rapidFireTimer -= dt;

        // Temporizador de escudo temporal
        if (this.hasShield && this.shieldTimer > 0) {
            this.shieldTimer -= dt;
            if (this.shieldTimer <= 0) {
                this.hasShield = false;
            }
        }

        // Temporizador de disparo triple
        if (this.tripleShotTimer > 0) {
            this.tripleShotTimer -= dt;
            if (this.tripleShotTimer <= 0 && this.blasterLevel === 3) {
                this.blasterLevel = 2; // Desciende a cañón doble
            }
        }

        // Vibración periódica si la vida es crítica (1 corazón restante)
        if (this.lives === 1) {
            this.criticalHeartbeatTimer += dt;
            if (this.criticalHeartbeatTimer >= 1.6) {
                this.criticalHeartbeatTimer = 0;
                if (window.particleSystem) window.particleSystem.triggerVibrate(3, 0.15, [40]);
                if (window.soundEngine) window.soundEngine.playCriticalWarning();
            }
        } else {
            this.criticalHeartbeatTimer = 0;
        }
    }

    canShoot() {
        return !this.isDead && this.lives > 0 && this.shotCooldown <= 0;
    }

    shoot(aimAngle) {
        if (!this.canShoot()) return [];
        const angle = (aimAngle !== undefined && !isNaN(aimAngle)) ? aimAngle : this.aimAngle;
        let interval = this.rapidFireTimer > 0 ? 0.08 : this.baseShotInterval;
        if (this.frenzyTimer > 0) {
            interval *= 0.65; // Aumento de cadencia por frenesí de Midas
        }
        this.shotCooldown = interval;
        if (window.soundEngine) window.soundEngine.playPlayerShoot();

        const shots = [];
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;
        const isOverdrive = this.rapidFireTimer > 0;
        const speed = 15.0;
        const shotColor = this.isPlayer2 ? '#ff007f' : (this.avatarConfig.color || '#00f0ff');

        const perpX = -Math.sin(angle);
        const perpY = Math.cos(angle);
        const dmg = this.damageMultiplier || 1.0;

        // Perks especiales de proyectil
        const pierces = this.piercingPerk ? 3 : 0;
        const ricochets = this.ricochetPerk ? 2 : 0;
        const isExplosive = !!this.plasmaNovaPerk;

        if (this.blasterLevel === 1) {
            // Nivel 1: Disparo simple en dirección de puntería
            const spawnX = cx + Math.cos(angle) * 26;
            const spawnY = cy + Math.sin(angle) * 26;
            shots.push(new PlayerShot(spawnX, spawnY, angle, speed, isOverdrive, shotColor, this.playerIndex, dmg, pierces, ricochets, isExplosive));
        } else if (this.blasterLevel === 2) {
            // Nivel 2: Doble cañón de plasma paralelo orientado
            const offset = 12;
            shots.push(new PlayerShot(cx + Math.cos(angle) * 26 + perpX * offset, cy + Math.sin(angle) * 26 + perpY * offset, angle, speed, isOverdrive, shotColor, this.playerIndex, dmg, pierces, ricochets, isExplosive));
            shots.push(new PlayerShot(cx + Math.cos(angle) * 26 - perpX * offset, cy + Math.sin(angle) * 26 - perpY * offset, angle, speed, isOverdrive, shotColor, this.playerIndex, dmg, pierces, ricochets, isExplosive));
        } else {
            // Nivel 3: Triple cañón con dispersión angular
            const spread = 0.26;
            shots.push(new PlayerShot(cx + Math.cos(angle) * 26, cy + Math.sin(angle) * 26, angle, speed, isOverdrive, shotColor, this.playerIndex, dmg, pierces, ricochets, isExplosive));
            shots.push(new PlayerShot(cx + Math.cos(angle - spread) * 26, cy + Math.sin(angle - spread) * 26, angle - spread, speed * 0.96, isOverdrive, shotColor, this.playerIndex, dmg, pierces, ricochets, isExplosive));
            shots.push(new PlayerShot(cx + Math.cos(angle + spread) * 26, cy + Math.sin(angle + spread) * 26, angle + spread, speed * 0.96, isOverdrive, shotColor, this.playerIndex, dmg, pierces, ricochets, isExplosive));
        }

        // Perk: Baterías de Retaguardia (Disparo simultáneo 180° hacia atrás)
        if (this.rearFlankPerk) {
            const rearAngle = angle + Math.PI;
            const rPerpX = -Math.sin(rearAngle);
            const rPerpY = Math.cos(rearAngle);
            shots.push(new PlayerShot(cx + Math.cos(rearAngle) * 22 + rPerpX * 9, cy + Math.sin(rearAngle) * 22 + rPerpY * 9, rearAngle, speed * 0.92, isOverdrive, shotColor, this.playerIndex, dmg * 0.85, pierces, ricochets, isExplosive));
            shots.push(new PlayerShot(cx + Math.cos(rearAngle) * 22 - rPerpX * 9, cy + Math.sin(rearAngle) * 22 - rPerpY * 9, rearAngle, speed * 0.92, isOverdrive, shotColor, this.playerIndex, dmg * 0.85, pierces, ricochets, isExplosive));
        }

        // Perk: Enjambre de Micromisiles Guiados (cada 4 disparos continuos)
        if (this.homingMissilesPerk) {
            this.salvoCount++;
            if (this.salvoCount % 4 === 0) {
                const mColor = this.isPlayer2 ? '#ff007f' : '#ffd700';
                this.pendingMissiles.push(new window.HomingMissile(cx + perpX * 14, cy + perpY * 14, angle - 0.45, mColor, this.playerIndex, dmg * 2.8));
                this.pendingMissiles.push(new window.HomingMissile(cx - perpX * 14, cy - perpY * 14, angle + 0.45, mColor, this.playerIndex, dmg * 2.8));
            }
        }

        return shots;
    }

    // Recoger Powerup
    applyPowerup(powerup) {
        if (window.soundEngine) window.soundEngine.playPowerup();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;
        const primaryCol = this.isPlayer2 ? '#ff007f' : '#00f0ff';

        switch (powerup.type) {
            case 'TRIPLE_SHOT':
            case 'BLASTER':
                this.blasterLevel = 3;
                this.tripleShotTimer = 18.0;
                window.particleSystem.createLaserSparks(cx, cy, primaryCol);
                window.particleSystem.addFloatingText(cx, cy - 15, `🔱 TRIPLE P${this.playerIndex}`, primaryCol, 16);
                break;
            case 'SHIELD':
                this.hasShield = true;
                this.shieldTimer = 16.0;
                window.particleSystem.createLaserSparks(cx, cy, '#39ff14');
                window.particleSystem.addFloatingText(cx, cy - 15, `🛡️ ESCUDO P${this.playerIndex}`, '#39ff14', 16);
                break;
            case 'RAPID':
                this.rapidFireTimer = 10.0;
                window.particleSystem.createLaserSparks(cx, cy, '#ff9900');
                window.particleSystem.addFloatingText(cx, cy - 15, `⚡ SOBRECARGA P${this.playerIndex}`, '#ff9900', 16);
                break;
            case 'HEAL':
                if (this.lives < this.maxLives) {
                    this.lives++;
                    window.particleSystem.createLaserSparks(cx, cy, this.isPlayer2 ? '#ff007f' : '#ff0077');
                    window.particleSystem.addFloatingText(cx, cy - 15, `❤️ +1 VIDA P${this.playerIndex}`, this.isPlayer2 ? '#ff007f' : '#ff0077', 16);
                } else {
                    window.particleSystem.addFloatingText(cx, cy - 15, '+350 PTS', '#ffd700', 16);
                }
                break;
            case 'EMP':
                if (window.soundEngine && window.soundEngine.playBossExplosion) window.soundEngine.playBossExplosion();
                if (window.canvasShake) window.canvasShake.addTrauma(0.55);
                window.particleSystem.createExplosion(cx, cy, 45, [primaryCol, '#ffffff', '#ffd700']);
                window.particleSystem.addFloatingText(cx, cy - 18, '💣 EMP BOMBA', '#b026ff', 18);
                if (window.gameEngine) {
                    window.gameEngine.enemyShots = [];
                    window.gameEngine.enemies.forEach(e => {
                        if (!e.isDying) e.takeHit();
                    });
                }
                break;
            case 'GEM':
                window.particleSystem.createLaserSparks(cx, cy, '#ffd700');
                window.particleSystem.addFloatingText(cx, cy - 15, '💎 +500', '#ffd700', 16);
                break;
        }
    }

    takeDamage() {
        if (this.invulnerableTimer > 0 || this.isDead || this.lives <= 0) return false;

        // Mecanismo de Escudo Cinético de Thetawave: absorbe el impacto completamente
        if (this.hasShield) {
            this.hasShield = false;
            if (window.soundEngine) window.soundEngine.playShieldDeflect();
            if (window.canvasShake) window.canvasShake.addTrauma(0.4);
            if (window.gamepadManager) window.gamepadManager.pulseLight(180);
            window.particleSystem.createExplosion(this.x + this.width / 2, this.y + this.height / 2, 16, ['#39ff14', '#ffffff']);
            window.particleSystem.addFloatingText(this.x + this.width / 2, this.y - 10, '¡ESCUDO ABSORBIÓ DAÑO!', '#39ff14');
            this.invulnerableTimer = 0.8;
            if (this.empShockwavePerk) this.pendingEMP = true;
            return false;
        }

        if (this.empShockwavePerk) this.pendingEMP = true;
        this.lives--;

        // Sacudida global del canvas y vibración háptica del mando
        if (window.gamepadManager) {
            window.gamepadManager.pulseHeavy(this.lives <= 1 ? 450 : 280);
        }

        if (this.lives <= 1) {
            if (window.soundEngine) window.soundEngine.playCriticalWarning();
            if (window.canvasShake) window.canvasShake.addTrauma(0.85);
            window.particleSystem.addFloatingText(this.x + this.width / 2, this.y - 10, `⚠️ ¡P${this.playerIndex} INTEGRIDAD CRÍTICA!`, '#ff0033');
        } else {
            if (window.canvasShake) window.canvasShake.addTrauma(0.65);
        }

        if (window.soundEngine) window.soundEngine.playPlayerHit();
        const explColors = this.isPlayer2 ? ['#ff007f', '#ff3399', '#ffffff'] : ['#00f0ff', '#ff3366', '#ffffff'];
        window.particleSystem.createExplosion(this.x + this.width / 2, this.y + this.height / 2, 28, explColors);

        if (this.blasterLevel > 1) {
            this.blasterLevel--;
        }

        if (this.lives > 0) {
            this.isDead = true;
            this.respawnTimer = 0.8;
        } else {
            this.lives = 0;
            this.isDead = true;
            this.respawnTimer = 0;
            if (window.canvasShake) window.canvasShake.addTrauma(1.0);
            window.particleSystem.addFloatingText(this.x + this.width / 2, this.y - 15, `☠️ ¡P${this.playerIndex} DERRIBADO!`, '#ff0055', 30);
        }
        return true;
    }

    draw(ctx) {
        ctx.save();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;

        if (this.isDead) {
            if (this.lives <= 0) {
                // Estado Derribado / Espectador cooperativo
                ctx.globalAlpha = 0.35;
                if (this.isPlayer2) {
                    this.drawSpritePink(ctx, this.killedSprite, this.x, this.y, this.width, this.height);
                } else {
                    ctx.drawImage(this.killedSprite, this.x, this.y, this.width, this.height);
                }
                ctx.font = '8px "Press Start 2P", monospace';
                ctx.fillStyle = '#ff0055';
                ctx.textAlign = 'center';
                ctx.fillText(`P${this.playerIndex} DERRIBADO`, cx, this.y - 6);
                ctx.restore();
                return;
            } else {
                if (this.isPlayer2) {
                    this.drawSpritePink(ctx, this.killedSprite, this.x, this.y, this.width, this.height);
                } else {
                    ctx.drawImage(this.killedSprite, this.x, this.y, this.width, this.height);
                }
                ctx.restore();
                return;
            }
        }

        // Efecto de parpadeo si es invulnerable tras renacer
        if (this.invulnerableTimer > 0) {
            const blink = Math.floor(this.invulnerableTimer * 14) % 2 === 0;
            if (blink) {
                ctx.globalAlpha = 0.4;
            }
            // Anillo protector temporal
            const ringCol = this.isPlayer2 ? '#ff007f' : (this.avatarConfig.color || '#00f0ff');
            ctx.beginPath();
            ctx.arc(cx, cy, this.width / 2 + 8, 0, Math.PI * 2);
            ctx.strokeStyle = ringCol;
            ctx.lineWidth = 2;
            ctx.shadowColor = ringCol;
            ctx.shadowBlur = 10;
            ctx.stroke();
        }

        // Efecto visual de Escudo Cinético Activo (Thetawave Shield)
        if (this.hasShield) {
            ctx.beginPath();
            ctx.arc(cx, cy, this.width / 2 + 10, 0, Math.PI * 2);
            ctx.strokeStyle = '#39ff14';
            ctx.lineWidth = 3;
            ctx.shadowColor = '#39ff14';
            ctx.shadowBlur = 14;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(cx, cy, this.width / 2 + 6, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(57, 255, 20, 0.15)';
            ctx.fill();
        }

        // Aura de Sobrecarga Rápida (Rapid Fire) o Aura Táctica del Jugador
        const playerThemeColor = this.isPlayer2 ? '#ff007f' : (this.avatarConfig.color || '#00f0ff');
        if (this.rapidFireTimer > 0) {
            ctx.shadowColor = '#ff9900';
            ctx.shadowBlur = 16;
        } else {
            ctx.shadowColor = playerThemeColor;
            ctx.shadowBlur = 8;
        }

        // DIBUJAR NAVE CONSERVANDO SU ORIENTACIÓN ORIGINAL
        if (this.isPlayer2) {
            this.drawSpritePink(ctx, this.sprite, this.x, this.y, this.width, this.height);
        } else {
            ctx.drawImage(this.sprite, this.x, this.y, this.width, this.height);
        }

        // INDICADOR DE DISTINTIVO P1 / P2 SOBRE LA NAVE
        ctx.save();
        ctx.font = '7px "Press Start 2P", monospace';
        ctx.fillStyle = this.isPlayer2 ? '#ff007f' : '#39ff14';
        ctx.textAlign = 'center';
        ctx.shadowColor = this.isPlayer2 ? '#ff007f' : '#39ff14';
        ctx.shadowBlur = 6;
        ctx.fillText(`P${this.playerIndex}`, cx, this.y - 8);
        ctx.restore();

        // DIBUJAR FLECHA INDICADORA DE PUNTERÍA 360° (Al lado del personaje, orbital)
        const arrowDist = 52;
        const arrowX = cx + Math.cos(this.aimAngle) * arrowDist;
        const arrowY = cy + Math.sin(this.aimAngle) * arrowDist;

        ctx.save();
        ctx.translate(arrowX, arrowY);
        ctx.rotate(this.aimAngle);

        const arrowColor = this.rapidFireTimer > 0 ? '#ff9900' : playerThemeColor;
        ctx.shadowColor = arrowColor;
        ctx.shadowBlur = 12;
        ctx.fillStyle = arrowColor;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;

        // Flecha estilizada nítida retro-arcade
        ctx.beginPath();
        ctx.moveTo(14, 0);          // Punta de la flecha
        ctx.lineTo(-6, -8);         // Ala superior
        ctx.lineTo(-2, -3);         // Muesca superior
        ctx.lineTo(-12, -3);        // Cola superior
        ctx.lineTo(-12, 3);         // Cola inferior
        ctx.lineTo(-2, 3);          // Muesca inferior
        ctx.lineTo(-6, 8);          // Ala inferior
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Núcleo brillante interior
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-2, -3);
        ctx.lineTo(-2, 3);
        ctx.closePath();
        ctx.fill();

        ctx.restore();

        // Línea guía sutil punteada hacia el cursor
        ctx.save();
        ctx.strokeStyle = arrowColor;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(this.aimAngle) * 62, cy + Math.sin(this.aimAngle) * 62);
        ctx.lineTo(cx + Math.cos(this.aimAngle) * 160, cy + Math.sin(this.aimAngle) * 160);
        ctx.stroke();
        ctx.restore();

        ctx.restore();
    }
}

// ==========================================
// 2. PROYECTIL DEL JUGADOR (360° VECTORIAL & SOPORTE 1P/2P)
// ==========================================
class PlayerShot {
    constructor(x, y, angle = -Math.PI / 2, speed = 15.0, isOverdrive = false, color = '#00f0ff', playerIndex = 1, damage = 1, pierces = 0, ricochets = 0, isExplosive = false) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.speed = speed;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.width = 18;
        this.height = 18;
        this.isOverdrive = isOverdrive;
        this.color = color;
        this.playerIndex = playerIndex;
        this.damage = damage || 1;
        this.piercesRemaining = pierces || 0;
        this.ricochetsRemaining = ricochets || 0;
        this.isExplosive = !!isExplosive;
        this.hitEntities = new Set();
        this.distanceTraveled = 0;
        this.maxDistance = 2400; // Alcance en mapa 5760x3240
        this.sprite = new Image();
        this.sprite.src = 'images/disparo_bueno.png';
    }

    update(dt, worldWidth = 5760, worldHeight = 3240) {
        const stepX = this.vx * dt * 60;
        const stepY = this.vy * dt * 60;
        this.x += stepX;
        this.y += stepY;
        this.distanceTraveled += Math.hypot(stepX, stepY);

        // Perk: Láseres Cinéticos de Rebote en los bordes de la arena
        if (this.ricochetsRemaining > 0) {
            let bounced = false;
            if ((this.x <= 20 && this.vx < 0) || (this.x >= worldWidth - 20 && this.vx > 0)) {
                this.vx = -this.vx;
                bounced = true;
            }
            if ((this.y <= 20 && this.vy < 0) || (this.y >= worldHeight - 20 && this.vy > 0)) {
                this.vy = -this.vy;
                bounced = true;
            }
            if (bounced) {
                this.angle = Math.atan2(this.vy, this.vx);
                this.ricochetsRemaining--;
                if (window.particleSystem) {
                    window.particleSystem.createLaserSparks(this.x, this.y, '#00f0ff');
                }
            }
        }
    }

    isOffScreen(worldWidth = 5760, worldHeight = 3240, camera) {
        if (this.distanceTraveled > this.maxDistance) return true;
        if (this.ricochetsRemaining <= 0) {
            if (this.x < -100 || this.x > worldWidth + 100 || this.y < -100 || this.y > worldHeight + 100) return true;
        }
        if (camera) {
            const margin = 550;
            const camW = (camera && camera.width) ? camera.width : 1280;
            const camH = (camera && camera.height) ? camera.height : 720;
            if (this.x < camera.x - margin || this.x > camera.x + camW + margin ||
                this.y < camera.y - margin || this.y > camera.y + camH + margin) {
                return true;
            }
        }
        return false;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle + Math.PI / 2);
        const shotColor = this.isOverdrive ? '#ff9900' : (this.color || '#00f0ff');
        ctx.shadowColor = shotColor;
        ctx.shadowBlur = this.isOverdrive ? 14 : (this.piercesRemaining > 0 ? 16 : 9);
        if (this.piercesRemaining > 0) {
            ctx.filter = 'drop-shadow(0 0 6px #b026ff)';
        } else if (this.playerIndex === 2 || this.color === '#ff007f') {
            ctx.filter = 'hue-rotate(275deg) saturate(1.9) brightness(1.1)';
        }
        ctx.drawImage(this.sprite, -this.width / 2, -this.height / 2, this.width, this.height);
        ctx.restore();
    }
}

// ==========================================
// 3. ENEMIGO ESTÁNDAR: BICHOS (ZIG-ZAG)
// ==========================================
class Enemy {
    constructor(startX, startY, wave = 1) {
        this.width = 57;
        this.height = 39;
        this.x = startX;
        this.y = startY;
        
        // Movimiento omnidireccional hacia el jugador en 360°
        this.baseSpeed = 1.8 + Math.min(2.4, wave * 0.25);
        this.vx = 0;
        this.vy = 0;
        this.wobblePhase = Math.random() * Math.PI * 2;
        this.wobbleSpeed = 2.2 + Math.random() * 2.0;

        this.life = 1 + (wave >= 3 ? 1 : 0);
        this.maxLife = this.life;
        this.points = 100 * wave;
        this.wave = wave;

        this.shootCooldown = 1.4 + Math.random() * 3.0 / Math.sqrt(wave);

        // Animación de 8 fotogramas
        this.frames = [];
        for (let i = 1; i <= 8; i++) {
            const img = new Image();
            img.src = `images/malo${i}.png`;
            this.frames.push(img);
        }
        this.currentFrame = Math.floor(Math.random() * 8);
        this.animTimer = 0;

        this.deadSprite = new Image();
        this.deadSprite.src = 'images/malo_muerto.png';
        this.isDying = false;
        this.dyingTimer = 0;
    }

    update(dt, playerX, playerY, worldWidth = 5760, worldHeight = 3240) {
        if (this.isDying) {
            this.dyingTimer -= dt;
            return;
        }

        this.animTimer += dt;
        if (this.animTimer > 0.1) {
            this.animTimer = 0;
            this.currentFrame = (this.currentFrame + 1) % this.frames.length;
        }

        this.wobblePhase += dt * this.wobbleSpeed;

        if (playerX !== undefined && playerY !== undefined) {
            const cx = this.x + this.width / 2;
            const cy = this.y + this.height / 2;
            const dx = playerX - cx;
            const dy = playerY - cy;
            const dist = Math.hypot(dx, dy) || 1;

            const dirX = dx / dist;
            const dirY = dy / dist;

            // Ligera componente serpenteante perpendicular para vuelo orgánico
            const perpX = -dirY * Math.sin(this.wobblePhase) * 0.35;
            const perpY = dirX * Math.sin(this.wobblePhase) * 0.35;

            this.vx = (dirX + perpX) * this.baseSpeed;
            this.vy = (dirY + perpY) * this.baseSpeed;
        }

        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;

        this.x = Math.max(10, Math.min(worldWidth - this.width - 10, this.x));
        this.y = Math.max(10, Math.min(worldHeight - this.height - 10, this.y));

        this.shootCooldown -= dt;
    }

    canShoot() {
        return !this.isDying && this.shootCooldown <= 0;
    }

    shoot(playerX, playerY) {
        this.shootCooldown = 2.0 + Math.random() * 3.0 / Math.sqrt(this.wave);
        window.soundEngine.playEnemyShoot();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;
        
        let vx = 0;
        let vy = 4.8;
        if (playerX !== undefined && playerY !== undefined) {
            const dx = playerX - cx;
            const dy = playerY - cy;
            const dist = Math.hypot(dx, dy) || 1;
            const speed = 4.8 + Math.min(2.5, this.wave * 0.25);
            vx = (dx / dist) * speed;
            vy = (dy / dist) * speed;
        }
        return new EnemyShot(cx - 7, cy - 7, vx, vy);
    }

    takeHit(damage = 1) {
        this.life -= (damage || 1);
        if (this.life <= 0) {
            this.isDying = true;
            this.dyingTimer = 0.12;
            window.soundEngine.playEnemyExplode();
            window.particleSystem.createExplosion(this.x + this.width / 2, this.y + this.height / 2, 22, ['#ff0055', '#ff9900', '#ffff00']);
            window.particleSystem.addFloatingText(this.x + this.width / 2, this.y, `+${this.points}`);

            // Mecanismo de Loot de Thetawave: 25% de probabilidad de soltar un power-up
            if (Math.random() < 0.25) {
                const types = ['BLASTER', 'RAPID', 'SHIELD', 'HEAL', 'GEM'];
                const chosen = types[Math.floor(Math.random() * types.length)];
                return new Powerup(this.x + this.width / 2 - 14, this.y + this.height / 2, chosen);
            }
            return true;
        } else {
            window.soundEngine.playEnemyHit();
            window.particleSystem.createLaserSparks(this.x + this.width / 2, this.y + this.height / 2, '#ff3366');
            return false;
        }
    }

    isOffScreen(worldWidth = 5760, worldHeight = 3240, camera) {
        if (this.x < -200 || this.x > worldWidth + 200 || this.y < -200 || this.y > worldHeight + 200) return true;
        if (camera) {
            const margin = 1600;
            const camW = (camera && camera.width) ? camera.width : 1280;
            const camH = (camera && camera.height) ? camera.height : 720;
            if (this.x < camera.x - margin || this.x > camera.x + camW + margin ||
                this.y < camera.y - margin || this.y > camera.y + camH + margin) {
                return true;
            }
        }
        return false;
    }

    isDead() {
        return this.isDying && this.dyingTimer <= 0;
    }

    draw(ctx) {
        ctx.save();
        if (this.isDying) {
            ctx.drawImage(this.deadSprite, this.x, this.y, this.width, this.height);
        } else {
            const frame = this.frames[this.currentFrame];
            if (frame && frame.complete) {
                ctx.drawImage(frame, this.x, this.y, this.width, this.height);
            }
        }
        ctx.restore();
    }
}

// ==========================================
// 4. ENEMIGO ÉLITE (ELITE ENEMY - 100% DROP DE POWER-UP)
// ==========================================
class EliteEnemy extends Enemy {
    constructor(startX, startY, wave = 1) {
        super(startX, startY, wave);
        this.isElite = true;
        this.width = 66;
        this.height = 46;
        this.life = 4 + Math.floor(wave * 0.7);
        this.maxLife = this.life;
        this.points = 350 * wave;
        this.baseSpeed = 1.4 + Math.min(1.8, wave * 0.2);
        this.shootCooldown = 1.0;
        this.auraTime = 0;
    }

    update(dt, playerX, playerY, worldWidth = 5760, worldHeight = 3240) {
        super.update(dt, playerX, playerY, worldWidth, worldHeight);
        this.auraTime += dt * 4.5;
    }

    shoot(playerX, playerY) {
        this.shootCooldown = 1.8 + Math.random() * 1.5;
        window.soundEngine.playEnemyShoot();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;
        let baseAngle = Math.PI / 2;
        if (playerX !== undefined && playerY !== undefined) {
            baseAngle = Math.atan2(playerY - cy, playerX - cx);
        }
        const speed = 5.2;
        const perpX = -Math.sin(baseAngle) * 12;
        const perpY = Math.cos(baseAngle) * 12;
        return [
            new EnemyShot(cx + perpX - 7, cy + perpY - 7, Math.cos(baseAngle) * speed, Math.sin(baseAngle) * speed),
            new EnemyShot(cx - perpX - 7, cy - perpY - 7, Math.cos(baseAngle) * speed, Math.sin(baseAngle) * speed)
        ];
    }

    takeHit(damage = 1) {
        this.life -= (damage || 1);
        if (this.life <= 0) {
            this.isDying = true;
            this.dyingTimer = 0.22;
            window.soundEngine.playEnemyExplode();
            if (window.canvasShake) window.canvasShake.addTrauma(0.45);
            window.particleSystem.createExplosion(this.x + this.width / 2, this.y + this.height / 2, 36, ['#ffd700', '#ff0077', '#00f0ff', '#ffffff']);
            window.particleSystem.addFloatingText(this.x + this.width / 2, this.y - 14, `¡ÉLITE DESTRUIDO! +${this.points}`, '#ffd700');

            // 100% GARANTÍA DE DROP DE POWER-UP DE ALTO NIVEL
            const eliteDrops = ['TRIPLE_SHOT', 'SHIELD', 'TRIPLE_SHOT', 'SHIELD', 'RAPID', 'HEAL', 'EMP'];
            const chosen = eliteDrops[Math.floor(Math.random() * eliteDrops.length)];
            return new Powerup(this.x + this.width / 2 - 15, this.y + this.height / 2, chosen);
        } else {
            window.soundEngine.playEnemyHit();
            window.particleSystem.createLaserSparks(this.x + this.width / 2, this.y + this.height / 2, '#ffd700');
            return false;
        }
    }

    draw(ctx) {
        ctx.save();
        if (this.isDying) {
            ctx.drawImage(this.deadSprite, this.x, this.y, this.width, this.height);
        } else {
            const cx = this.x + this.width / 2;
            const cy = this.y + this.height / 2;
            const pulse = 1 + Math.sin(this.auraTime) * 0.08;

            ctx.shadowColor = '#ffd700';
            ctx.shadowBlur = 16;

            ctx.beginPath();
            ctx.arc(cx, cy, (this.width / 2) * pulse + 3, 0, Math.PI * 2);
            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = 2.5;
            ctx.stroke();

            const frame = this.frames[this.currentFrame];
            if (frame && frame.complete) {
                ctx.drawImage(frame, this.x, this.y, this.width, this.height);
            }

            ctx.font = '12px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('👑', cx, this.y - 6);

            const barW = 42;
            const barH = 5;
            const bx = cx - barW / 2;
            const by = this.y - 18;
            ctx.fillStyle = 'rgba(0,0,0,0.75)';
            ctx.fillRect(bx, by, barW, barH);
            const fillW = Math.max(0, (this.life / this.maxLife) * barW);
            ctx.fillStyle = '#ffd700';
            ctx.fillRect(bx, by, fillW, barH);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 0.8;
            ctx.strokeRect(bx, by, barW, barH);
        }
        ctx.restore();
    }
}

// ==========================================
// 4B. ENEMIGO SCOUT: CAZA CIBER-AVISPA (ALTA VELOCIDAD Y ASALTO FLANQUEADOR)
// ==========================================
class ScoutEnemy extends Enemy {
    constructor(startX, startY, wave = 1) {
        super(startX, startY, wave);
        this.width = 46;
        this.height = 42;
        this.life = 1;
        this.maxLife = 1;
        this.points = 150 * wave;
        this.baseSpeed = 2.6 + Math.min(2.0, wave * 0.35);
        this.shootCooldown = 1.2 + Math.random() * 2.0;
        this.thrusterAnim = 0;
    }

    update(dt, playerX, playerY, worldWidth = 5760, worldHeight = 3240) {
        super.update(dt, playerX, playerY, worldWidth, worldHeight);
        this.thrusterAnim += dt * 12;
    }

    shoot(playerX, playerY) {
        this.shootCooldown = 1.8 + Math.random() * 2.5 / Math.sqrt(this.wave);
        window.soundEngine.playEnemyShoot();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;
        let vx = 0, vy = 6.2;
        if (playerX !== undefined && playerY !== undefined) {
            const dx = playerX - cx;
            const dy = playerY - cy;
            const dist = Math.hypot(dx, dy) || 1;
            vx = (dx / dist) * 6.2;
            vy = (dy / dist) * 6.2;
        }
        return new EnemyShot(cx - 7, cy - 7, vx, vy);
    }

    draw(ctx) {
        ctx.save();
        if (this.isDying) {
            ctx.drawImage(this.deadSprite, this.x, this.y, this.width, this.height);
        } else {
            const cx = this.x + this.width / 2;
            const cy = this.y + this.height / 2;

            const flameLen = 8 + Math.sin(this.thrusterAnim) * 4;
            ctx.fillStyle = '#00f0ff';
            ctx.shadowColor = '#00f0ff';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(cx - 10, cy + 12);
            ctx.lineTo(cx - 7, cy + 12 + flameLen);
            ctx.lineTo(cx - 4, cy + 12);
            ctx.moveTo(cx + 4, cy + 12);
            ctx.lineTo(cx + 7, cy + 12 + flameLen);
            ctx.lineTo(cx + 10, cy + 12);
            ctx.fill();

            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = '#00f0ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy + 16);
            ctx.lineTo(cx - 20, cy - 8);
            ctx.lineTo(cx - 8, cy - 16);
            ctx.lineTo(cx, cy - 12);
            ctx.lineTo(cx + 8, cy - 16);
            ctx.lineTo(cx + 20, cy - 8);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.ellipse(cx, cy - 2, 5, 8, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

// ==========================================
// 4C. ENEMIGO ACORAZADO: CRUCERO ESCUDERO PESADO
// ==========================================
class HeavyCruiserEnemy extends Enemy {
    constructor(startX, startY, wave = 1) {
        super(startX, startY, wave);
        this.width = 68;
        this.height = 50;
        this.life = 3 + Math.floor(wave / 2);
        this.maxLife = this.life;
        this.points = 400 * wave;
        this.baseSpeed = 1.1 + Math.min(1.2, wave * 0.15);
        this.shootCooldown = 1.2;
        this.corePulse = 0;
    }

    update(dt, playerX, playerY, worldWidth = 5760, worldHeight = 3240) {
        super.update(dt, playerX, playerY, worldWidth, worldHeight);
        this.corePulse += dt * 6;
    }

    shoot(playerX, playerY) {
        this.shootCooldown = 2.2 + Math.random() * 1.5;
        window.soundEngine.playEnemyShoot();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;
        let baseAngle = Math.PI / 2;
        if (playerX !== undefined && playerY !== undefined) {
            baseAngle = Math.atan2(playerY - cy, playerX - cx);
        }
        const speed = 5.0;
        const spread = 0.15;
        return [
            new EnemyShot(cx - 7, cy - 7, Math.cos(baseAngle - spread) * speed, Math.sin(baseAngle - spread) * speed),
            new EnemyShot(cx - 7, cy - 7, Math.cos(baseAngle + spread) * speed, Math.sin(baseAngle + spread) * speed)
        ];
    }

    takeHit(damage = 1) {
        this.life -= (damage || 1);
        if (this.life <= 0) {
            this.isDying = true;
            this.dyingTimer = 0.2;
            window.soundEngine.playEnemyExplode();
            if (window.canvasShake) window.canvasShake.addTrauma(0.35);
            window.particleSystem.createExplosion(this.x + this.width / 2, this.y + this.height / 2, 30, ['#ef4444', '#f97316', '#ffedd5']);
            window.particleSystem.addFloatingText(this.x + this.width / 2, this.y, `+${this.points}`);
            if (Math.random() < 0.45) {
                const types = ['BLASTER', 'RAPID', 'SHIELD', 'HEAL', 'GEM'];
                const chosen = types[Math.floor(Math.random() * types.length)];
                return new Powerup(this.x + this.width / 2 - 14, this.y + this.height / 2, chosen);
            }
            return true;
        } else {
            window.soundEngine.playEnemyHit();
            window.particleSystem.createLaserSparks(this.x + this.width / 2, this.y + this.height / 2, '#ef4444');
            return false;
        }
    }

    draw(ctx) {
        ctx.save();
        if (this.isDying) {
            ctx.drawImage(this.deadSprite, this.x, this.y, this.width, this.height);
        } else {
            const cx = this.x + this.width / 2;
            const cy = this.y + this.height / 2;

            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2.5;
            ctx.shadowColor = '#ef4444';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(cx - 30, cy - 8);
            ctx.lineTo(cx - 16, cy - 20);
            ctx.lineTo(cx + 16, cy - 20);
            ctx.lineTo(cx + 30, cy - 8);
            ctx.lineTo(cx + 24, cy + 18);
            ctx.lineTo(cx - 24, cy + 18);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            const pulse = 1 + Math.sin(this.corePulse) * 0.15;
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.arc(cx, cy, 8 * pulse, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(cx - 26, cy + 12, 6, 10);
            ctx.fillRect(cx + 20, cy + 12, 6, 10);

            const barW = 38;
            const barH = 4;
            const bx = cx - barW / 2;
            const by = this.y - 12;
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(bx, by, barW, barH);
            const fillW = Math.max(0, (this.life / this.maxLife) * barW);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(bx, by, fillW, barH);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 0.6;
            ctx.strokeRect(bx, by, barW, barH);
        }
        ctx.restore();
    }
}

// ==========================================
// 4D. ENEMIGO DRON KAMIKAZE: NÚCLEO EXPLOSIVO (EMBESTIDA EN 360°)
// ==========================================
class KamikazeDrone extends Enemy {
    constructor(startX, startY, wave = 1) {
        super(startX, startY, wave);
        this.width = 44;
        this.height = 42;
        this.life = 1;
        this.maxLife = 1;
        this.points = 250 * wave;
        this.baseSpeed = 2.0 + Math.min(1.5, wave * 0.2);
        this.isDiving = false;
        this.diveTargetX = 0;
        this.diveTargetY = 0;
        this.diveVx = 0;
        this.diveVy = 0;
        this.diveSpeed = 6.2 + Math.min(3.5, wave * 0.4);
        this.hasLocked = false;
        this.warningTime = 0.45;
        this.beaconPulse = 0;
        this.thrusterAnim = 0;
    }

    update(dt, playerX, playerY, worldWidth = 5760, worldHeight = 3240) {
        this.beaconPulse += dt * 16;
        this.thrusterAnim += dt * 20;

        if (this.isDying) {
            this.dyingTimer -= dt;
            return;
        }

        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;

        if (!this.hasLocked && playerX !== undefined && playerY !== undefined) {
            const dist = Math.hypot(playerX - cx, playerY - cy);
            if (dist < 650) {
                this.hasLocked = true;
                this.diveTargetX = playerX;
                this.diveTargetY = playerY;
                if (window.soundEngine && window.soundEngine.playKamikazeAlarm) {
                    window.soundEngine.playKamikazeAlarm();
                }
            }
        }

        if (this.hasLocked && !this.isDiving) {
            this.warningTime -= dt;
            if (playerX !== undefined && playerY !== undefined) {
                this.diveTargetX = playerX;
                this.diveTargetY = playerY;
            }
            if (this.warningTime <= 0) {
                this.isDiving = true;
                const angle = Math.atan2(this.diveTargetY - cy, this.diveTargetX - cx);
                this.diveVx = Math.cos(angle) * this.diveSpeed;
                this.diveVy = Math.sin(angle) * this.diveSpeed;
            }
        } else if (this.isDiving) {
            this.x += this.diveVx * dt * 60;
            this.y += this.diveVy * dt * 60;
            if (Math.random() < 0.35) {
                window.particleSystem.createLaserSparks(this.x + this.width / 2, this.y + this.height / 2, '#ff3700');
            }
        } else {
            super.update(dt, playerX, playerY, worldWidth, worldHeight);
        }

        this.x = Math.max(10, Math.min(worldWidth - this.width - 10, this.x));
        this.y = Math.max(10, Math.min(worldHeight - this.height - 10, this.y));
    }

    canShoot() {
        return false;
    }

    takeHit(damage = 1) {
        this.life -= (damage || 1);
        if (this.life <= 0) {
            this.isDying = true;
            this.dyingTimer = 0.15;
            window.soundEngine.playEnemyExplode();
            if (window.canvasShake) window.canvasShake.addTrauma(0.3);
            window.particleSystem.createExplosion(this.x + this.width / 2, this.y + this.height / 2, 28, ['#ff0033', '#ff9900', '#ffff00']);
            window.particleSystem.addFloatingText(this.x + this.width / 2, this.y, `¡DRON DESTRUIDO! +${this.points}`, '#ff3b30');
            if (Math.random() < 0.3) {
                const types = ['BLASTER', 'RAPID', 'SHIELD', 'HEAL', 'GEM'];
                const chosen = types[Math.floor(Math.random() * types.length)];
                return new Powerup(this.x + this.width / 2 - 14, this.y + this.height / 2, chosen);
            }
            return true;
        }
        return false;
    }

    draw(ctx) {
        ctx.save();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;

        if (this.isDying) {
            ctx.drawImage(this.deadSprite, this.x, this.y, this.width, this.height);
        } else {
            const flameLen = (this.isDiving ? 18 : 8) + Math.sin(this.thrusterAnim) * 5;
            ctx.fillStyle = '#ff5500';
            ctx.shadowColor = '#ff0033';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.moveTo(cx - 8, cy - 8);
            ctx.lineTo(cx, cy - 8 - flameLen);
            ctx.lineTo(cx + 8, cy - 8);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#1c1917';
            ctx.strokeStyle = this.hasLocked ? '#ff0033' : '#ea580c';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy + 18);
            ctx.lineTo(cx - 18, cy - 10);
            ctx.lineTo(cx - 8, cy - 16);
            ctx.lineTo(cx, cy - 12);
            ctx.lineTo(cx + 8, cy - 16);
            ctx.lineTo(cx + 18, cy - 10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            const isBlink = Math.sin(this.beaconPulse) > 0;
            ctx.fillStyle = isBlink ? '#ff0033' : '#450a0a';
            ctx.shadowColor = '#ff0033';
            ctx.shadowBlur = isBlink ? 16 : 4;
            ctx.beginPath();
            ctx.arc(cx, cy + 2, 5, 0, Math.PI * 2);
            ctx.fill();

            if (this.hasLocked && !this.isDiving) {
                ctx.strokeStyle = 'rgba(255, 0, 50, 0.75)';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(cx, cy, 22, 0, Math.PI * 2);
                ctx.moveTo(cx - 26, cy); ctx.lineTo(cx + 26, cy);
                ctx.moveTo(cx, cy - 26); ctx.lineTo(cx, cy + 26);
                ctx.stroke();
            }
        }
        ctx.restore();
    }
}

// ==========================================
// 5. PROYECTIL ENEMIGO (SOPORTA VARIEDADES DE ARMAS Y EFECTOS)
// ==========================================
class EnemyShot {
    constructor(x, y, vx = 0, vy = 5.2, type = 'normal') {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.type = type; // 'normal' | 'acid' | 'dark' | 'celestial' | 'atomic' | 'fire' | 'void'
        this.width = (type === 'normal') ? 14 : 16;
        this.height = this.width;
        this.time = 0;
        this.timeWarpTimer = (type === 'celestial' && Math.random() < 0.28) ? 0.55 : 0;
        this.sprite = new Image();
        this.sprite.src = 'images/disparo_malo.png';
    }

    update(dt) {
        this.time += dt;
        if (this.timeWarpTimer > 0) {
            this.timeWarpTimer -= dt;
            this.x += this.vx * 0.12 * dt * 60;
            this.y += this.vy * 0.12 * dt * 60;
            if (this.timeWarpTimer <= 0) {
                this.vx *= 1.85;
                this.vy *= 1.85;
                if (window.soundEngine && window.soundEngine.playCupheadDash) {
                    window.soundEngine.playCupheadDash();
                }
            }
            return;
        }
        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;
    }

    isOffScreen(worldWidth = 5760, worldHeight = 3240, camera) {
        if (this.x < -100 || this.x > worldWidth + 100 || this.y < -100 || this.y > worldHeight + 100) return true;
        if (camera) {
            const margin = 400;
            const camW = (camera && camera.width) ? camera.width : 1280;
            const camH = (camera && camera.height) ? camera.height : 720;
            if (this.x < camera.x - margin || this.x > camera.x + camW + margin ||
                this.y < camera.y - margin || this.y > camera.y + camH + margin) {
                return true;
            }
        }
        return false;
    }

    draw(ctx) {
        ctx.save();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;

        if (this.type === 'acid') {
            // Bio-espora ácida tóxica verde
            ctx.shadowColor = '#39ff14';
            ctx.shadowBlur = 12;
            const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, this.width / 2);
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(0.4, '#39ff14');
            grad.addColorStop(1, '#0e4408');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, this.width / 2, 0, Math.PI * 2);
            ctx.fill();
            // Gotita / espora
            ctx.fillStyle = '#bbf7d0';
            ctx.beginPath();
            ctx.arc(cx - 2, cy - 2, 2, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.type === 'fire') {
            // Proyectil magmático ígneo volcánico de Vulcan-IV
            ctx.shadowColor = '#ff5500';
            ctx.shadowBlur = 16;
            const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, this.width / 2);
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(0.3, '#ffcc00');
            grad.addColorStop(0.7, '#ff3700');
            grad.addColorStop(1, '#770000');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, this.width / 2, 0, Math.PI * 2);
            ctx.fill();

            // Llamarada y chispas
            ctx.strokeStyle = '#ffe600';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            const flameOffset = Math.sin(this.time * 20) * 2;
            ctx.fillStyle = '#ffeedd';
            ctx.beginPath();
            ctx.arc(cx + flameOffset, cy - 2, 2.5, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.type === 'void') {
            // Orbe de singularidad gravitacional cósmica de Solaris-Zero
            ctx.shadowColor = '#00f0ff';
            ctx.shadowBlur = 18;
            const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, this.width / 2);
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(0.4, '#00f0ff');
            grad.addColorStop(0.8, '#7928ca');
            grad.addColorStop(1, '#050114');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, this.width / 2, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#c084fc';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Anillo de horizonte de sucesos rotatorio
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(this.time * 10);
            ctx.strokeStyle = '#00f0ff';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.ellipse(0, 0, this.width / 2 + 2, 3, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        } else if (this.type === 'dark') {
            // Orbe de antimateria cuántica / energía oscura
            ctx.shadowColor = '#b026ff';
            ctx.shadowBlur = 14;
            const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, this.width / 2);
            grad.addColorStop(0, '#00f0ff');
            grad.addColorStop(0.5, '#7928ca');
            grad.addColorStop(1, '#1a0033');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, this.width / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#e0aaff';
            ctx.lineWidth = 1.2;
            ctx.stroke();
        } else if (this.type === 'celestial') {
            // Proyectil solar / nova estelar con rayos rotatorios
            ctx.shadowColor = '#ffd700';
            ctx.shadowBlur = 16;
            ctx.fillStyle = '#fffdf0';
            ctx.beginPath();
            ctx.arc(cx, cy, this.width / 2 - 1, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Rayos en cruz estelar
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(this.time * 6);
            ctx.strokeStyle = '#ffae00';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-this.width, 0); ctx.lineTo(this.width, 0);
            ctx.moveTo(0, -this.width); ctx.lineTo(0, this.width);
            ctx.stroke();
            ctx.restore();
        } else if (this.type === 'atomic') {
            // Orbe atómico de Marvin el Marciano
            ctx.shadowColor = '#00f0ff';
            ctx.shadowBlur = 12;
            ctx.fillStyle = '#ff0055';
            ctx.beginPath();
            ctx.arc(cx, cy, 4, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#39ff14';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 8, 3, this.time * 8, 0, Math.PI * 2);
            ctx.stroke();
        } else {
            // Disparo estándar con sprite clásico
            ctx.shadowColor = '#ff0055';
            ctx.shadowBlur = 8;
            if (this.sprite && this.sprite.complete && this.sprite.naturalWidth > 0) {
                ctx.drawImage(this.sprite, this.x, this.y, this.width, this.height);
            } else {
                ctx.fillStyle = '#ff0055';
                ctx.beginPath();
                ctx.arc(cx, cy, 6, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.restore();
    }
}

// ==========================================
// 5. JEFE FINAL (INSPIRADO EN CUPHEAD & MARVIN EL MARCIANO)
// ==========================================
class FinalBoss {
    static getBossInfo(wave, gameMode = 'story') {
        if (wave === 1) {
            return {
                type: 'CYBER_DREADNOUGHT',
                name: 'ACORAZADO CIBERNÉTICO V-1',
                subtitle: 'EL OJO DEL VACÍO',
                warningTitle: 'AMENAZA DE JEFE: ACORAZADO CIBERNÉTICO V-1',
                warningSubtitle: 'CONVERGENCIA HIPERESPACIAL INMINENTE',
                maxHp: 26,
                speed: 3.2
            };
        } else if (wave === 2) {
            return {
                type: 'BIO_KRAKEN',
                name: 'BIO-KRAKEN DEL ABISMO CÓSMICO',
                subtitle: 'LEVIATÁN BIOMECÁNICO',
                warningTitle: 'AMENAZA BIO-MUTANTE: BIO-KRAKEN CÓSMICO',
                warningSubtitle: 'ESPORAS ÁCIDAS Y TENTÁCULOS DETECTADOS',
                maxHp: 48,
                speed: 3.8
            };
        } else if (wave === 3) {
            return {
                type: 'PHANTOM_ECLIPSE',
                name: 'CRUCERO ESPECTRAL "ECLIPSE-X"',
                subtitle: 'ACORAZADO CUÁNTICO DE SIGILO',
                warningTitle: 'AMENAZA CUÁNTICA: CRUCERO ESPECTRAL ECLIPSE-X',
                warningSubtitle: 'CAMUFLAJE DE DISTORSIÓN Y DRONES ACTIVOS',
                maxHp: 72,
                speed: 4.4
            };
        } else if (wave === 4) {
            return {
                type: 'VULCAN_COLOSSUS',
                name: 'MECA-COLOSO TECTÓNICO VULCAN-IV',
                subtitle: 'EL FORJADOR DE ESTRELLAS',
                warningTitle: 'ALERTA TECTÓNICA: MECA-COLOSO VULCAN-IV',
                warningSubtitle: 'NÚCLEO MAGMÁTICO EN FUSIÓN Y CHORROS DE VAPOR',
                maxHp: 100,
                speed: 4.2
            };
        } else if (wave === 5) {
            return {
                type: 'MARVIN_MARTIAN',
                name: 'MARVIN EL MARCIANO (LOONEY TUNES)',
                subtitle: 'MODULADOR ESPACIAL ILLUDIUM Q-36',
                warningTitle: 'AMENAZA SUPREMA: ¡MARVIN EL MARCIANO!',
                warningSubtitle: 'MODULADOR ESPACIAL ILLUDIUM Q-36 EN LÍNEA',
                maxHp: 135,
                speed: 5.0
            };
        } else if (wave === 6) {
            return {
                type: 'SOLARIS_ZERO',
                name: 'NÉMESIS CUÁNTICA SOLARIS-ZERO',
                subtitle: 'LA ANOMALÍA SINGULARIDAD',
                warningTitle: 'ALERTA CÓSMICA: SINGULARIDAD SOLARIS-ZERO',
                warningSubtitle: 'RUPTURA DEL HORIZONTE DE SUCESOS DETECTADA',
                maxHp: 175,
                speed: 5.4
            };
        } else {
            const extra = wave - 7;
            return {
                type: 'OMEGA_TITAN',
                name: `OMEGA CHRONO-TITAN (NIVEL ${wave})`,
                subtitle: 'DESTRUCTOR CELESTIAL CÓSMICO',
                warningTitle: `COLOSO DIVINO: OMEGA CHRONO-TITAN`,
                warningSubtitle: 'DISTORSIÓN GRAVITACIONAL Y TEMPORAL MASIVA',
                maxHp: 220 + extra * 45,
                speed: 5.8 + Math.min(2.5, extra * 0.25)
            };
        }
    }

    constructor(canvasWidth, wave = 1, gameMode = 'story', spawnX, spawnY, worldWidth = 5760, worldHeight = 3240) {
        this.canvasWidth = canvasWidth;
        this.wave = wave;
        this.gameMode = gameMode;
        this.worldWidth = worldWidth;
        this.worldHeight = worldHeight;

        // Configuración de la identidad del jefe según la oleada
        const info = FinalBoss.getBossInfo(wave, gameMode);
        this.bossType = info.type; // 'CYBER_DREADNOUGHT' | 'BIO_KRAKEN' | 'PHANTOM_ECLIPSE' | 'VULCAN_COLOSSUS' | 'MARVIN_MARTIAN' | 'SOLARIS_ZERO' | 'OMEGA_TITAN'
        this.bossName = info.name;
        this.subtitle = info.subtitle;
        this.isMarvin = (this.bossType === 'MARVIN_MARTIAN');

        // Dimensiones adaptadas a cada silueta
        if (this.bossType === 'MARVIN_MARTIAN') {
            this.width = 104;
            this.height = 98;
        } else if (this.bossType === 'BIO_KRAKEN') {
            this.width = 120;
            this.height = 112;
        } else if (this.bossType === 'PHANTOM_ECLIPSE') {
            this.width = 114;
            this.height = 86;
        } else if (this.bossType === 'VULCAN_COLOSSUS') {
            this.width = 136;
            this.height = 118;
        } else if (this.bossType === 'SOLARIS_ZERO') {
            this.width = 138;
            this.height = 126;
        } else if (this.bossType === 'OMEGA_TITAN') {
            this.width = 132;
            this.height = 124;
        } else {
            // CYBER_DREADNOUGHT
            this.width = 96;
            this.height = 64;
        }

        this.x = (spawnX !== undefined) ? spawnX : (this.worldWidth / 2 - this.width / 2);
        this.y = (spawnY !== undefined) ? spawnY : (this.worldHeight / 2 - 250);
        this.targetY = this.y;

        // Salud y Puntuación progresiva
        this.maxLife = info.maxHp;
        this.life = this.maxLife;
        this.points = (this.isMarvin ? 6000 : (this.bossType === 'OMEGA_TITAN' ? 10000 : (this.bossType === 'SOLARIS_ZERO' ? 8500 : (this.bossType === 'VULCAN_COLOSSUS' ? 4500 : 2500)))) * wave;

        // Física y Maniobras Dinámicas estilo Cuphead
        this.vx = 0;
        this.vy = 0;
        this.speed = info.speed;
        this.targetX = this.x;
        this.targetWaypointY = this.targetY;
        this.waypointTimer = 0;
        this.nextWaypointDelay = 1.1;

        // Estados de Maniobra: 'HOVER', 'WINDUP', 'DASH', 'RECOVERY', 'DIVE_WINDUP', 'DIVE', 'TELEPORT'
        this.actionState = 'HOVER';
        this.actionTimer = 0;
        this.dashCooldown = 5.0;
        this.dashDirection = 1;
        this.afterimages = [];
        this.camera = null;
        this.viewW = canvasWidth || 1280;
        this.viewH = 720;

        // Sistema de Telegrafiado y Área de Daño de Arremetida (Dash)
        this.dashTotalWindup = 1.55; // Generoso tiempo de anticipación (1.55s)
        this.dashWindupProgress = 0;
        this.dashStartX = this.x;
        this.dashStartY = this.y;
        this.dashTargetX = this.x;
        this.dashTargetY = this.y;
        this.dashLaneY = this.y;
        this.dashLaneHeight = this.height;
        this.dashLocked = false;
        this.diveStartX = this.x;
        this.diveStartY = this.y;
        this.diveTargetY = this.y;

        // Temporizadores y estados de animación únicos por jefe
        this.animTimer = 0;
        this.krakenAnimTime = 0;
        this.droneAngle = 0;
        this.isCloaked = false;
        this.titanRuneAngle = 0;
        this.titanPulseTimer = 0;
        this.vulcanAnimTime = 0;
        this.solarisAnimTime = 0;
        this.marvinEyeAngle = 0;
        this.marvinSpinAngle = 0;
        this.tauntText = this.isMarvin ? '¡Oh, cielos! ¡Esto me enoja tanto!' : '';
        this.tauntTimer = this.isMarvin ? 3.0 : 0;

        // Mazo dinámico de ataques
        this.shootTimer = 1.0;
        this.attackDeck = this.generateAttackDeck();
        this.deckIndex = 0;

        // Sprites clásicos (usados por Cyber Dreadnought)
        this.frames = [];
        for (let i = 1; i <= 8; i++) {
            const img = new Image();
            img.src = `images/jefe${i}.png`;
            this.frames.push(img);
        }
        this.currentFrame = 0;

        this.deadSprite = new Image();
        this.deadSprite.src = 'images/jefe_muerto.png';
        this.isDying = false;
        this.dyingTimer = 0;
        this.enraged = false;

        // Entrada impactante
        if (window.canvasShake) {
            window.canvasShake.addTrauma(this.isMarvin ? 0.75 : 0.55);
            window.canvasShake.setTremor(this.isMarvin ? 1.8 : 1.2);
        }
    }

    generateAttackDeck() {
        let attacks = [];
        if (this.bossType === 'BIO_KRAKEN') {
            attacks = ['KRAKEN_ACID_CLUSTER', 'KRAKEN_BIO_BEAMS', 'KRAKEN_TENTACLE_STRIKE', 'KRAKEN_TOXIC_RING', 'RAPID_BURST'];
        } else if (this.bossType === 'PHANTOM_ECLIPSE') {
            attacks = ['PHANTOM_CLOAK_WARP', 'DRONE_MATRIX_CROSSFIRE', 'DARK_MATTER_VORTEX', 'QUANTUM_SPREAD', 'HOMING'];
        } else if (this.bossType === 'VULCAN_COLOSSUS') {
            attacks = ['MAGMA_METEOR_RAIN', 'SEARING_FLAMETHROWER', 'TECTONIC_SHOCKWAVE', 'OVERHEAT_MISSILES', 'RAPID_BURST'];
        } else if (this.bossType === 'MARVIN_MARTIAN') {
            attacks = ['MARVIN_Q36', 'MARVIN_ZAP', 'MARVIN_TELEPORT', 'BULLET_SPIRAL', 'MARVIN_BOMB_RING'];
        } else if (this.bossType === 'SOLARIS_ZERO') {
            attacks = ['GRAVITATIONAL_SINGULARITY', 'EVENT_HORIZON_BURST', 'VOID_LASER_BARRAGE', 'DIMENSIONAL_WARP', 'BULLET_SPIRAL'];
        } else if (this.bossType === 'OMEGA_TITAN') {
            attacks = ['CHRONO_TIME_WARP', 'NOVA_HEX_BURST', 'SUPERNOVA_RAIN', 'GRAVITATIONAL_CROSS', 'BULLET_SPIRAL'];
        } else {
            // CYBER_DREADNOUGHT
            attacks = ['SPREAD', 'HOMING', 'WALL', 'CROSS_FIRE', 'RAPID_BURST'];
        }
        for (let i = attacks.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [attacks[i], attacks[j]] = [attacks[j], attacks[i]];
        }
        return attacks;
    }

    getNextAttack() {
        if (this.attackDeck.length === 0) {
            this.attackDeck = this.generateAttackDeck();
            this.deckIndex = 0;
        }
        const attack = this.attackDeck[this.deckIndex];
        this.deckIndex = (this.deckIndex + 1) % this.attackDeck.length;
        if (this.deckIndex === 0) {
            this.attackDeck = this.generateAttackDeck();
        }
        return attack;
    }

    getViewportBounds(playerX, playerY, camera, viewW = 1280, viewH = 720) {
        const wW = this.worldWidth || 5760;
        const wH = this.worldHeight || 3240;
        let camX, camY, camW, camH;

        if (camera && camera.x !== undefined && camera.y !== undefined) {
            camX = camera.x;
            camY = camera.y;
            camW = camera.width || viewW || 1280;
            camH = camera.height || viewH || 720;
        } else {
            camW = viewW || 1280;
            camH = viewH || 720;
            const pX = (playerX !== undefined) ? playerX : wW / 2;
            const pY = (playerY !== undefined) ? playerY : wH / 2;
            camX = pX - camW / 2;
            camY = pY - camH / 2;
        }

        // Margen de seguridad para que el sprite completo del jefe permanezca holgadamente dentro de pantalla
        const marginX = 45;
        const marginY = 40;
        const minX = Math.max(15, camX + marginX);
        const maxX = Math.min(wW - this.width - 15, camX + camW - this.width - marginX);
        const minY = Math.max(15, camY + marginY);
        const maxY = Math.min(wH - this.height - 15, camY + camH - this.height - marginY);

        return { minX, maxX, minY, maxY, camX, camY, camW, camH };
    }

    pickRandomWaypoint(playerX, playerY, camera = this.camera, viewW = (this.viewW || 1280), viewH = (this.viewH || 720)) {
        if (camera) this.camera = camera;
        if (viewW) this.viewW = viewW;
        if (viewH) this.viewH = viewH;

        const bounds = this.getViewportBounds(playerX, playerY, camera, viewW, viewH);
        const minX = bounds.minX;
        const maxX = bounds.maxX;
        const minY = bounds.minY;
        const maxY = bounds.maxY;

        const pX = (playerX !== undefined) ? playerX : (minX + maxX) / 2;
        const pY = (playerY !== undefined) ? playerY : (minY + maxY) / 2;
        const bCx = this.x + this.width / 2;
        const bCy = this.y + this.height / 2;

        // Radio de seguridad estricto alrededor del jugador para impedir que la trayectoria pase por encima
        const safeRadius = Math.max(this.width, this.height) / 2 + 80; // ~130-160px

        // Determina si el segmento de trayectoria cruza el radio de seguridad del jugador
        const trajectoryIntersectsPlayer = (x1, y1, x2, y2, px, py, r) => {
            const dx = x2 - x1;
            const dy = y2 - y1;
            const lenSq = dx * dx + dy * dy;
            if (lenSq === 0) return Math.hypot(x1 - px, y1 - py) < r;
            let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
            t = Math.max(0, Math.min(1, t));
            const projX = x1 + t * dx;
            const projY = y1 + t * dy;
            return Math.hypot(px - projX, py - projY) < r;
        };

        let found = false;
        let bestTargetX = Math.max(minX, Math.min(maxX, this.x));
        let bestTargetY = Math.max(minY, Math.min(maxY, this.y));

        // Probar candidatos aleatorios que estén SIEMPRE dentro del campo de visión [minX, maxX] x [minY, maxY]
        for (let attempt = 0; attempt < 20; attempt++) {
            const candX = minX + Math.random() * Math.max(10, maxX - minX);
            const candY = minY + Math.random() * Math.max(10, maxY - minY);
            const candCx = candX + this.width / 2;
            const candCy = candY + this.height / 2;

            // Mantener distancia mínima táctica con el jugador (evitar situarse pegado)
            const distToPlayer = Math.hypot(candCx - pX, candCy - pY);
            if (distToPlayer < safeRadius) continue;

            // Verificar que la trayectoria recta no atraviese la posición del jugador
            if (!trajectoryIntersectsPlayer(bCx, bCy, candCx, candCy, pX, pY, safeRadius)) {
                bestTargetX = candX;
                bestTargetY = candY;
                found = true;
                break;
            }
        }

        // Si no se encontró un candidato directo que no corte al jugador, buscar un punto orbital visible dentro de pantalla
        if (!found) {
            const toPlayerAngle = Math.atan2(bCy - pY, bCx - pX);
            const flankAngle = toPlayerAngle + (Math.random() > 0.5 ? 1 : -1) * (Math.PI / 2 + (Math.random() * 0.4 - 0.2));
            const orbitDist = Math.max(180, Math.min(300, Math.hypot(bCx - pX, bCy - pY)));
            bestTargetX = Math.max(minX, Math.min(maxX, pX + Math.cos(flankAngle) * orbitDist - this.width / 2));
            bestTargetY = Math.max(minY, Math.min(maxY, pY + Math.sin(flankAngle) * orbitDist - this.height / 2));
        }

        this.targetX = bestTargetX;
        this.targetWaypointY = bestTargetY;
        this.nextWaypointDelay = 0.8 + Math.random() * 1.3;
        this.waypointTimer = 0;
    }

    update(dt, playerX, playerY, worldWidth = 5760, worldHeight = 3240, camera, viewW = 1280, viewH = 720) {
        this.worldWidth = worldWidth;
        this.worldHeight = worldHeight;
        if (camera) this.camera = camera;
        if (viewW) this.viewW = viewW;
        if (viewH) this.viewH = viewH;

        const bounds = this.getViewportBounds(playerX, playerY, this.camera, this.viewW, this.viewH);
        const minScreenX = bounds.minX;
        const maxScreenX = bounds.maxX;
        const minScreenY = bounds.minY;
        const maxScreenY = bounds.maxY;

        if (this.isDying) {
            this.dyingTimer -= dt;
            if (Math.random() < 0.45) {
                const ox = this.x + Math.random() * this.width;
                const oy = this.y + Math.random() * this.height;
                const palette = this.isMarvin 
                    ? ['#39ff14', '#ff0033', '#ffd700', '#ffffff'] 
                    : (this.bossType === 'BIO_KRAKEN' 
                        ? ['#39ff14', '#10b981', '#064e3b', '#ffffff']
                        : (this.bossType === 'PHANTOM_ECLIPSE'
                            ? ['#b026ff', '#00f0ff', '#1e1b4b', '#ffffff']
                            : (this.bossType === 'VULCAN_COLOSSUS'
                                ? ['#ff3700', '#ffaa00', '#ffeedd', '#ffffff']
                                : (this.bossType === 'SOLARIS_ZERO'
                                    ? ['#b026ff', '#00f0ff', '#3b82f6', '#ffffff']
                                    : (this.bossType === 'OMEGA_TITAN'
                                        ? ['#ffd700', '#ff9900', '#ffffff', '#ff0055']
                                        : ['#ff0055', '#ff9900', '#00f0ff'])))));
                window.particleSystem.createExplosion(ox, oy, 16, palette);
            }
            return [];
        }

        // Actualización de animaciones únicas
        this.animTimer += dt;
        this.krakenAnimTime += dt;
        this.droneAngle += dt * 3.2;
        this.titanRuneAngle += dt * 1.8;
        this.titanPulseTimer += dt;
        this.vulcanAnimTime += dt;
        this.solarisAnimTime += dt;

        if (this.animTimer > 0.08) {
            this.animTimer = 0;
            this.currentFrame = (this.currentFrame + 1) % this.frames.length;
        }

        // Taunts de Marvin
        if (this.isMarvin) {
            this.marvinEyeAngle = Math.atan2(playerY - (this.y + 40), playerX - (this.x + this.width / 2));
            if (this.tauntTimer > 0) {
                this.tauntTimer -= dt;
                if (this.tauntTimer <= 0) {
                    this.tauntText = '';
                }
            }
        }

        // FASE DE FURIA / BERSERK (HP < 35%): Aceleración, temblores y patrones más agresivos
        if (this.life <= this.maxLife * 0.35 && !this.enraged) {
            this.enraged = true;
            this.speed *= 1.35;
            window.soundEngine.playBossEnrage();
            if (window.canvasShake) {
                window.canvasShake.addTrauma(0.9);
                window.canvasShake.setTremor(2.8);
            }
            window.particleSystem.triggerVibrate(16, 0.8, [120, 60, 180, 60, 240]);
            window.particleSystem.setContinuousTremor(2.8);
            if (this.isMarvin) {
                this.tauntText = '¡ESTO ES EL COLMO! ¡VOY A DESINTEGRAR LA TIERRA!';
                this.tauntTimer = 3.5;
            }
        }

        // Entrada inicial
        if (this.y < this.targetY && this.actionState === 'HOVER' && this.waypointTimer === 0) {
            this.y += 2.5 * dt * 60;
            return [];
        }

        // Rastro de Afterimages durante maniobras rápidas
        for (let i = this.afterimages.length - 1; i >= 0; i--) {
            this.afterimages[i].alpha -= dt * 3.5;
            if (this.afterimages[i].alpha <= 0) {
                this.afterimages.splice(i, 1);
            }
        }

        // GESTIÓN DE MANIOBRAS DINÁMICAS ESTILO CUPHEAD
        this.dashCooldown -= dt;
        const shots = [];

        if (this.actionState === 'HOVER') {
            this.waypointTimer += dt;
            // Si el temporizador expira O el objetivo actual quedó fuera del campo de visión (porque el jugador se movió):
            const isTargetOffscreen = this.targetX < minScreenX || this.targetX > maxScreenX || 
                                      this.targetWaypointY < minScreenY || this.targetWaypointY > maxScreenY;
            if (this.waypointTimer >= this.nextWaypointDelay || isTargetOffscreen) {
                this.pickRandomWaypoint(playerX, playerY, this.camera, this.viewW, this.viewH);
            }

            const dx = this.targetX - this.x;
            const dy = this.targetWaypointY - this.y;
            this.vx += (dx * 0.05 - this.vx * 0.12) * dt * 60;
            this.vy += (dy * 0.05 - this.vy * 0.12) * dt * 60;

            // ATRACCIÓN ACTIVA AL CAMPO DE VISIÓN:
            // Si el jugador se desplaza velozmente por el mapa, el jefe acelera para mantenerse siempre en pantalla
            if (this.x < minScreenX) {
                this.vx += (minScreenX - this.x) * 0.18 * dt * 60;
            } else if (this.x > maxScreenX) {
                this.vx += (maxScreenX - this.x) * 0.18 * dt * 60;
            }
            if (this.y < minScreenY) {
                this.vy += (minScreenY - this.y) * 0.18 * dt * 60;
            } else if (this.y > maxScreenY) {
                this.vy += (maxScreenY - this.y) * 0.18 * dt * 60;
            }

            // SISTEMA ANTI-COLISIÓN DE MOVIMIENTOS ERRÁTICOS:
            // Asegura que el jefe se mueva de forma errática y viva, pero rodeando al jugador sin pasar por encima
            if (playerX !== undefined && playerY !== undefined) {
                const bossCx = this.x + this.width / 2;
                const bossCy = this.y + this.height / 2;
                const toPlayerX = playerX - bossCx;
                const toPlayerY = playerY - bossCy;
                const distToPlayer = Math.hypot(toPlayerX, toPlayerY) || 1;
                const clearanceRadius = Math.max(this.width, this.height) / 2 + 50;

                // Si el jefe se encuentra en el rango de proximidad (< 220px), desviar de su rumbo directo
                if (distToPlayer < 220) {
                    const nx = toPlayerX / distToPlayer;
                    const ny = toPlayerY / distToPlayer;

                    // Anular componente de velocidad que apunte frontalmente al jugador
                    const dot = this.vx * nx + this.vy * ny;
                    if (dot > 0) {
                        this.vx -= nx * dot * 1.5;
                        this.vy -= ny * dot * 1.5;
                    }

                    // Fuerza de repulsión suave
                    const repelStrength = (220 - distToPlayer) / 220 * 5.0;
                    this.vx -= nx * repelStrength * dt * 60;
                    this.vy -= ny * repelStrength * dt * 60;

                    // Evasión tangencial fluida (flanqueo errático para rodear sin arremeter)
                    const perpX = -ny;
                    const perpY = nx;
                    const flankSign = (this.dashDirection || 1) >= 0 ? 1 : -1;
                    this.vx += perpX * flankSign * 4.0 * dt * 60;
                    this.vy += perpY * flankSign * 4.0 * dt * 60;
                }

                this.x += this.vx * dt * 60;
                this.y += this.vy * dt * 60;

                // Separación física dura para evitar pasar por encima o solapar al jugador
                const newBossCx = this.x + this.width / 2;
                const newBossCy = this.y + this.height / 2;
                const newDist = Math.hypot(playerX - newBossCx, playerY - newBossCy);
                if (newDist < clearanceRadius && newDist > 0.01) {
                    const push = clearanceRadius - newDist;
                    const dirX = (newBossCx - playerX) / newDist;
                    const dirY = (newBossCy - playerY) / newDist;
                    this.x += dirX * push;
                    this.y += dirY * push;
                    this.vx *= 0.3;
                    this.vy *= 0.3;
                    this.pickRandomWaypoint(playerX, playerY, this.camera, this.viewW, this.viewH);
                }
            } else {
                this.x += this.vx * dt * 60;
                this.y += this.vy * dt * 60;
            }

            // DELIMITACIÓN ESTRICTA AL CAMPO DE VISIÓN:
            // Mantiene al jefe siempre visible en pantalla a menos que haga un Dash
            this.x = Math.max(minScreenX, Math.min(maxScreenX, this.x));
            this.y = Math.max(minScreenY, Math.min(maxScreenY, this.y));

            // Maniobras especiales aleatorias
            if (this.dashCooldown <= 0) {
                const roll = Math.random();
                if (roll < 0.55) {
                    // ARREMETIDA / DASH HORIZONTAL CON ÁREA DE DAÑO TELEGRAFIADA
                    this.actionState = 'WINDUP';
                    this.dashTotalWindup = this.enraged ? 1.25 : 1.55; // Generoso tiempo para que el jugador reaccione
                    this.actionTimer = this.dashTotalWindup;
                    this.dashDirection = (playerX > this.x + this.width / 2) ? 1 : -1;
                    this.dashStartX = this.x;
                    this.dashStartY = this.y;
                    this.dashLaneY = this.y;
                    this.dashLaneHeight = this.height;
                    this.dashLocked = false;

                    const dashDistance = 1600;
                    if (this.dashDirection > 0) {
                        this.dashTargetX = Math.min(worldWidth - this.width - 20, this.x + dashDistance);
                    } else {
                        this.dashTargetX = Math.max(20, this.x - dashDistance);
                    }
                    if (window.soundEngine && window.soundEngine.playDashWarning) {
                        window.soundEngine.playDashWarning();
                    }
                } else if (roll < 0.82 && !this.isMarvin && this.bossType !== 'OMEGA_TITAN') {
                    // PICADA / DIVE VERTICAL CON ÁREA DE DAÑO TELEGRAFIADA
                    this.actionState = 'DIVE_WINDUP';
                    this.dashTotalWindup = 1.35;
                    this.actionTimer = this.dashTotalWindup;
                    this.diveStartX = this.x;
                    this.diveStartY = this.y;
                    this.diveTargetY = Math.min(worldHeight - this.height - 40, (playerY || this.y) + 160);
                    if (window.soundEngine && window.soundEngine.playDashWarning) {
                        window.soundEngine.playDashWarning();
                    }
                } else {
                    // TELETRANSPORTE / SALTO CUÁNTICO
                    this.actionState = 'TELEPORT';
                    this.actionTimer = 0.55;
                    if (this.isMarvin) {
                        this.tauntText = '¡Hasta la vista, terrícola!';
                        this.tauntTimer = 2.0;
                    }
                    window.soundEngine.playCupheadDash();
                }
                this.dashCooldown = this.enraged ? 4.5 + Math.random() * 2.0 : 6.5 + Math.random() * 2.5;
            }
        } else if (this.actionState === 'WINDUP') {
            this.actionTimer -= dt;
            const elapsed = this.dashTotalWindup - this.actionTimer;
            const progress = Math.max(0, Math.min(1, elapsed / this.dashTotalWindup));
            this.dashWindupProgress = progress;

            // Primeros 0.45s: seguimiento suave para orientar la trayectoria hacia el jugador
            if (this.actionTimer > this.dashTotalWindup - 0.45 && !this.dashLocked) {
                this.dashDirection = (playerX > this.x + this.width / 2) ? 1 : -1;
                this.dashLaneY += ((playerY - this.height / 2) - this.dashLaneY) * Math.min(1, dt * 5);
                this.y += ((playerY - this.height / 2) - this.y) * Math.min(1, dt * 4);
                this.dashStartX = this.x;
                this.dashStartY = this.y;
                const dashDistance = 1600;
                if (this.dashDirection > 0) {
                    this.dashTargetX = Math.min(worldWidth - this.width - 20, this.x + dashDistance);
                } else {
                    this.dashTargetX = Math.max(20, this.x - dashDistance);
                }
            } else if (!this.dashLocked) {
                // BLOQUEO DEFINITIVO DE LA TRAYECTORIA (LOCK-ON)
                this.dashLocked = true;
                this.dashStartX = this.x;
                this.dashStartY = this.y;
                this.dashLaneY = this.y;
                if (window.canvasShake) window.canvasShake.addTrauma(0.3);
            }

            // Vibración y acumulación de energía en el sprite del jefe
            const shakeAmp = 2 + progress * 6;
            this.x = this.dashStartX + (Math.random() * shakeAmp * 2 - shakeAmp);
            this.y = this.dashLaneY + (Math.random() * shakeAmp - shakeAmp / 2);

            if (this.actionTimer <= 0) {
                this.x = this.dashStartX;
                this.y = this.dashLaneY;
                this.actionState = 'DASH';
                this.actionTimer = 0.55; // Duración fluida y legible de la arremetida
                this.dashDuration = 0.55;
                window.soundEngine.playCupheadDash();
                if (window.canvasShake) {
                    window.canvasShake.addTrauma(0.5);
                    window.canvasShake.setTremor(1.5);
                }
            }
        } else if (this.actionState === 'DASH') {
            this.actionTimer -= dt;
            const progress = Math.max(0, Math.min(1, 1 - (this.actionTimer / (this.dashDuration || 0.55))));

            // Desplazamiento a través del corredor bloqueado
            this.x = this.dashStartX + (this.dashTargetX - this.dashStartX) * progress;
            this.y = this.dashLaneY;

            let afterColor = '#ff0055';
            if (this.isMarvin) afterColor = '#39ff14';
            else if (this.bossType === 'BIO_KRAKEN') afterColor = '#10b981';
            else if (this.bossType === 'PHANTOM_ECLIPSE') afterColor = '#00f0ff';
            else if (this.bossType === 'VULCAN_COLOSSUS') afterColor = '#ff5500';
            else if (this.bossType === 'SOLARIS_ZERO') afterColor = '#8b5cf6';
            else if (this.bossType === 'OMEGA_TITAN') afterColor = '#ffd700';

            this.afterimages.push({
                x: this.x,
                y: this.y,
                width: this.width,
                height: this.height,
                alpha: 0.85,
                color: afterColor
            });

            if (this.actionTimer <= 0 || (this.dashDirection > 0 ? this.x >= this.dashTargetX : this.x <= this.dashTargetX)) {
                this.x = this.dashTargetX;
                this.actionState = 'RECOVERY';
                this.actionTimer = 0.45; // Breve pausa de recuperación para premiar la esquiva del jugador
                if (window.soundEngine && window.soundEngine.playMenuHover) window.soundEngine.playMenuHover();
            }
        } else if (this.actionState === 'RECOVERY') {
            this.actionTimer -= dt;
            // Si el dash finalizó fuera del campo de visión, acelerar suavemente el reingreso a pantalla
            if (this.x < minScreenX) this.x += Math.min(minScreenX - this.x, 14 * dt * 60);
            else if (this.x > maxScreenX) this.x -= Math.min(this.x - maxScreenX, 14 * dt * 60);
            if (this.y < minScreenY) this.y += Math.min(minScreenY - this.y, 14 * dt * 60);
            else if (this.y > maxScreenY) this.y -= Math.min(this.y - maxScreenY, 14 * dt * 60);

            if (Math.random() < 0.35) {
                const ox = this.x + Math.random() * this.width;
                const oy = this.y + Math.random() * this.height;
                window.particleSystem.createExplosion(ox, oy, 2, ['#ffffff', '#00f0ff', '#ff0055']);
            }
            if (this.actionTimer <= 0) {
                this.actionState = 'HOVER';
                this.dashLocked = false;
                this.x = Math.max(minScreenX, Math.min(maxScreenX, this.x));
                this.y = Math.max(minScreenY, Math.min(maxScreenY, this.y));
                this.pickRandomWaypoint(playerX, playerY, this.camera, this.viewW, this.viewH);
            }
        } else if (this.actionState === 'DIVE_WINDUP') {
            this.actionTimer -= dt;
            const progress = Math.max(0, Math.min(1, 1 - (this.actionTimer / (this.dashTotalWindup || 1.35))));
            this.dashWindupProgress = progress;
            this.x = this.diveStartX + (Math.random() * 4 - 2);
            if (this.actionTimer <= 0) {
                this.actionState = 'DIVE';
                this.actionTimer = 0.9;
                window.soundEngine.playCupheadDash();
                if (window.canvasShake) window.canvasShake.addTrauma(0.4);
            }
        } else if (this.actionState === 'DIVE') {
            this.actionTimer -= dt;
            this.afterimages.push({
                x: this.x,
                y: this.y,
                width: this.width,
                height: this.height,
                alpha: 0.6,
                color: '#b026ff'
            });

            if (this.actionTimer > 0.45) {
                this.y += 7.5 * dt * 60;
            } else {
                this.y -= 8.5 * dt * 60;
            }

            if (this.actionTimer <= 0) {
                this.actionState = 'HOVER';
                this.x = Math.max(minScreenX, Math.min(maxScreenX, this.x));
                this.y = Math.max(minScreenY, Math.min(maxScreenY, this.y));
                this.pickRandomWaypoint(playerX, playerY, this.camera, this.viewW, this.viewH);
            }
        } else if (this.actionState === 'TELEPORT') {
            this.actionTimer -= dt;
            if (this.isMarvin) this.marvinSpinAngle += dt * 35;
            if (this.actionTimer <= 0) {
                // Teletransportarse SIEMPRE dentro del campo de visión visible de la cámara
                let teleX = minScreenX + Math.random() * Math.max(10, maxScreenX - minScreenX);
                let teleY = minScreenY + Math.random() * Math.max(10, maxScreenY - minScreenY);
                if (playerX !== undefined && playerY !== undefined) {
                    const d = Math.hypot((teleX + this.width / 2) - playerX, (teleY + this.height / 2) - playerY);
                    if (d < 180) {
                        const angleFromPlayer = Math.atan2((teleY + this.height / 2) - playerY, (teleX + this.width / 2) - playerX);
                        teleX = Math.max(minScreenX, Math.min(maxScreenX, playerX + Math.cos(angleFromPlayer) * 220 - this.width / 2));
                        teleY = Math.max(minScreenY, Math.min(maxScreenY, playerY + Math.sin(angleFromPlayer) * 220 - this.height / 2));
                    }
                }
                this.x = teleX;
                this.y = teleY;
                this.actionState = 'HOVER';
                this.marvinSpinAngle = 0;
                this.pickRandomWaypoint(playerX, playerY, this.camera, this.viewW, this.viewH);
                if (window.soundEngine.playMarvinZap) window.soundEngine.playMarvinZap();
            }
        }

        // ATAQUES Y DISPAROS
        this.shootTimer -= dt;
        if (this.shootTimer <= 0) {
            const newShots = this.executeRandomAttack(playerX, playerY);
            if (newShots && newShots.length > 0) {
                shots.push(...newShots);
            }
        }

        return shots;
    }

    executeRandomAttack(playerX, playerY) {
        const shots = [];
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height - 4;
        const attack = this.getNextAttack();

        // ==========================================
        // 1. ATAQUES: BIO-KRAKEN CÓSMICO
        // ==========================================
        if (this.bossType === 'BIO_KRAKEN') {
            if (attack === 'KRAKEN_ACID_CLUSTER') {
                this.shootTimer = this.enraged ? 0.75 : 1.15;
                window.soundEngine.playBossShoot();
                if (window.canvasShake) window.canvasShake.addTrauma(0.35);
                // 3 racimos de bio-esporas ácidas tóxicas
                shots.push(new EnemyShot(cx - 28, cy, -1.8, 4.6, 'acid'));
                shots.push(new EnemyShot(cx, cy, 0, 5.2, 'acid'));
                shots.push(new EnemyShot(cx + 28, cy, 1.8, 4.6, 'acid'));
            } else if (attack === 'KRAKEN_BIO_BEAMS') {
                this.shootTimer = this.enraged ? 0.6 : 0.95;
                window.soundEngine.playBossShoot();
                // Láseres biológicos cruzados desde los tentáculos
                shots.push(new EnemyShot(cx - 36, cy, -2.2, 5.2, 'acid'));
                shots.push(new EnemyShot(cx - 14, cy, -0.8, 5.5, 'acid'));
                shots.push(new EnemyShot(cx + 14, cy, 0.8, 5.5, 'acid'));
                shots.push(new EnemyShot(cx + 36, cy, 2.2, 5.2, 'acid'));
            } else if (attack === 'KRAKEN_TOXIC_RING') {
                this.shootTimer = this.enraged ? 0.9 : 1.4;
                window.soundEngine.playBossShoot();
                const count = this.enraged ? 8 : 6;
                const step = (Math.PI * 2) / count;
                for (let i = 0; i < count; i++) {
                    const a = i * step;
                    shots.push(new EnemyShot(cx - 8, cy, Math.cos(a) * 4.0, Math.abs(Math.sin(a)) * 3.8 + 1.2, 'acid'));
                }
            } else {
                // KRAKEN_TENTACLE_STRIKE / SPREAD
                this.shootTimer = this.enraged ? 0.7 : 1.1;
                window.soundEngine.playBossShoot();
                const angles = [-3.0, -1.5, 0, 1.5, 3.0];
                angles.forEach(vx => shots.push(new EnemyShot(cx - 8, cy, vx, 4.8, 'acid')));
            }
            return shots;
        }

        // ==========================================
        // 2. ATAQUES: CRUCERO ESPECTRAL ECLIPSE-X
        // ==========================================
        if (this.bossType === 'PHANTOM_ECLIPSE') {
            if (attack === 'PHANTOM_CLOAK_WARP') {
                this.shootTimer = 1.0;
                this.actionState = 'TELEPORT';
                this.actionTimer = 0.45;
                window.soundEngine.playCupheadDash();
            } else if (attack === 'DRONE_MATRIX_CROSSFIRE') {
                this.shootTimer = this.enraged ? 0.65 : 1.0;
                window.soundEngine.playBossShoot();
                // Disparo sincronizado desde los dos drones orbitales
                const d1x = cx + Math.cos(this.droneAngle) * 68;
                const d1y = cy + Math.sin(this.droneAngle) * 26;
                const d2x = cx + Math.cos(this.droneAngle + Math.PI) * 68;
                const d2y = cy + Math.sin(this.droneAngle + Math.PI) * 26;
                const a1 = Math.atan2(playerY - d1y, playerX - d1x);
                const a2 = Math.atan2(playerY - d2y, playerX - d2x);
                shots.push(new EnemyShot(d1x, d1y, Math.cos(a1) * 5.8, Math.sin(a1) * 5.8, 'dark'));
                shots.push(new EnemyShot(d2x, d2y, Math.cos(a2) * 5.8, Math.sin(a2) * 5.8, 'dark'));
            } else if (attack === 'DARK_MATTER_VORTEX') {
                this.shootTimer = this.enraged ? 0.8 : 1.25;
                window.soundEngine.playBossShoot();
                if (window.canvasShake) window.canvasShake.addTrauma(0.4);
                // Vórtice de antimateria en 5 proyectiles violetas
                for (let vx = -2.8; vx <= 2.8; vx += 1.4) {
                    shots.push(new EnemyShot(cx - 8, cy, vx, 5.0, 'dark'));
                }
            } else {
                // QUANTUM_SPREAD / HOMING
                this.shootTimer = this.enraged ? 0.5 : 0.8;
                window.soundEngine.playBossShoot();
                const angle = Math.atan2(playerY - cy, playerX - cx);
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle) * 5.5, Math.sin(angle) * 5.5, 'dark'));
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle - 0.22) * 5.2, Math.sin(angle - 0.22) * 5.2, 'dark'));
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle + 0.22) * 5.2, Math.sin(angle + 0.22) * 5.2, 'dark'));
            }
            return shots;
        }

        // ==========================================
        // 2B. ATAQUES: MECA-COLOSO TECTÓNICO VULCAN-IV (OLEADA 4)
        // ==========================================
        if (this.bossType === 'VULCAN_COLOSSUS') {
            if (attack === 'MAGMA_METEOR_RAIN') {
                this.shootTimer = this.enraged ? 0.75 : 1.2;
                if (window.soundEngine && window.soundEngine.playMagmaBurst) window.soundEngine.playMagmaBurst();
                if (window.canvasShake) window.canvasShake.addTrauma(0.45);
                const count = this.enraged ? 6 : 5;
                const spacing = (this.width + 40) / count;
                for (let i = 0; i < count; i++) {
                    const mx = this.x - 20 + i * spacing;
                    const vx = (i - count / 2) * 0.9;
                    shots.push(new EnemyShot(mx, cy, vx, 4.6, 'fire'));
                }
            } else if (attack === 'SEARING_FLAMETHROWER') {
                this.shootTimer = this.enraged ? 0.55 : 0.85;
                if (window.soundEngine && window.soundEngine.playBossShoot) window.soundEngine.playBossShoot();
                const angle = Math.atan2(playerY - cy, playerX - cx);
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle) * 5.6, Math.sin(angle) * 5.6, 'fire'));
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle - 0.2) * 5.2, Math.sin(angle - 0.2) * 5.2, 'fire'));
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle + 0.2) * 5.2, Math.sin(angle + 0.2) * 5.2, 'fire'));
            } else if (attack === 'TECTONIC_SHOCKWAVE') {
                this.shootTimer = this.enraged ? 0.95 : 1.45;
                if (window.soundEngine && window.soundEngine.playMagmaBurst) window.soundEngine.playMagmaBurst();
                if (window.canvasShake) {
                    window.canvasShake.addTrauma(0.6);
                    window.canvasShake.setTremor(2.2);
                }
                const count = this.enraged ? 10 : 8;
                const step = (Math.PI * 2) / count;
                for (let i = 0; i < count; i++) {
                    const a = i * step + (Date.now() / 500);
                    shots.push(new EnemyShot(cx - 8, cy, Math.cos(a) * 4.4, Math.abs(Math.sin(a)) * 3.8 + 1.2, 'fire'));
                }
            } else if (attack === 'OVERHEAT_MISSILES') {
                this.shootTimer = this.enraged ? 0.7 : 1.1;
                if (window.soundEngine && window.soundEngine.playBossShoot) window.soundEngine.playBossShoot();
                shots.push(new EnemyShot(cx - 42, cy - 10, -1.8, 5.0, 'fire'));
                shots.push(new EnemyShot(cx + 26, cy - 10, 1.8, 5.0, 'fire'));
            } else {
                this.shootTimer = this.enraged ? 0.5 : 0.8;
                if (window.soundEngine && window.soundEngine.playBossShoot) window.soundEngine.playBossShoot();
                shots.push(new EnemyShot(cx - 16, cy, -1.2, 5.2, 'fire'));
                shots.push(new EnemyShot(cx, cy, 0, 5.6, 'fire'));
                shots.push(new EnemyShot(cx + 16, cy, 1.2, 5.2, 'fire'));
            }
            return shots;
        }

        // ==========================================
        // 3. ATAQUES: NÉMESIS CUÁNTICA SOLARIS-ZERO (OLEADA 6)
        // ==========================================
        if (this.bossType === 'SOLARIS_ZERO') {
            if (attack === 'GRAVITATIONAL_SINGULARITY') {
                this.shootTimer = this.enraged ? 0.8 : 1.25;
                if (window.soundEngine && window.soundEngine.playVoidWarp) window.soundEngine.playVoidWarp();
                if (window.canvasShake) window.canvasShake.addTrauma(0.45);
                [-2.4, -0.8, 0.8, 2.4].forEach(vx => {
                    const shot = new EnemyShot(cx - 8, cy, vx, 4.2, 'void');
                    shot.timeWarpTimer = 0.45;
                    shots.push(shot);
                });
            } else if (attack === 'EVENT_HORIZON_BURST') {
                this.shootTimer = this.enraged ? 0.9 : 1.4;
                if (window.soundEngine && window.soundEngine.playVoidWarp) window.soundEngine.playVoidWarp();
                if (window.canvasShake) window.canvasShake.addTrauma(0.5);
                const count = this.enraged ? 10 : 8;
                const step = (Math.PI * 2) / count;
                const baseAngle = Date.now() / 450;
                for (let i = 0; i < count; i++) {
                    const a = baseAngle + i * step;
                    shots.push(new EnemyShot(cx - 8, cy, Math.cos(a) * 4.8, Math.abs(Math.sin(a)) * 4.2 + 1.2, 'void'));
                }
            } else if (attack === 'VOID_LASER_BARRAGE') {
                this.shootTimer = this.enraged ? 0.48 : 0.75;
                if (window.soundEngine && window.soundEngine.playBossShoot) window.soundEngine.playBossShoot();
                const angle = Math.atan2(playerY - cy, playerX - cx);
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle) * 6.2, Math.sin(angle) * 6.2, 'void'));
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle - 0.22) * 5.8, Math.sin(angle - 0.22) * 5.8, 'void'));
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle + 0.22) * 5.8, Math.sin(angle + 0.22) * 5.8, 'void'));
            } else if (attack === 'DIMENSIONAL_WARP') {
                this.shootTimer = 1.0;
                this.actionState = 'TELEPORT';
                this.actionTimer = 0.4;
                if (window.soundEngine && window.soundEngine.playVoidWarp) window.soundEngine.playVoidWarp();
            } else {
                this.shootTimer = this.enraged ? 0.75 : 1.15;
                if (window.soundEngine && window.soundEngine.playBossShoot) window.soundEngine.playBossShoot();
                const angles = [-3.2, -1.6, 0, 1.6, 3.2];
                angles.forEach(vx => shots.push(new EnemyShot(cx - 8, cy, vx, 5.0, 'void')));
            }
            return shots;
        }

        // ==========================================
        // 3B. ATAQUES: OMEGA CHRONO-TITAN
        // ==========================================
        if (this.bossType === 'OMEGA_TITAN') {
            if (attack === 'CHRONO_TIME_WARP') {
                this.shootTimer = this.enraged ? 0.85 : 1.35;
                window.soundEngine.playBossShoot();
                if (window.canvasShake) window.canvasShake.addTrauma(0.5);
                // Proyectiles estelares que se frenan en el aire y aceleran súbitamente
                const count = this.enraged ? 8 : 6;
                const step = (Math.PI * 2) / count;
                for (let i = 0; i < count; i++) {
                    const a = i * step + this.titanRuneAngle;
                    shots.push(new EnemyShot(cx - 8, cy, Math.cos(a) * 4.6, Math.abs(Math.sin(a)) * 4.2 + 1.2, 'celestial'));
                }
            } else if (attack === 'NOVA_HEX_BURST') {
                this.shootTimer = this.enraged ? 0.7 : 1.1;
                window.soundEngine.playBossShoot();
                // Ráfaga estelar de 8 rayos rotativos
                for (let i = 0; i < 8; i++) {
                    const a = (i * Math.PI / 4) + (Date.now() / 600);
                    shots.push(new EnemyShot(cx - 8, cy, Math.cos(a) * 5.2, Math.sin(a) * 5.2, 'celestial'));
                }
            } else if (attack === 'SUPERNOVA_RAIN') {
                this.shootTimer = this.enraged ? 0.8 : 1.2;
                window.soundEngine.playBossShoot();
                // Lluvia estelar en cascada
                for (let vx = -3.2; vx <= 3.2; vx += 1.6) {
                    shots.push(new EnemyShot(cx - 8, cy, vx, 5.5, 'celestial'));
                }
            } else {
                // GRAVITATIONAL_CROSS / BULLET_SPIRAL
                this.shootTimer = this.enraged ? 0.5 : 0.8;
                window.soundEngine.playBossShoot();
                const angle = Math.atan2(playerY - cy, playerX - cx);
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle) * 6.0, Math.sin(angle) * 6.0, 'celestial'));
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle - 0.3) * 5.6, Math.sin(angle - 0.3) * 5.6, 'celestial'));
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle + 0.3) * 5.6, Math.sin(angle + 0.3) * 5.6, 'celestial'));
            }
            return shots;
        }

        // ==========================================
        // 4. ATAQUES: MARVIN EL MARCIANO
        // ==========================================
        if (this.bossType === 'MARVIN_MARTIAN') {
            if (attack === 'MARVIN_Q36') {
                this.shootTimer = this.enraged ? 0.75 : 1.15;
                if (window.soundEngine.playMarvinZap) window.soundEngine.playMarvinZap();
                if (window.canvasShake) window.canvasShake.addTrauma(0.4);
                window.particleSystem.triggerVibrate(8, 0.22, [40, 30, 40]);
                const count = this.enraged ? 6 : 4;
                const angleStep = (Math.PI * 2) / count;
                const baseAngle = Date.now() / 400;
                for (let i = 0; i < count; i++) {
                    const a = baseAngle + i * angleStep;
                    shots.push(new EnemyShot(cx - 8, cy, Math.cos(a) * 4.2, Math.abs(Math.sin(a)) * 3.8 + 1.2, 'atomic'));
                }
                if (Math.random() < 0.4) {
                    this.tauntText = '¡Observa mi Modulador Espacial Q-36!';
                    this.tauntTimer = 2.2;
                }
            } else if (attack === 'MARVIN_ZAP') {
                this.shootTimer = this.enraged ? 0.45 : 0.7;
                if (window.soundEngine.playMarvinZap) window.soundEngine.playMarvinZap();
                if (window.canvasShake) window.canvasShake.addTrauma(0.3);
                const angle = Math.atan2(playerY - cy, playerX - cx);
                const speed = 6.2;
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle) * speed, Math.sin(angle) * speed, 'atomic'));
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle - 0.25) * (speed * 0.95), Math.sin(angle - 0.25) * (speed * 0.95), 'atomic'));
                shots.push(new EnemyShot(cx - 8, cy, Math.cos(angle + 0.25) * (speed * 0.95), Math.sin(angle + 0.25) * (speed * 0.95), 'atomic'));
            } else if (attack === 'MARVIN_TELEPORT') {
                this.shootTimer = 1.0;
                this.actionState = 'TELEPORT';
                this.actionTimer = 0.4;
                window.soundEngine.playCupheadDash();
            } else if (attack === 'BULLET_SPIRAL') {
                this.shootTimer = this.enraged ? 0.85 : 1.3;
                window.soundEngine.playBossShoot();
                if (window.canvasShake) window.canvasShake.addTrauma(0.5);
                const angles = this.enraged ? [-3.8, -2.5, -1.2, 0, 1.2, 2.5, 3.8] : [-2.8, -1.4, 0, 1.4, 2.8];
                angles.forEach(vx => shots.push(new EnemyShot(cx - 8, cy, vx, 4.8, 'atomic')));
            } else {
                // MARVIN_BOMB_RING
                this.shootTimer = this.enraged ? 0.9 : 1.4;
                window.soundEngine.playBossShoot();
                shots.push(new EnemyShot(cx - 16, cy, -2.4, 4.2, 'atomic'));
                shots.push(new EnemyShot(cx, cy, 0, 5.4, 'atomic'));
                shots.push(new EnemyShot(cx + 16, cy, 2.4, 4.2, 'atomic'));
            }
            return shots;
        }

        // ==========================================
        // 5. ATAQUES: CYBER DREADNOUGHT (OLEADA 1)
        // ==========================================
        if (attack === 'HOMING' || attack === 'RAPID_BURST') {
            this.shootTimer = this.enraged ? 0.45 : 0.75;
            window.soundEngine.playBossShoot();
            const angle = Math.atan2(playerY - cy, playerX - cx);
            shots.push(new EnemyShot(cx - 7, cy, Math.cos(angle) * 5.5, Math.sin(angle) * 5.5));
        } else if (attack === 'WALL') {
            this.shootTimer = this.enraged ? 0.85 : 1.3;
            window.soundEngine.playBossShoot();
            [-2.4, -0.8, 0.8, 2.4].forEach(vx => shots.push(new EnemyShot(cx - 7, cy, vx, 4.6)));
        } else {
            // SPREAD / CROSS_FIRE
            this.shootTimer = this.enraged ? 0.75 : 1.1;
            window.soundEngine.playBossShoot();
            shots.push(new EnemyShot(cx - 7, cy, 0, 5.0));
            shots.push(new EnemyShot(cx - 18, cy, -1.9, 4.5));
            shots.push(new EnemyShot(cx + 4, cy, 1.9, 4.5));
        }

        return shots;
    }

    takeHit(damage = 1) {
        if (this.isDying) return false;

        this.life -= (damage || 1);
        if (window.soundEngine.playBossHit) {
            window.soundEngine.playBossHit();
        } else {
            window.soundEngine.playEnemyHit();
        }

        if (this.actionState === 'HOVER') {
            this.vx += (Math.random() > 0.5 ? 4.5 : -4.5);
        }

        if (this.life <= 0) {
            this.isDying = true;
            this.dyingTimer = 2.2;
            if (window.canvasShake) {
                window.canvasShake.addTrauma(1.0);
                window.canvasShake.setTremor(0);
            }
            window.particleSystem.setContinuousTremor(0);
            window.soundEngine.playBossExplosion();
            window.particleSystem.triggerVibrate(22, 1.4, [180, 70, 220, 70, 400]);
            window.particleSystem.createBossExplosion(this.x + this.width / 2, this.y + this.height / 2, 80);

            const label = this.isMarvin ? '¡MARVIN EL MARCIANO DERROTADO!' : `¡${this.bossName} DESTRUIDO!`;
            window.particleSystem.addFloatingText(this.x + this.width / 2, this.y - 15, `${label} +${this.points} PTS`, '#ffe600', 32);
            return true;
        }
        return false;
    }

    isDead() {
        return this.isDying && this.dyingTimer <= 0;
    }

    draw(ctx) {
        ctx.save();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;

        // 0. INDICATIVO VISUAL Y ÁREA DE DAÑO DE ARREMETIDA (DASH TELEGRAPH)
        this.drawDashTelegraph(ctx);

        // 1. DIBUJAR RASTRO AFTERIMAGES (ESTILO DASH CUPHEAD)
        for (let i = 0; i < this.afterimages.length; i++) {
            const img = this.afterimages[i];
            ctx.save();
            ctx.globalAlpha = Math.max(0, img.alpha * 0.45);
            ctx.fillStyle = img.color;
            ctx.shadowColor = img.color;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.roundRect(img.x, img.y, img.width, img.height, 12);
            ctx.fill();
            ctx.restore();
        }

        // 2. DIBUJAR SEGÚN EL TIPO DE JEFE
        if (this.bossType === 'MARVIN_MARTIAN') {
            ctx.save();
            ctx.translate(cx, cy);
            if (this.marvinSpinAngle !== 0) {
                ctx.rotate(this.marvinSpinAngle);
            } else if (this.actionState === 'WINDUP') {
                ctx.scale(1.1, 0.9);
            }
            this.drawMarvinCartoon(ctx, 0, 0, this.isDying);
            ctx.restore();

            if (this.tauntText && !this.isDying) {
                this.drawSpeechBubble(ctx, cx, this.y - 18, this.tauntText);
            }
        } else if (this.bossType === 'BIO_KRAKEN') {
            this.drawBioKraken(ctx, cx, cy, this.isDying);
        } else if (this.bossType === 'PHANTOM_ECLIPSE') {
            this.drawPhantomEclipse(ctx, cx, cy, this.isDying);
        } else if (this.bossType === 'VULCAN_COLOSSUS') {
            this.drawMecaColosoVulcan(ctx, cx, cy, this.isDying);
        } else if (this.bossType === 'SOLARIS_ZERO') {
            this.drawSolarisZero(ctx, cx, cy, this.isDying);
        } else if (this.bossType === 'OMEGA_TITAN') {
            this.drawOmegaTitan(ctx, cx, cy, this.isDying);
        } else {
            // CYBER_DREADNOUGHT
            this.drawCyberDreadnought(ctx, cx, cy, this.isDying);
        }

        ctx.restore();
    }

    // ==========================================
    // INDICATIVO VISUAL Y ÁREA DE DAÑO DE ARREMETIDA (DASH TELEGRAPH)
    // ==========================================
    drawDashTelegraph(ctx) {
        if (this.isDying) return;

        // DIVE VERTICAL TELEGRAPH
        if (this.actionState === 'DIVE_WINDUP' || this.actionState === 'DIVE') {
            ctx.save();
            const startY = Math.min(this.diveStartY, this.y);
            const targetY = Math.max(this.diveTargetY, this.y) + this.height;
            const xLeft = this.x - 10;
            const colWidth = this.width + 20;
            const colHeight = Math.max(20, targetY - startY);
            const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.015);

            // 1. Área de peligro translúcida vertical
            ctx.fillStyle = `rgba(255, 0, 85, ${0.15 + 0.12 * pulse})`;
            ctx.fillRect(xLeft, startY, colWidth, colHeight);

            // 2. Líneas láser delimitadoras verticales
            ctx.strokeStyle = '#ff0055';
            ctx.lineWidth = 3;
            ctx.shadowColor = '#ff0055';
            ctx.shadowBlur = 12;
            ctx.setLineDash([18, 12]);
            ctx.lineDashOffset = -(Date.now() * 0.05) % 30;
            ctx.beginPath();
            ctx.moveTo(xLeft, startY);
            ctx.lineTo(xLeft, targetY);
            ctx.moveTo(xLeft + colWidth, startY);
            ctx.lineTo(xLeft + colWidth, targetY);
            ctx.stroke();
            ctx.setLineDash([]);

            // 3. Flechas hacia abajo
            ctx.fillStyle = '#ff0055';
            ctx.font = 'bold 18px "Press Start 2P", monospace, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let y = startY + 80; y < targetY - 40; y += 120) {
                ctx.fillText('▼', xLeft + colWidth / 2, y);
            }

            ctx.restore();
            return;
        }

        // ARREMETIDA HORIZONTAL
        if (this.actionState !== 'WINDUP' && this.actionState !== 'DASH' && this.actionState !== 'RECOVERY') return;

        ctx.save();
        const xStart = Math.min(this.dashStartX, this.dashTargetX);
        const xEnd = Math.max(this.dashStartX + this.width, this.dashTargetX + this.width);
        const yTop = this.dashLaneY;
        const h = this.dashLaneHeight;
        const w = Math.max(10, xEnd - xStart);

        const isWindup = this.actionState === 'WINDUP';
        const isDash = this.actionState === 'DASH';
        const progress = Math.max(0, Math.min(1, this.dashWindupProgress || 0));

        let themeColor = '#ff0055';
        if (this.isMarvin) themeColor = '#39ff14';
        else if (this.bossType === 'BIO_KRAKEN') themeColor = '#10b981';
        else if (this.bossType === 'PHANTOM_ECLIPSE') themeColor = '#00f0ff';
        else if (this.bossType === 'VULCAN_COLOSSUS') themeColor = '#ff5500';
        else if (this.bossType === 'SOLARIS_ZERO') themeColor = '#a855f7';
        else if (this.bossType === 'OMEGA_TITAN') themeColor = '#ffd700';

        // 1. ÁREA DE DAÑO TRANSLÚCIDA CON PULSO DE ADVERTENCIA
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.016);
        const baseAlpha = isDash ? 0.35 : (0.12 + 0.12 * pulse);
        ctx.fillStyle = `rgba(255, 10, 60, ${baseAlpha})`;
        ctx.fillRect(xStart, yTop, w, h);

        // Rayado de advertencia diagonal dentro del área de daño
        ctx.save();
        ctx.beginPath();
        ctx.rect(xStart, yTop, w, h);
        ctx.clip();
        ctx.strokeStyle = `rgba(255, 40, 80, ${0.12 + 0.08 * pulse})`;
        ctx.lineWidth = 14;
        const stripeSpacing = 55;
        const stripeOffset = (Date.now() * 0.04) % stripeSpacing;
        for (let x = xStart - h - stripeSpacing; x < xEnd + stripeSpacing; x += stripeSpacing) {
            ctx.beginPath();
            ctx.moveTo(x + stripeOffset, yTop + h);
            ctx.lineTo(x + stripeOffset + h, yTop);
            ctx.stroke();
        }
        ctx.restore();

        // 2. ONDA DE CARGA ENERGÉTICA (INDICA CUÁNDO TERMINA EL WINDUP Y OCURRE EL DASH)
        if (isWindup) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(xStart, yTop, w, h);
            ctx.clip();

            if (this.dashDirection > 0) {
                const fillW = Math.max(0, (this.dashTargetX - this.dashStartX) * progress);
                const grad = ctx.createLinearGradient(this.dashStartX, yTop, this.dashStartX + fillW, yTop);
                grad.addColorStop(0, 'rgba(255, 0, 85, 0.08)');
                grad.addColorStop(0.7, 'rgba(255, 0, 85, 0.35)');
                grad.addColorStop(1, 'rgba(255, 255, 255, 0.7)');
                ctx.fillStyle = grad;
                ctx.fillRect(this.dashStartX, yTop, fillW, h);

                // Frente de avance brillante
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3.5;
                ctx.shadowColor = themeColor;
                ctx.shadowBlur = 16;
                ctx.beginPath();
                ctx.moveTo(this.dashStartX + fillW, yTop);
                ctx.lineTo(this.dashStartX + fillW, yTop + h);
                ctx.stroke();
            } else {
                const fillW = Math.max(0, (this.dashStartX - this.dashTargetX) * progress);
                const grad = ctx.createLinearGradient(this.dashStartX, yTop, this.dashStartX - fillW, yTop);
                grad.addColorStop(0, 'rgba(255, 0, 85, 0.08)');
                grad.addColorStop(0.7, 'rgba(255, 0, 85, 0.35)');
                grad.addColorStop(1, 'rgba(255, 255, 255, 0.7)');
                ctx.fillStyle = grad;
                ctx.fillRect(this.dashStartX - fillW, yTop, fillW, h);

                // Frente de avance brillante
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3.5;
                ctx.shadowColor = themeColor;
                ctx.shadowBlur = 16;
                ctx.beginPath();
                ctx.moveTo(this.dashStartX - fillW, yTop);
                ctx.lineTo(this.dashStartX - fillW, yTop + h);
                ctx.stroke();
            }
            ctx.restore();
        }

        // 3. RIELES LÁSER DE DELIMITACIÓN SUPERIOR E INFERIOR (LÍMITES DEL HITBOX)
        ctx.strokeStyle = '#ff0055';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#ff0055';
        ctx.shadowBlur = 14;
        const dashOffset = (Date.now() * 0.06 * -this.dashDirection) % 36;
        ctx.setLineDash([22, 14]);
        ctx.lineDashOffset = dashOffset;
        
        ctx.beginPath();
        ctx.moveTo(xStart, yTop);
        ctx.lineTo(xEnd, yTop);
        ctx.moveTo(xStart, yTop + h);
        ctx.lineTo(xEnd, yTop + h);
        ctx.stroke();
        ctx.setLineDash([]);

        // 4. FLECHAS CHEVRON DIRECCIONALES ANIMADAS EN LA TRAYECTORIA
        ctx.save();
        ctx.fillStyle = this.dashLocked ? '#ff0055' : '#ffd700';
        ctx.shadowColor = themeColor;
        ctx.shadowBlur = 10;
        ctx.font = 'bold 20px "Press Start 2P", monospace, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const chevronChar = this.dashDirection > 0 ? '▶' : '◀';
        const chevronSpacing = 160;
        const numChevrons = Math.floor(w / chevronSpacing);
        const animShift = (Date.now() * 0.12 * this.dashDirection) % chevronSpacing;

        for (let i = 1; i <= numChevrons; i++) {
            const cx = xStart + i * chevronSpacing + animShift;
            if (cx > xStart + 40 && cx < xEnd - 40) {
                ctx.globalAlpha = 0.4 + 0.35 * pulse;
                ctx.fillText(chevronChar, cx, yTop + h / 2);
            }
        }
        ctx.restore();

        // 5. MARCADOR DE IMPACTO EN EL DESTINO (BRACKETS DE IMPACTO)
        ctx.save();
        const targetMarkerX = this.dashDirection > 0 ? this.dashTargetX + this.width : this.dashTargetX;
        ctx.strokeStyle = '#ff0055';
        ctx.lineWidth = 3.5;
        ctx.shadowColor = '#ff0055';
        ctx.shadowBlur = 15;
        const bSize = 18;
        // Bracket en el borde de impacto
        ctx.beginPath();
        ctx.moveTo(targetMarkerX - (this.dashDirection > 0 ? bSize : -bSize), yTop);
        ctx.lineTo(targetMarkerX, yTop);
        ctx.lineTo(targetMarkerX, yTop + bSize);
        ctx.moveTo(targetMarkerX - (this.dashDirection > 0 ? bSize : -bSize), yTop + h);
        ctx.lineTo(targetMarkerX, yTop + h);
        ctx.lineTo(targetMarkerX, yTop + h - bSize);
        ctx.stroke();
        ctx.restore();

        ctx.restore();
    }

    // ==========================================
    // RENDERIZADO: CYBER DREADNOUGHT (OLEADA 1)
    // ==========================================
    drawCyberDreadnought(ctx, cx, cy, isDyingState) {
        if (isDyingState) {
            ctx.drawImage(this.deadSprite, this.x, this.y, this.width, this.height);
            return;
        }

        // Propulsores de iones
        ctx.fillStyle = '#00f0ff';
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 14;
        const flame = 10 + Math.sin(this.animTimer * 12) * 5;
        ctx.beginPath();
        ctx.moveTo(cx - 26, this.y + this.height - 4);
        ctx.lineTo(cx - 21, this.y + this.height + flame);
        ctx.lineTo(cx - 16, this.y + this.height - 4);
        ctx.moveTo(cx + 16, this.y + this.height - 4);
        ctx.lineTo(cx + 21, this.y + this.height + flame);
        ctx.lineTo(cx + 26, this.y + this.height - 4);
        ctx.fill();

        // Escudo de energía cian pulsante
        const pulse = 1 + Math.sin(this.animTimer * 6) * 0.06;
        ctx.strokeStyle = this.enraged ? '#ff0033' : '#00f0ff';
        ctx.shadowColor = this.enraged ? '#ff0033' : '#00f0ff';
        ctx.shadowBlur = this.enraged ? 22 : 12;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, (this.width / 2) * pulse, 0, Math.PI * 2);
        ctx.stroke();

        // Sprite animado de la nave
        const frame = this.frames[this.currentFrame];
        if (frame && frame.complete) {
            ctx.drawImage(frame, this.x, this.y, this.width, this.height);
        }
    }

    // ==========================================
    // RENDERIZADO: BIO-KRAKEN DEL ABISMO CÓSMICO (OLEADA 2)
    // ==========================================
    drawBioKraken(ctx, cx, cy, isDyingState) {
        ctx.save();
        const breath = 1 + Math.sin(this.krakenAnimTime * 4) * 0.05;

        // 6 TENTÁCULOS ORGÁNICOS BIOMECÁNICOS ANIMADOS
        ctx.strokeStyle = this.enraged ? '#ef4444' : '#10b981';
        ctx.shadowColor = this.enraged ? '#ef4444' : '#39ff14';
        ctx.shadowBlur = 12;

        for (let t = 0; t < 6; t++) {
            const isLeft = t < 3;
            const index = isLeft ? t : t - 3;
            const anchorX = cx + (isLeft ? -22 - index * 14 : 22 + index * 14);
            const anchorY = cy + 24;
            const phase = this.krakenAnimTime * 3.6 + t * 0.8;

            const cp1x = anchorX + (isLeft ? -1 : 1) * (14 + Math.sin(phase) * 12);
            const cp1y = anchorY + 22 + Math.cos(phase * 0.8) * 8;
            const cp2x = cp1x + (isLeft ? -1 : 1) * (18 + Math.cos(phase) * 14);
            const cp2y = anchorY + 48 + Math.sin(phase * 1.1) * 10;
            const endX = cp2x + (isLeft ? -8 : 8) + Math.sin(phase * 1.3) * 8;
            const endY = anchorY + 70 + Math.cos(phase) * 8;

            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(anchorX, anchorY);
            ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY);
            ctx.stroke();

            // Ventosas bioluminiscentes de neón
            ctx.fillStyle = this.enraged ? '#fca5a5' : '#bbf7d0';
            ctx.beginPath();
            ctx.arc(cp1x, cp1y, 3.5, 0, Math.PI * 2);
            ctx.arc(cp2x, cp2y, 2.8, 0, Math.PI * 2);
            ctx.arc(endX, endY, 2.2, 0, Math.PI * 2);
            ctx.fill();
        }

        // CARAPACHO / MANTO BIOMECÁNICO
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(breath, breath);

        // Caparazón exterior
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = this.enraged ? '#ff0055' : '#10b981';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -48);
        ctx.bezierCurveTo(-52, -32, -56, 16, -34, 34);
        ctx.bezierCurveTo(-14, 40, 14, 40, 34, 34);
        ctx.bezierCurveTo(56, 16, 52, -32, 0, -48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Venas bioluminiscentes
        ctx.strokeStyle = this.enraged ? '#ff0055' : '#39ff14';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -38); ctx.lineTo(-18, -12); ctx.lineTo(-30, 14);
        ctx.moveTo(0, -38); ctx.lineTo(18, -12); ctx.lineTo(30, 14);
        ctx.moveTo(0, -38); ctx.lineTo(0, 12);
        ctx.stroke();

        // OJO CICLÓPEO BIOMECÁNICO CENTRAL
        ctx.fillStyle = '#064e3b';
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = this.enraged ? '#ef4444' : '#34d399';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Iris & Pupila rastreadora
        const eyeAngle = Math.atan2(500 - (cy + this.y), 640 - (cx + this.x));
        const ix = Math.cos(eyeAngle) * 4;
        const iy = Math.sin(eyeAngle) * 2;

        ctx.fillStyle = this.enraged ? '#ef4444' : '#39ff14';
        ctx.beginPath();
        ctx.arc(ix, iy, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.ellipse(ix, iy, 2.5, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
        ctx.restore();
    }

    // ==========================================
    // RENDERIZADO: CRUCERO ESPECTRAL ECLIPSE-X (OLEADA 3)
    // ==========================================
    drawPhantomEclipse(ctx, cx, cy, isDyingState) {
        ctx.save();

        // 2 DRONES ORBITALES DE DEFENSA GIRATORIOS
        const rX = 72;
        const rY = 28;
        const d1x = cx + Math.cos(this.droneAngle) * rX;
        const d1y = cy + Math.sin(this.droneAngle) * rY;
        const d2x = cx + Math.cos(this.droneAngle + Math.PI) * rX;
        const d2y = cy + Math.sin(this.droneAngle + Math.PI) * rY;

        const drawDrone = (dx, dy) => {
            ctx.save();
            ctx.shadowColor = '#00f0ff';
            ctx.shadowBlur = 10;
            ctx.strokeStyle = '#00f0ff';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(dx, dy, 10, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = '#1e1b4b';
            ctx.beginPath();
            ctx.arc(dx, dy, 6, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#c084fc';
            ctx.beginPath();
            ctx.arc(dx, dy, 3, 0, Math.PI * 2);
            ctx.fill();

            // Línea de tether cuántico
            ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(dx, dy);
            ctx.stroke();
            ctx.restore();
        };

        drawDrone(d1x, d1y);
        drawDrone(d2x, d2y);

        // HULL FACETADO DE SIGILO CUÁNTICO
        ctx.save();
        ctx.translate(cx, cy);

        // Aberración cromática sutil
        const offset = Math.sin(this.animTimer * 10) * 2;
        ctx.fillStyle = 'rgba(0, 240, 255, 0.2)';
        ctx.beginPath();
        ctx.moveTo(offset, 34); ctx.lineTo(-50 + offset, -14); ctx.lineTo(-24 + offset, -36);
        ctx.lineTo(24 + offset, -36); ctx.lineTo(50 + offset, -14);
        ctx.closePath();
        ctx.fill();

        // Casco principal obsidiana
        ctx.fillStyle = '#090d16';
        ctx.strokeStyle = this.enraged ? '#ff0055' : '#b026ff';
        ctx.shadowColor = this.enraged ? '#ff0055' : '#b026ff';
        ctx.shadowBlur = 18;
        ctx.lineWidth = 2.5;

        ctx.beginPath();
        ctx.moveTo(0, 36);
        ctx.lineTo(-52, -12);
        ctx.lineTo(-28, -36);
        ctx.lineTo(0, -26);
        ctx.lineTo(28, -36);
        ctx.lineTo(52, -12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Líneas de rejilla cuántica
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, 36); ctx.lineTo(0, -26);
        ctx.moveTo(-28, -36); ctx.lineTo(0, 4);
        ctx.moveTo(28, -36); ctx.lineTo(0, 4);
        ctx.stroke();

        // Torretas rotatorias gemelas
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(-38, 8, 8, 14);
        ctx.fillRect(30, 8, 8, 14);

        ctx.restore();
        ctx.restore();
    }

    // ==========================================
    // RENDERIZADO: OMEGA CHRONO-TITAN (OLEADA 5+)
    // ==========================================
    drawOmegaTitan(ctx, cx, cy, isDyingState) {
        ctx.save();

        // 1. CUATRO ALAS AURORA CÓSMICAS EXPANDIBLES
        const wingFlutter = Math.sin(this.titanPulseTimer * 4) * 8;
        ctx.save();
        ctx.globalAlpha = 0.65;
        const wingGrad = ctx.createLinearGradient(cx - 70, cy, cx + 70, cy);
        wingGrad.addColorStop(0, 'rgba(0, 240, 255, 0.4)');
        wingGrad.addColorStop(0.5, 'rgba(255, 215, 0, 0.6)');
        wingGrad.addColorStop(1, 'rgba(176, 38, 255, 0.4)');
        ctx.fillStyle = wingGrad;

        // Ala izquierda
        ctx.beginPath();
        ctx.moveTo(cx - 30, cy);
        ctx.bezierCurveTo(cx - 75, cy - 45 + wingFlutter, cx - 85, cy + 25 - wingFlutter, cx - 40, cy + 40);
        ctx.closePath();
        ctx.fill();

        // Ala derecha
        ctx.beginPath();
        ctx.moveTo(cx + 30, cy);
        ctx.bezierCurveTo(cx + 75, cy - 45 + wingFlutter, cx + 85, cy + 25 - wingFlutter, cx + 40, cy + 40);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 2. DOS ANILLOS CONCÉNTRICOS RUNA CELESTIAL
        // Anillo exterior
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-this.titanRuneAngle * 0.7);
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#ffd700';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.stroke();

        // Marcas rúnicas en el anillo exterior
        for (let r = 0; r < 8; r++) {
            const ra = (r * Math.PI) / 4;
            const rx = Math.cos(ra) * 56;
            const ry = Math.sin(ra) * 56;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        // Anillo interior
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(this.titanRuneAngle * 1.4);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 3. NÚCLEO SOLAR SUPERNOVA CENTRAL
        const sunGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 26);
        sunGrad.addColorStop(0, '#ffffff');
        sunGrad.addColorStop(0.3, '#fef08a');
        sunGrad.addColorStop(0.7, '#f59e0b');
        sunGrad.addColorStop(1, '#dc2626');

        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 24;
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // ==========================================
    // RENDERIZADO: MECA-COLOSO TECTÓNICO VULCAN-IV (OLEADA 4)
    // ==========================================
    drawMecaColosoVulcan(ctx, cx, cy, isDyingState) {
        ctx.save();

        // 1. CHIMENEAS INDUSTRIALES GEMELAS CON FUEGO Y HUMO
        const chimneyOffset = this.enraged ? 18 : 12;
        const leftChimX = cx - 48;
        const rightChimX = cx + 48;
        const chimY = cy - 42;

        const drawChimney = (x) => {
            ctx.save();
            // Fuego del escape
            const flameLen = chimneyOffset + Math.sin(this.vulcanAnimTime * 18 + x) * 6;
            const flameGrad = ctx.createLinearGradient(x, chimY, x, chimY - flameLen);
            flameGrad.addColorStop(0, '#ffffff');
            flameGrad.addColorStop(0.3, '#ffaa00');
            flameGrad.addColorStop(1, '#ff3700');
            ctx.fillStyle = flameGrad;
            ctx.shadowColor = '#ff5500';
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.moveTo(x - 7, chimY);
            ctx.lineTo(x, chimY - flameLen);
            ctx.lineTo(x + 7, chimY);
            ctx.closePath();
            ctx.fill();

            // Chispas incandescentes
            for (let i = 0; i < 3; i++) {
                const spY = chimY - flameLen - 6 - i * 6;
                const spX = x + Math.sin(this.vulcanAnimTime * 10 + i * 2) * 5;
                ctx.fillStyle = '#ffedd5';
                ctx.beginPath();
                ctx.arc(spX, spY, 1.8, 0, Math.PI * 2);
                ctx.fill();
            }

            // Tubo de chimenea remachado
            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#ea580c';
            ctx.lineWidth = 2;
            ctx.fillRect(x - 9, chimY, 18, 22);
            ctx.strokeRect(x - 9, chimY, 18, 22);
            // Borde superior
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(x - 11, chimY - 3, 22, 5);
            ctx.strokeRect(x - 11, chimY - 3, 22, 5);
            ctx.restore();
        };

        drawChimney(leftChimX);
        drawChimney(rightChimX);

        // 2. BRAZOS HIDRÁULICOS INDUSTRIALES ARTICULADOS
        const armCycle = Math.sin(this.vulcanAnimTime * 3.5) * 10;
        const drawArm = (armX, isLeft) => {
            ctx.save();
            const sign = isLeft ? -1 : 1;
            // Cilindro hidráulico de bronce/acero
            ctx.fillStyle = '#78350f';
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 1.5;
            ctx.fillRect(armX - 6, cy - 14, 12, 34 + armCycle * 0.5);
            ctx.strokeRect(armX - 6, cy - 14, 12, 34 + armCycle * 0.5);

            // Vástago de pistón de acero pulido
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(armX - 3, cy + 20 + armCycle * 0.5, 6, 16);

            // Hombrera remachada pesada
            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(armX, cy - 16, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Puño blindado con nudillos ardientes
            const fistY = cy + 34 + armCycle;
            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = '#ea580c';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(armX - 12, fistY, 24, 20, 4);
            ctx.fill();
            ctx.stroke();

            // Nudillos magmáticos
            ctx.fillStyle = '#ff5500';
            ctx.shadowColor = '#ff5500';
            ctx.shadowBlur = 8;
            for (let k = -1; k <= 1; k++) {
                ctx.fillRect(armX + k * 7 - 2, fistY + 12, 4, 6);
            }
            ctx.restore();
        };

        drawArm(cx - 58, true);
        drawArm(cx + 58, false);

        // 3. ENGRANAJES INDUSTRIALES GIRATORIOS DETRÁS DE LA CORAZA
        const drawGear = (gx, gy, clockwise) => {
            ctx.save();
            ctx.translate(gx, gy);
            ctx.rotate(this.vulcanAnimTime * 2.2 * (clockwise ? 1 : -1));
            ctx.fillStyle = '#334155';
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Dientes de engranaje
            for (let g = 0; g < 8; g++) {
                ctx.save();
                ctx.rotate((g * Math.PI) / 4);
                ctx.fillStyle = '#d97706';
                ctx.fillRect(-3, -20, 6, 6);
                ctx.restore();
            }
            ctx.restore();
        };

        drawGear(cx - 24, cy - 14, true);
        drawGear(cx + 24, cy - 14, false);

        // 4. CHASIS Y CORAZA DE HIERRO FUNDIDO HEXAGONAL
        ctx.save();
        ctx.translate(cx, cy);

        // Placas principales de blindaje
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = this.enraged ? '#ff0033' : '#ea580c';
        ctx.shadowColor = this.enraged ? '#ff0033' : '#ff5500';
        ctx.shadowBlur = this.enraged ? 22 : 12;
        ctx.lineWidth = 3;

        ctx.beginPath();
        ctx.moveTo(0, 48);
        ctx.lineTo(-46, 26);
        ctx.lineTo(-48, -26);
        ctx.lineTo(-24, -40);
        ctx.lineTo(24, -40);
        ctx.lineTo(48, -26);
        ctx.lineTo(46, 26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Rejillas de ventilación de calor en el blindaje superior
        ctx.strokeStyle = '#ff3700';
        ctx.lineWidth = 1.5;
        for (let v = -2; v <= 2; v++) {
            ctx.beginPath();
            ctx.moveTo(v * 9 - 4, -34);
            ctx.lineTo(v * 9 + 4, -34);
            ctx.stroke();
        }

        // 5. HORNO DE FUSIÓN MAGMÁTICO CENTRAL (BOILING MAGMA HEART)
        const corePulse = 1 + Math.sin(this.vulcanAnimTime * 8) * 0.12;
        const magmaGrad = ctx.createRadialGradient(0, 8, 2, 0, 8, 24 * corePulse);
        magmaGrad.addColorStop(0, '#ffffff');
        magmaGrad.addColorStop(0.3, '#ffea00');
        magmaGrad.addColorStop(0.7, '#ff3700');
        magmaGrad.addColorStop(1, '#7f1d1d');

        ctx.fillStyle = magmaGrad;
        ctx.shadowColor = '#ff5500';
        ctx.shadowBlur = this.enraged ? 26 : 16;
        ctx.beginPath();
        ctx.arc(0, 8, 22 * corePulse, 0, Math.PI * 2);
        ctx.fill();

        // Reja protectora de hierro fundido sobre el horno
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 8, 22, 0, Math.PI * 2);
        ctx.moveTo(-16, 8); ctx.lineTo(16, 8);
        ctx.moveTo(0, -8); ctx.lineTo(0, 24);
        ctx.moveTo(-12, -4); ctx.lineTo(12, 20);
        ctx.moveTo(12, -4); ctx.lineTo(-12, 20);
        ctx.stroke();

        // 6. VISOR MONOCULAR DE FORJA (EYE VISOR)
        ctx.fillStyle = '#020617';
        ctx.fillRect(-22, -26, 44, 10);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-22, -26, 44, 10);

        // Slit incandescente del visor
        ctx.fillStyle = this.enraged ? '#ff0033' : '#ffd700';
        ctx.shadowColor = this.enraged ? '#ff0033' : '#ffaa00';
        ctx.shadowBlur = 10;
        ctx.fillRect(-18, -24, 36, 6);

        ctx.restore();
        ctx.restore();
    }

    // ==========================================
    // RENDERIZADO: NÉMESIS CUÁNTICA SOLARIS-ZERO (OLEADA 6)
    // ==========================================
    drawSolarisZero(ctx, cx, cy, isDyingState) {
        ctx.save();

        // 1. CUATRO ALAS DE MATERIA OSCURA / FILAMENTOS DE VACÍO CÓSMICO
        const wingFlutter = Math.sin(this.solarisAnimTime * 3) * 12;
        ctx.save();
        ctx.globalAlpha = 0.75;
        const voidGrad = ctx.createLinearGradient(cx - 75, cy, cx + 75, cy);
        voidGrad.addColorStop(0, 'rgba(59, 130, 246, 0.45)');
        voidGrad.addColorStop(0.5, 'rgba(168, 85, 247, 0.65)');
        voidGrad.addColorStop(1, 'rgba(236, 72, 153, 0.45)');
        ctx.fillStyle = voidGrad;

        // Ala superior izquierda
        ctx.beginPath();
        ctx.moveTo(cx - 24, cy - 10);
        ctx.bezierCurveTo(cx - 80, cy - 60 + wingFlutter, cx - 88, cy + 10 - wingFlutter, cx - 36, cy + 24);
        ctx.closePath();
        ctx.fill();

        // Ala superior derecha
        ctx.beginPath();
        ctx.moveTo(cx + 24, cy - 10);
        ctx.bezierCurveTo(cx + 80, cy - 60 + wingFlutter, cx + 88, cy + 10 - wingFlutter, cx + 36, cy + 24);
        ctx.closePath();
        ctx.fill();

        // Filamento inferior izquierdo
        ctx.beginPath();
        ctx.moveTo(cx - 18, cy + 20);
        ctx.bezierCurveTo(cx - 60, cy + 50 - wingFlutter, cx - 45, cy + 70 + wingFlutter, cx - 12, cy + 44);
        ctx.closePath();
        ctx.fill();

        // Filamento inferior derecho
        ctx.beginPath();
        ctx.moveTo(cx + 18, cy + 20);
        ctx.bezierCurveTo(cx + 60, cy + 50 - wingFlutter, cx + 45, cy + 70 + wingFlutter, cx + 12, cy + 44);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 2. ANILLO FRACTAL EXTERIOR DE GEOMETRÍA SAGRADA (GIRO ANTIHORARIO)
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-this.solarisAnimTime * 1.5);
        ctx.strokeStyle = '#00f0ff';
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 14;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 52, 0, Math.PI * 2);
        ctx.stroke();

        // Nodos estelares del anillo exterior
        for (let s = 0; s < 12; s++) {
            const sa = (s * Math.PI) / 6;
            const sx = Math.cos(sa) * 52;
            const sy = Math.sin(sa) * 52;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        // 3. ANILLO PRISMÁTICO INTERIOR (GIRO HORARIO)
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(this.solarisAnimTime * 2.4);
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.8;
        ctx.shadowColor = '#c084fc';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, 36, 0, Math.PI * 2);
        ctx.stroke();

        // Hexagrama rúnico interior
        ctx.beginPath();
        for (let h = 0; h < 6; h++) {
            const ha = (h * Math.PI) / 3;
            const hx = Math.cos(ha) * 36;
            const hy = Math.sin(ha) * 36;
            if (h === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        // 4. DISCO DE ACRECIÓN Y HORIZONTE DE SUCESOS DEL AGUJERO NEGRO
        const pulse = 1 + Math.sin(this.solarisAnimTime * 6) * 0.08;
        const diskGrad = ctx.createRadialGradient(cx, cy, 6, cx, cy, 28 * pulse);
        diskGrad.addColorStop(0, '#000000');
        diskGrad.addColorStop(0.35, '#1e1b4b');
        diskGrad.addColorStop(0.65, '#a855f7');
        diskGrad.addColorStop(0.9, '#00f0ff');
        diskGrad.addColorStop(1, 'transparent');

        ctx.fillStyle = diskGrad;
        ctx.shadowColor = this.enraged ? '#ff0055' : '#00f0ff';
        ctx.shadowBlur = this.enraged ? 28 : 18;
        ctx.beginPath();
        ctx.arc(cx, cy, 28 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Núcleo de Singularidad Azabache
        ctx.fillStyle = '#020208';
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.fill();

        // Ojo Cósmico Cuántico en la Singularidad
        ctx.strokeStyle = this.enraged ? '#ff0055' : '#00f0ff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.stroke();

        // Pupila rastreadora dimensional
        const eyeAngle = Math.atan2(500 - (cy + this.y), 640 - (cx + this.x));
        const px = cx + Math.cos(eyeAngle) * 3.5;
        const py = cy + Math.sin(eyeAngle) * 2;
        ctx.fillStyle = this.enraged ? '#ff0033' : '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(px, py, 2.5, 5.5, eyeAngle, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // RENDERIZADO VECTORIAL DETALLADO DE MARVIN EL MARCIANO (LOONEY TUNES)
    drawMarvinCartoon(ctx, cx, cy, isDyingState) {
        ctx.save();

        // 1. Platillo Volador / Hovercraft Marciano (Base verde esmeralda y cromo)
        const hoverY = cy + 28 + Math.sin(Date.now() / 240) * 4;
        
        // Propulsión / Llamas de plasma
        ctx.fillStyle = '#00f0ff';
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(cx - 18, hoverY + 12);
        ctx.lineTo(cx, hoverY + 24 + Math.random() * 8);
        ctx.lineTo(cx + 18, hoverY + 12);
        ctx.closePath();
        ctx.fill();

        // Anillo de Platillo Saucer
        ctx.fillStyle = '#10381e';
        ctx.strokeStyle = '#39ff14';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(cx, hoverY + 6, 44, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Luces del platillo
        const lightCols = ['#ffd700', '#ff0055', '#39ff14', '#00f0ff'];
        for (let i = -3; i <= 3; i++) {
            const lx = cx + i * 11;
            const ly = hoverY + 8;
            ctx.fillStyle = lightCols[(Math.floor(Date.now() / 180) + Math.abs(i)) % 4];
            ctx.beginPath();
            ctx.arc(lx, ly, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }

        // 2. Zapatillas de baloncesto blancas gigantes (Sneakers de Marvin)
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        // Pie izquierdo
        ctx.beginPath();
        ctx.ellipse(cx - 18, cy + 24, 12, 6, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Pie derecho
        ctx.beginPath();
        ctx.ellipse(cx + 18, cy + 24, 12, 6, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 3. Falda / Kilt Centurión Verde Plisado
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.moveTo(cx - 16, cy + 12);
        ctx.lineTo(cx + 16, cy + 12);
        ctx.lineTo(cx + 20, cy + 22);
        ctx.lineTo(cx - 20, cy + 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 4. Cuerpo Rojo Cartoon (Camiseta roja de manga larga)
        ctx.fillStyle = isDyingState ? '#7f1d1d' : '#dc2626';
        ctx.beginPath();
        ctx.roundRect(cx - 14, cy - 2, 28, 16, 6);
        ctx.fill();
        ctx.stroke();

        // Cuello blanco
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 2, 8, 3, 0, 0, Math.PI * 2);
        ctx.fill();

        // 5. Guantes blancos y Pistola Desintegradora Acme Q-36
        ctx.fillStyle = '#ffffff';
        // Mano izquierda
        ctx.beginPath();
        ctx.arc(cx - 19, cy + 4, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Mano derecha apuntando el arma
        ctx.beginPath();
        ctx.arc(cx + 20, cy + 4, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Raygun Acme Illudium Q-36
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 2;
        ctx.fillRect(cx + 20, cy + 2, 14, 5);
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(cx + 34, cy + 4.5, 4, 0, Math.PI * 2);
        ctx.fill();
        // Cañón con orbe de energía
        ctx.fillStyle = '#00f0ff';
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(cx + 38, cy + 4.5, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // 6. Cabeza esférica negra azabache de Marvin (Shadow Face)
        ctx.fillStyle = '#09090b';
        ctx.strokeStyle = '#27272a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy - 14, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 7. Ojos Cartoon Blancos Grandes y Expresivos (Rastrean al jugador)
        const eyeOffset = Math.sin(Date.now() / 150) * 0.5;
        const lookX = Math.cos(this.marvinEyeAngle) * 3;
        const lookY = Math.sin(this.marvinEyeAngle) * 2;

        if (isDyingState) {
            // Ojos con espirales / X al morir
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(cx - 10, cy - 18); ctx.lineTo(cx - 4, cy - 12);
            ctx.moveTo(cx - 4, cy - 18); ctx.lineTo(cx - 10, cy - 12);
            ctx.moveTo(cx + 4, cy - 18); ctx.lineTo(cx + 10, cy - 12);
            ctx.moveTo(cx + 10, cy - 18); ctx.lineTo(cx + 4, cy - 12);
            ctx.stroke();
        } else {
            // Escleróticas blancas ovaladas
            ctx.fillStyle = '#ffffff';
            // Ojo izquierdo
            ctx.beginPath();
            ctx.ellipse(cx - 6, cy - 14, 5.5, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            // Ojo derecho
            ctx.beginPath();
            ctx.ellipse(cx + 6, cy - 14, 5.5, 8, 0, 0, Math.PI * 2);
            ctx.fill();

            // Pupilas negras orientadas dinámicamente hacia la posición del jugador
            ctx.fillStyle = this.enraged ? '#dc2626' : '#000000';
            ctx.beginPath();
            ctx.arc(cx - 6 + lookX, cy - 14 + lookY, 2.8, 0, Math.PI * 2);
            ctx.arc(cx + 6 + lookX, cy - 14 + lookY, 2.8, 0, Math.PI * 2);
            ctx.fill();

            // Reflejo blanco en las pupilas
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(cx - 7 + lookX, cy - 15 + lookY, 1, 0, Math.PI * 2);
            ctx.arc(cx + 5 + lookX, cy - 15 + lookY, 1, 0, Math.PI * 2);
            ctx.fill();
        }

        // 8. Casco Centurión Verde Romano
        ctx.fillStyle = '#15803d';
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy - 20, 20, Math.PI, 0, false);
        ctx.lineTo(cx + 22, cy - 10);
        ctx.lineTo(cx + 16, cy - 10);
        ctx.lineTo(cx + 14, cy - 22);
        ctx.lineTo(cx - 14, cy - 22);
        ctx.lineTo(cx - 16, cy - 10);
        ctx.lineTo(cx - 22, cy - 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 9. Penacho / Escobilla de Centurión Amarilla Dorada en el casco
        // Soporte del penacho
        ctx.fillStyle = '#eab308';
        ctx.fillRect(cx - 3, cy - 38, 6, 8);

        // Plumero / Pincel dorado curvado
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 42, 22, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Cerdas del cepillo estilo cartoon
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 1;
        for (let b = -18; b <= 18; b += 4) {
            ctx.beginPath();
            ctx.moveTo(cx + b, cy - 47);
            ctx.lineTo(cx + b, cy - 38);
            ctx.stroke();
        }

        ctx.restore();
    }

    // Bocadillo de diálogo cartoon de Looney Tunes
    drawSpeechBubble(ctx, x, y, text) {
        ctx.save();
        ctx.font = 'bold 12px "Courier New", monospace';
        const metrics = ctx.measureText(text);
        const bw = metrics.width + 18;
        const bh = 24;
        const bx = Math.max(10, Math.min(this.canvasWidth - bw - 10, x - bw / 2));
        const by = y - bh;

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 8);
        ctx.fill();
        ctx.stroke();

        // Pico del bocadillo
        ctx.beginPath();
        ctx.moveTo(x - 4, by + bh);
        ctx.lineTo(x, by + bh + 6);
        ctx.lineTo(x + 4, by + bh);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.fillText(text, bx + bw / 2, by + 16);
        ctx.restore();
    }
}

// ==========================================
// 6. POWER-UPS & LOOT (DROPS DE ENEMIGOS ÉLITE)
// ==========================================
class Powerup {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.width = 30;
        this.height = 30;
        this.vy = 1.3;
        this.time = Math.random() * Math.PI * 2;
        this.type = type; // 'TRIPLE_SHOT', 'BLASTER', 'SHIELD', 'RAPID', 'HEAL', 'EMP', 'GEM'
        
        const configs = {
            TRIPLE_SHOT: { icon: '🔱', color: '#00f0ff', name: 'DISPARO TRIPLE' },
            BLASTER:     { icon: '⚡', color: '#00f0ff', name: 'BLASTER MAX' },
            SHIELD:      { icon: '🛡️', color: '#39ff14', name: 'ESCUDO TEMPORAL' },
            RAPID:       { icon: '⏱️', color: '#ff9900', name: 'SOBRECARGA' },
            HEAL:        { icon: '🔧', color: '#ff0077', name: '+1 VIDA' },
            EMP:         { icon: '💣', color: '#b026ff', name: 'BOMBA NOVA' },
            GEM:         { icon: '💎', color: '#ffd700', name: '+500 PTS' }
        };
        this.cfg = configs[type] || configs.GEM;
    }

    update(dt, playerX, playerY) {
        this.time += dt * 3.5;
        this.y += this.vy * dt * 60;
        this.x += Math.sin(this.time) * 0.9;

        // Atracción magnética suave hacia La Medusa cuando el jugador está cerca
        if (playerX !== undefined && playerY !== undefined) {
            const cx = this.x + this.width / 2;
            const cy = this.y + this.height / 2;
            const dx = playerX - cx;
            const dy = playerY - cy;
            const dist = Math.hypot(dx, dy);
            if (dist < 125 && dist > 2) {
                this.x += (dx / dist) * 4.8 * dt * 60;
                this.y += (dy / dist) * 4.8 * dt * 60;
            }
        }
    }

    isOffScreen(worldWidth = 5760, worldHeight = 3240, camera) {
        if (this.x < -100 || this.x > worldWidth + 100 || this.y < -100 || this.y > worldHeight + 100) return true;
        if (camera) {
            const margin = 1400;
            const camW = (camera && camera.width) ? camera.width : 1280;
            const camH = (camera && camera.height) ? camera.height : 720;
            if (this.x < camera.x - margin || this.x > camera.x + camW + margin ||
                this.y < camera.y - margin || this.y > camera.y + camH + margin) {
                return true;
            }
        }
        return false;
    }

    draw(ctx) {
        ctx.save();
        const pulse = 1 + Math.sin(this.time * 2.8) * 0.14;
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;

        ctx.translate(cx, cy);
        ctx.scale(pulse, pulse);

        // Cápsula brillante con doble anillo de energía
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(8, 12, 28, 0.92)';
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = this.cfg.color;
        ctx.shadowColor = this.cfg.color;
        ctx.shadowBlur = 12;
        ctx.stroke();

        // Anillo interior sutil
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Icono del power-up
        ctx.font = '14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.cfg.icon, 0, 1);

        ctx.restore();
    }
}

// ==========================================
// 6. MONEDA ESPACIAL (SISTEMA DE ECONOMÍA Y RECOGIDA MAGNÉTICA)
// ==========================================
class SpaceCoin {
    constructor(x, y, value = 10, vx, vy) {
        this.value = Math.max(1, parseInt(value, 10) || 10);
        
        // Escala visual y área de colisión adaptada según el valor consolidado
        if (this.value >= 250) {
            this.baseRadius = 15; // Gran moneda de jefe
        } else if (this.value >= 80) {
            this.baseRadius = 12; // Moneda de élite
        } else if (this.value >= 30) {
            this.baseRadius = 10; // Moneda de crucero pesado
        } else {
            this.baseRadius = 8.5; // Moneda estándar
        }

        this.width = this.baseRadius * 2;
        this.height = this.baseRadius * 2;
        this.x = x - this.width / 2;
        this.y = y - this.height / 2;
        
        // Impulso inicial estelar de dispersión radial
        const angle = Math.random() * Math.PI * 2;
        const speed = (vx !== undefined && vy !== undefined) ? 0 : (1.5 + Math.random() * 2.5);
        this.vx = (vx !== undefined) ? vx : Math.cos(angle) * speed;
        this.vy = (vy !== undefined) ? vy : Math.sin(angle) * speed;

        this.time = Math.random() * Math.PI * 2;
        this.spinSpeed = 4.2 + Math.random() * 2.5;
        this.floatOffset = Math.random() * Math.PI * 2;
        this.lifeTime = 55; // Segundos antes de disiparse
        this.friction = 0.94;
        this.isMagnetic = false;
    }

    update(dt, players = [], defaultMagnetRadius = 130) {
        this.time += dt * this.spinSpeed;
        this.floatOffset += dt * 3.0;
        this.lifeTime -= dt;

        // Fricción de traslación inicial
        this.vx *= Math.pow(this.friction, dt * 60);
        this.vy *= Math.pow(this.friction, dt * 60);
        this.x += this.vx * dt * 60;
        this.y += this.vy * dt * 60;

        // Atracción magnética omnidireccional hacia el jugador vivo más próximo
        let closestPlayer = null;
        let minDistance = Infinity;
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;

        if (Array.isArray(players)) {
            for (const p of players) {
                if (!p || p.isDead || p.lives <= 0) continue;
                const px = p.x + p.width / 2;
                const py = p.y + p.height / 2;
                const d = Math.hypot(px - cx, py - cy);
                const magnetRange = p.magnetRadius || defaultMagnetRadius;

                if (d < magnetRange && d < minDistance) {
                    minDistance = d;
                    closestPlayer = p;
                }
            }
        }

        if (closestPlayer && minDistance > 6) {
            this.isMagnetic = true;
            const px = closestPlayer.x + closestPlayer.width / 2;
            const py = closestPlayer.y + closestPlayer.height / 2;
            const dx = px - cx;
            const dy = py - cy;
            const dirX = dx / minDistance;
            const dirY = dy / minDistance;

            // Aceleración gravitacional magnética: más veloz a menor distancia
            const pullPower = Math.min(18.0, 5.0 + (1.0 - Math.min(1.0, minDistance / 350)) * 13.0);
            this.vx += dirX * pullPower * 0.35 * dt * 60;
            this.vy += dirY * pullPower * 0.35 * dt * 60;
            this.x += dirX * pullPower * dt * 60;
            this.y += dirY * pullPower * dt * 60;
        } else {
            this.isMagnetic = false;
        }
    }

    isOffScreen(worldWidth = 5760, worldHeight = 3240, camera) {
        if (this.lifeTime <= 0) return true;
        if (this.x < -100 || this.x > worldWidth + 100 || this.y < -100 || this.y > worldHeight + 100) return true;
        if (camera) {
            const margin = 800;
            const camW = (camera && camera.width) ? camera.width : 1280;
            const camH = (camera && camera.height) ? camera.height : 720;
            if (this.x < camera.x - margin || this.x > camera.x + camW + margin ||
                this.y < camera.y - margin || this.y > camera.y + camH + margin) {
                return true;
            }
        }
        return false;
    }

    draw(ctx) {
        ctx.save();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2 + Math.sin(this.floatOffset) * 2;
        
        // Simulación de rotación tridimensional en eje Y
        const scaleX = Math.max(0.18, Math.abs(Math.cos(this.time)));
        const pulse = 1.0 + (this.isMagnetic ? 0.25 : 0.08 * Math.sin(this.time * 2));

        ctx.translate(cx, cy);
        ctx.scale(scaleX * pulse, pulse);

        const r = this.baseRadius;
        const isMega = this.value >= 250;
        const isElite = this.value >= 80;

        // Halo holográfico: cian si es atraída, fuego/oro si es mega recompensa, o dorado estándar
        if (this.isMagnetic) {
            ctx.shadowColor = '#00f0ff';
            ctx.shadowBlur = 16;
        } else if (isMega) {
            ctx.shadowColor = '#ffaa00';
            ctx.shadowBlur = 22;
        } else if (isElite) {
            ctx.shadowColor = '#ffd700';
            ctx.shadowBlur = 15;
        } else {
            ctx.shadowColor = '#ffd700';
            ctx.shadowBlur = 9;
        }

        // Borde exterior
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        if (this.isMagnetic) {
            ctx.fillStyle = '#00e5ff';
        } else if (isMega) {
            ctx.fillStyle = '#ff7b00';
        } else if (isElite) {
            ctx.fillStyle = '#ffa200';
        } else {
            ctx.fillStyle = '#ffb703';
        }
        ctx.fill();
        ctx.lineWidth = isMega ? 2.4 : 1.6;
        ctx.strokeStyle = isMega ? '#ffffff' : '#fff3b0';
        ctx.stroke();

        // Núcleo brillante
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
        if (this.isMagnetic) {
            ctx.fillStyle = '#e0f7fa';
        } else if (isMega) {
            ctx.fillStyle = '#fff4cc';
        } else {
            ctx.fillStyle = '#ffe47a';
        }
        ctx.fill();

        // Detalle interior: símbolo de moneda galáctica
        ctx.fillStyle = this.isMagnetic ? '#006064' : (isMega ? '#d9480f' : '#b27700');
        const fontSize = Math.max(6, Math.round(r * 0.72));
        ctx.font = `bold ${fontSize}px "Press Start 2P", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isMega ? '★' : '$', 0, 0.5);

        ctx.restore();
    }
}
window.SpaceCoin = SpaceCoin;

// ==========================================
// 7. FONDO TÁCTICO DE ARENA ESPACIAL (5760 x 3240)
// ==========================================
class TacticalArenaBackground {
    constructor(worldWidth = 5760, worldHeight = 3240) {
        this.width = worldWidth;
        this.height = worldHeight;
        this.gridSize = 240;

        // Soporte para imagen oficial subida por el usuario
        this.mapImage = new Image();
        this.isImageLoaded = false;

        const candidatePaths = [
            'Cosmic Rush Map.png',
            'images/Cosmic Rush Map.png',
            'images/cosmic_rush_map.png',
            'images/mapa.png',
            'mapa.png',
            localStorage.getItem('cosmic_rush_map_img'),
            'mapa.jfif',
            'images/mapa.jfif',
            'mapa.jpg',
            'images/mapa.jpg',
            'Mapa.jfif',
            'images/Mapa.jfif',
            'Mapa.png',
            'images/Mapa.png'
        ].filter(Boolean);

        const tryLoad = (idx) => {
            if (idx >= candidatePaths.length) return;
            const img = new Image();
            img.onload = () => {
                this.mapImage = img;
                this.isImageLoaded = true;
                console.log(`[Arena] Mapa oficial 5760x3240 cargado con éxito desde: ${candidatePaths[idx]}`);
            };
            img.onerror = () => {
                tryLoad(idx + 1);
            };
            img.src = candidatePaths[idx];
        };
        tryLoad(0);

        // ==========================================
        // 1. SISTEMA DE ESTRELLAS MULTINIVEL CON PARALAJE
        // ==========================================
        this.starsLayer1 = []; // Capa lejana (ultra pequeñas, paralaje 0.10)
        for (let i = 0; i < 450; i++) {
            this.starsLayer1.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 0.9 + 0.5,
                alpha: 0.25 + Math.random() * 0.35,
                twinkleSpeed: 1.5 + Math.random() * 2.5,
                twinklePhase: Math.random() * Math.PI * 2
            });
        }

        this.starsLayer2 = []; // Capa media (titilantes, tintes cósmicos, paralaje 0.25)
        const starColors = ['#ffffff', '#a5f3fc', '#fef08a', '#c4b5fd'];
        for (let i = 0; i < 220; i++) {
            this.starsLayer2.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 1.3 + 1.1,
                alpha: 0.4 + Math.random() * 0.35,
                color: starColors[Math.floor(Math.random() * starColors.length)],
                twinkleSpeed: 2.2 + Math.random() * 3.0,
                twinklePhase: Math.random() * Math.PI * 2
            });
        }

        this.starsLayer3 = []; // Capa cercana con destello tenue en cruz (paralaje 0.45)
        for (let i = 0; i < 50; i++) {
            this.starsLayer3.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 1.5 + 2.0,
                alpha: 0.55 + Math.random() * 0.3,
                color: Math.random() > 0.4 ? '#ffffff' : '#67e8f9',
                twinkleSpeed: 1.8 + Math.random() * 2.0,
                twinklePhase: Math.random() * Math.PI * 2
            });
        }

        // ==========================================
        // 2. BANCOS DE POLVO ESTELAR DIFUMINADOS A LA DERIVA
        // Manchas circulares con bordes muy difuminados y opacidad mínima
        // ==========================================
        this.stardustBeds = [];
        const dustTints = [
            { r: 0,   g: 240, b: 255 }, // Cian etéreo
            { r: 168, g: 85,  b: 247 }, // Violeta nebulosa
            { r: 250, g: 204, b: 21  }, // Dorado estelar tenue
            { r: 244, g: 63,  b: 94  }, // Rosa cósmico suave
            { r: 99,  g: 102, b: 241 }  // Índigo profundo
        ];

        for (let i = 0; i < 30; i++) {
            const tint = dustTints[i % dustTints.length];
            this.stardustBeds.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                radius: 200 + Math.random() * 260,
                baseAlpha: 0.035 + Math.random() * 0.03, // Opacidad mínima ultra sutil (3.5% - 6.5%)
                tint: tint,
                vx: (Math.random() - 0.5) * 0.22, // Deriva suave
                vy: (Math.random() - 0.5) * 0.16,
                pulsePhase: Math.random() * Math.PI * 2,
                pulseSpeed: 0.4 + Math.random() * 0.6,
                parallax: 0.22
            });
        }

        // ==========================================
        // 3. MICRO-ESCOMBROS ESPACIALES ROTATORIOS
        // Pequeños polígonos irregulares oscuros y translúcidos
        // ==========================================
        this.spaceDebris = [];
        for (let i = 0; i < 48; i++) {
            // Generar vértices poligonales irregulares convexos
            const numVerts = 5 + Math.floor(Math.random() * 3); // 5 a 7 vértices
            const baseRad = 7 + Math.random() * 11; // 7 a 18px de radio
            const vertices = [];
            for (let v = 0; v < numVerts; v++) {
                const angle = (v / numVerts) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
                const r = baseRad * (0.65 + Math.random() * 0.6);
                vertices.push({
                    x: Math.cos(angle) * r,
                    y: Math.sin(angle) * r
                });
            }

            this.spaceDebris.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                vx: (Math.random() - 0.5) * 0.35,
                vy: (Math.random() - 0.5) * 0.25,
                rotation: Math.random() * Math.PI * 2,
                rotSpeed: (Math.random() - 0.5) * 0.06, // Rotación lenta sobre su propio eje
                vertices: vertices,
                fillColor: Math.random() > 0.5 ? 'rgba(18, 24, 38, 0.45)' : 'rgba(28, 20, 36, 0.4)',
                strokeColor: Math.random() > 0.4 ? 'rgba(148, 163, 184, 0.22)' : 'rgba(0, 240, 255, 0.18)',
                alpha: 0.2 + Math.random() * 0.16,
                parallax: 0.38
            });
        }

        // ==========================================
        // 4. ESTRELLAS FUGACES ESPORÁDICAS (Cada 8 a 15 segundos)
        // ==========================================
        this.shootingStars = [];
        this.shootingStarTimer = 4.0 + Math.random() * 6.0; // Primera estrella pronto tras empezar

        this.isBoss = false;
        this.time = 0;
    }

    setBossMode(isBoss) {
        this.isBoss = isBoss;
    }

    setCustomMapImage(src) {
        if (!src) return;
        const img = new Image();
        img.onload = () => {
            this.mapImage = img;
            this.isImageLoaded = true;
            try {
                localStorage.setItem('cosmic_rush_map_img', src);
            } catch (_) {}
            console.log('[Arena] Nueva imagen de mapa asignada activamente.');
        };
        img.src = src;
    }

    update(dt) {
        this.time += dt;

        // Actualizar bancos de polvo estelar (deriva sutil y reposicionamiento toroidal)
        for (let i = 0; i < this.stardustBeds.length; i++) {
            const dust = this.stardustBeds[i];
            dust.x += dust.vx * dt * 60;
            dust.y += dust.vy * dt * 60;
            dust.pulsePhase += dt * dust.pulseSpeed;

            if (dust.x < -dust.radius) dust.x = this.width + dust.radius;
            else if (dust.x > this.width + dust.radius) dust.x = -dust.radius;
            if (dust.y < -dust.radius) dust.y = this.height + dust.radius;
            else if (dust.y > this.height + dust.radius) dust.y = -dust.radius;
        }

        // Actualizar micro-escombros (deriva y rotación sobre su propio eje)
        for (let i = 0; i < this.spaceDebris.length; i++) {
            const deb = this.spaceDebris[i];
            deb.x += deb.vx * dt * 60;
            deb.y += deb.vy * dt * 60;
            deb.rotation += deb.rotSpeed * dt * 60;

            if (deb.x < -50) deb.x = this.width + 50;
            else if (deb.x > this.width + 50) deb.x = -50;
            if (deb.y < -50) deb.y = this.height + 50;
            else if (deb.y > this.height + 50) deb.y = -50;
        }

        // Temporizador de estrellas fugaces esporádicas (cada 8 - 15s)
        this.shootingStarTimer -= dt;
        if (this.shootingStarTimer <= 0) {
            this.shootingStarTimer = 8.0 + Math.random() * 7.0; // Próxima en 8-15s
            this.spawnShootingStar();
        }

        // Actualizar estrellas fugaces activas
        for (let i = this.shootingStars.length - 1; i >= 0; i--) {
            const star = this.shootingStars[i];
            star.x += star.vx * dt * 60;
            star.y += star.vy * dt * 60;
            star.life -= dt;
            star.alpha = Math.max(0, star.life / star.maxLife);

            if (star.life <= 0 || star.x > 1400 || star.y > 850) {
                this.shootingStars.splice(i, 1);
            }
        }
    }

    spawnShootingStar() {
        const angle = (Math.PI / 6) + Math.random() * (Math.PI / 4); // 30° a 75° diagonal
        const speed = 20 + Math.random() * 12; // Rápida
        const duration = 0.65 + Math.random() * 0.35; // 0.65s - 1.0s
        const trailLength = 80 + Math.random() * 70; // 80 - 150px de estela

        this.shootingStars.push({
            x: Math.random() * 1000 - 100,
            y: Math.random() * 250 - 80,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            angle: angle,
            speed: speed,
            trailLength: trailLength,
            color: Math.random() > 0.3 ? '#00f0ff' : '#ffffff',
            life: duration,
            maxLife: duration,
            alpha: 1.0
        });
    }

    draw(ctx, camera, viewWidth = 1280, viewHeight = 720) {
        ctx.save();

        const cam = camera || { x: 0, y: 0 };

        // 1. MAPA BASE (OFICIAL O GENÉRICO HD)
        ctx.fillStyle = '#030511';
        ctx.fillRect(0, 0, viewWidth, viewHeight);

        if (this.isImageLoaded && this.mapImage.complete && this.mapImage.naturalWidth > 0) {
            const scaleX = this.mapImage.naturalWidth / this.width;
            const scaleY = this.mapImage.naturalHeight / this.height;
            const maxSx = Math.max(0, this.mapImage.naturalWidth - viewWidth * scaleX);
            const maxSy = Math.max(0, this.mapImage.naturalHeight - viewHeight * scaleY);
            const sx = Math.max(0, Math.min(maxSx, cam.x * scaleX));
            const sy = Math.max(0, Math.min(maxSy, cam.y * scaleY));
            const sw = Math.max(1, Math.min(this.mapImage.naturalWidth - sx, viewWidth * scaleX));
            const sh = Math.max(1, Math.min(this.mapImage.naturalHeight - sy, viewHeight * scaleY));
            ctx.drawImage(this.mapImage, sx, sy, sw, sh, 0, 0, viewWidth, viewHeight);
        }

        // ==========================================
        // 2. BANCOS DE POLVO ESTELAR SUTILES A LA DERIVA
        // ==========================================
        ctx.save();
        for (let i = 0; i < this.stardustBeds.length; i++) {
            const dust = this.stardustBeds[i];
            // Posición en pantalla con paralaje suave (0.22x)
            const sx = dust.x - cam.x * dust.parallax;
            const sy = dust.y - cam.y * dust.parallax;
            const screenX = ((sx % this.width) + this.width) % this.width;
            const screenY = ((sy % this.height) + this.height) % this.height;

            const r = dust.radius * (0.95 + Math.sin(dust.pulsePhase) * 0.08);

            // Verificación de frustum visible
            if (screenX + r >= -50 && screenX - r <= viewWidth + 50 &&
                screenY + r >= -50 && screenY - r <= viewHeight + 50) {
                
                const alpha = dust.baseAlpha * (0.9 + Math.sin(dust.pulsePhase * 0.8) * 0.18);
                const grad = ctx.createRadialGradient(screenX, screenY, 4, screenX, screenY, r);
                grad.addColorStop(0, `rgba(${dust.tint.r}, ${dust.tint.g}, ${dust.tint.b}, ${alpha})`);
                grad.addColorStop(0.5, `rgba(${dust.tint.r}, ${dust.tint.g}, ${dust.tint.b}, ${alpha * 0.45})`);
                grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(screenX, screenY, r, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();

        // ==========================================
        // 3. ESTRELLAS MULTINIVEL CON PARALAJE
        // ==========================================
        // Capa 1: Ultra pequeña y lejana (paralaje 0.12)
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < this.starsLayer1.length; i++) {
            const s = this.starsLayer1[i];
            const sx = ((s.x - cam.x * 0.12) % viewWidth + viewWidth) % viewWidth;
            const sy = ((s.y - cam.y * 0.12) % viewHeight + viewHeight) % viewHeight;
            const tw = 0.75 + Math.sin(this.time * s.twinkleSpeed + s.twinklePhase) * 0.25;
            ctx.globalAlpha = s.alpha * tw;
            ctx.fillRect(Math.round(sx), Math.round(sy), s.size, s.size);
        }

        // Capa 2: Media titilante con tintes cósmicos (paralaje 0.26)
        for (let i = 0; i < this.starsLayer2.length; i++) {
            const s = this.starsLayer2[i];
            const sx = ((s.x - cam.x * 0.26) % viewWidth + viewWidth) % viewWidth;
            const sy = ((s.y - cam.y * 0.26) % viewHeight + viewHeight) % viewHeight;
            const tw = 0.7 + Math.sin(this.time * s.twinkleSpeed + s.twinklePhase) * 0.3;
            ctx.globalAlpha = s.alpha * tw;
            ctx.fillStyle = s.color;
            ctx.fillRect(Math.round(sx), Math.round(sy), s.size, s.size);
        }

        // Capa 3: Cercana con destello tenue en cruz (paralaje 0.48)
        for (let i = 0; i < this.starsLayer3.length; i++) {
            const s = this.starsLayer3[i];
            const sx = ((s.x - cam.x * 0.48) % viewWidth + viewWidth) % viewWidth;
            const sy = ((s.y - cam.y * 0.48) % viewHeight + viewHeight) % viewHeight;
            const tw = 0.8 + Math.sin(this.time * s.twinkleSpeed + s.twinklePhase) * 0.2;
            ctx.globalAlpha = s.alpha * tw;
            ctx.fillStyle = s.color;
            ctx.fillRect(Math.round(sx - s.size / 2), Math.round(sy - s.size / 2), s.size, s.size);

            // Destello en cruz sutil
            ctx.strokeStyle = s.color;
            ctx.lineWidth = 0.7;
            ctx.globalAlpha = s.alpha * tw * 0.45;
            ctx.beginPath();
            ctx.moveTo(sx - 3.5, sy); ctx.lineTo(sx + 3.5, sy);
            ctx.moveTo(sx, sy - 3.5); ctx.lineTo(sx, sy + 3.5);
            ctx.stroke();
        }
        ctx.globalAlpha = 1.0;

        // ==========================================
        // 4. MICRO-ESCOMBROS ESPACIALES ROTATORIOS
        // ==========================================
        for (let i = 0; i < this.spaceDebris.length; i++) {
            const deb = this.spaceDebris[i];
            const sx = ((deb.x - cam.x * deb.parallax) % viewWidth + viewWidth) % viewWidth;
            const sy = ((deb.y - cam.y * deb.parallax) % viewHeight + viewHeight) % viewHeight;

            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(deb.rotation);
            ctx.globalAlpha = deb.alpha;

            ctx.fillStyle = deb.fillColor;
            ctx.strokeStyle = deb.strokeColor;
            ctx.lineWidth = 1;

            ctx.beginPath();
            const verts = deb.vertices;
            ctx.moveTo(verts[0].x, verts[0].y);
            for (let v = 1; v < verts.length; v++) {
                ctx.lineTo(verts[v].x, verts[v].y);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        // ==========================================
        // 5. ESTRELLAS FUGACES ESPORÁDICAS
        // ==========================================
        for (let i = 0; i < this.shootingStars.length; i++) {
            const star = this.shootingStars[i];
            ctx.save();
            ctx.globalAlpha = star.alpha;

            const tailX = star.x - Math.cos(star.angle) * star.trailLength;
            const tailY = star.y - Math.sin(star.angle) * star.trailLength;

            const grad = ctx.createLinearGradient(star.x, star.y, tailX, tailY);
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(0.25, star.color);
            grad.addColorStop(1, 'rgba(0, 240, 255, 0)');

            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(star.x, star.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();

            // Cabeza brillante
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = star.color;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(star.x, star.y, 1.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // ==========================================
        // 6. VALLA DE CONTENCIÓN PERIMETRAL EN LOS LÍMITES
        // ==========================================
        const leftEdge = -cam.x;
        const rightEdge = this.width - cam.x;
        const topEdge = -cam.y;
        const bottomEdge = this.height - cam.y;

        ctx.strokeStyle = this.isBoss ? '#ff0055' : '#00f0ff';
        ctx.lineWidth = 4;
        ctx.shadowColor = this.isBoss ? '#ff0055' : '#00f0ff';
        ctx.shadowBlur = 14;

        if (leftEdge >= -4 && leftEdge <= viewWidth + 4) {
            ctx.beginPath(); ctx.moveTo(leftEdge + 2, 0); ctx.lineTo(leftEdge + 2, viewHeight); ctx.stroke();
        }
        if (rightEdge >= -4 && rightEdge <= viewWidth + 4) {
            ctx.beginPath(); ctx.moveTo(rightEdge - 2, 0); ctx.lineTo(rightEdge - 2, viewHeight); ctx.stroke();
        }
        if (topEdge >= -4 && topEdge <= viewHeight + 4) {
            ctx.beginPath(); ctx.moveTo(0, topEdge + 2); ctx.lineTo(viewWidth, topEdge + 2); ctx.stroke();
        }
        if (bottomEdge >= -4 && bottomEdge <= viewHeight + 4) {
            ctx.beginPath(); ctx.moveTo(0, bottomEdge - 2); ctx.lineTo(viewWidth, bottomEdge - 2); ctx.stroke();
        }

        ctx.restore();
    }
}

// ==========================================
// 8. ENTIDADES ESPECIALES DE PERKS (MODO INFINITO)
// ==========================================

// DRON ESCOLTA ORBITAL 'AVALON'
class WingmanDrone {
    constructor(player, orbitAngle = 0, color = '#00f0ff') {
        this.player = player;
        this.orbitAngle = orbitAngle;
        this.orbitRadius = 55;
        this.orbitSpeed = 2.4;
        this.x = player ? player.x : 0;
        this.y = player ? player.y : 0;
        this.width = 16;
        this.height = 16;
        this.color = color;
        this.shootTimer = 0.5;
        this.shootInterval = 0.65;
    }

    update(dt, enemies, boss) {
        if (!this.player || this.player.isDead || this.player.lives <= 0) return null;
        this.orbitAngle += this.orbitSpeed * dt;
        const pcx = this.player.x + this.player.width / 2;
        const pcy = this.player.y + this.player.height / 2;
        this.x = pcx + Math.cos(this.orbitAngle) * this.orbitRadius - this.width / 2;
        this.y = pcy + Math.sin(this.orbitAngle) * this.orbitRadius - this.height / 2;

        this.shootTimer -= dt;
        if (this.shootTimer <= 0) {
            this.shootTimer = this.shootInterval;
            let closest = null;
            let minDistSq = 450 * 450;
            const dcx = this.x + this.width / 2;
            const dcy = this.y + this.height / 2;

            if (enemies) {
                for (let i = 0; i < enemies.length; i++) {
                    const e = enemies[i];
                    if (!e.isDying) {
                        const distSq = Math.hypot(e.x + e.width / 2 - dcx, e.y + e.height / 2 - dcy) ** 2;
                        if (distSq < minDistSq) {
                            minDistSq = distSq;
                            closest = { x: e.x + e.width / 2, y: e.y + e.height / 2 };
                        }
                    }
                }
            }
            if (!closest && boss && !boss.isDying) {
                const distSq = Math.hypot(boss.x + boss.width / 2 - dcx, boss.y + boss.height / 2 - dcy) ** 2;
                if (distSq < minDistSq) {
                    closest = { x: boss.x + boss.width / 2, y: boss.y + boss.height / 2 };
                }
            }

            if (closest) {
                const angle = Math.atan2(closest.y - dcy, closest.x - dcx);
                if (window.soundEngine && window.soundEngine.playPlayerShoot) window.soundEngine.playPlayerShoot();
                return new PlayerShot(dcx, dcy, angle, 16.0, false, this.color, this.player.playerIndex, 1.2);
            }
        }
        return null;
    }

    draw(ctx) {
        if (!this.player || this.player.isDead || this.player.lives <= 0) return;
        ctx.save();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;
        ctx.translate(cx, cy);
        ctx.rotate(this.orbitAngle + Math.PI / 2);

        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(7, 7);
        ctx.lineTo(0, 4);
        ctx.lineTo(-7, 7);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

// ENJAMBRE DE MICROMISILES GUÍADOS
class HomingMissile {
    constructor(x, y, angle, color = '#ffd700', playerIndex = 1, damage = 3) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.speed = 10.5;
        this.turnRate = 4.2;
        this.width = 14;
        this.height = 14;
        this.color = color;
        this.playerIndex = playerIndex;
        this.damage = damage;
        this.lifeTimer = 4.0;
        this.trailTimer = 0;
    }

    update(dt, enemies, boss) {
        this.lifeTimer -= dt;
        if (this.lifeTimer <= 0) return false;

        let target = null;
        let minDistSq = Infinity;
        if (enemies) {
            for (let i = 0; i < enemies.length; i++) {
                const e = enemies[i];
                if (!e.isDying) {
                    const distSq = (e.x + e.width / 2 - this.x) ** 2 + (e.y + e.height / 2 - this.y) ** 2;
                    if (distSq < minDistSq) {
                        minDistSq = distSq;
                        target = { x: e.x + e.width / 2, y: e.y + e.height / 2 };
                    }
                }
            }
        }
        if (!target && boss && !boss.isDying) {
            target = { x: boss.x + boss.width / 2, y: boss.y + boss.height / 2 };
        }

        if (target) {
            const targetAngle = Math.atan2(target.y - this.y, target.x - this.x);
            let diff = targetAngle - this.angle;
            while (diff < -Math.PI) diff += Math.PI * 2;
            while (diff > Math.PI) diff -= Math.PI * 2;
            this.angle += Math.sign(diff) * Math.min(Math.abs(diff), this.turnRate * dt);
        }

        this.x += Math.cos(this.angle) * this.speed * dt * 60;
        this.y += Math.sin(this.angle) * this.speed * dt * 60;

        this.trailTimer += dt;
        if (this.trailTimer > 0.05 && window.particleSystem) {
            this.trailTimer = 0;
            window.particleSystem.createLaserSparks(this.x, this.y, '#ffd700');
        }
        return true;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle + Math.PI / 2);
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 12;
        ctx.fillRect(-3, -7, 6, 14);
        ctx.fillStyle = '#ff0055';
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(4, -6);
        ctx.lineTo(-4, -6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
}

// ESTELA INCENDIARIA DE PLASMA
class PlasmaFirePatch {
    constructor(x, y, color = '#ff5500') {
        this.x = x;
        this.y = y;
        this.radius = 20;
        this.maxLife = 1.6;
        this.life = 1.6;
        this.color = color;
        this.burnCooldown = 0;
    }

    update(dt) {
        this.life -= dt;
        if (this.burnCooldown > 0) this.burnCooldown -= dt;
        return this.life > 0;
    }

    draw(ctx) {
        ctx.save();
        const alpha = Math.max(0, this.life / this.maxLife);
        const pulse = 1 + Math.sin(Date.now() * 0.015) * 0.2;
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = this.color;
        ctx.shadowColor = '#ff2200';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffff55';
        ctx.beginPath();
        ctx.arc(this.x, this.y, (this.radius * 0.5) * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// VÓRTICE DE SINGULARIDAD GRAVITATORIA
class GravitationalSingularity {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 160;
        this.life = 3.6;
        this.maxLife = 3.6;
        this.angle = 0;
    }

    update(dt, enemies, enemyShots) {
        this.life -= dt;
        this.angle += dt * 8;
        if (this.life <= 0) return false;

        if (enemies) {
            for (let i = 0; i < enemies.length; i++) {
                const e = enemies[i];
                if (!e.isDying) {
                    const ecx = e.x + e.width / 2;
                    const ecy = e.y + e.height / 2;
                    const dx = this.x - ecx;
                    const dy = this.y - ecy;
                    const dist = Math.hypot(dx, dy);
                    if (dist < this.radius && dist > 10) {
                        const pull = (1 - dist / this.radius) * 7.5 * dt * 60;
                        e.x += (dx / dist) * pull;
                        e.y += (dy / dist) * pull;
                        if (dist < 40 && Math.random() < 0.2) {
                            e.takeHit(1);
                        }
                    }
                }
            }
        }

        if (enemyShots) {
            for (let i = enemyShots.length - 1; i >= 0; i--) {
                const s = enemyShots[i];
                const dist = Math.hypot(this.x - s.x, this.y - s.y);
                if (dist < this.radius * 0.85) {
                    enemyShots.splice(i, 1);
                    if (window.particleSystem) {
                        window.particleSystem.createLaserSparks(s.x, s.y, '#b026ff');
                    }
                }
            }
        }

        return true;
    }

    draw(ctx) {
        ctx.save();
        const alpha = Math.max(0, Math.min(1, this.life / 0.5));
        ctx.globalAlpha = alpha;
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, this.radius);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
        grad.addColorStop(0.35, 'rgba(128, 0, 255, 0.45)');
        grad.addColorStop(0.7, 'rgba(0, 240, 255, 0.25)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#b026ff';
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 18;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.restore();
    }
}

// Exportar
window.Player = Player;
window.PlayerShot = PlayerShot;
window.Enemy = Enemy;
window.EliteEnemy = EliteEnemy;
window.ScoutEnemy = ScoutEnemy;
window.HeavyCruiserEnemy = HeavyCruiserEnemy;
window.KamikazeDrone = KamikazeDrone;
window.EnemyShot = EnemyShot;
window.FinalBoss = FinalBoss;
window.Powerup = Powerup;
window.TacticalArenaBackground = TacticalArenaBackground;
window.ParallaxBackground = TacticalArenaBackground;
window.WingmanDrone = WingmanDrone;
window.HomingMissile = HomingMissile;
window.PlasmaFirePatch = PlasmaFirePatch;
window.GravitationalSingularity = GravitationalSingularity;
