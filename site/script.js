// Hot Pot Go – website: screenshot viewer and the year in the footer
(function () {
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  var box = document.getElementById('lightbox');
  var shots = Array.prototype.slice.call(document.querySelectorAll('.frame img'));
  if (!box || !shots.length) return;
  var big = box.querySelector('img');
  var current = 0, opener = null;

  function show(i) {
    current = (i + shots.length) % shots.length;
    big.src = shots[current].src;
    big.alt = shots[current].alt;
  }
  function open(i) {
    opener = document.activeElement;
    show(i);
    box.hidden = false;
    document.body.style.overflow = 'hidden';
    box.querySelector('.lb-close').focus();
  }
  function close() {
    box.hidden = true;
    document.body.style.overflow = '';
    if (opener) opener.focus();
  }

  shots.forEach(function (img, i) {
    img.parentNode.addEventListener('click', function () { open(i); });
  });
  box.querySelector('.lb-close').addEventListener('click', close);
  box.querySelector('.lb-prev').addEventListener('click', function () { show(current - 1); });
  box.querySelector('.lb-next').addEventListener('click', function () { show(current + 1); });
  box.addEventListener('click', function (e) { if (e.target === box) close(); });
  document.addEventListener('keydown', function (e) {
    if (box.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(current - 1);
    else if (e.key === 'ArrowRight') show(current + 1);
  });
})();

// The bar at the top: shown once the title picture is out of sight; it marks the section in view
(function () {
  var bar = document.querySelector('.topbar'), hero = document.querySelector('.hero');
  if (!bar || !hero || !window.IntersectionObserver) return;
  function place() { bar.classList.toggle('show', hero.getBoundingClientRect().bottom < 80); }
  window.addEventListener('scroll', place, { passive: true });
  place();
  var links = bar.querySelectorAll('.topbar-links a:not(.topbar-cta)');
  var spy = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      for (var i = 0; i < links.length; i++) links[i].classList.toggle('here', links[i].getAttribute('href') === '#' + e.target.id);
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['kitchen', 'dining', 'menu', 'shop', 'till'].forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
})();

// The menu booklet: the pages scroll sideways (swipe, arrow keys, or the two buttons)
(function () {
  var book = document.querySelector('.book');
  if (!book) return;
  var pages = book.querySelector('.book-pages');
  var spreads = pages.querySelectorAll('.spread');
  var now = book.querySelector('.now'), prev = book.querySelector('.prev'), next = book.querySelector('.next');
  book.querySelector('.all').textContent = spreads.length;

  function index() { return Math.round(pages.scrollLeft / pages.clientWidth); }
  function update() {
    var i = index();
    now.textContent = i + 1;
    prev.disabled = i <= 0;
    next.disabled = i >= spreads.length - 1;
    for (var k = 0; k < spreads.length; k++) spreads[k].setAttribute('aria-hidden', k === i ? 'false' : 'true');
  }
  function go(i) {
    i = Math.max(0, Math.min(spreads.length - 1, i));
    pages.scrollTo({ left: i * pages.clientWidth });
  }
  prev.addEventListener('click', function () { go(index() - 1); });
  next.addEventListener('click', function () { go(index() + 1); });
  pages.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index() + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(index() - 1); }
  });
  // (with a mouse the pages can be dragged too; fingers and touchpads scroll them natively)
  var downX = null;
  pages.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse' && e.button === 0) downX = e.clientX; });
  window.addEventListener('pointerup', function (e) {
    if (downX === null) return;
    var dx = e.clientX - downX; downX = null;
    if (Math.abs(dx) > 40) go(index() + (dx < 0 ? 1 : -1));
  });
  pages.addEventListener('dragstart', function (e) { e.preventDefault(); });
  var t = null;
  pages.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(update, 60); });
  window.addEventListener('resize', function () { go(index()); });
  update();
})();

// The waitlist: sent to Netlify Forms without leaving the page (without JavaScript the form
// still works and lands on thanks.html)
(function () {
  var form = document.getElementById('waitlist');
  if (!form || !window.fetch) return;
  var status = form.querySelector('.reserve-status');
  var button = form.querySelector('button');

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.className = 'reserve-status';
    status.textContent = '';
    button.disabled = true;
    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(new FormData(form)).toString()
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      form.classList.add('done');
      status.className = 'reserve-status ok';
      status.textContent = 'Your table is reserved. We will email you when Hot Pot Go comes out.';
    }).catch(function () {
      button.disabled = false;
      status.className = 'reserve-status bad';
      status.textContent = 'That did not go through. Check your connection and press the button again.';
    });
  });
})();
