(() => {
  const body = document.body;

  // geplande blogs: alles met data-publish="JJJJ-MM-DD" verschijnt pas vanaf die datum
  // (om te testen: voeg ?datum=2026-12-15 toe aan het adres)
  const nu = new Date();
  const vandaag = new URLSearchParams(location.search).get('datum') ||
    `${nu.getFullYear()}-${String(nu.getMonth() + 1).padStart(2, '0')}-${String(nu.getDate()).padStart(2, '0')}`;
  document.querySelectorAll('[data-publish]').forEach(el => { if (el.dataset.publish > vandaag) el.remove(); });
  document.querySelectorAll('[data-show]').forEach(box => {
    [...box.children].forEach((c, i) => {
      if (i >= +box.dataset.show) return c.remove();
      c.classList.remove('d1', 'd2', 'd3');
      if (i % 3) c.classList.add('d' + (i % 3));
    });
  });

  // hero video: pause button, and no autoplay for visitors who prefer reduced motion
  const hv = document.querySelector('[data-hero-video]');
  const ht = document.querySelector('[data-hero-toggle]');
  if (hv && ht) {
    const sync = () => {
      ht.classList.toggle('paused', hv.paused);
      ht.setAttribute('aria-label', hv.paused ? 'Video afspelen' : 'Video pauzeren');
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { hv.removeAttribute('autoplay'); hv.pause(); }
    ht.addEventListener('click', () => { hv.paused ? hv.play() : hv.pause(); });
    hv.addEventListener('play', sync); hv.addEventListener('pause', sync);
    sync();
  }

  // menu
  document.querySelectorAll('[data-menu]').forEach(b => b.addEventListener('click', () => {
    const open = body.classList.toggle('menu-open');
    b.setAttribute('aria-expanded', open);
  }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') body.classList.remove('menu-open'); });

  // hide header on scroll down
  const hdr = document.querySelector('.hdr');
  let last = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    if (!body.classList.contains('menu-open')) hdr.classList.toggle('is-hidden', y > last && y > 300);
    last = y;
  }, { passive: true });

  // reveal on scroll
  const rv = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !document.hidden) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(el => io.observe(el));
  } else {
    document.documentElement.classList.add('no-io');
  }

  // cookiemelding + Google Analytics: Analytics laadt pas nadat de bezoeker "Dat is goed" kiest.
  // Het meet-ID staat in build.py (GA_ID). Is dat leeg, dan is er geen melding en geen Analytics.
  (() => {
    const GA = document.body.dataset.ga;
    const wraps = document.querySelectorAll('[data-cookie-settings-wrap]');
    if (!GA) { wraps.forEach(w => w.hidden = true); return; }
    const KEY = 'fe-cookies';
    const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
    const set = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };
    let loaded = false;
    const loadGA = () => {
      if (loaded) return; loaded = true;
      if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return; // lokaal testen telt niet mee
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', GA);
      const sc = document.createElement('script');
      sc.async = true;
      sc.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA);
      document.head.appendChild(sc);
    };
    const clearGA = () => document.cookie.split(';').map(c => c.trim().split('=')[0]).filter(n => /^_ga/.test(n)).forEach(n => {
      const gone = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
      document.cookie = gone;
      [location.hostname, '.' + location.hostname.replace(/^www\./, '')].forEach(d => { document.cookie = `${gone}; domain=${d}`; });
    });
    const bar = document.createElement('div');
    bar.className = 'cookie';
    bar.setAttribute('role', 'dialog');
    bar.setAttribute('aria-label', 'Cookies');
    bar.hidden = true;
    bar.innerHTML = '<p class="cookie-t">Zin in een koekje? 🍪</p>' +
      '<p>Met een paar cookies zie ik welke blogs en love stories jullie het liefst lezen. Zo kan ik jullie nog meer inspiratie geven voor jullie grote dag. Wie je bent, blijft een geheimpje. Meer weten? Lees het <a href="cookiebeleid.html">cookiebeleid</a>.</p>' +
      '<div class="cookie-btns"><button type="button" class="btn cookie-no" data-c="no">Liever niet</button><button type="button" class="btn solid" data-c="yes">Ja, ik wil! 💍</button></div>';
    document.body.appendChild(bar);
    bar.addEventListener('click', e => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      set(b.dataset.c); bar.hidden = true;
      if (b.dataset.c === 'yes') loadGA();
      else { clearGA(); if (loaded) location.reload(); }
    });
    document.querySelectorAll('[data-cookie-settings]').forEach(b => b.addEventListener('click', () => { bar.hidden = false; }));
    const choice = get();
    if (choice === 'yes') loadGA();
    else if (choice !== 'no') bar.hidden = false;
  })();

  // pop-up gratis weddingchecklist: na 15 seconden op de website (over pagina's heen),
  // niet op de checklist-, cookie- en privacypagina. Gesloten = 14 dagen niet meer, ingeschreven = nooit meer.
  (() => {
    const pop = document.querySelector('[data-popup]');
    if (!pop || typeof pop.showModal !== 'function') return;
    if (/(checklist|cookiebeleid|privacyverklaring)\.html$/.test(location.pathname)) return;
    const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
    const until = +store('fe-popup') || 0;
    if (until > Date.now()) return;
    let start;
    try { start = +sessionStorage.getItem('fe-start') || Date.now(); sessionStorage.setItem('fe-start', start); } catch (e) { start = Date.now(); }
    const close = () => { pop.close(); };
    pop.addEventListener('close', () => {
      if (!(+store('fe-popup') > Date.now() + 365 * 864e5)) store('fe-popup', Date.now() + 14 * 864e5);
    });
    pop.querySelectorAll('[data-popup-close]').forEach(b => b.addEventListener('click', close));
    pop.addEventListener('click', e => { if (e.target === pop) close(); });
    pop.querySelector('form').addEventListener('submit', () => { store('fe-popup', Date.now() + 10 * 365 * 864e5); });
    const tryOpen = () => {
      const bar = document.querySelector('.cookie');
      if (document.hidden || (bar && !bar.hidden) || document.body.classList.contains('menu-open')) return setTimeout(tryOpen, 2000);
      if (!pop.open) pop.showModal();
    };
    setTimeout(tryOpen, Math.max(0, 15000 - (Date.now() - start)));
  })();

  // "Hoe gaan we te werk?" op de dienstenpagina: knop met data-open="id" opent de pop-up met dat id
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
    const d = document.getElementById(b.dataset.open);
    if (d && typeof d.showModal === 'function') d.showModal();
  }));
  document.querySelectorAll('dialog.werk').forEach(d => {
    d.querySelectorAll('[data-close]').forEach(x => x.addEventListener('click', () => d.close()));
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
  });

  // testimonial slider
  document.querySelectorAll('[data-slider]').forEach(s => {
    const slides = [...s.querySelectorAll('.slides:not(.who-slides) > *')];
    const who = [...s.querySelectorAll('.who-slides > *')];
    let i = 0;
    const go = d => {
      i = (i + d + slides.length) % slides.length;
      [slides, who].forEach(set => set.forEach((el, k) => el.classList.toggle('on', k === i)));
    };
    // automatisch doorschuiven: elke 5 seconden de volgende review,
    // pauze zolang de muis erop staat; een klik op een pijltje start de teller opnieuw
    let timer, hold = false;
    const start = () => { clearInterval(timer); if (slides.length > 1) timer = setInterval(() => { if (!hold && !document.hidden) go(1); }, 5000); };
    s.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hold = true; });
    s.addEventListener('pointerleave', () => { hold = false; });
    s.querySelector('[data-prev]').addEventListener('click', () => { go(-1); start(); });
    s.querySelector('[data-next]').addEventListener('click', () => { go(1); start(); });
    start();
  });

  // featured projects: hover swaps image
  document.querySelectorAll('[data-feat]').forEach(f => {
    const items = [...f.querySelectorAll('.proj li')];
    const imgs = [...f.querySelectorAll('.stage .ph')];
    items.forEach((li, k) => li.addEventListener('mouseenter', () => {
      items.forEach((x, j) => x.classList.toggle('on', j === k));
      imgs.forEach((x, j) => x.classList.toggle('on', j === k));
    }));
  });

  // sideways photo gallery on wedding pages: arrows scroll by most of a screen
  document.querySelectorAll('[data-carousel]').forEach(c => {
    const g = c.querySelector('.gallery');
    const step = d => g.scrollBy({ left: d * g.clientWidth * 0.8, behavior: 'smooth' });
    c.querySelector('[data-prev]').addEventListener('click', () => step(-1));
    c.querySelector('[data-next]').addEventListener('click', () => step(1));
  });

  // blog page: a different featured post every month (Jan = first .feat, Feb = second, ...);
  // the featured post is hidden from the cards below
  document.querySelectorAll('[data-monthly]').forEach(box => {
    const feats = [...box.querySelectorAll('.feat[data-blog]')];
    if (!feats.length) return;
    const pick = feats[new Date().getMonth() % feats.length].dataset.blog;
    box.dataset.pick = pick;
    feats.forEach(f => f.hidden = f.dataset.blog !== pick);
    let k = 0;
    box.querySelectorAll('.card-j[data-blog]').forEach(c => {
      c.hidden = c.dataset.blog === pick;
      c.classList.remove('d1', 'd2', 'd3');
      if (!c.hidden && k % 3) c.classList.add("d" + (k % 3));
      if (!c.hidden) k++;
    });
  });

  // blogfilters: knoppen bovenaan de blogpagina tonen enkel de blogs van die categorie
  document.querySelectorAll('[data-blogfilters]').forEach(bar => {
    const box = bar.closest('[data-monthly]');
    const cards = [...box.querySelectorAll('.card-j[data-cat]')];
    const feats = [...box.querySelectorAll('.feat[data-blog]')];
    bar.querySelectorAll('button').forEach(b => {
      if (b.dataset.f !== 'all' && !cards.some(c => c.dataset.cat === b.dataset.f)) b.remove();
    });
    bar.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      bar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      const f = b.dataset.f, pick = box.dataset.pick;
      feats.forEach(x => x.hidden = f !== 'all' || x.dataset.blog !== pick);
      cards.forEach(c => {
        c.hidden = f === 'all' ? c.dataset.blog === pick : c.dataset.cat !== f;
        c.classList.remove('d1', 'd2', 'd3');
        c.classList.add('in');
      });
    });
  });

  // "zij gingen je al voor": strook met love stories schuift elke 5 seconden een huwelijk op,
  // pauze met de muis erop of net na zelf swipen; aan het einde terug naar het begin
  document.querySelectorAll('[data-autoscroll]').forEach(t => {
    let hold = false, touched = 0;
    t.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hold = true; });
    t.addEventListener('pointerleave', () => { hold = false; });
    ['pointerdown', 'touchstart', 'wheel'].forEach(ev => t.addEventListener(ev, () => { touched = Date.now(); }, { passive: true }));
    setInterval(() => {
      if (hold || document.hidden || Date.now() - touched < 8000) return;
      const step = t.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(t).columnGap || 0);
      if (t.scrollLeft + t.clientWidth >= t.scrollWidth - 5) t.scrollTo({ left: 0, behavior: 'smooth' });
      else t.scrollBy({ left: step, behavior: 'smooth' });
    }, 5000);
  });

  // portfolio filters
  document.querySelectorAll('[data-filters]').forEach(bar => {
    const items = document.querySelectorAll('.masonry .item');
    bar.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      bar.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      const f = b.dataset.f;
      items.forEach(it => it.classList.toggle('hide', f !== 'all' && it.dataset.cat !== f));
    });
  });

  // HubSpot forms (checklist sign-up, contact): input names are the HubSpot property names,
  // checkbox groups are joined with ';', consent texts match the forms in HubSpot
  const HS_DEFAULTS = { trouwdatum: 'Niet ingevuld' };
  const hubspot = f => {
    const [portal, form] = f.dataset.hubspot.split('/');
    const d = new FormData(f);
    const names = [...new Set([...d.keys()])].filter(n => n !== 'bot-field' && n !== 'tips');
    const fields = names.map(n => ({ objectTypeId: '0-1', name: n,
      value: d.getAll(n).map(v => String(v).trim()).filter(Boolean).join(';') || HS_DEFAULTS[n] || '' }));
    const cookie = document.cookie.match(/(?:^|;\s*)hubspotutk=([^;]+)/);
    return fetch(`https://api-eu1.hsforms.com/submissions/v3/integration/submit/${portal}/${form}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields,
        context: Object.assign({ pageUri: location.href, pageName: document.title }, cookie ? { hutk: cookie[1] } : {}),
        legalConsentOptions: { consent: {
          consentToProcess: true,
          text: 'Ik geef toestemming aan Femi Events om mijn persoonlijke gegevens op te slaan en te verwerken.',
          communications: [{ value: d.get('tips') === 'ja', subscriptionTypeId: 4183218302,
            text: 'Ja, ik ontvang graag tips en inspiratie van Femi Events.' }]
        } }
      })
    });
  };

  document.querySelectorAll('[data-need-one]').forEach(g => g.addEventListener('change', () =>
    g.querySelectorAll('input[type=checkbox]').forEach(b => b.setCustomValidity(''))));

  // forms: checklist forms go to HubSpot (data-hubspot), the others to Netlify Forms (data-netlify)
  document.querySelectorAll('form.form, form.inq-form').forEach(f => f.addEventListener('submit', e => {
    e.preventDefault();
    const btn = f.querySelector('[type=submit]');
    const trap = f.querySelector('[name=bot-field]');
    if (trap && trap.value) { f.classList.add('sent'); return; }
    for (const g of f.querySelectorAll('[data-need-one]')) {
      const boxes = g.querySelectorAll('input[type=checkbox]');
      if (![...boxes].some(b => b.checked)) { boxes[0].setCustomValidity(g.dataset.needOne); boxes[0].reportValidity(); return; }
    }
    btn.disabled = true;
    (f.dataset.hubspot ? hubspot(f) : fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(new FormData(f)).toString()
    })).then(r => {
      if (!r.ok) throw new Error(r.status);
      f.classList.add('sent');
    }).catch(() => {
      btn.disabled = false;
      alert('Er ging iets mis. Probeer het opnieuw of mail naar info@femievents.be.');
    });
  }));
})();
