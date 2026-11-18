/**
 * Cosmic Rush - Gamepad Controller Manager (Xbox Bluetooth / USB Standard Gamepad API)
 * Proporciona detección automática de mandos de Xbox por Bluetooth, zonas muertas analógicas,
 * detección de flancos para navegación en menús (Botón A para Listo, Start para Iniciar),
 * apuntado twin-stick en 360° con palanca derecha, disparo con gatillo RT y vibración háptica dual-rumble.
 */

class GamepadManager {
    constructor() {
        this.gamepadIndex = null;
        this.isConnected = false;
        this.gamepadId = '';
        this.deadzone = 0.16;

        // Estado anterior de botones para flancos de subida (justPressed)
        this.prevButtons = [];

        // Estado actual procesado
        this.state = {
            leftStick: { x: 0, y: 0, magnitude: 0 },
            rightStick: { x: 0, y: 0, magnitude: 0, angle: null },
            dpad: { up: false, down: false, left: false, right: false },
            triggerRT: 0,
            triggerLT: 0,
            buttons: {
                a: false,
                b: false,
                x: false,
                y: false,
                lb: false,
                rb: false,
                start: false,
                back: false,
                leftStickBtn: false,
                rightStickBtn: false
            },
            justPressed: {
                a: false,
                b: false,
                x: false,
                y: false,
                start: false,
                rb: false,
                rt: false
            }
        };

        // Callbacks de conexión
        this.onConnectCallbacks = [];
        this.onDisconnectCallbacks = [];

        this.init();
    }

    init() {
        window.addEventListener('gamepadconnected', (e) => {
            this.handleGamepadConnected(e.gamepad);
        });

        window.addEventListener('gamepaddisconnected', (e) => {
            this.handleGamepadDisconnected(e.gamepad);
        });

        // Comprobación inicial por si ya estaba conectado antes de registrar listeners
        this.pollExisting();
    }

    pollExisting() {
        if (!navigator.getGamepads) return;
        const gamepads = navigator.getGamepads();
        for (let i = 0; i < gamepads.length; i++) {
            if (gamepads[i]) {
                this.handleGamepadConnected(gamepads[i]);
                break;
            }
        }
    }

    handleGamepadConnected(gamepad) {
        if (!gamepad) return;
        this.gamepadIndex = gamepad.index;
        this.isConnected = true;
        this.gamepadId = gamepad.id || 'Mando Xbox';
        
        // Notificar a observadores
        this.onConnectCallbacks.forEach(cb => {
            try { cb(gamepad); } catch (_) {}
        });

        if (window.particleSystem && window.particleSystem.addFloatingText && window.gameEngine && window.gameEngine.camera) {
            // Toast o aviso en consola táctica
        }
    }

    handleGamepadDisconnected(gamepad) {
        if (!gamepad) return;
        if (this.gamepadIndex === gamepad.index) {
            this.gamepadIndex = null;
            this.isConnected = false;
            this.gamepadId = '';
            this.onDisconnectCallbacks.forEach(cb => {
                try { cb(gamepad); } catch (_) {}
            });
        }
    }

    onConnect(cb) {
        if (typeof cb === 'function') this.onConnectCallbacks.push(cb);
    }

    onDisconnect(cb) {
        if (typeof cb === 'function') this.onDisconnectCallbacks.push(cb);
    }

    // Obtener la instancia nativa fresca del Gamepad
    getRawGamepad() {
        if (!navigator.getGamepads) return null;
        const gamepads = navigator.getGamepads();
        if (this.gamepadIndex !== null && gamepads[this.gamepadIndex]) {
            return gamepads[this.gamepadIndex];
        }
        // Fallback: buscar el primer gamepad conectado
        for (let i = 0; i < gamepads.length; i++) {
            if (gamepads[i]) {
                this.gamepadIndex = gamepads[i].index;
                this.isConnected = true;
                return gamepads[i];
            }
        }
        this.isConnected = false;
        return null;
    }

    // Aplicar zona muerta y reescalar linealmente para evitar drift en palancas analógicas
    applyDeadzone(val, threshold = this.deadzone) {
        if (Math.abs(val) < threshold) return 0;
        const sign = Math.sign(val);
        return sign * ((Math.abs(val) - threshold) / (1 - threshold));
    }

    // Actualización de estado en cada frame del bucle del juego (Polling)
    update() {
        const gp = this.getRawGamepad();
        if (!gp) {
            if (this.isConnected) {
                this.isConnected = false;
                this.gamepadIndex = null;
                this.gamepadId = '';
                this.onDisconnectCallbacks.forEach(cb => {
                    try { cb(); } catch (_) {}
                });
            }
            // Limpiar pulsaciones
            for (let k in this.state.justPressed) {
                this.state.justPressed[k] = false;
            }
            return;
        }

        const wasConnected = this.isConnected;
        this.isConnected = true;
        this.gamepadId = gp.id || 'Mando Xbox';
        if (!wasConnected) {
            this.onConnectCallbacks.forEach(cb => {
                try { cb(gp); } catch (_) {}
            });
        }
        const axes = gp.axes || [];
        const buttons = gp.buttons || [];

        // 1. STICK IZQUIERDO: MOVIMIENTO (Axes 0 y 1)
        const rawLx = axes[0] !== undefined ? axes[0] : 0;
        const rawLy = axes[1] !== undefined ? axes[1] : 0;
        const lx = this.applyDeadzone(rawLx);
        const ly = this.applyDeadzone(rawLy);
        const lMag = Math.hypot(lx, ly);

        this.state.leftStick.x = lx;
        this.state.leftStick.y = ly;
        this.state.leftStick.magnitude = Math.min(1, lMag);

        // 2. STICK DERECHO: APUNTADO TWIN-STICK EN 360° (Axes 2 y 3)
        const rawRx = axes[2] !== undefined ? axes[2] : 0;
        const rawRy = axes[3] !== undefined ? axes[3] : 0;
        const rx = this.applyDeadzone(rawRx, 0.20);
        const ry = this.applyDeadzone(rawRy, 0.20);
        const rMag = Math.hypot(rx, ry);

        this.state.rightStick.x = rx;
        this.state.rightStick.y = ry;
        this.state.rightStick.magnitude = Math.min(1, rMag);

        if (rMag > 0.20) {
            this.state.rightStick.angle = Math.atan2(ry, rx);
        } else {
            this.state.rightStick.angle = null; // No se está apuntando con la palanca derecha activamente
        }

        // 3. CRUCETA DIGITAL (D-PAD) - Botones 12 (Arriba), 13 (Abajo), 14 (Izquierda), 15 (Derecha)
        this.state.dpad.up = buttons[12] ? buttons[12].pressed : false;
        this.state.dpad.down = buttons[13] ? buttons[13].pressed : false;
        this.state.dpad.left = buttons[14] ? buttons[14].pressed : false;
        this.state.dpad.right = buttons[15] ? buttons[15].pressed : false;

        // Combinar cruceta con stick izquierdo para navegación o movimiento opcional
        if (this.state.dpad.left) this.state.leftStick.x = -1;
        if (this.state.dpad.right) this.state.leftStick.x = 1;
        if (this.state.dpad.up) this.state.leftStick.y = -1;
        if (this.state.dpad.down) this.state.leftStick.y = 1;

        // 4. GATILLOS RT Y LT
        // Botón 7 = RT (Right Trigger), Botón 6 = LT (Left Trigger)
        const btnRT = buttons[7];
        const rtVal = btnRT ? (btnRT.value !== undefined ? btnRT.value : (btnRT.pressed ? 1 : 0)) : 0;
        this.state.triggerRT = rtVal;

        const btnLT = buttons[6];
        const ltVal = btnLT ? (btnLT.value !== undefined ? btnLT.value : (btnLT.pressed ? 1 : 0)) : 0;
        this.state.triggerLT = ltVal;

        // 5. BOTONES DE ACCIÓN PRINCIPALES
        const isPressed = (idx) => buttons[idx] ? buttons[idx].pressed : false;

        const curA = isPressed(0);      // Botón A (Verde en Xbox)
        const curB = isPressed(1);      // Botón B (Rojo en Xbox)
        const curX = isPressed(2);      // Botón X (Azul en Xbox)
        const curY = isPressed(3);      // Botón Y (Amarillo en Xbox)
        const curLB = isPressed(4);     // Paragolpes Izquierdo (LB)
        const curRB = isPressed(5);     // Paragolpes Derecho (RB)
        const curBack = isPressed(8);   // Botón View / Back
        const curStart = isPressed(9);  // Botón Menu / Start
        const curRT = rtVal > 0.25;

        // Detectar flancos de subida (pulsación inicial)
        this.state.justPressed.a = curA && !this.prevButtons[0];
        this.state.justPressed.b = curB && !this.prevButtons[1];
        this.state.justPressed.x = curX && !this.prevButtons[2];
        this.state.justPressed.y = curY && !this.prevButtons[3];
        this.state.justPressed.rb = curRB && !this.prevButtons[5];
        this.state.justPressed.start = curStart && !this.prevButtons[9];
        this.state.justPressed.rt = curRT && !this.prevButtons[7];

        // Guardar estado actual
        this.state.buttons.a = curA;
        this.state.buttons.b = curB;
        this.state.buttons.x = curX;
        this.state.buttons.y = curY;
        this.state.buttons.lb = curLB;
        this.state.buttons.rb = curRB;
        this.state.buttons.back = curBack;
        this.state.buttons.start = curStart;

        // Guardar para comparación en el siguiente frame
        this.prevButtons[0] = curA;
        this.prevButtons[1] = curB;
        this.prevButtons[2] = curX;
        this.prevButtons[3] = curY;
        this.prevButtons[4] = curLB;
        this.prevButtons[5] = curRB;
        this.prevButtons[7] = curRT;
        this.prevButtons[8] = curBack;
        this.prevButtons[9] = curStart;
    }

    // Vibración háptica dual-rumble
    vibrate(duration = 200, strongMagnitude = 0.6, weakMagnitude = 0.4) {
        const gp = this.getRawGamepad();
        if (gp && gp.vibrationActuator && typeof gp.vibrationActuator.playEffect === 'function') {
            try {
                gp.vibrationActuator.playEffect('dual-rumble', {
                    startDelay: 0,
                    duration: duration,
                    weakMagnitude: Math.min(1, Math.max(0, weakMagnitude)),
                    strongMagnitude: Math.min(1, Math.max(0, strongMagnitude))
                }).catch(() => {});
            } catch (_) {}
        }
    }

    // Vibración corta para disparo o confirmación táctil
    pulseLight(duration = 75) {
        this.vibrate(duration, 0.15, 0.35);
    }

    // Vibración potente para impactos de nave o daño crítico
    pulseHeavy(duration = 320) {
        this.vibrate(duration, 0.85, 0.65);
    }
}

// Instancia global
window.gamepadManager = new GamepadManager();
