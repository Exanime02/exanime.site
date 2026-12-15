(() => {
    'use strict';

    /* ---------- Tabs accesibles (ratón, teclado y lector de pantalla) ---------- */
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));

    const tablist = document.querySelector('[role="tablist"]');
    let indicator = null;

    if (tablist) {
        indicator = document.createElement('span');
        indicator.className = 'tabs__indicator';
        indicator.setAttribute('aria-hidden', 'true');
        tablist.appendChild(indicator);
        tablist.classList.add('tabs--animated');
    }

    const moveIndicator = (tab) => {
        if (!indicator) return;
        indicator.style.setProperty('--indicator-x', tab.offsetLeft + 'px');
        indicator.style.setProperty('--indicator-width', tab.offsetWidth + 'px');
    };

    let currentIndex = -1;

    const selectTab = (tab, focus = false) => {
        const newIndex = tabs.indexOf(tab);
        const direction = currentIndex === -1 ? 0 : Math.sign(newIndex - currentIndex);

        tabs.forEach((t) => {
            const selected = t === tab;
            const panel = document.getElementById(t.getAttribute('aria-controls'));
            t.setAttribute('aria-selected', String(selected));
            t.tabIndex = selected ? 0 : -1;

            if (selected && newIndex !== currentIndex && currentIndex !== -1) {
                panel.style.setProperty('--panel-from', direction * 24 + 'px');
                panel.classList.remove('is-entering');
                void panel.offsetWidth; // reinicia la animación
                panel.classList.add('is-entering');
            }
            panel.hidden = !selected;
        });

        currentIndex = newIndex;
        moveIndicator(tab);
        if (focus) tab.focus();
    };

    document.querySelectorAll('.panel').forEach((panel) => {
        panel.addEventListener('animationend', () => panel.classList.remove('is-entering'));
    });

    window.addEventListener('resize', () => {
        if (currentIndex >= 0) moveIndicator(tabs[currentIndex]);
    });

    tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => selectTab(tab));
        tab.addEventListener('keydown', (e) => {
            const keys = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
            if (!(e.key in keys)) return;
            e.preventDefault();
            selectTab(tabs[(keys[e.key] + tabs.length) % tabs.length], true);
        });
    });

    if (tabs.length) {
        selectTab(tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0]);
        requestAnimationFrame(() => requestAnimationFrame(() => tablist && tablist.classList.add('tabs--ready')));
    }

    /* ---------- Copiar códigos de mira ---------- */
    const toast = document.getElementById('toast');
    let toastTimer;

    const showToast = (msg) => {
        toast.textContent = msg;
        toast.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 1800);
    };

    const copyText = async (text) => {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return;
        }
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        if (!ok) throw new Error('copy failed');
    };

    document.querySelectorAll('[data-copy]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const code = document.getElementById(btn.dataset.copy).textContent.trim();
            try {
                await copyText(code);
                btn.textContent = '¡Copiado!';
                showToast('Código de mira copiado');
            } catch {
                showToast('No se pudo copiar');
            }
            setTimeout(() => { btn.textContent = 'Copiar'; }, 1800);
        });
    });

    /* ---------- Menú: desplazamiento y sección activa ---------- */
    const nav = document.querySelector('.nav');
    const navLinks = Array.from(document.querySelectorAll('.nav__list a'));
    const sections = navLinks
        .map((a) => document.querySelector(a.getAttribute('href')))
        .filter(Boolean);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const navOffset = () => (nav ? nav.getBoundingClientRect().height : 0) + 24;

    const setActive = (id) => {
        navLinks.forEach((a) => {
            if (id && a.getAttribute('href') === '#' + id) {
                a.setAttribute('aria-current', 'true');
            } else {
                a.removeAttribute('aria-current');
            }
        });
    };

    // Desplazamiento animado con easing y duración propia (se cancela si el usuario hace scroll)
    let scrollAnim = null;
    const cancelScrollAnim = () => {
        if (!scrollAnim) return;
        cancelAnimationFrame(scrollAnim);
        scrollAnim = null;
        lockedId = null;
        lastY = window.scrollY;
    };
    ['wheel', 'touchstart', 'keydown'].forEach((ev) =>
        window.addEventListener(ev, cancelScrollAnim, { passive: true }));

    const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    const animateScrollTo = (to, duration, done) => {
        cancelScrollAnim();
        const from = window.scrollY;
        const start = performance.now();
        const step = (now) => {
            const t = Math.min(1, (now - start) / duration);
            window.scrollTo({ top: from + (to - from) * easeInOutCubic(t), behavior: 'instant' });
            if (t < 1) {
                scrollAnim = requestAnimationFrame(step);
            } else {
                scrollAnim = null;
                if (done) done();
            }
        };
        scrollAnim = requestAnimationFrame(step);
    };

    const scrollToTarget = (target, duration, done) => {
        const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - navOffset());
        if (reduceMotion.matches) {
            window.scrollTo({ top, behavior: 'instant' });
            if (done) done();
        } else if (duration) {
            animateScrollTo(top, duration, done);
        } else {
            window.scrollTo({ top, behavior: 'smooth' });
        }
    };

    // Durante un desplazamiento por clic se fija la sección elegida
    let lockedId = null;
    let lockTimer;

    document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (e) => {
            const id = link.getAttribute('href').slice(1);
            const target = id ? document.getElementById(id) : null;
            if (!target) return;
            e.preventDefault();

            // El logo del footer sube más despacio
            const duration = link.classList.contains('footer__top') ? 1100 : 0;
            const release = () => {
                lockedId = null;
                lastY = window.scrollY;
                updateActive();
            };

            if (sections.includes(target)) {
                lockedId = id;
                setActive(id);
                clearTimeout(lockTimer);
                if (!duration) lockTimer = setTimeout(release, 900);
            }
            scrollToTarget(target, duration, duration ? release : null);

            try {
                history.replaceState(null, '', '#' + id);
            } catch (err) {
                /* iframe con sandbox: se ignora */
            }

            // Mover el foco al destino para teclado y lectores de pantalla
            if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
        });
    });

    const updateActive = () => {
        if (lockedId) return;
        const doc = document.documentElement;
        const atBottom = window.innerHeight + window.scrollY >= doc.scrollHeight - 4;
        if (atBottom && sections.length) {
            setActive(sections[sections.length - 1].id);
            return;
        }
        const line = navOffset() + 40;
        let current = null;
        sections.forEach((s) => {
            if (s.getBoundingClientRect().top <= line) current = s.id;
        });
        setActive(current);
    };

    /* Ocultar el menú al bajar y mostrarlo al subir un poco */
    const hero = document.querySelector('.hero');
    let lastY = window.scrollY;

    const setNavHidden = (hidden) => {
        if (nav) nav.classList.toggle('nav--hidden', hidden);
    };

    const updateNavVisibility = () => {
        const y = window.scrollY;
        const delta = y - lastY;
        const pastHero = hero ? y > hero.offsetTop + hero.offsetHeight : y > 200;

        if (!pastHero || lockedId || (nav && nav.contains(document.activeElement))) {
            setNavHidden(false);
        } else if (delta > 8) {
            setNavHidden(true);
        } else if (delta < -8) {
            setNavHidden(false);
        }
        if (Math.abs(delta) > 8 || !pastHero) lastY = y;
    };

    if (nav) {
        nav.addEventListener('focusin', () => setNavHidden(false));
    }

    let ticking = false;
    const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            ticking = false;
            updateActive();
            updateNavVisibility();
        });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('scrollend', () => {
        if (!lockedId || scrollAnim) return;
        lockedId = null;
        lastY = window.scrollY;
        updateActive();
    });
    updateActive();

    // Si se entra con un #ancla en la URL, ajustar por el menú fijo
    if (location.hash) {
        const initial = document.getElementById(location.hash.slice(1));
        if (initial) window.addEventListener('load', () => scrollToTarget(initial), { once: true });
    }

    /* ---------- Aviso "En directo" en Twitch ----------
       Usa DecAPI (público, sin claves). Si falla o no responde, no se muestra nada. */
    const twitchLink = document.querySelector('.link--twitch');
    const TWITCH_USER = 'exanime02';
    const LIVE_CACHE_KEY = 'exanime-twitch-live';
    const LIVE_CACHE_MS = 2 * 60 * 1000;

    const showLive = (isLive) => {
        if (!twitchLink) return;
        twitchLink.classList.toggle('link--live', isLive);
        let badge = twitchLink.querySelector('.live-badge');
        if (isLive && !badge) {
            badge = document.createElement('span');
            badge.className = 'live-badge';
            badge.innerHTML = '<span class="live-badge__dot" aria-hidden="true"></span>En directo';
            twitchLink.appendChild(badge);
            twitchLink.setAttribute('aria-label', 'Twitch, en directo ahora');
        } else if (!isLive && badge) {
            badge.remove();
            twitchLink.removeAttribute('aria-label');
        }
    };

    const readCache = () => {
        try {
            const c = JSON.parse(sessionStorage.getItem(LIVE_CACHE_KEY));
            return c && Date.now() - c.t < LIVE_CACHE_MS ? c.live : null;
        } catch (err) {
            return null;
        }
    };

    const writeCache = (live) => {
        try {
            sessionStorage.setItem(LIVE_CACHE_KEY, JSON.stringify({ live, t: Date.now() }));
        } catch (err) {
            /* almacenamiento no disponible */
        }
    };

    const checkLive = async () => {
        if (!twitchLink || !window.fetch) return;
        const cached = readCache();
        if (cached !== null) {
            showLive(cached);
            return;
        }
        const ctrl = 'AbortController' in window ? new AbortController() : null;
        const timer = ctrl && setTimeout(() => ctrl.abort(), 6000);
        try {
            const res = await fetch('https://decapi.me/twitch/uptime/' + TWITCH_USER, {
                signal: ctrl ? ctrl.signal : undefined,
                cache: 'no-store',
            });
            if (!res.ok) return;
            const text = (await res.text()).trim();
            // En directo devuelve el tiempo, p. ej. "1 hour, 5 minutes"; si no, "... is offline"
            const live = /\b\d+\s+(second|minute|hour|day)s?\b/i.test(text) && !/offline/i.test(text);
            writeCache(live);
            showLive(live);
        } catch (err) {
            /* sin conexión, bloqueado o CORS: no mostramos nada */
        } finally {
            if (timer) clearTimeout(timer);
        }
    };

    checkLive();
    setInterval(() => { if (!document.hidden) checkLive(); }, LIVE_CACHE_MS + 1000);

    /* ---------- Año del footer ---------- */
    const year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();
})();
