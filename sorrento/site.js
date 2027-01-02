// Open / closed line, always in the restaurant's own time zone.
(function () {
  var el = document.querySelector('[data-open]');
  if (!el) return;
  // [open, close] in minutes, Sunday first. Edit here if the hours change.
  var H = [[720, 1230], [690, 1260], [690, 1260], [690, 1260], [690, 1260], [690, 1290], [690, 1290]];
  var D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function t(m) { var h = Math.floor(m / 60), n = m % 60; return ((h + 11) % 12 + 1) + (n ? ':' + n : '') + (h < 12 ? 'am' : 'pm'); }
  try {
    var p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    var d = D.indexOf(p.weekday), m = (+p.hour) * 60 + (+p.minute);
    if (m >= H[d][0] && m < H[d][1]) el.textContent = 'Open today until ' + t(H[d][1]) + '. Holiday hours can differ.';
    else if (m < H[d][0]) el.textContent = 'Opens today at ' + t(H[d][0]) + '. Holiday hours can differ.';
    else el.textContent = 'Closed for the night. Opens tomorrow at ' + t(H[(d + 1) % 7][0]) + '.';
  } catch (e) {}
})();

// Catering request form. Posts to send.php and never claims success unless the server says so.
document.querySelectorAll('form[data-lead]').forEach(function (f) {
  var d = f.querySelector('[name=event_date]');
  if (d) { var n = new Date(); d.min = n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2); }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var b = f.querySelector('button'), m = f.querySelector('.msg'), label = b.textContent;
    b.disabled = true; b.textContent = 'Sending'; m.textContent = ''; m.className = 'msg';
    fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || ''); }); })
      .then(function () { location.href = 'thank-you.html'; })
      .catch(function (err) {
        m.className = 'msg bad';
        m.textContent = (err.message && err.name === 'Error' ? err.message : 'Your request did not send.') + ' Call 914-736-6767 and we will take it over the phone.';
        b.disabled = false; b.textContent = label;
      });
  });
});
document.querySelectorAll('.mnav a').forEach(function (a) { a.addEventListener('click', function () { a.closest('details').open = false; }); });

// Menu page: light up the category you are reading.
(function () {
  var bar = document.querySelector('.jump .wrap');
  if (!bar) return;
  var links = [].slice.call(bar.querySelectorAll('a')), last;
  function mark() {
    var cur = links[0];
    links.forEach(function (a) { var t = document.getElementById(a.hash.slice(1)); if (t && t.getBoundingClientRect().top < 220) cur = a; });
    if (cur === last) return;
    if (last) last.classList.remove('on');
    cur.classList.add('on'); last = cur;
    bar.scrollTo({ left: cur.offsetLeft - bar.offsetLeft - 20, behavior: 'auto' });
  }
  addEventListener('scroll', mark, { passive: true }); mark();
})();
