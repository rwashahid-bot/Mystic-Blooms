// Yoast-style checks. Each returns { score: 'good' | 'ok' | 'bad', text }.
const words = (s) => s.toLowerCase().match(/[\p{L}\p{N}']+/gu) || [];
const has = (text, phrase) => ` ${words(text).join(' ')} `.includes(` ${phrase} `);
const range = (n, [okMin, goodMin, goodMax, okMax]) => (n >= goodMin && n <= goodMax ? 'good' : n >= okMin && n <= okMax ? 'ok' : 'bad');

export const analyzeSeo = ({ keyphrase = '', title = '', description = '', slug, content, minWords = 60, images }) => {
  const out = [];
  const add = (score, text) => out.push({ score, text });
  const phrase = words(keyphrase).join(' ');

  if (!phrase) add('bad', 'Set a focus keyphrase: the words a customer would type into Google.');
  else {
    if (!has(title, phrase)) add('bad', 'The keyphrase is not in the SEO title.');
    else add(words(title).join(' ').startsWith(phrase) ? 'good' : 'ok', words(title).join(' ').startsWith(phrase) ? 'The SEO title starts with the keyphrase.' : 'The keyphrase is in the SEO title. Moving it to the start is even better.');
    add(has(description, phrase) ? 'good' : 'bad', has(description, phrase) ? 'The keyphrase is in the meta description.' : 'The keyphrase is not in the meta description.');
    if (slug !== undefined) {
      const inSlug = has(slug.replace(/-/g, ' '), phrase);
      add(inSlug ? 'good' : 'ok', inSlug ? 'The keyphrase is in the web address.' : 'The keyphrase is not in the web address.');
    }
    if (content !== undefined) {
      const text = words(content);
      const count = ` ${text.join(' ')} `.split(` ${phrase} `).length - 1;
      const density = text.length ? (count * phrase.split(' ').length * 100) / text.length : 0;
      if (!count) add('bad', 'The keyphrase does not appear in the text.');
      else if (density > 8 && count > 2) add('bad', `The keyphrase is used too often (${count} times). Write more naturally.`);
      else add('good', `The keyphrase appears ${count} time${count > 1 ? 's' : ''} in the text.`);
    }
  }

  const t = title.length;
  add(range(t, [20, 35, 60, 70]), !t ? 'Add an SEO title.' : t > 60 ? `The title is ${t} characters. Google may cut it off after about 60.` : t < 35 ? `The title is short (${t} characters). There is room for more detail.` : `Good title length (${t} characters).`);
  const d = description.length;
  add(range(d, [70, 120, 158, 170]), !d ? 'Add a meta description. Without one Google picks its own text.' : d > 158 ? `The description is ${d} characters. Google may cut it off after about 158.` : d < 120 ? `The description is short (${d} characters). Aim for 120 to 158.` : `Good description length (${d} characters).`);

  if (content !== undefined) {
    const n = words(content).length;
    add(n >= minWords ? 'good' : n >= minWords / 2 ? 'ok' : 'bad', `The text has ${n} words${n < minWords ? `. Aim for at least ${minWords}` : ''}.`);
    const sentences = content.split(/[.!?۔\n]+/).filter((s) => s.trim());
    const long = sentences.filter((s) => words(s).length > 20).length;
    if (sentences.length) add(long / sentences.length <= 0.25 ? 'good' : 'ok', long / sentences.length <= 0.25 ? 'Sentences are easy to read.' : 'Many sentences are longer than 20 words. Shorter ones read better.');
  }
  if (images) {
    const missing = images.filter((i) => !i.alt?.trim()).length;
    if (!images.length) add('bad', 'Add at least one photo.');
    else add(missing ? 'ok' : 'good', missing ? `${missing} photo${missing > 1 ? 's have' : ' has'} no alt text.` : 'All photos have alt text.');
  }

  const points = out.reduce((s, c) => s + { good: 2, ok: 1, bad: 0 }[c.score], 0) / (out.length * 2);
  return { checks: out, overall: !phrase || points < 0.45 ? 'bad' : points < 0.75 ? 'ok' : 'good' };
};
