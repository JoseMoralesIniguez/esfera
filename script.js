document.addEventListener("DOMContentLoaded", () => {
    const $ = (id) => document.getElementById(id);
    const sphere = $('sphere'), backdrop = $('modal-backdrop'), modal = $('modal'),
          modalImg = $('modal-img'), textOverlay = $('text-overlay');

    const totalPuntos = 450;
    const cantidadFotos = 87;   // Súbelo cuando agregues fotos (88.webp, 89.webp...)
    const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const items = [];
    let abierta = null;          // número de foto abierta
    let angleY = 0, tilt = 0, inercia = 0;
    let arrastre = null, seArrastro = false;

    const radio = () => Math.min(Math.min(innerWidth, innerHeight) * 0.38, 380);
    const posicionar = () => {
        const r = radio();
        items.forEach(p => p.el.style.transform =
            `rotateY(${p.ry}deg) rotateX(${p.rx}deg) translateZ(${r}px)`);
    };

    function mezclar(a) {
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    // ---------- Puntos ----------
    const numeros = mezclar(Array.from({ length: totalPuntos }, (_, i) => i < cantidadFotos ? i + 1 : 0));

    numeros.forEach((n, i) => {
        const phi = Math.acos(1 - 2 * (i + 0.5) / totalPuntos);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const el = document.createElement('div');
        el.className = 'thumbnail' + (n ? '' : ' empty-slot');
        const inner = document.createElement('div');
        inner.className = 'thumb-inner';
        el.appendChild(inner);

        if (n) {
            const img = new Image();
            img.alt = '';
            img.decoding = 'async';
            img.draggable = false;
            // Si falta la miniatura, usa la foto original
            img.onerror = () => { img.onerror = null; img.src = `fotos/${n}.webp`; };
            img.src = `miniaturas/${n}.webp`;
            inner.appendChild(img);
        }

        el.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!seArrastro) abrir(n);
        });

        sphere.appendChild(el);
        items.push({ el, theta, sinPhi: Math.sin(phi), ry: theta * 180 / Math.PI, rx: phi * 180 / Math.PI - 90, op: -1 });
    });
    posicionar();
    addEventListener('resize', posicionar);

    // ---------- Visor ----------
    function abrir(n) {
        abierta = n;
        modal.classList.toggle('empty-mode', !n);
        if (n) {
            modalImg.src = `fotos/${n}.webp`;
            $('counter').textContent = `${n} de ${cantidadFotos}`;
        }
        backdrop.classList.add('active');
        textOverlay.style.visibility = 'hidden';
    }
    function cerrar() {
        abierta = null;
        backdrop.classList.remove('active');
        textOverlay.style.visibility = '';
    }
    const pasar = (d) => { if (abierta) abrir((abierta - 1 + d + cantidadFotos) % cantidadFotos + 1); };

    $('prev').onclick = () => pasar(-1);
    $('next').onclick = () => pasar(1);
    $('close').onclick = cerrar;
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) cerrar(); });
    document.addEventListener('keydown', (e) => {
        if (abierta === null) return;
        if (e.key === 'Escape') cerrar();
        if (e.key === 'ArrowLeft') pasar(-1);
        if (e.key === 'ArrowRight') pasar(1);
    });

    let inicioX = null;
    modal.addEventListener('pointerdown', (e) => inicioX = e.clientX);
    modal.addEventListener('pointerup', (e) => {
        if (inicioX !== null && Math.abs(e.clientX - inicioX) > 50) pasar(e.clientX < inicioX ? 1 : -1);
        inicioX = null;
    });

    // ---------- Girar arrastrando ----------
    const escena = document.querySelector('.scene');
    escena.addEventListener('pointerdown', (e) => {
        arrastre = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
        seArrastro = false;
        inercia = 0;
    });
    addEventListener('pointermove', (e) => {
        if (!arrastre) return;
        if (Math.hypot(e.clientX - arrastre.x0, e.clientY - arrastre.y0) > 8) seArrastro = true;
        if (!seArrastro) return;
        inercia = (e.clientX - arrastre.x) * 0.005;
        angleY += inercia;
        tilt = Math.max(-60, Math.min(60, tilt - (e.clientY - arrastre.y) * 0.25));
        arrastre.x = e.clientX;
        arrastre.y = e.clientY;
        $('hint').classList.add('oculto');
    });
    const soltar = () => arrastre = null;
    addEventListener('pointerup', soltar);
    addEventListener('pointercancel', soltar);

    // ---------- Animación ----------
    const suave = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
    let antes = performance.now(), tiempo = 0;

    function animar(ahora) {
        const dt = Math.min(ahora - antes, 50);
        antes = ahora;

        if (abierta === null) {
            tiempo += dt;
            if (!arrastre) {
                angleY += (calma ? 0 : dt * 0.00014) + inercia;
                inercia *= 0.94;
            }
            sphere.style.transform = `rotateX(${tilt}deg) rotateY(${angleY}rad)`;

            // 2s media luna, 2s apertura, 20s esfera, 2s cierre
            const c = tiempo % 26000;
            let umbral = -1.4;
            if (!calma) {
                if (c < 2000) umbral = 0.6;
                else if (c < 4000) umbral = 0.6 - 2 * suave((c - 2000) / 2000);
                else if (c >= 24000) umbral = -1.4 + 2 * suave((c - 24000) / 2000);
            }
            // Mientras se arrastra se ve la esfera completa
            if (arrastre && seArrastro) umbral = -1.4;

            for (const p of items) {
                const nx = p.sinPhi * Math.sin(p.theta + angleY);
                const op = Math.max(0, Math.min(1, (nx - umbral) / 0.4));
                if (Math.abs(op - p.op) > 0.015) {
                    p.op = op;
                    p.el.style.opacity = op.toFixed(2);
                    p.el.style.pointerEvents = op > 0.05 ? 'auto' : 'none';
                }
            }
        }
        requestAnimationFrame(animar);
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

    requestAnimationFrame(animar);
    setTimeout(playTextAnimation, 2500);
    setTimeout(() => $('hint').classList.add('oculto'), 9000);
    document.addEventListener('pointerdown', desbloquearAudio);
    document.addEventListener('keydown', desbloquearAudio);
    iniciarMusica();
});
