(() => {
    'use strict';

    /* ---------- Tabs accesibles (ratón, teclado y lector de pantalla) ---------- */
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));

    const selectTab = (tab, focus = false) => {
        tabs.forEach((t) => {
            const selected = t === tab;
            t.setAttribute('aria-selected', String(selected));
            t.tabIndex = selected ? 0 : -1;
            document.getElementById(t.getAttribute('aria-controls')).hidden = !selected;
        });
        if (focus) tab.focus();
    };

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

    const scrollToTarget = (target) => {
        const top = target.getBoundingClientRect().top + window.scrollY - navOffset();
        window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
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
            scrollToTarget(target);

            if (sections.includes(target)) {
                lockedId = id;
                setActive(id);
                clearTimeout(lockTimer);
                lockTimer = setTimeout(() => { lockedId = null; updateActive(); }, 900);
            }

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

    let ticking = false;
    const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => { ticking = false; updateActive(); });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('scrollend', () => { lockedId = null; updateActive(); });
    updateActive();

    // Si se entra con un #ancla en la URL, ajustar por el menú fijo
    if (location.hash) {
        const initial = document.getElementById(location.hash.slice(1));
        if (initial) window.addEventListener('load', () => scrollToTarget(initial), { once: true });
    }

    /* ---------- Año del footer ---------- */
    const year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();
})();
