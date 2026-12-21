'use strict';

const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const LANGUAGES = {
  'zh-cn': { label: '中文', prefix: '', source: 'source' },
  en: { label: 'EN', prefix: 'en', source: 'source-en' },
  it: { label: 'IT', prefix: 'it', source: 'source-it' }
};

function markdownFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.') || entry.name === '_drafts') return [];
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) return markdownFiles(target);
    return /\.md$/i.test(entry.name) ? [target] : [];
  });
}

function parseDocument(file) {
  const source = fs.readFileSync(file, 'utf8');
  const match = source.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!match) return { data: {}, source };
  return { data: yaml.load(match[1]) || {} };
}

function normalizeRoute(route) {
  const value = String(route || '').replace(/^\/+/, '').replace(/index\.html$/, '');
  return `/${value}${value && !value.endsWith('/') ? '/' : ''}`;
}

function prefixRoute(route, language) {
  const normalized = normalizeRoute(route);
  const prefix = LANGUAGES[language].prefix;
  if (!prefix) return normalized;
  if (normalized === `/${prefix}/` || normalized.startsWith(`/${prefix}/`)) return normalized;
  return `/${prefix}${normalized}`;
}

function routeFor(file, sourceRoot, language, data) {
  const relative = path.relative(sourceRoot, file).split(path.sep).join('/');
  if (relative.startsWith('_posts/') && !data.permalink) {
    throw new Error('Translated posts need an explicit permalink: ' + file);
  }
  const route = data.permalink || relative.replace(/(^|\/)index\.md$/i, '$1').replace(/\.md$/i, '/');
  return prefixRoute(route, language);
}

function buildTranslationMap(baseDir) {
  const translations = Object.create(null);
  Object.entries(LANGUAGES).forEach(([language, settings]) => {
    const sourceRoot = path.join(baseDir, settings.source);
    const used = new Set();
    markdownFiles(sourceRoot).forEach((file) => {
      const document = parseDocument(file);
      const key = document.data.translation_key;
      if (!key) return;
      const route = routeFor(file, sourceRoot, language, document.data);
      if (used.has(route)) throw new Error('Duplicate route: ' + route);
      used.add(route);
      translations[key] ||= {};
      translations[key][language] = route;
    });
  });
  return translations;
}

module.exports = { LANGUAGES, buildTranslationMap, prefixRoute, markdownFiles, parseDocument };
