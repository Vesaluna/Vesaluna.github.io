'use strict';

const { Parser } = require('htmlparser2');

function plainText(html) {
  let text = '';
  let hidden = 0;
  const skip = new Set(['script', 'style', 'template']);
  const parser = new Parser({
    onopentag(name) {
      if (skip.has(name)) hidden++;
      if (name === 'br') text += ' ';
    },
    onclosetag(name) {
      if (skip.has(name)) hidden--;
      if (/^(p|div|li|h[1-6]|pre|td|blockquote)$/.test(name)) text += ' ';
    },
    ontext(value) {
      if (!hidden) text += value;
    }
  });
  parser.end(html);
  return text.replace(/\s+/gu, ' ').trim();
}

hexo.extend.generator.register('local-search', function (locals) {
  const entries = locals.posts.sort('-date').toArray()
    .filter(post => post.search !== false)
    .map(post => ({
      title: post.title,
      url: new URL(post.permalink).pathname,
      content: plainText(post.content)
    }));
  return { path: 'search.json', data: JSON.stringify(entries) };
});
