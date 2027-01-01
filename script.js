document.addEventListener("DOMContentLoaded", () => {
    const sphere = document.getElementById('sphere');
    const modalBackdrop = document.getElementById('modal-backdrop');
    const modal = document.getElementById('modal');
    const modalImg = document.getElementById('modal-img');
    const textOverlay = document.getElementById('text-overlay');

    // CONFIGURACIÓN PRINCIPAL
    const totalPuntos = 450;         // Total de puntos en la esfera
    const cantidadFotosReales = 400; // Cantidad de fotos en /fotos (el resto serán espacios vacíos)

    const items = [];
    let isPaused = false;
    let isTouchLocked = false;
    let radioEsfera = calcularRadio();

    function calcularRadio() {
        const dimensionMinima = Math.min(window.innerWidth, window.innerHeight);
        return Math.min(dimensionMinima * 0.36, 360);
    }

    function mezclarArray(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function posicionarPuntos() {
        items.forEach((item) => {
            item.element.style.transform =
                `rotateY(${item.rotateYBase}deg) rotateX(${item.rotateXBase}deg) translateZ(${radioEsfera}px)`;
        });
    }

    function convertirEnEspacioVacio(data) {
        data.hasPhoto = false;
        data.imgSrc = null;
        data.element.classList.add('empty-slot');
        data.inner.innerHTML = '';
    }

    function asignarImagenAPunto(data, src) {
        data.hasPhoto = true;
        data.imgSrc = src;
        data.element.classList.remove('empty-slot');
        data.inner.innerHTML = '';

        const img = document.createElement('img');
        img.src = src;
        img.alt = '';
        img.decoding = 'async';
        img.addEventListener('error', () => {
            convertirEnEspacioVacio(data);
        });
        data.inner.appendChild(img);
    }

    function abrirModalFoto(imgSrc, desdeToque = false) {
        modal.classList.remove('empty-mode');
        modalImg.src = imgSrc;
        modalBackdrop.classList.add('active');
        isPaused = true;

        if (desdeToque) {
            isTouchLocked = true;
            modalBackdrop.classList.add('touch-active');
        }
    }

    function abrirModalVacio(desdeToque = false) {
        modal.classList.add('empty-mode');
        modalBackdrop.classList.add('active');
        isPaused = true;

        if (desdeToque) {
            isTouchLocked = true;
            modalBackdrop.classList.add('touch-active');
        }
    }

    function cerrarModal() {
        modalBackdrop.classList.remove('active', 'touch-active');
        modal.classList.remove('empty-mode');
        isPaused = false;
        isTouchLocked = false;
    }

    modalBackdrop.addEventListener('click', () => {
        if (isTouchLocked) cerrarModal();
    });

    document.addEventListener('keydown', (e) => {
        if (isTouchLocked && e.key === 'Escape') cerrarModal();
    });

    // =========================================
    // 1. CREAR POSICIONES ORDENADAS + FOTOS Y ESPACIOS AL AZAR
    // =========================================
    const posiciones = [];
    for (let i = 0; i < totalPuntos; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / totalPuntos);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        posiciones.push({ phi, theta });
    }
    mezclarArray(posiciones);

    const slots = [];
    for (let i = 0; i < totalPuntos; i++) {
        slots.push(i < cantidadFotosReales ? `fotos/${i + 1}.webp` : null);
    }
    mezclarArray(slots);

    const fragment = document.createDocumentFragment();

    for (let i = 0; i < totalPuntos; i++) {
        const item = document.createElement('div');
        item.className = 'thumbnail';

        const inner = document.createElement('div');
        inner.className = 'thumb-inner';
        item.appendChild(inner);
        fragment.appendChild(item);

        const { phi, theta } = posiciones[i];
        const src = slots[i];

        const data = {
            element: item,
            inner: inner,
            phi: phi,
            theta: theta,
            sinPhi: Math.sin(phi),
            rotateXBase: (phi * 180 / Math.PI) - 90,
            rotateYBase: theta * 180 / Math.PI,
            hasPhoto: false,
            imgSrc: null,
            lastOpacity: -1,
            lastPointer: ''
        };

        if (src) {
            asignarImagenAPunto(data, src);
        } else {
            convertirEnEspacioVacio(data);
        }

        items.push(data);

        // Escritorio (Hover)
        item.addEventListener('mouseenter', () => {
            if (isTouchLocked) return;
            if (data.hasPhoto) {
                abrirModalFoto(data.imgSrc, false);
            } else {
                abrirModalVacio(false);
            }
        });

        item.addEventListener('mouseleave', () => {
            if (isTouchLocked) return;
            cerrarModal();
        });

        // Celulares / Tablets (Toque)
        item.addEventListener('click', (e) => {
            e.stopPropagation();
            if (data.hasPhoto) {
                abrirModalFoto(data.imgSrc, true);
            } else {
                abrirModalVacio(true);
            }
        });
    }

    sphere.appendChild(fragment);
    posicionarPuntos();

    let resizeTimeout;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            radioEsfera = calcularRadio();
            posicionarPuntos();
        }, 120);
    });

    function easeInOutSine(t) {
        return -(Math.cos(Math.PI * t) - 1) / 2;
    }

    // =========================================
    // 2. BUCLE DE ANIMACIÓN OPTIMIZADO
    // =========================================
    let lastTime = performance.now();
    let elapsedTime = 0;
    let angleY = 0;

    function animateSphere(currentTime) {
        const deltaTime = Math.min(currentTime - lastTime, 50);
        lastTime = currentTime;

        if (!isPaused) {
            elapsedTime += deltaTime;
            angleY += deltaTime * 0.00014;

            const angleYDeg = angleY * (180 / Math.PI);
            sphere.style.transform = `rotateY(${angleYDeg}deg)`;

            // Ciclo: 2s Media luna -> 2s Apertura -> 20s Esfera -> 2s Cierre (Total 26s)
            const durationCycle = 26000;
            const cycleTime = elapsedTime % durationCycle;
            let threshold = 0.6;

            if (cycleTime < 2000) {
                threshold = 0.6;
            } else if (cycleTime < 4000) {
                const progress = easeInOutSine((cycleTime - 2000) / 2000);
                threshold = 0.6 - (2.0 * progress);
            } else if (cycleTime < 24000) {
                threshold = -1.4;
            } else {
                const progress = easeInOutSine((cycleTime - 24000) / 2000);
                threshold = -1.4 + (2.0 * progress);
            }

            const edgeWidth = 0.4;

            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                const nx = item.sinPhi * Math.sin(item.theta + angleY);

                let opacity = (nx - threshold) / edgeWidth;
                if (opacity < 0) opacity = 0;
                else if (opacity > 1) opacity = 1;

                if (Math.abs(opacity - item.lastOpacity) > 0.015) {
                    item.lastOpacity = opacity;
                    item.element.style.opacity = opacity.toFixed(2);
                }

                const pointerState = opacity > 0.05 ? 'auto' : 'none';
                if (pointerState !== item.lastPointer) {
                    item.lastPointer = pointerState;
                    item.element.style.pointerEvents = pointerState;
                }
            }
        }

        requestAnimationFrame(animateSphere);
    }

    // =========================================
    // 3. ANIMACIÓN DEL TEXTO SUPERIOR
    // =========================================
    const verses = [
        "Así terminó nuestro 2026,",
        "hagamos que este 2027 esté lleno de momentos inolvidables."
    ];

    let currentVerse = 0;

    function playTextAnimation() {
        if (currentVerse >= verses.length) {
            currentVerse = 0;
        }

        textOverlay.textContent = verses[currentVerse];
        textOverlay.style.opacity = 1;

        setTimeout(() => {
            textOverlay.style.opacity = 0;

            setTimeout(() => {
                currentVerse++;
                playTextAnimation();
            }, 2000);
        }, 4500);
    }

    // =========================================
    // 4. CONTROL DE MÚSICA DE FONDO
    // =========================================
    const bgMusic = document.getElementById('bg-music');
    const musicToggle = document.getElementById('music-toggle');
    const musicIcon = document.getElementById('music-icon');
    const musicLabel = document.getElementById('music-label');

    bgMusic.volume = 0.7;

    function actualizarBotonMusica(reproduciendo, esperandoInteraccion = false) {
        musicToggle.classList.toggle('playing', reproduciendo);
        musicToggle.classList.toggle('waiting', esperandoInteraccion);

        if (reproduciendo) {
            musicIcon.innerHTML = '&#10074;&#10074;';
            musicLabel.textContent = 'Pausar música';
        } else {
            musicIcon.innerHTML = '&#9835;';
            musicLabel.textContent = esperandoInteraccion ? 'Activar música' : 'Reproducir música';
        }
    }

    function quitarDesbloqueoAutomatico() {
        document.removeEventListener('pointerdown', desbloquearAudio);
        document.removeEventListener('keydown', desbloquearAudio);
    }

    function iniciarMusica() {
        const intento = bgMusic.play();
        if (intento !== undefined) {
            intento
                .then(() => {
                    actualizarBotonMusica(true, false);
                    quitarDesbloqueoAutomatico();
                })
                .catch(() => {
                    actualizarBotonMusica(false, true);
                });
        }
    }

    function desbloquearAudio(e) {
        if (e.target && e.target.closest('#music-toggle')) return;
        iniciarMusica();
    }

    musicToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        quitarDesbloqueoAutomatico();

        if (bgMusic.paused) {
            iniciarMusica();
        } else {
            bgMusic.pause();
            actualizarBotonMusica(false, false);
        }
    });

    // INICIO
    requestAnimationFrame(animateSphere);
    setTimeout(playTextAnimation, 2500);
    document.addEventListener('pointerdown', desbloquearAudio);
    document.addEventListener('keydown', desbloquearAudio);
    iniciarMusica();
});