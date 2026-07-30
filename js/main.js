(function () {
  'use strict';

  /* ===== Footer year ===== */
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ===== Theme toggle (persisted) ===== */
  var root = document.documentElement;
  var themeToggle = document.getElementById('themeToggle');
  var savedTheme = localStorage.getItem('ots-theme');
  if (savedTheme) {
    root.setAttribute('data-theme', savedTheme);
    themeToggle.setAttribute('aria-pressed', savedTheme === 'light' ? 'true' : 'false');
  }
  themeToggle.addEventListener('click', function () {
    var current = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    var next = current === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    localStorage.setItem('ots-theme', next);
    themeToggle.setAttribute('aria-pressed', next === 'light' ? 'true' : 'false');
  });

  /* ===== Mobile nav ===== */
  var hamburger = document.getElementById('hamburger');
  var mainNav = document.getElementById('mainNav');
  var navScrim = document.getElementById('navScrim');

  function closeNav() {
    mainNav.classList.remove('open');
    navScrim.classList.remove('show');
    hamburger.setAttribute('aria-expanded', 'false');
    hamburger.setAttribute('aria-label', 'Open menu');
  }
  function openNav() {
    mainNav.classList.add('open');
    navScrim.classList.add('show');
    hamburger.setAttribute('aria-expanded', 'true');
    hamburger.setAttribute('aria-label', 'Close menu');
  }
  hamburger.addEventListener('click', function () {
    var isOpen = mainNav.classList.contains('open');
    if (isOpen) closeNav(); else openNav();
  });
  navScrim.addEventListener('click', closeNav);
  document.querySelectorAll('.nav-link').forEach(function (link) {
    link.addEventListener('click', closeNav);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeNav();
  });

  /* ===== Active nav link on scroll ===== */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-link'));
  var sections = navLinks
    .map(function (link) { return document.querySelector(link.getAttribute('href')); })
    .filter(Boolean);

  function updateActiveLink() {
    var scrollPos = window.scrollY + 120;
    var currentIndex = 0;
    sections.forEach(function (section, i) {
      if (section.offsetTop <= scrollPos) currentIndex = i;
    });
    navLinks.forEach(function (link) { link.classList.remove('active'); });
    if (navLinks[currentIndex]) navLinks[currentIndex].classList.add('active');
  }
  window.addEventListener('scroll', throttle(updateActiveLink, 100));
  updateActiveLink();

  /* ===== Header shadow + back-to-top on scroll ===== */
  var header = document.getElementById('siteHeader');
  var backToTop = document.getElementById('backToTop');
  function onScroll() {
    if (window.scrollY > 40) {
      header.style.boxShadow = '0 8px 24px rgba(0,0,0,.25)';
    } else {
      header.style.boxShadow = 'none';
    }
    if (window.scrollY > 480) backToTop.classList.add('show');
    else backToTop.classList.remove('show');
  }
  window.addEventListener('scroll', throttle(onScroll, 100));
  onScroll();
  backToTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  function throttle(fn, wait) {
    var lastTime = 0;
    return function () {
      var now = Date.now();
      if (now - lastTime >= wait) {
        lastTime = now;
        fn();
      }
    };
  }

  /* ===== Generic form validation helpers ===== */
  function clearInvalid(form) {
    form.querySelectorAll('.form-field').forEach(function (field) {
      field.classList.remove('invalid');
    });
  }

  function validateForm(form) {
    var valid = true;
    form.querySelectorAll('.form-field').forEach(function (field) {
      var input = field.querySelector('input, select, textarea');
      if (!input) return;
      field.classList.remove('invalid');
      if (!input.checkValidity()) {
        field.classList.add('invalid');
        valid = false;
      }
    });
    return valid;
  }

  ['input', 'change'].forEach(function (evt) {
    document.querySelectorAll('.form-field input, .form-field select, .form-field textarea').forEach(function (input) {
      input.addEventListener(evt, function () {
        var field = input.closest('.form-field');
        if (input.checkValidity()) field.classList.remove('invalid');
      });
    });
  });

  /* ===== Booking wizard ===== */
  // Fill in real Square Payment Link URLs here once available (one fixed-price link per service).
  var SQUARE_LINKS = {
    'Exterior Wash': '',
    'Interior Only': '',
    'Deluxe Wash': '',
    'Premium Detail': '',
    'Monthly Maintenance Detail': ''
  };

  var HOURS_BY_WEEKDAY = {
    5: { open: 16, close: 20 }, // Friday 4pm-8pm
    6: { open: 9, close: 19 },  // Saturday 9am-7pm
    0: { open: 9, close: 17 }   // Sunday 9am-5pm
  };

  var modalOverlay = document.getElementById('modalOverlay');
  var modalClose = document.getElementById('modalClose');
  var wizardStepsEl = document.getElementById('wizardSteps');
  var wizardPanels = Array.prototype.slice.call(document.querySelectorAll('.wizard-panel'));
  var wizardBack = document.getElementById('wizardBack');
  var wizardContinue = document.getElementById('wizardContinue');
  var wizardDateInput = document.getElementById('wizard-date');
  var wizardDateField = document.getElementById('wizardDateField');
  var wizardTimeBlock = document.getElementById('wizardTimeBlock');
  var wizardTimeGrid = document.getElementById('wizardTimeGrid');
  var wizardPaymentTotal = document.getElementById('wizardPaymentTotal');
  var wizardSummaryEmpty = document.getElementById('wizardSummaryEmpty');
  var wizardSummaryList = document.getElementById('wizardSummaryList');
  var lastFocusedEl = null;

  var STEP_ORDER = ['1', '2', '3', '4', '5', 'done'];
  var wizardState = { step: '1', service: null, price: 0, unit: '', date: null, time: null, vehicle: null, upcharge: 0, name: '', phone: '', email: '' };

  var todayStr = new Date().toISOString().slice(0, 10);
  wizardDateInput.setAttribute('min', todayStr);

  function selectOption(grid, btn) {
    grid.querySelectorAll('.wizard-option').forEach(function (o) { o.classList.remove('selected'); });
    btn.classList.add('selected');
  }

  document.getElementById('wizardServiceGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('.wizard-option');
    if (!btn) return;
    selectOption(this, btn);
    wizardState.service = btn.getAttribute('data-value');
    wizardState.price = parseFloat(btn.getAttribute('data-price'));
    wizardState.unit = btn.getAttribute('data-unit') || '';
    updateSummary();
    updateContinueEnabled();
  });

  document.getElementById('wizardVehicleGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('.wizard-option');
    if (!btn) return;
    selectOption(this, btn);
    wizardState.vehicle = btn.getAttribute('data-value');
    wizardState.upcharge = parseFloat(btn.getAttribute('data-upcharge'));
    updateSummary();
    updateContinueEnabled();
  });

  function formatHour(h) {
    var period = h >= 12 ? 'PM' : 'AM';
    var hour12 = h % 12;
    if (hour12 === 0) hour12 = 12;
    return hour12 + ':00 ' + period;
  }

  wizardDateInput.addEventListener('change', function () {
    wizardState.time = null;
    wizardTimeGrid.innerHTML = '';
    if (!wizardDateInput.value) {
      wizardDateField.classList.remove('invalid');
      wizardTimeBlock.hidden = true;
      updateSummary();
      updateContinueEnabled();
      return;
    }
    var parts = wizardDateInput.value.split('-');
    var picked = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    var weekday = picked.getDay();
    var range = HOURS_BY_WEEKDAY[weekday];

    if (!range) {
      wizardDateField.classList.add('invalid');
      wizardTimeBlock.hidden = true;
      wizardState.date = null;
      updateSummary();
      updateContinueEnabled();
      return;
    }

    wizardDateField.classList.remove('invalid');
    wizardState.date = picked.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

    for (var h = range.open; h < range.close; h++) {
      var slot = document.createElement('button');
      slot.type = 'button';
      slot.className = 'wizard-option wizard-time-option';
      slot.textContent = formatHour(h);
      wizardTimeGrid.appendChild(slot);
    }
    wizardTimeBlock.hidden = false;
    updateSummary();
    updateContinueEnabled();
  });

  wizardTimeGrid.addEventListener('click', function (e) {
    var btn = e.target.closest('.wizard-time-option');
    if (!btn) return;
    wizardTimeGrid.querySelectorAll('.wizard-time-option').forEach(function (o) { o.classList.remove('selected'); });
    btn.classList.add('selected');
    wizardState.time = btn.textContent;
    updateSummary();
    updateContinueEnabled();
  });

  function money(n) { return '$' + (Math.round(n * 100) / 100).toString(); }

  function updateSummary() {
    var hasAny = wizardState.service || wizardState.date || wizardState.vehicle;
    wizardSummaryEmpty.hidden = !!hasAny;
    wizardSummaryList.hidden = !hasAny;
    if (!hasAny) return;

    var total = (wizardState.price || 0) + (wizardState.upcharge || 0);
    setRow('service', wizardState.service);
    setRow('date', wizardState.date);
    setRow('time', wizardState.time);
    setRow('vehicle', wizardState.vehicle);
    setRow('base', wizardState.price ? money(wizardState.price) + wizardState.unit : null);
    setRow('upcharge', wizardState.upcharge ? '+' + money(wizardState.upcharge) : null);
    wizardSummaryList.querySelector('[data-row="total"] dd').textContent = money(total) + wizardState.unit;
    wizardPaymentTotal.textContent = money(total) + wizardState.unit;
  }

  function setRow(name, value) {
    var dd = wizardSummaryList.querySelector('[data-row="' + name + '"] dd');
    dd.textContent = value || '—';
  }

  function isStepValid(step) {
    if (step === '1') return !!wizardState.service;
    if (step === '2') return !!wizardState.date && !!wizardState.time;
    if (step === '3') return !!wizardState.vehicle;
    if (step === '4') {
      var panel = document.querySelector('.wizard-panel[data-panel="4"]');
      return panel.querySelector('#wizard-name').value.trim() !== '' &&
        panel.querySelector('#wizard-phone').checkValidity() &&
        panel.querySelector('#wizard-email').checkValidity();
    }
    return true;
  }

  function updateContinueEnabled() {
    wizardContinue.disabled = !isStepValid(wizardState.step);
  }

  document.querySelectorAll('.wizard-panel[data-panel="4"] input').forEach(function (input) {
    input.addEventListener('input', updateContinueEnabled);
  });

  function renderSteps() {
    var currentIndex = STEP_ORDER.indexOf(wizardState.step);
    wizardStepsEl.querySelectorAll('.wizard-step').forEach(function (stepEl) {
      var idx = STEP_ORDER.indexOf(stepEl.getAttribute('data-step'));
      stepEl.classList.remove('completed', 'current');
      if (idx < currentIndex) stepEl.classList.add('completed');
      else if (idx === currentIndex) stepEl.classList.add('current');
    });
    wizardStepsEl.querySelectorAll('.wizard-connector').forEach(function (line, i) {
      line.classList.toggle('completed', i < currentIndex);
    });
  }

  function goToStep(step) {
    wizardState.step = step;
    wizardPanels.forEach(function (panel) {
      panel.classList.toggle('active', panel.getAttribute('data-panel') === step);
    });
    renderSteps();

    var nav = wizardContinue.closest('.wizard-nav');
    if (step === 'done') {
      nav.style.display = 'none';
    } else {
      nav.style.display = '';
      wizardBack.style.visibility = step === '1' ? 'hidden' : 'visible';
      wizardContinue.innerHTML = step === '5'
        ? 'Pay ' + wizardPaymentTotal.textContent + ' with Square <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>'
        : 'Continue <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>';
    }
    updateContinueEnabled();

    var main = document.querySelector('.wizard-main');
    if (main) main.scrollTop = 0;
  }

  wizardBack.addEventListener('click', function () {
    var idx = STEP_ORDER.indexOf(wizardState.step);
    if (idx > 0) goToStep(STEP_ORDER[idx - 1]);
  });

  wizardContinue.addEventListener('click', function () {
    if (!isStepValid(wizardState.step)) return;

    if (wizardState.step === '4') {
      var panel = document.querySelector('.wizard-panel[data-panel="4"]');
      wizardState.name = panel.querySelector('#wizard-name').value.trim();
      wizardState.phone = panel.querySelector('#wizard-phone').value.trim();
      wizardState.email = panel.querySelector('#wizard-email').value.trim();
    }

    if (wizardState.step === '5') {
      var link = SQUARE_LINKS[wizardState.service];
      if (link) {
        window.open(link, '_blank', 'noopener');
      } else {
        showToast("Payment link isn't set up yet for this service — we'll follow up to collect payment.");
      }
      goToStep('done');
      return;
    }

    var idx = STEP_ORDER.indexOf(wizardState.step);
    goToStep(STEP_ORDER[idx + 1]);
  });

  function resetWizard() {
    wizardState = { step: '1', service: null, price: 0, unit: '', date: null, time: null, vehicle: null, upcharge: 0, name: '', phone: '', email: '' };
    document.querySelectorAll('.wizard-option').forEach(function (o) { o.classList.remove('selected'); });
    wizardTimeGrid.innerHTML = '';
    wizardTimeBlock.hidden = true;
    wizardDateInput.value = '';
    wizardDateField.classList.remove('invalid');
    document.querySelectorAll('.wizard-panel[data-panel="4"] input').forEach(function (input) { input.value = ''; });
    clearInvalid(document.querySelector('.wizard-panel[data-panel="4"]'));
    wizardSummaryEmpty.hidden = false;
    wizardSummaryList.hidden = true;
    goToStep('1');
  }

  function openModal(serviceName) {
    lastFocusedEl = document.activeElement;
    resetWizard();
    if (serviceName) {
      var match = document.querySelector('#wizardServiceGrid .wizard-option[data-value="' + serviceName.replace(/"/g, '\\"') + '"]');
      if (match) {
        selectOption(document.getElementById('wizardServiceGrid'), match);
        wizardState.service = match.getAttribute('data-value');
        wizardState.price = parseFloat(match.getAttribute('data-price'));
        wizardState.unit = match.getAttribute('data-unit') || '';
        updateSummary();
        updateContinueEnabled();
      }
    }
    modalOverlay.classList.add('show');
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    modalOverlay.classList.remove('show');
    document.body.style.overflow = '';
    if (lastFocusedEl) lastFocusedEl.focus();
  }

  document.querySelectorAll('[data-open-modal]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      openModal(btn.getAttribute('data-service'));
    });
  });
  modalClose.addEventListener('click', closeModal);
  modalOverlay.addEventListener('click', function (e) {
    if (e.target === modalOverlay) closeModal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalOverlay.classList.contains('show')) closeModal();
  });

  /* ===== Contact form ===== */
  var contactForm = document.getElementById('contactForm');
  var formSuccess = document.getElementById('formSuccess');
  contactForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validateForm(contactForm)) return;
    formSuccess.classList.add('show');
    var submitBtn = contactForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Message Sent ✓';
    showToast('Thanks! We received your message.');
    setTimeout(function () {
      contactForm.reset();
      clearInvalid(contactForm);
      formSuccess.classList.remove('show');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send Message';
    }, 2600);
  });

  /* ===== Newsletter form ===== */
  var newsletterForm = document.getElementById('newsletterForm');
  var newsletterSuccess = document.getElementById('newsletterSuccess');
  newsletterForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var input = document.getElementById('nl-email');
    if (!input.checkValidity()) {
      input.style.borderColor = '#ff8080';
      return;
    }
    input.style.borderColor = '';
    newsletterSuccess.classList.add('show');
    showToast('Subscribed! Welcome aboard.');
    newsletterForm.reset();
    setTimeout(function () { newsletterSuccess.classList.remove('show'); }, 3000);
  });

  /* ===== Toast ===== */
  var toast = document.getElementById('toast');
  var toastTimer;
  function showToast(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('show');
    toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 3200);
  }

  /* ===== Placeholder social links (no real profile URL yet) ===== */
  document.querySelectorAll('.social-btn[href="#"]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      showToast('Add your ' + link.getAttribute('aria-label') + ' link to activate this.');
    });
  });

  /* ===== FAQ accordion ===== */
  document.querySelectorAll('.faq-item').forEach(function (item) {
    var question = item.querySelector('.faq-question');
    question.addEventListener('click', function () {
      var isOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item').forEach(function (other) {
        other.classList.remove('open');
        other.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        item.classList.add('open');
        question.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* ===== Testimonial carousel ===== */
  var track = document.getElementById('testimonialTrack');
  var slides = Array.prototype.slice.call(track.querySelectorAll('.testimonial-slide'));
  var dotsWrap = document.getElementById('testimonialDots');
  var prevBtn = document.getElementById('testimonialPrev');
  var nextBtn = document.getElementById('testimonialNext');
  var current = 0;
  var autoTimer;

  slides.forEach(function (_, i) {
    var dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('aria-label', 'Go to testimonial ' + (i + 1));
    dot.addEventListener('click', function () { goTo(i); restartAuto(); });
    dotsWrap.appendChild(dot);
  });
  var dots = Array.prototype.slice.call(dotsWrap.querySelectorAll('button'));

  function render() {
    slides.forEach(function (slide, i) { slide.classList.toggle('active', i === current); });
    dots.forEach(function (dot, i) { dot.classList.toggle('active', i === current); });
  }
  function goTo(i) {
    current = (i + slides.length) % slides.length;
    render();
  }
  function next() { goTo(current + 1); }
  function prev() { goTo(current - 1); }
  function restartAuto() {
    clearInterval(autoTimer);
    autoTimer = setInterval(next, 6000);
  }

  nextBtn.addEventListener('click', function () { next(); restartAuto(); });
  prevBtn.addEventListener('click', function () { prev(); restartAuto(); });
  render();
  restartAuto();

  /* ===== Scroll-reveal ===== */
  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    var revealTargets = document.querySelectorAll(
      '.section-head, .service-card, .process-step, .membership-banner, .area-pill, ' +
      '.gallery-card, .faq-item, .contact-form, .info-card, .map-card, .testimonial-carousel'
    );
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('reveal-in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });

    revealTargets.forEach(function (el, i) {
      el.classList.add('reveal');
      el.style.transitionDelay = (Math.min(i % 4, 3) * 70) + 'ms';
      revealObserver.observe(el);
    });
  }

  /* ===== Smooth-scroll offset safety for in-page anchors on load ===== */
  if (window.location.hash) {
    var target = document.querySelector(window.location.hash);
    if (target) {
      setTimeout(function () {
        target.scrollIntoView({ behavior: 'instant', block: 'start' });
      }, 0);
    }
  }
})();
