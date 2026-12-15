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

    /* ---------- Resaltar la sección visible en el menú ---------- */
    const navLinks = Array.from(document.querySelectorAll('.nav__list a'));
    const sections = navLinks
        .map((a) => document.querySelector(a.getAttribute('href')))
        .filter(Boolean);

    if ('IntersectionObserver' in window && sections.length) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                navLinks.forEach((a) => {
                    if (a.getAttribute('href') === '#' + entry.target.id) {
                        a.setAttribute('aria-current', 'true');
                    } else {
                        a.removeAttribute('aria-current');
                    }
                });
            });
        }, { rootMargin: '-40% 0px -55% 0px' });
        sections.forEach((s) => observer.observe(s));
    }

    /* ---------- Año del footer ---------- */
    const year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();
})();
