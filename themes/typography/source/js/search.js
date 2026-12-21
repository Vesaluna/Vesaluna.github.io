(function () {
  'use strict';

  var page = document.querySelector('[data-search-page]');
  if (!page) return;

  var form = page.querySelector('.site-search-form');
  var input = page.querySelector('#site-search-input');
  var status = page.querySelector('.site-search-status');
  var results = page.querySelector('.site-search-results');
  var entries = [];
  var state = 'loading';

  function label(name) {
    return page.getAttribute('data-search-' + name) || '';
  }

  function excerpt(text, query) {
    var lower = text.toLocaleLowerCase();
    var index = lower.indexOf(query);
    var start = index > 60 ? index - 60 : 0;
    var value = text.slice(start, start + 180).trim();
    return (start ? '…' : '') + value + (start + 180 < text.length ? '…' : '');
  }

  function render() {
    var query = input.value.trim().toLocaleLowerCase();
    results.textContent = '';

    if (state !== 'ready') return;
    if (!query) {
      status.textContent = label('prompt');
      return;
    }


    var terms = query.split(/\s+/).filter(Boolean);
    var matches = entries.filter(function (entry) {
      return terms.every(function (term) { return entry.haystack.indexOf(term) !== -1; });
    }).sort(function (left, right) {
      var leftScore = left.titleLower.indexOf(query) !== -1 ? 2 : 0;
      var rightScore = right.titleLower.indexOf(query) !== -1 ? 2 : 0;
      return rightScore - leftScore;
    });

    status.textContent = matches.length
      ? label('count').replace('{count}', String(matches.length))
      : label('empty');

    matches.forEach(function (entry) {
      var item = document.createElement('li');
      var link = document.createElement('a');
      var summary = document.createElement('p');
      link.href = entry.url;
      link.textContent = entry.title;
      summary.textContent = excerpt(entry.content, query);
      item.appendChild(link);
      if (summary.textContent) item.appendChild(summary);
      results.appendChild(item);
    });
  }

  async function load() {
    state = 'loading';
    status.textContent = '';
    try {
      const response = await fetch(page.getAttribute('data-search-index'));
      if (!response.ok) throw new Error('Search index unavailable');
      const data = await response.json();
      entries = data.map(({ title, content, url }) => {
        if (typeof title !== 'string' || typeof content !== 'string' ||
            typeof url !== 'string' || !url.startsWith('/') || url.includes('//') ||
            new URL(url, location.href).origin !== location.origin) {
          throw new Error('Invalid search entry');
        }
        return { title, content, url, titleLower: title.toLocaleLowerCase(),
          haystack: (title + ' ' + content).toLocaleLowerCase() };
      });
      state = 'ready';
      render();
    } catch {
      state = 'error';
      status.textContent = label('error') + ' ';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.textContent = label('retry');
      retry.addEventListener('click', load);
      status.appendChild(retry);
    }
  }

  load();
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (state === 'error') return load();
    render();
  });
  input.addEventListener('input', render);
}());
