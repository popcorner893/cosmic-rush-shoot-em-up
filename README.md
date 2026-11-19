# 🚀 Cosmic Rush

![Cosmic Rush Banner](./Main_Menu.jfif) <!-- Reemplaza esto con la ruta de tu logo -->

**Cosmic Rush** es un frenético *arena shooter* omnidireccional en 2D desarrollado enteramente con **HTML5 Canvas, CSS3 y Vanilla JavaScript**. 

Nacido como la refactorización de un clásico juego arcade vertical, *Cosmic Rush* evoluciona el género introduciendo movimiento de 360 grados, soporte para mandos (Twin-Stick Shooter), un sistema de partículas dinámico y batallas masivas en una inmensa arena espacial.

## 📖 El Lore: El Origen de M-3DUSA

En su incansable búsqueda por destruir planetas que le tapan la vista, **Marvin el Marciano** desarrolló un arma biológica en su laboratorio orbital: el espécimen **M-3DUSA**. Sin embargo, la criatura resultó ser demasiado pacífica. Decepcionado, Marvin la expulsó al espacio, cayendo en la Tierra. 

Fascinada por los colores y la vida de su nuevo hogar, M-3DUSA absorbió la energía del planeta, volviéndose fuerte e inteligente. Años después, cuando la armada de "bichos" alienígenas de Marvin llega para aniquilar la Tierra, M-3DUSA despierta todo su poder latente y sale disparada a la órbita para proteger su hogar y enfrentarse a su creador.

## ✨ Características Principales

*   **Combate Omnidireccional 360°:** Libertad total de movimiento y apuntado, superando las limitaciones del *shoot 'em up* clásico.
*   **Arena Espacial Masiva:** Un enorme mapa delimitado (5760x3240px) con la Tierra en el centro, explorado a través de un sistema de cámara dinámica.
*   **Efectos Visuales Inmersivos:** 
    *   Campo de estrellas con efecto *Parallax* de 3 capas.
    *   Bancos de polvo estelar dinámico y escombros espaciales generados proceduralmente.
*   **Multijugador Local (Twin-Stick):** Soporte nativo para Gamepads (Xbox/PlayStation) permitiendo partidas de 1 o 2 jugadores en la misma pantalla.
*   **Progresión Arcade:** Sistema de oleadas, incremento de dificultad, vidas limitadas y un guardado de *High Scores* mediante `LocalStorage`.

## 🎮 Controles

### Jugador 1 (Teclado y Ratón)
*   **Movimiento:** `W` `A` `S` `D`
*   **Apuntar:** Cursor del Ratón 
*   **Disparar:** Clic Izquierdo / Mantener pulsado

### Jugador 1 / Jugador 2 (Mando / Gamepad)
*   **Movimiento:** Joystick Izquierdo
*   **Apuntar:** Joystick Derecho
*   **Disparar:** Gatillo Derecho (RT/R2)

## 🛠️ Tecnologías Utilizadas

*   **HTML5 Canvas API:** Para el renderizado a 60 FPS de la lógica del juego, sprites y sistemas de partículas.
*   **Vanilla JavaScript (ES6+):** Lógica orientada a objetos (POO), manejo de colisiones, Gamepad API y LocalStorage.
*   **CSS3:** Estilos de la interfaz de usuario, menús y fuentes retro.

## 🚀 Cómo jugar localmente

1. Clona este repositorio:
   ```bash
   git clone https://github.com/tu-usuario/cosmic-rush.git
   ```
2. Navega a la carpeta del proyecto:
   ```bash
   cd cosmic-rush
   ```
3. Abre el archivo principal en tu navegador web moderno (Google Chrome o Safari recomendados):
   * Puedes simplemente hacer doble clic en `naves.html` (o `index.html`).
   * Para una mejor experiencia y evitar problemas de CORS con las imágenes locales, te recomendamos usar una extensión como *Live Server* en VS Code.

## 👨‍💻 Desarrollo y Requisitos

Este proyecto fue desarrollado cumpliendo y expandiendo las directrices de diseño de un entorno iMac M1 con macOS Tahoe, optimizando el uso de la pantalla retina 16:9 y modernizando mecánicas clásicas para el jugador actual.

## 🌐 Demo en Vivo y Capturas de Pantalla

🎮 **Juega ahora directamente en el navegador:** https://cosmic-rush-eight.vercel.app

| Menú Principal | Selector de Etapas (Modo Historia) |
| :---: | :---: |
| ![Menú Principal](./docs/screenshots/menu-principal.png) | ![Selector de Etapas](./docs/screenshots/selector-etapas.png) |

| Combate y HUD en Arena 360° | Tienda Espacial de Mejoras |
| :---: | :---: |
| ![Combate en Modo Historia](./docs/screenshots/gameplay-historia.png) | ![Tienda de Mejoras](./docs/screenshots/tienda-mejoras.png) |

| Perk Drafting (Modo Infinito) | Salón de la Fama |
| :---: | :---: |
| ![Perk Drafting en Modo Infinito](./docs/screenshots/modo-infinito-perks.png) | ![Salón de la Fama](./docs/screenshots/salon-de-la-fama.png) |

---
*Desarrollado con 💚 y café puro.*
