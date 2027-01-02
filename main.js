{
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- 대표작 스크린: 스크롤에 따라 화면 비율(마스킹)이 바뀝니다 ---------- */
  const bar = $('.bar'), stage = $('.stage'), pin = $('.pin'), screen = $('.screen');
  const shots = $$('.shot'), slides = $$('.slide');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  // 대표작이 몇 번째인지 알려주는 표시
  const total = shots.length - 1, prog = document.createElement('div');
  prog.className = 'prog'; prog.setAttribute('aria-hidden', 'true');
  prog.innerHTML = '<b></b>' + '<i></i>'.repeat(total);
  pin.append(prog);
  const count = $('b', prog), marks = $$('i', prog);
  let rects = [], W = 0, H = 0, now = -1, queued = false;

  function measure() {
    W = pin.clientWidth; H = pin.clientHeight;
    const phone = W <= 760, gut = clamp(W * .05, 20, 80);
    rects = shots.map((img, i) => {
      if (!i) return { x: 0, y: 0, w: W, h: H };
      const r = +img.dataset.r;
      const maxW = phone ? W - gut * 2 : W * .48, maxH = phone ? H * .5 : H * .82;
      const w = Math.min(maxW, maxH * r), h = w / r;
      const x = phone ? gut : W - gut - w;
      const y = phone ? 76 + (maxH - h) / 2 : (H - h) / 2 + 16;
      Object.assign(img.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
      return { x, y, w, h };
    });
  }

  function draw() {
    queued = false;
    if (!root.classList.contains('live')) return;
    const span = stage.offsetHeight - H;
    const top = stage.getBoundingClientRect().top;
    if (top < -span - H) return;
    const p = clamp(-top / span) * (shots.length - 1);
    const i = Math.min(shots.length - 2, Math.floor(p));
    // 각 작품에서 잠시 머문 뒤 다음 화면으로 넘어갑니다
    const t = clamp((p - i - .25) / .6);
    const a = rects[i], b = rects[i + 1], opens = b.w > a.w * 1.05;
    // 좁아질 때는 마스킹이 먼저, 넓어질 때는 그림이 먼저 바뀝니다
    const m = ease(opens ? clamp((t - .3) / .7) : clamp(t / .7));
    const f = opens ? clamp(t / .35) : clamp((t - .55) / .4);
    const q = k => a[k] + (b[k] - a[k]) * m;
    const x = q('x'), y = q('y'), w = q('w'), h = q('h');
    screen.style.clipPath = `inset(${y}px ${W - x - w}px ${H - y - h}px ${x}px)`;
    shots.forEach((s, k) => s.style.opacity = k === i ? 1 - (f === 1) : k === i + 1 ? f : 0);
    bar.classList.toggle('day', !i && m < .04);
    pin.style.setProperty('--shade', i ? 0 : 1 - m);
    const n = t > .5 ? i + 1 : i, hide = t > .22 && t < .7;
    // 작품 k가 보이는 구간(k - .45부터 k + .55까지)만큼 k번째 칸이 찹니다
    marks.forEach((el, k) => el.style.setProperty('--f', clamp((p - k - .55) / (k === total - 1 ? .45 : 1)).toFixed(3)));
    if (n !== now || hide !== pin.hide) {
      now = n; pin.hide = hide;
      prog.classList.toggle('on', n > 0); if (n) count.textContent = n + ' / ' + total;
      slides.forEach((s, k) => s.classList.toggle('on', k === n && !hide));
    }
  }
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  function setup() {
    root.classList.toggle('live', !calm.matches);
    if (calm.matches) {
      screen.style.clipPath = ''; pin.style.removeProperty('--shade'); shots.forEach(s => s.style.opacity = '');
      slides.forEach((s, k) => s.classList.toggle('on', !k)); now = -1; prog.classList.remove('on');
    } else { measure(); draw(); }
  }
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', setup);
  calm.addEventListener('change', setup);
  setup();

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
