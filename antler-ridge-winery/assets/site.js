/* Antler Ridge Winery demo. © 2026 Modularity Networks. */
(function(){
  var header = document.getElementById('siteHeader');
  var navToggle = document.getElementById('navToggle');
  var nav = document.getElementById('siteNav');

  function onScroll(){
    if(!header){ return; }
    if(window.scrollY > 12){ header.classList.add('is-scrolled'); }
    else{ header.classList.remove('is-scrolled'); }
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive:true });

  if(navToggle && nav){
    navToggle.addEventListener('click', function(){
      var open = nav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    nav.querySelectorAll('a').forEach(function(link){
      link.addEventListener('click', function(){
        nav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded','false');
        navToggle.setAttribute('aria-label','Open menu');
      });
    });
  }

  /* Rome tasting room hours, in Eastern time */
  var SHORT = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  var LONG = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  var OPEN = {
    0: [12 * 60, 16 * 60],
    3: [11 * 60, 17 * 60],
    4: [11 * 60, 20 * 60 + 45],
    5: [11 * 60, 20 * 60 + 45],
    6: [11 * 60, 20 * 60 + 45]
  };

  function pretty(minutes){
    var h = Math.floor(minutes / 60);
    var m = minutes % 60;
    var suffix = h >= 12 ? 'pm' : 'am';
    var hour = h % 12;
    if(hour === 0){ hour = 12; }
    return hour + (m ? ':' + (m < 10 ? '0' + m : m) : '') + ' ' + suffix;
  }

  var now = null;
  try{
    var parts = new Intl.DateTimeFormat('en-US',{
      timeZone:'America/New_York', weekday:'short', hour:'numeric', minute:'numeric', hourCycle:'h23'
    }).formatToParts(new Date());
    var map = {};
    parts.forEach(function(p){ map[p.type] = p.value; });
    var day = SHORT.indexOf(map.weekday);
    if(day !== -1){
      now = { day:day, minutes: parseInt(map.hour,10) * 60 + parseInt(map.minute,10) };
    }
  }catch(e){ now = null; }

  if(now){
    var today = OPEN[now.day];
    var isOpen = !!today && now.minutes >= today[0] && now.minutes < today[1];
    var heroText = document.getElementById('heroStatusText');
    var heroWrap = document.getElementById('heroStatus');
    var pill = document.getElementById('romePill');
    var pillText = document.getElementById('romePillText');

    function nextOpen(){
      for(var i = 0; i <= 7; i++){
        var d = (now.day + i) % 7;
        if(!OPEN[d]){ continue; }
        if(i === 0 && now.minutes >= OPEN[d][0]){ continue; }
        return { label: i === 0 ? 'today' : LONG[d], open: OPEN[d][0] };
      }
      return null;
    }

    if(isOpen){
      if(heroText){ heroText.textContent = 'Open now, until ' + pretty(today[1]); }
      if(heroWrap){ heroWrap.classList.remove('is-closed'); }
      if(pillText){ pillText.textContent = 'Open now'; }
      if(pill){ pill.classList.remove('is-closed'); }
    }else{
      var next = nextOpen();
      if(heroText){
        heroText.textContent = next ? 'Closed now. Opens ' + next.label + ' at ' + pretty(next.open) + '.' : 'Open Wednesday to Sunday.';
      }
      if(heroWrap){ heroWrap.classList.add('is-closed'); }
      if(pillText){ pillText.textContent = next ? 'Opens ' + (next.label === 'today' ? 'today' : next.label) : 'Closed'; }
      if(pill){ pill.classList.add('is-closed'); }
    }

    document.querySelectorAll('.hours li[data-day]').forEach(function(row){
      if(row.classList.contains('is-closed-row')){ return; }
      if(parseInt(row.getAttribute('data-day'),10) === now.day){
        row.classList.add('is-today');
        row.setAttribute('aria-current','date');
      }
    });
  }

  /* gentle reveal */
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = document.querySelectorAll('.reveal');
  if(reduce || !('IntersectionObserver' in window)){
    items.forEach(function(el){ el.classList.add('in'); });
    return;
  }
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(entry.isIntersecting){
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin:'0px 0px -8% 0px', threshold:0.08 });
  items.forEach(function(el){ io.observe(el); });
})();
