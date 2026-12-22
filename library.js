(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const prefs = {
    read(key) {
      try { return localStorage.getItem('ash.' + key); }
      catch { return null; }
    },
    write(key, value) {
      try {
        localStorage.setItem('ash.' + key, value);
        return true;
      } catch { return false; }
    }
  };

  let timeout;
  function notify(message) {
    const notice = $('#notice');
    clearTimeout(timeout);
    notice.textContent = message;
    timeout = setTimeout(() => { notice.textContent = ''; }, 2300);
  }
  function press(button, value) {
    button.setAttribute('aria-pressed', String(value));
  }

  const theme = $('#theme');
  function setNight(enabled) {
    document.documentElement.classList.toggle('night', enabled);
    press(theme, enabled);
    theme.title = enabled ? '切换至日间模式' : '切换至夜间模式';
  }
  setNight(prefs.read('theme') === 'night');
  theme.onclick = () => {
    const night = !document.documentElement.classList.contains('night');
    setNight(night);
    prefs.write('theme', night ? 'night' : 'day');
  };

  const cards = all('.book-card');
  const catalog = cards.length ? cards.map(card => card.querySelector('a').getAttribute('href'))
    : ['shouwu','clock','ssu','kaoku','cafe','zero','kirigiri'].map(name => 'book-' + name + '.html');
  $('#random').onclick = () => {
    const choices = catalog.filter(href => !location.pathname.endsWith('/' + href));
    if (choices.length) location.href = choices[Math.floor(Math.random() * choices.length)];
  };

  let refresh = () => {};
  function updateMark(button, active) {
    press(button, active);
    button.title = active ? '移除书签' : '添加书签';
  }
  const marks = all('.bookmark');
  function sync() {
    for (const button of marks) {
      updateMark(button, prefs.read(button.dataset.book) === '1');
    }
    refresh();
  }
  for (const button of marks) {
    button.onclick = () => {
      const active = button.getAttribute('aria-pressed') !== 'true';
      updateMark(button, active);
      const stored = prefs.write(button.dataset.book, active ? '1' : '0');
      notify((active ? '已添加书签' : '已移除书签') + (stored ? '' : ' · 仅本页有效'));
      refresh();
      if (button.closest('[hidden]')) $('#search')?.focus({ preventScroll: true });
    };
  }
  window.addEventListener('storage', sync);
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      setNight(prefs.read('theme') === 'night');
      sync();
    }
  });
  for (const el of all('#theme, #random, #saved, .bookmark, .searchbox, .filters, .views')) el.hidden = false;

  if (cards.length) {
    const input = $('#search');
    const filters = all('.filters button');
    const views = all('.views button');
    const normalize = str => str.toLowerCase().replace(/\s/g, '');
    const terms = cards.map(card => normalize(card.textContent + card.dataset.category + card.dataset.keywords));
    let genre = '';
    function setView(list) {
      $('.book-grid').classList.toggle('list-view', list);
      views.forEach((button, index) => press(button, !!index === list));
    }
    views.forEach((button, index) => button.onclick = () => {
      setView(!!index);
      prefs.write('view', index ? 'list' : 'grid');
    });
    setView(prefs.read('view') === 'list');

    refresh = () => {
      const saved = location.hash === '#saved-books';
      const query = normalize(input.value);
      let count = 0;
      cards.forEach((card, index) => {
        const marked = card.querySelector('.bookmark').getAttribute('aria-pressed') === 'true';
        card.hidden = (saved && !marked) || !terms[index].includes(query)
          || (genre !== '' && !card.dataset.category.split(' ').includes(genre));
        if (!card.hidden) count++;
      });
      $('#heading').textContent = saved ? '我的书签' : '馆藏书架';
      $('#count').textContent = '共 ' + count + ' 本';
      for (const link of all('nav a')) link.removeAttribute('aria-current');
      const current = location.hash === '#about' ? 'nav a:last-child' : saved ? '#saved' : 'nav a';
      $(current).setAttribute('aria-current', 'page');
      $('.empty').hidden = count > 0;
      $('.empty h3').textContent = saved && !genre && !query ? '还没有书签，点击封面旁的书签即可收藏。' : '没有找到匹配的馆藏';
    };
    function choose(index) {
      genre = index ? filters[index].textContent : '';
      filters.forEach((button, i) => press(button, index === i));
      refresh();
    }
    filters.forEach((button, index) => button.onclick = () => choose(index));
    input.addEventListener('input', refresh);
    input.onkeydown = event => {
      if (event.key === 'Enter') $('#shelf').scrollIntoView();
    };
    document.addEventListener('keydown', event => {
      if (event.key === '/' && event.target !== input && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        input.focus();
        input.scrollIntoView({ block: 'center' });
      }
    });
    function navigate() {
      input.value = '';
      choose(0);
      if (location.hash === '#saved-books') $('#shelf').scrollIntoView();
    }
    window.addEventListener('hashchange', navigate);
    for (const link of all('nav a')) link.onclick = () => {
      if (link.hash === location.hash) navigate();
    };
    $('.empty button').onclick = () => {
      location.hash = 'shelf';
      navigate();
      filters[0].focus({ preventScroll: true });
    };
    // Wait for saved state before scrolling to the filtered shelf.
    if (location.hash === '#saved-books') window.addEventListener('load', () => {
      if (location.hash === '#saved-books') $('#shelf').scrollIntoView();
    });
  } else {
    const sections = all('.article section[id]');
    const links = all('.toc a[href^="#"]');
    let current;
    function track() {
      const section = sections.filter(el => el.getBoundingClientRect().top <= 140).pop() || sections[0];
      if (section === current) return;
      current = section;
      for (const link of links) {
        if (link.hash === '#' + section.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }
    document.addEventListener('scroll', track, { passive: true });
    track();
  }
  sync();
})();
