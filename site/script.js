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
