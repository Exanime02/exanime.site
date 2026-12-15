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

    /* ---------- Aviso "En directo" (Twitch y YouTube) ----------
       Si algo falla (sin conexión, bloqueado, sin clave...) simplemente no se muestra nada. */
    const LIVE_CACHE_MS = 2 * 60 * 1000;

    // Clave de la YouTube Data API v3. Es pública por diseño: restríngela en Google Cloud
    // a "Sitios web: exanime.site/* y www.exanime.site/*" y a la API "YouTube Data API v3". Vacía = YouTube desactivado.
    const YOUTUBE_API_KEY = '';
    const YOUTUBE_HANDLE = 'exanime02';
    const TWITCH_USER = 'exanime02';

    const showLive = (link, name, isLive) => {
        if (!link) return;
        link.classList.toggle('link--live', isLive);
        let badge = link.querySelector('.live-badge');
        if (isLive && !badge) {
            badge = document.createElement('span');
            badge.className = 'live-badge';
            badge.innerHTML = '<span class="live-badge__dot" aria-hidden="true"></span>En directo';
            link.appendChild(badge);
            link.setAttribute('aria-label', name + ', en directo ahora');
        } else if (!isLive && badge) {
            badge.remove();
            link.removeAttribute('aria-label');
        }
    };

    const storage = {
        get(store, key, maxAge) {
            try {
                const c = JSON.parse(store.getItem(key));
                return c && (!maxAge || Date.now() - c.t < maxAge) ? c.v : null;
            } catch (err) {
                return null;
            }
        },
        set(store, key, v) {
            try {
                store.setItem(key, JSON.stringify({ v, t: Date.now() }));
            } catch (err) {
                /* almacenamiento no disponible */
            }
        },
    };

    const fetchWithTimeout = async (url, ms = 6000) => {
        const ctrl = 'AbortController' in window ? new AbortController() : null;
        const timer = ctrl && setTimeout(() => ctrl.abort(), ms);
        try {
            return await fetch(url, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-store' });
        } finally {
            if (timer) clearTimeout(timer);
        }
    };

    // Twitch: DecAPI (público, sin claves, permite CORS).
    // En directo devuelve el tiempo ("1 hour, 5 minutes"); si no, "exanime02 is offline".
    const isTwitchLive = async () => {
        const res = await fetchWithTimeout('https://decapi.me/twitch/uptime/' + TWITCH_USER);
        if (!res.ok) throw new Error('twitch');
        const text = (await res.text()).trim();
        return /\b\d+\s+(second|minute|hour|day)s?\b/i.test(text) && !/offline|error/i.test(text);
    };

    // YouTube: Data API v3 con la clave restringida. Gasta ~2 unidades por comprobación
    // (la cuota gratuita es de 10.000 al día) y se guarda 2 minutos por visitante.
    const isYouTubeLive = async () => {
        const api = 'https://www.googleapis.com/youtube/v3/';
        let uploads = storage.get(localStorage, 'exanime-yt-uploads');
        if (!uploads) {
            const res = await fetchWithTimeout(api + 'channels?part=contentDetails&forHandle=' +
                encodeURIComponent(YOUTUBE_HANDLE) + '&key=' + YOUTUBE_API_KEY);
            if (!res.ok) throw new Error('yt-channel');
            const data = await res.json();
            uploads = data.items && data.items[0] && data.items[0].contentDetails.relatedPlaylists.uploads;
            if (!uploads) throw new Error('yt-channel');
            storage.set(localStorage, 'exanime-yt-uploads', uploads);
        }
        const list = await fetchWithTimeout(api + 'playlistItems?part=contentDetails&maxResults=5&playlistId=' +
            uploads + '&key=' + YOUTUBE_API_KEY);
        if (!list.ok) throw new Error('yt-list');
        const ids = ((await list.json()).items || []).map((i) => i.contentDetails.videoId);
        if (!ids.length) return false;
        const vids = await fetchWithTimeout(api + 'videos?part=snippet&id=' + ids.join(',') +
            '&key=' + YOUTUBE_API_KEY);
        if (!vids.ok) throw new Error('yt-videos');
        return ((await vids.json()).items || []).some((v) => v.snippet.liveBroadcastContent === 'live');
    };

    const liveChecks = [
        { name: 'Twitch', link: document.querySelector('.link--twitch'), check: isTwitchLive, enabled: true },
        { name: 'YouTube', link: document.querySelector('.link--youtube'), check: isYouTubeLive, enabled: !!YOUTUBE_API_KEY },
    ];

    const checkLive = () => {
        if (!window.fetch) return;
        liveChecks.forEach(async ({ name, link, check, enabled }) => {
            if (!link || !enabled) return;
            const key = 'exanime-live-' + name.toLowerCase();
            const cached = storage.get(sessionStorage, key, LIVE_CACHE_MS);
            if (cached !== null) {
                showLive(link, name, cached);
                return;
            }
            try {
                const live = await check();
                storage.set(sessionStorage, key, live);
                showLive(link, name, live);
            } catch (err) {
                /* no mostramos nada */
            }
        });
    };

    checkLive();
    setInterval(() => { if (!document.hidden) checkLive(); }, LIVE_CACHE_MS + 1000);

    /* ---------- Año del footer ---------- */
    const year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();
})();
