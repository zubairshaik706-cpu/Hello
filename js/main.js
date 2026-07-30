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

  /* ===== Booking modal ===== */
  var modalOverlay = document.getElementById('modalOverlay');
  var modalClose = document.getElementById('modalClose');
  var modalTitle = document.getElementById('modalTitle');
  var bkServiceSelect = document.getElementById('bk-service');
  var bookingForm = document.getElementById('bookingForm');
  var modalSuccess = document.getElementById('modalSuccess');
  var lastFocusedEl = null;

  function openModal(serviceName) {
    lastFocusedEl = document.activeElement;
    if (serviceName) {
      modalTitle.textContent = 'Book: ' + serviceName;
      var optionExists = Array.prototype.some.call(bkServiceSelect.options, function (o) { return o.value === serviceName || o.text === serviceName; });
      if (optionExists) bkServiceSelect.value = serviceName;
    } else {
      modalTitle.textContent = 'Book Your Appointment';
      bkServiceSelect.value = '';
    }
    modalOverlay.classList.add('show');
    document.body.style.overflow = 'hidden';
    var firstField = document.getElementById('bk-name');
    setTimeout(function () { firstField.focus(); }, 250);
  }
  function closeModal() {
    modalOverlay.classList.remove('show');
    document.body.style.overflow = '';
    modalSuccess.classList.remove('show');
    bookingForm.reset();
    clearInvalid(bookingForm);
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

  bookingForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validateForm(bookingForm)) return;
    modalSuccess.classList.add('show');
    var submitBtn = bookingForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Request Sent ✓';
    showToast('Booking request received — we will confirm shortly.');
    setTimeout(function () {
      closeModal();
      submitBtn.disabled = false;
      submitBtn.textContent = 'Confirm Booking Request';
    }, 2200);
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
