/**
 * Magic Tea & Coffee — Main Interactive Controller
 * Connects magic_data.json CMS, Intro/Drip choreography, Sticky 3D Pour Ritual,
 * Floating Pack Switcher, Expanding Portal, Franchise Locator & Partner Funnel.
 */
(function () {
  'use strict';

  var appData = null;
  var activeMode = 'coffee'; // 'coffee' | 'chai'
  var activePackIndex = 0;
  var activeStoryIndex = 0;
  var activeFormatFilter = 'All';
  var ritual3D = null;
  var packs3D = null;

  var smoothRitualProgress = 0;
  var targetRitualProgress = 0;
  var smoothHeroBlend = 0;
  var targetHeroBlend = 0;
  var currentStepIndex = -1;
  var lastScrollY = window.scrollY;
  var introDismissed = false;

  function $(id) {
    return document.getElementById(id);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /* ------------------------------------------------------------------------
     1. Intro Overlay + Liquid Drip Wipe
     ------------------------------------------------------------------------ */
  function dismissIntro(immediate) {
    if (introDismissed) return;
    introDismissed = true;

    var intro = $('introOverlay');
    var curtain = $('dripCurtain');
    var topNav = $('topNav');

    intro.classList.add('parting');

    if (immediate) {
      curtain.classList.add('active');
      setTimeout(function () {
        intro.classList.add('hidden');
        topNav.classList.add('visible');
      }, 360);
      return;
    }

    setTimeout(function () {
      curtain.classList.add('active');
      setTimeout(function () {
        intro.classList.add('hidden');
        topNav.classList.add('visible');
      }, 420);
    }, 320);
  }

  function replayIntro() {
    introDismissed = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    var intro = $('introOverlay');
    var curtain = $('dripCurtain');
    var topNav = $('topNav');

    curtain.classList.remove('active');
    intro.classList.remove('parting');
    intro.classList.remove('hidden');
    topNav.classList.remove('visible');

    setTimeout(function () {
      dismissIntro(false);
    }, 2600);
  }

  /* ------------------------------------------------------------------------
     2. Build Tick-Ruler Marks & Ritual Copy Updater
     ------------------------------------------------------------------------ */
  function buildTickRuler() {
    var ruler = $('tickRuler');
    if (!ruler) return;
    var totalTicks = 28;
    for (var i = 0; i < totalTicks; i++) {
      var tick = document.createElement('span');
      tick.className = 'tick-mark' + (i % 9 === 0 ? ' major' : '');
      ruler.appendChild(tick);
    }

    ruler.addEventListener('click', function (e) {
      var rect = ruler.getBoundingClientRect();
      var frac = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      scrollToRitualFraction(frac);
    });

    var stepBtns = document.querySelectorAll('.tick-step-btn');
    for (var j = 0; j < stepBtns.length; j++) {
      stepBtns[j].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-step'), 10);
        scrollToRitualFraction(idx / 3);
      });
    }
  }

  function scrollToRitualFraction(frac) {
    var stage = $('ritualStage');
    if (!stage) return;
    var top = stage.offsetTop;
    var scrollable = stage.offsetHeight - window.innerHeight;
    var raw = 0.16 + frac * 0.84;
    window.scrollTo({
      top: top + scrollable * raw,
      behavior: 'smooth'
    });
  }

  function updateRitualStepUI(pourFrac) {
    if (!appData || !appData.rituals) return;
    var steps = appData.rituals[activeMode].steps;
    var idx = clamp(Math.floor(pourFrac * 3.999), 0, 3);

    var line = $('tickProgressLine');
    if (line) {
      line.style.width = (pourFrac * 100).toFixed(1) + '%';
    }

    if (idx !== currentStepIndex) {
      currentStepIndex = idx;
      var step = steps[idx];
      $('ritualStepTitle').textContent = step.title;
      $('ritualStepDesc').textContent = step.desc;
      $('ritualCurrentNum').textContent = step.num;

      var btns = document.querySelectorAll('.tick-step-btn');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('active', i <= idx);
      }
    }
  }

  function setRitualMode(mode) {
    activeMode = mode === 'chai' ? 'chai' : 'coffee';
    currentStepIndex = -1;
    if (ritual3D) ritual3D.setMode(activeMode);

    var allModeBtns = document.querySelectorAll('[data-ritual-mode]');
    for (var i = 0; i < allModeBtns.length; i++) {
      allModeBtns[i].classList.toggle('active', allModeBtns[i].getAttribute('data-ritual-mode') === activeMode);
    }
    updateRitualStepUI(smoothRitualProgress);
  }

  /* ------------------------------------------------------------------------
     3. Packs Showcase + Mouse 3D Tilt
     ------------------------------------------------------------------------ */
  function renderPackSwitcher() {
    var switcher = $('packSwitcher');
    if (!switcher || !appData) return;
    switcher.innerHTML = '';

    appData.packs.forEach(function (pack, index) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pack-tab' + (index === activePackIndex ? ' active' : '');
      btn.textContent = pack.name.replace('Magic ', '');
      btn.addEventListener('click', function () {
        selectPack(index);
      });
      switcher.appendChild(btn);
    });
  }

  function selectPack(index) {
    if (!appData || !appData.packs[index]) return;
    activePackIndex = index;
    var pack = appData.packs[index];

    var img = $('packActiveImg');
    img.style.opacity = '0.25';
    setTimeout(function () {
      img.src = pack.image;
      img.alt = pack.name;
      img.style.opacity = '1';
    }, 150);

    $('specOrigin').textContent = pack.origin;
    $('specRoast').textContent = pack.roast;
    $('specNotes').textContent = pack.notes;
    $('packBadge').textContent = pack.badge;
    $('packName').textContent = pack.name;
    $('packSubtitle').textContent = pack.subtitle;
    $('packPrice').textContent = pack.price;
    $('packWeight').textContent = '/ ' + pack.weight;

    if (packs3D) {
      packs3D.setMode(pack.particle_mode || 'mixed');
    }

    var tabs = document.querySelectorAll('.pack-tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('active', i === index);
    }
  }

  function bindPackTilt() {
    var wrap = $('packTiltArea');
    var img = $('packActiveImg');
    if (!wrap || !img) return;

    wrap.addEventListener('mousemove', function (e) {
      var r = wrap.getBoundingClientRect();
      var nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      var ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
      img.style.transform = 'rotateY(' + (nx * 10).toFixed(2) + 'deg) rotateX(' + (-ny * 8).toFixed(2) + 'deg) scale(1.03)';
    });

    wrap.addEventListener('mouseleave', function () {
      img.style.transform = 'rotateY(0deg) rotateX(0deg) scale(1)';
    });
  }

  /* ------------------------------------------------------------------------
     4. Story Stack (Rooted -> Shade -> Franchises)
     ------------------------------------------------------------------------ */
  function renderStoryStack() {
    if (!appData || !appData.story_cards) return;
    var tabsEl = $('storyTabs');
    var stackEl = $('storyPhotoStack');
    tabsEl.innerHTML = '';
    stackEl.innerHTML = '';

    appData.story_cards.forEach(function (card, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'story-tab-card' + (idx === activeStoryIndex ? ' active' : '');
      btn.innerHTML =
        '<div class="story-tab-title"></div>' +
        '<p class="story-tab-body"></p>';
      btn.querySelector('.story-tab-title').textContent = card.title;
      btn.querySelector('.story-tab-body').textContent = card.body;
      btn.addEventListener('click', function () {
        selectStoryCard(idx);
      });
      tabsEl.appendChild(btn);

      var img = document.createElement('img');
      img.src = card.image;
      img.alt = card.title.replace('\n', ' ');
      img.className = 'story-photo-layer' + (idx === activeStoryIndex ? ' active' : '');
      stackEl.appendChild(img);
    });
  }

  function selectStoryCard(idx) {
    activeStoryIndex = idx;
    var tabBtns = document.querySelectorAll('.story-tab-card');
    var imgs = document.querySelectorAll('.story-photo-layer');
    for (var i = 0; i < tabBtns.length; i++) {
      tabBtns[i].classList.toggle('active', i === idx);
      if (imgs[i]) imgs[i].classList.toggle('active', i === idx);
    }
  }

  /* ------------------------------------------------------------------------
     5. Interactive Franchise Locator & Partner Models
     ------------------------------------------------------------------------ */
  function renderFranchiseLocator() {
    if (!appData || !appData.outlets) return;
    var formats = ['All', 'Flagship Café', 'Express Kiosk', 'Highway Hub'];
    var filtersWrap = $('outletFilters');
    filtersWrap.innerHTML = '';

    formats.forEach(function (fmt) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-pill' + (fmt === activeFormatFilter ? ' active' : '');
      btn.textContent = fmt === 'All' ? 'All Outlets' : fmt;
      btn.addEventListener('click', function () {
        activeFormatFilter = fmt;
        var all = filtersWrap.querySelectorAll('.filter-pill');
        for (var i = 0; i < all.length; i++) {
          all[i].classList.toggle('active', all[i].textContent === (fmt === 'All' ? 'All Outlets' : fmt));
        }
        filterAndRenderOutlets();
      });
      filtersWrap.appendChild(btn);
    });

    $('outletSearch').addEventListener('input', filterAndRenderOutlets);
    filterAndRenderOutlets();
  }

  function filterAndRenderOutlets() {
    if (!appData) return;
    var q = ($('outletSearch').value || '').trim().toLowerCase();
    var grid = $('outletsGrid');
    grid.innerHTML = '';

    var filtered = appData.outlets.filter(function (o) {
      var formatMatch = activeFormatFilter === 'All' || o.format === activeFormatFilter;
      var queryMatch = !q ||
        o.name.toLowerCase().indexOf(q) !== -1 ||
        o.city.toLowerCase().indexOf(q) !== -1 ||
        o.state.toLowerCase().indexOf(q) !== -1 ||
        o.address.toLowerCase().indexOf(q) !== -1;
      return formatMatch && queryMatch;
    });

    $('outletCountLabel').textContent = 'Showing ' + filtered.length + ' of ' + appData.stats.franchises + ' Franchise Outlets';

    if (filtered.length === 0) {
      var empty = document.createElement('div');
      empty.style.gridColumn = '1 / -1';
      empty.style.padding = '32px';
      empty.style.textAlign = 'center';
      empty.style.color = 'rgba(255,245,232,0.68)';
      empty.textContent = 'No listed outlets match "' + q + '" yet — interested in opening a Magic franchise in this city? Apply below!';
      grid.appendChild(empty);
      return;
    }

    filtered.forEach(function (o) {
      var card = document.createElement('article');
      card.className = 'outlet-card';
      var mapQuery = encodeURIComponent(o.name + ', ' + o.address);
      card.innerHTML =
        '<div>' +
          '<div class="outlet-top">' +
            '<span class="outlet-format"></span>' +
            '<span class="outlet-city"></span>' +
          '</div>' +
          '<h3 class="outlet-name" style="margin-top:12px;"></h3>' +
          '<p class="outlet-addr" style="margin-top:8px;"></p>' +
        '</div>' +
        '<div class="outlet-meta">' +
          '<span class="outlet-hours"></span>' +
          '<a class="outlet-map-link" target="_blank" rel="noopener noreferrer">Directions →</a>' +
        '</div>';
      card.querySelector('.outlet-format').textContent = o.format;
      card.querySelector('.outlet-city').textContent = o.city + ', ' + o.state;
      card.querySelector('.outlet-name').textContent = o.name;
      card.querySelector('.outlet-addr').textContent = o.address + ' · Signature: ' + o.signature;
      card.querySelector('.outlet-hours').textContent = o.hours;
      card.querySelector('.outlet-map-link').href = 'https://www.google.com/maps/search/?api=1&query=' + mapQuery;
      grid.appendChild(card);
    });
  }

  function renderFranchiseModels() {
    if (!appData || !appData.franchise_models) return;
    var grid = $('modelsGrid');
    grid.innerHTML = '';

    appData.franchise_models.forEach(function (model, idx) {
      var card = document.createElement('article');
      card.className = 'model-card' + (idx === 0 ? ' selected' : '');

      var listHtml = model.includes.map(function (item) {
        return '<li>' + item + '</li>';
      }).join('');

      card.innerHTML =
        '<div>' +
          '<span class="model-badge">' + model.badge + '</span>' +
          '<h3 class="model-title">' + model.name + '</h3>' +
          '<p style="margin-top:6px; font-size:12.5px; color:rgba(255,245,232,0.68);">' + model.best_for + '</p>' +
          '<div class="model-metrics" style="margin-top:16px;">' +
            '<div><div class="mm-label">Area</div><div class="mm-val">' + model.area + '</div></div>' +
            '<div><div class="mm-label">Est. Setup</div><div class="mm-val">' + model.investment + '</div></div>' +
            '<div><div class="mm-label">Break-Even</div><div class="mm-val">' + model.roi_window + '</div></div>' +
            '<div><div class="mm-label">Gross Margin</div><div class="mm-val">' + model.gross_margin + '</div></div>' +
          '</div>' +
          '<ul class="model-list" style="margin-top:16px;">' + listHtml + '</ul>' +
        '</div>' +
        '<button type="button" class="btn-gold-pill select-model-btn">Select ' + model.name.replace('Magic ', '') + '</button>';

      card.querySelector('.select-model-btn').addEventListener('click', function () {
        var allCards = grid.querySelectorAll('.model-card');
        for (var i = 0; i < allCards.length; i++) allCards[i].classList.remove('selected');
        card.classList.add('selected');
        $('fFormat').value = model.name;
        $('franchiseFormWrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });

      grid.appendChild(card);
    });
  }

  /* ------------------------------------------------------------------------
     6. Forms & Modal
     ------------------------------------------------------------------------ */
  function bindFormsAndModal() {
    var modal = $('orderModal');

    $('openOrderModalBtn').addEventListener('click', function () {
      var pack = appData && appData.packs[activePackIndex];
      if (pack) {
        $('modalTitle').textContent = pack.name;
        $('modalPackSummary').textContent = pack.subtitle + ' · ' + pack.weight + ' · ' + pack.price;
      }
      modal.classList.add('open');
    });

    $('closeOrderModalBtn').addEventListener('click', function () {
      modal.classList.remove('open');
    });

    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.classList.remove('open');
    });

    $('packOrderForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var pack = appData.packs[activePackIndex];
      var qty = $('oQty').value;
      var city = $('oCity').value.trim();
      var waNum = (appData.brand && appData.brand.whatsapp_number) || '919800000000';
      var text = 'Hello Magic Tea & Coffee! I would like to order:\n• Blend: ' + pack.name + '\n• Quantity: ' + qty + '\n• City: ' + city;
      window.open('https://wa.me/' + waNum + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
      modal.classList.remove('open');
    });

    $('franchiseInquiryForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('fName').value.trim();
      var phone = $('fPhone').value.trim();
      var city = $('fCity').value.trim();
      var format = $('fFormat').value;
      var notes = $('fNotes').value.trim();
      var waNum = (appData.brand && appData.brand.whatsapp_number) || '919800000000';

      var msg =
        'Hello Magic Tea & Coffee Franchise Desk,\n' +
        'I want to apply for a franchise:\n' +
        '• Name: ' + name + '\n' +
        '• Phone: ' + phone + '\n' +
        '• Target City: ' + city + '\n' +
        '• Format: ' + format +
        (notes ? '\n• Space Notes: ' + notes : '');

      var statusEl = $('inquiryStatus');
      statusEl.textContent = 'Application prepared for ' + city + ' (' + format + '). Opening WhatsApp Franchise Desk...';
      statusEl.classList.add('show');

      window.open('https://wa.me/' + waNum + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
    });
  }

  /* ------------------------------------------------------------------------
     7. Scroll Choreography Loop (Sticky 3D Pour + Portal Expansion + Nav Mode)
     ------------------------------------------------------------------------ */
  function updateScrollChoreography() {
    var scrollY = window.scrollY;
    var delta = scrollY - lastScrollY;
    lastScrollY = scrollY;

    if (packs3D && Math.abs(delta) > 0.5) {
      packs3D.nudgeScroll(delta);
    }

    // --- Act 2 + 3: Sticky 3D Pour Stage ---
    var stage = $('ritualStage');
    var rect = stage.getBoundingClientRect();
    var scrollable = Math.max(1, stage.offsetHeight - window.innerHeight);
    var raw = clamp(-rect.top / scrollable, 0, 1);

    // First 16% transitions Hero split -> Right-aligned Step 01
    targetHeroBlend = clamp(raw / 0.16, 0, 1);
    targetRitualProgress = clamp((raw - 0.16) / 0.84, 0, 1);

    // Smooth UI overlays for Hero vs Steps
    var heroAlpha = clamp(1 - raw / 0.12, 0, 1);
    var stepsAlpha = clamp((raw - 0.10) / 0.08, 0, 1);

    var heroEl = $('heroOverlay');
    heroEl.style.opacity = heroAlpha.toFixed(3);
    heroEl.style.transform = 'translateY(' + (-raw * 60).toFixed(1) + 'px)';
    heroEl.style.pointerEvents = heroAlpha > 0.3 ? 'auto' : 'none';

    var dripTop = $('heroTopDrip');
    dripTop.style.transform = 'translateY(' + (-clamp(raw / 0.16, 0, 1) * 110).toFixed(1) + '%)';
    dripTop.style.opacity = heroAlpha.toFixed(3);

    var stepsEl = $('stepsOverlay');
    stepsEl.style.opacity = stepsAlpha.toFixed(3);
    stepsEl.style.pointerEvents = stepsAlpha > 0.3 ? 'auto' : 'none';

    $('scrollCue').style.opacity = raw > 0.92 ? '0' : '0.75';

    // Pause WebGL renders when off-screen for battery efficiency
    if (ritual3D) {
      ritual3D.setVisible(rect.bottom > -120 && rect.top < window.innerHeight + 120);
    }

    // --- Act 5: Portal Expansion ---
    var portalStage = $('portalStage');
    var portalFrame = $('portalFrame');
    if (portalStage && portalFrame && window.innerWidth > 960) {
      var pRect = portalStage.getBoundingClientRect();
      var pProgress = clamp((window.innerHeight - pRect.top) / (window.innerHeight * 0.92), 0, 1);
      var wPct = lerp(66, 98, pProgress);
      var hPct = lerp(74, 92, pProgress);
      var rad = lerp(320, 18, pProgress);
      portalFrame.style.width = wPct.toFixed(2) + 'vw';
      portalFrame.style.height = hPct.toFixed(2) + 'vh';
      portalFrame.style.borderRadius = rad.toFixed(0) + 'px ' + rad.toFixed(0) + 'px 18px 18px';
    }

    // --- Header Contrast & Active Nav Pill ---
    var packsRect = $('packsSection').getBoundingClientRect();
    var franRect = $('franchisesSection').getBoundingClientRect();
    var partRect = $('partnerSection').getBoundingClientRect();
    var topNav = $('topNav');

    if (packs3D) {
      packs3D.setVisible(packsRect.bottom > -120 && packsRect.top < window.innerHeight + 120);
    }

    var inPacks = packsRect.top < 120 && packsRect.bottom > 120;
    topNav.classList.toggle('light-mode', inPacks);

    var activeSec = 'ritualStage';
    if (partRect.top < window.innerHeight * 0.45) activeSec = 'partnerSection';
    else if (franRect.top < window.innerHeight * 0.45) activeSec = 'franchisesSection';
    else if (packsRect.top < window.innerHeight * 0.45) activeSec = 'packsSection';

    var navLinks = document.querySelectorAll('.nav-link');
    for (var i = 0; i < navLinks.length; i++) {
      navLinks[i].classList.toggle('active', navLinks[i].getAttribute('data-section') === activeSec);
    }
  }

  function tickLoop() {
    smoothHeroBlend = lerp(smoothHeroBlend, targetHeroBlend, 0.14);
    smoothRitualProgress = lerp(smoothRitualProgress, targetRitualProgress, 0.14);

    if (ritual3D) {
      ritual3D.setHeroBlend(smoothHeroBlend);
      ritual3D.setProgress(smoothRitualProgress);
    }

    updateRitualStepUI(smoothRitualProgress);
    requestAnimationFrame(tickLoop);
  }

  /* ------------------------------------------------------------------------
     8. Hydrate CMS JSON & Boot
     ------------------------------------------------------------------------ */
  function hydrateFromData(data) {
    appData = data;

    if (data.brand) {
      $('navBrandName').textContent = data.brand.short_name || 'MAGIC';
      $('introEyebrow').textContent = data.brand.eyebrow || '';
      $('introTagline').textContent = data.brand.tagline || '';
      $('contactPhoneText').textContent = 'Phone / WhatsApp: ' + (data.brand.phone || '');
      $('contactEmailText').textContent = 'Email: ' + (data.brand.email || '');
      $('footerHq').textContent = data.brand.hq || '';
    }

    if (data.stats) {
      $('heroStatCount').textContent = data.stats.franchises;
      $('statFranchises').textContent = data.stats.franchises;
      $('statCities').textContent = data.stats.cities;
      $('statCups').textContent = data.stats.monthly_cups;
      $('statConsistency').textContent = data.stats.consistency;
    }

    renderPackSwitcher();
    selectPack(0);
    renderStoryStack();
    renderFranchiseLocator();
    renderFranchiseModels();
    updateRitualStepUI(0);
  }

  function init() {
    ritual3D = window.Magic3D.initRitual($('ritualCanvas'));
    packs3D = window.Magic3D.initPacks($('packsCanvas'));

    buildTickRuler();
    bindPackTilt();
    bindFormsAndModal();

    var modeBtns = document.querySelectorAll('[data-ritual-mode]');
    for (var i = 0; i < modeBtns.length; i++) {
      modeBtns[i].addEventListener('click', function () {
        setRitualMode(this.getAttribute('data-ritual-mode'));
      });
    }

    $('skipIntroBtn').addEventListener('click', function () {
      dismissIntro(true);
    });
    $('introOverlay').addEventListener('wheel', function () {
      dismissIntro(true);
    }, { passive: true, once: true });
    $('introOverlay').addEventListener('touchstart', function () {
      dismissIntro(true);
    }, { passive: true, once: true });

    $('replayIntroBtn').addEventListener('click', replayIntro);
    $('backToTopBtn').addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Auto-part and reveal hero after brief estate dawn moment
    setTimeout(function () {
      dismissIntro(false);
    }, 2200);

    // Pointer parallax shared with both 3D canvases
    window.addEventListener('mousemove', function (e) {
      var nx = (e.clientX / window.innerWidth - 0.5) * 2;
      var ny = (e.clientY / window.innerHeight - 0.5) * 2;
      if (ritual3D) ritual3D.setPointer(nx, ny);
      if (packs3D) packs3D.setPointer(nx, ny);
    }, { passive: true });

    window.addEventListener('resize', function () {
      if (ritual3D) ritual3D.resize();
      if (packs3D) packs3D.resize();
      updateScrollChoreography();
    }, { passive: true });

    window.addEventListener('scroll', updateScrollChoreography, { passive: true });

    fetch('./magic_data.json')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        hydrateFromData(data);
        updateScrollChoreography();
        requestAnimationFrame(tickLoop);
      })
      .catch(function (err) {
        console.error('Failed to load magic_data.json:', err);
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
