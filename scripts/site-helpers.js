'use strict';

const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const { LANGUAGES, buildTranslationMap, prefixRoute } = require('../tools/routes.cjs');

hexo.extend.helper.register('friend_links', function friendLinks(page) {
  const language = currentLanguage.call(this, page);
  const entries = yaml.load(fs.readFileSync(path.join(hexo.base_dir, 'data/friends.yml'), 'utf8')) || [];
  return entries.map(entry => {
    const url = new URL(entry.url);
    if (!['https:', 'http:'].includes(url.protocol) || !entry.name) throw new Error('Invalid friend link');
    return {
      name: String(entry.title || entry.name), url: url.href, domain: url.hostname,
      description: localized(entry.description, language), interests: localized(entry.interests, language),
      platform: String(entry.platform || ''), theme: entry.theme === 'pink' ? 'pink' : 'default',
      button: typeof entry.button === 'string' && entry.button.startsWith('/images/friends/') ? entry.button : ''
    };
  });
});

const translationMap = buildTranslationMap(hexo.base_dir);

function currentLanguage(page) {
  const configured = Array.isArray(this.config.language)
    ? this.config.language[0]
    : this.config.language;
  return String(page.lang || configured || 'zh-cn').toLowerCase();
}

function origin() {
  return new URL(this.config.url).origin;
}

function commonRoute(page, targetLanguage) {
  const rawPath = String(page.path || '').replace(/^\/+/, '');
  if (!rawPath || rawPath === 'index.html') return prefixRoute('/', targetLanguage);
  if (/^(archives|tags|categories)(\/|$)/.test(rawPath)) {
    return prefixRoute(rawPath, targetLanguage);
  }
  return prefixRoute('/', targetLanguage);
}

hexo.extend.helper.register('language_switches', function languageSwitches(page) {
  const current = currentLanguage.call(this, page);
  const keyedRoutes = page.translation_key ? translationMap[page.translation_key] : null;

  return Object.entries(LANGUAGES).map(([code, settings]) => {
    const route = keyedRoutes ? keyedRoutes[code] : commonRoute(page, code);
    return {
      code,
      label: settings.label,
      current: code === current,
      available: Boolean(route),
      url: route || null
    };
  });
});

hexo.extend.helper.register('canonical_url', function canonicalUrl(page) {
  const route = this.url_for(page.path).replace(/index\.html$/, '');
  return `${origin.call(this)}${route}`;
});

hexo.extend.helper.register('alternate_links', function alternateLinks(page) {
  const switches = this.language_switches(page).filter((item) => item.available);
  const links = switches.map((item) => ({
    lang: item.code,
    url: encodeURI(`${origin.call(this)}${item.url}`)
  }));
  const defaultLink = links.find((item) => item.lang === 'zh-cn');
  if (defaultLink) links.push({ lang: 'x-default', url: defaultLink.url });
  return links;
});

function localized(value, language) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return value[language] || value['zh-cn'] || value.en || value.it || '';
}

function dateOnly(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function mediaData() {
  const file = path.join(hexo.base_dir, 'data', 'media.yml');
  if (!fs.existsSync(file)) return [];
  const parsed = yaml.load(fs.readFileSync(file, 'utf8'));
  return Array.isArray(parsed) ? parsed : [];
}

hexo.extend.helper.register('home_quotes', function homeQuotes(page) {
  const file = path.join(hexo.base_dir, 'data', 'home-quotes.yml');
  if (!fs.existsSync(file)) return [];
  const entries = yaml.load(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(entries)) return [];
  const language = currentLanguage.call(this, page);
  return entries
    .map((entry) => String(entry && (entry[language] || entry['zh-cn']) || '').trim())
    .filter(Boolean);
});

function mediaPeriod(value, language) {
  const date = dateOnly(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return {
      key: 'undated',
      label: language === 'en' ? 'Date not recorded' : language === 'it' ? 'Data non registrata' : '日期未记录'
    };
  }
  const year = date.slice(0, 4);
  const quarter = Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1;
  const label = language === 'en'
    ? `${year} · Q${quarter}`
    : language === 'it'
      ? `${year} · ${quarter}º trimestre`
      : `${year} 年第${['一', '二', '三', '四'][quarter - 1]}季度`;
  return { key: `${year}-q${quarter}`, label };
}

function mediaPlaytime(value, language) {
  const minutes = Number(value || 0);
  if (!Number.isFinite(minutes) || minutes <= 0) return '';
  if (minutes < 60) {
    return language === 'zh-cn' ? `${minutes} 分钟` : `${minutes} min`;
  }
  const hours = Math.round((minutes / 60) * 10) / 10;
  const amount = language === 'it' ? String(hours).replace('.', ',') : String(hours);
  return language === 'zh-cn'
    ? `${amount} 小时`
    : language === 'it'
      ? `${amount} ore`
      : `${amount} hours`;
}

hexo.extend.helper.register('media_library', function mediaLibrary(page) {
  const language = currentLanguage.call(this, page);
  const items = mediaData().filter(item => !item.software).map((item) => {
    const requestedReview = localized(item.review && item.review[language], language);
    const chineseReview = localized(item.review && item.review['zh-cn'], 'zh-cn');
    const game = item.type === 'game';
    const perfectOn = game ? dateOnly(item.all_achievements_on) : '';
    const finishedOn = dateOnly(item.finished_on) || perfectOn;
    let status = '';
    if (game) {
      if (perfectOn) status = 'GamePerfect';
      else if (finishedOn) status = 'GameCompleted';
      else if (item.last_played_on || item.playtime_minutes > 0) status = 'GamePlaying';
      else if (item.playtime_minutes === 0) status = 'GameUnstarted';
    }
    const backlog = status === 'GameUnstarted';
    const playing = status === 'GamePlaying';
    const sortDate = dateOnly(backlog ? item.acquired_on : playing ? item.last_played_on : finishedOn);
    const period = mediaPeriod(sortDate, language);
    const groupYear = period.key === 'undated' ? 'undated' : period.key.slice(0, 4);
    return {
      id: item.id,
      type: item.type,
      title: localized(item.title, language),
      originalTitle: localized(item.original_title, language),
      creator: localized(item.creator, language),
      cover: item.cover,
      year: item.year,
      finishedOn, status, perfectOn,
      achievementCount: item.achievement_count,
      lastPlayedOn: dateOnly(item.last_played_on),
      acquiredOn: dateOnly(item.acquired_on),
      playtime: mediaPlaytime(item.playtime_minutes, language),
      backlog, playing, sortDate, groupYear,
      periodKey: backlog ? 'backlog-' + groupYear : playing ? 'playing-' + groupYear : period.key,
      periodLabel: period.label,
      completedCount: Number(item.completed_count || 1),
      tags: Array.isArray(item.tags) ? item.tags : [],
      link: item.link || '',
      articleUrl: item.article_key ? (translationMap[item.article_key]?.[language] || '') : '',
      review: requestedReview || chineseReview,
      reviewFallback: language !== 'zh-cn' && !requestedReview && Boolean(chineseReview),
      hasReview: Boolean(requestedReview || chineseReview)
    };
  });
  // Keep the completed timeline, unfinished games and backlog separate.
  items.sort((a, b) => Number(a.backlog) - Number(b.backlog)
    || Number(a.playing) - Number(b.playing)
    || b.sortDate.localeCompare(a.sortDate) || a.title.localeCompare(b.title, language));
  const groups = new Map();
  const totals = new Map();
  for (const item of items) {
    const { periodKey, groupYear } = item;
    if (!groups.has(periodKey)) {
      groups.set(periodKey, { key: periodKey, year: groupYear, label: item.periodLabel,
        backlog: item.backlog, playing: item.playing, items: [] });
    }
    groups.get(periodKey).items.push(item);
    if (!item.finishedOn || groupYear === 'undated') continue;
    if (!totals.has(groupYear)) totals.set(groupYear, { year: groupYear, book: 0, movie: 0, game: 0, perfect: 0 });
    const row = totals.get(groupYear);
    row[item.type]++;
    if (item.perfectOn) row.perfect++;
  }
  const years = [...new Set(items.map(item => item.groupYear))].sort().reverse();
  if (years[0] === 'undated') years.push(years.shift());
  return { items, years, periods: [...groups.values()], stats: [...totals.values()],
    backlogCount: items.filter(item => item.backlog).length };
});
