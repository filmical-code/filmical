{
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- 제목 카드: 스크롤하면 작품이 컷으로 바뀝니다 ---------- */
  const bar = $('.bar'), stage = $('.stage'), pin = $('.pin'), cards = $$('.card'), marks = $$('.mark');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let now = -1, queued = false;
  const day = stage.classList.contains('day');

  function draw() {
    queued = false;
    if (!root.classList.contains('live')) return;
    const H = pin.clientHeight, step = (stage.offsetHeight - H) / (cards.length - 1);
    const y = -stage.getBoundingClientRect().top;
    if (y > stage.offsetHeight) return;
    const p = Math.max(0, y / step), i = Math.min(cards.length - 1, Math.round(p));
    // 머무는 동안 화면이 아주 천천히 다가갑니다
    cards[i].style.setProperty('--push', (1 + Math.min(1, Math.max(0, p - i + .5)) * .07).toFixed(4));
    if (i !== now) {
      now = i;
      cards.forEach((c, k) => { c.classList.toggle('on', k === i); c.inert = k !== i; });
      bar.classList.toggle('day', day && !i);
      marks[0].disabled = !i;
    }
  }
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  function go2(d) {
    const top = stage.getBoundingClientRect().top + scrollY, step = (stage.offsetHeight - pin.clientHeight) / (cards.length - 1);
    const n = now + d;
    scrollTo({ top: n < cards.length ? top + step * Math.max(0, n) : top + stage.offsetHeight, behavior: 'instant' });
  }
  marks[0].addEventListener('click', () => go2(-1));
  marks[1].addEventListener('click', () => go2(1));
  function setup() {
    const live = !calm.matches;
    root.classList.toggle('live', live); now = -1;
    if (live) draw(); else { cards.forEach(c => { c.inert = false; c.classList.add('on'); }); bar.classList.toggle('day', day); }
  }
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  calm.addEventListener('change', setup);
  setup();

  /* ---------- 오프닝: 처음 열 때 한 번, 대표작 컷을 지나 첫 화면에 도착합니다 ---------- */
  const cuts = $$('.cut');
  let seen = false;
  try { seen = !!sessionStorage.opened; sessionStorage.opened = 1; } catch {}
  if (!calm.matches && !seen && scrollY < 40 && !location.hash) {
    const ready = Promise.all(cuts.map(c => c.decode().catch(() => {})));
    Promise.race([ready.then(() => true), new Promise(r => setTimeout(r, 2500, false))]).then(ok => {
      if (!ok || scrollY > 40) return;
      bar.classList.remove('day');
      let k = 0;
      (function next() {
        cuts.forEach((c, j) => c.classList.toggle('on', j === k));
        if (k++ < cuts.length && scrollY < 40) setTimeout(next, 380);
        else { cuts.forEach(c => c.remove()); bar.classList.toggle('day', day && !now); }
      })();
    });
  } else cuts.forEach(c => c.remove());

  /* ---------- 메뉴: 아래로 읽는 동안 비켜 있다가 위로 올리면 나타납니다 ---------- */
  let last = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    if (Math.abs(y - last) < 8) return;
    bar.classList.toggle('away', y > last && y > innerHeight * .5);
    last = y;
  }, { passive: true });

  /* ---------- 메뉴에 지금 보고 있는 섹션을 표시합니다 ---------- */
  const menu = $$('nav a'), parts = $$('main > section');
  let spot = null, due = false;
  function locate() {
    due = false;
    const line = innerHeight * .4, end = scrollY + innerHeight >= root.scrollHeight - 4;
    const here = end ? parts[parts.length - 1] : parts.findLast(s => s.getBoundingClientRect().top <= line);
    if (here === spot) return;
    spot = here;
    menu.forEach(a => a.hash === '#' + (here && here.id) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }
  const look = () => { if (!due) { due = true; requestAnimationFrame(locate); } };
  addEventListener('scroll', look, { passive: true });
  addEventListener('resize', look);
  locate();

  /* ---------- 영상 재생창 ---------- */
  const dlg = $('#player'), frame = $('iframe', dlg), tabs = $('#tabs'), out = $('#out'), box = $('.box'), go = $('#go');
  const wait = document.createElement('div');
  wait.className = 'wait'; wait.setAttribute('role', 'status');
  wait.innerHTML = '<p></p><i></i>';
  box.append(wait);
  let slow = 0;
  function loading(on) {
    clearTimeout(slow);
    box.classList.toggle('loading', on);
    $('p', wait).textContent = on ? '영상을 불러오는 중' : '';
    if (on) slow = setTimeout(() => $('p', wait).textContent = '연결이 느립니다. 아래 링크로도 볼 수 있습니다.', 8000);
  }
  frame.addEventListener('load', () => loading(false));
  function play(v, btn) {
    // embed 주소가 없는 영상(연령 제한 등)은 원래 사이트에서 열도록 안내합니다
    const inside = !!v.embed;
    frame.hidden = !inside; go.hidden = inside; out.hidden = !inside;
    loading(inside);
    if (inside) frame.src = v.embed + (v.embed.includes('?') ? '&' : '?') + 'autoplay=1&rel=0'; else frame.removeAttribute('src');
    out.href = go.href = v.url;
    out.textContent = go.textContent = v.site + '에서 보기';
    $$('button', tabs).forEach(b => b.setAttribute('aria-pressed', b === btn));
  }
  document.addEventListener('click', ev => {
    const link = ev.target.closest('a.play');
    if (!link || ev.metaKey || ev.ctrlKey || ev.shiftKey || !dlg.showModal) return;
    ev.preventDefault();
    const videos = link.dataset.v.split('|').map(s => { const [label, embed, url, site] = s.split('~'); return { label, embed, url, site }; });
    $('#pt').textContent = link.dataset.t || $('b', link).textContent;
    $('#pd').textContent = link.dataset.d;
    const still = $('img', link);
    box.style.backgroundImage = still ? `url("${still.currentSrc || still.src}")` : '';
    tabs.replaceChildren(...(videos.length > 1 ? videos.map(v => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = v.label; b.onclick = () => play(v, b); return b;
    }) : []));
    play(videos[0], tabs.firstElementChild);
    dlg.showModal();
  });
  $('.x', dlg).addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { loading(false); frame.removeAttribute('src'); });
}
