// Small adapters for the observed onclick, hidden-TOC and paragraph encodings.
// Keep the surrounding document: its real select/options carry TOC pagination.
import { required, fetchHTML, bookList, parseHTML, bookID } from './common.js';

const catalogSelectors = {
  rows: '.item, .tp-box > .top, .tp-box > ul > li, ul.txt-list > li',
  title: 'dt > a, span.s2 > a, li > a',
  author: 'dt > span, span.s4:not(:has(a)), span.s5 > a',
  summary: 'dd',
  cover: '.image img',
  category: 'span.s1',
  latest: 'span.s3 > a',
  updatedAt: 'span.s5:not(:has(a))',
  // Page 1 repeats its URL for 首页 and 1; follow the offered next button.
  next: '.sort_page_num a:contains(下一页), .pagelink a, #pagelink a'
};

// Desktop home/category pages use different columns from the search result.
export async function catalogBooks(input, nori, site) {
  const url =
    typeof input.cursor === 'string'
      ? input.cursor
      : (input.filters && input.filters.category) ||
        nori.url.resolve(site.catalogURL || site.baseURL, site.baseURL);
  const response = await fetchHTML({ url }, nori, site);
  const page = bookList(response, nori, site, catalogSelectors);
  const books = new Map(page.items.map((book) => [book.id, book]));
  // Ranking rows put the author after the link as plain text: <a>title</a>/author.
  parseHTML(response, nori, (root) => {
    for (const row of nori.dom.selectAll(root, '.tp-box > ul > li')) {
      const anchor = nori.dom.select(row, 'a[href]');
      if (!anchor) continue;
      const address = nori.url.resolve(
        nori.dom.attr(anchor, 'href'),
        response.url
      );
      const book = books.get(bookID(address, nori, site));
      const author = nori.dom
        .ownText(row)
        .replace(/^\s*[/／]\s*/, '')
        .trim();
      if (book && author) book.authors = [author];
    }
  });
  return page;
}

export const searchSelectors = {
  rows: 'ul.txt-list > li',
  title: 'span.s2 > a',
  author: 'span.s3 > a',
  category: 'span.s1',
  latest: 'span.s4 > a',
  updatedAt: 'span.s5',
  next: '.sort_page_num a, .pagelink a, #pagelink a, .pagination a, .pages a, .page a'
};

export const readingNotice =
  /请勿开启浏览器阅读模式，否则将导致章节内容缺失及无法阅读下一章。|[（(]本章完[）)]/g;

function htmlAttribute(tag, name) {
  const match = tag.match(
    new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i')
  );
  return match ? (match[1] ?? match[2]) : '';
}

function hiddenRules(html) {
  const rules = [];
  for (const style of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
    for (const rule of style[1].matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (
        !/(?:^|;)\s*display\s*:\s*none\s*(?:!important\s*)?(?:;|$)/i.test(
          rule[2]
        )
      )
        continue;
      for (const selector of rule[1].split(',')) {
        const match = selector
          .trim()
          .match(
            /^(?:(ul(?:[.#][\w-]+)*|(?:[.#][\w-]+)+)\s*>\s*)?li:nth-(last-)?child\(\s*(\d+)\s*\)$/i
          );
        if (match)
          rules.push({
            parent: match[1] || '',
            fromEnd: !!match[2],
            position: Number(match[3])
          });
      }
    }
  }
  return rules;
}

function matchesList(selector, openingTag) {
  const classes = htmlAttribute(openingTag, 'class').split(/\s+/);
  const id = htmlAttribute(openingTag, 'id');
  return [...selector.matchAll(/([.#])([\w-]+)/g)].every((match) =>
    match[1] === '.' ? classes.includes(match[2]) : id === match[2]
  );
}

export function tocHTML(html, response, nori, listClass, chapterBase) {
  const rules = hiddenRules(html);
  const transformed = html.replace(
    /(<ul\b[^>]*>)([\s\S]*?)(<\/ul\s*>)/gi,
    (whole, opening, body, closing) => {
      if (!htmlAttribute(opening, 'class').split(/\s+/).includes(listClass))
        return whole;
      const applicable = rules.filter((rule) =>
        matchesList(rule.parent, opening)
      );
      const count = [...body.matchAll(/<li\b[^>]*>[\s\S]*?<\/li\s*>/gi)].length;
      let index = 0;
      const visible = body.replace(/<li\b[^>]*>[\s\S]*?<\/li\s*>/gi, (item) => {
        index++;
        if (
          applicable.some(
            (rule) =>
              rule.position === (rule.fromEnd ? count - index + 1 : index)
          )
        )
          return '';
        const openingLI = item.slice(0, item.indexOf('>') + 1);
        if (
          /(?:^|;)\s*display\s*:\s*none\b/i.test(
            htmlAttribute(openingLI, 'style')
          )
        )
          return '';
        return item.replace(/<a\b[^>]*>/gi, (anchor) => {
          const click = htmlAttribute(anchor, 'onclick').match(
            /^\s*read_tz\(\s*['"]?(\d+)['"]?\s*\)\s*;?\s*$/
          );
          if (!click) return anchor;
          const href = htmlAttribute(anchor, 'href');
          if (href && !/^(?:#|javascript:)/i.test(href)) return anchor;
          const base = required(chapterBase, nori, '/chapters/onclick/baseURL');
          const url = nori.url.resolve(click[1] + '.html', base);
          const withoutHref = anchor.replace(
            /\s+href\s*=\s*(?:"[^"]*"|'[^']*')/i,
            ''
          );
          return (
            withoutHref.slice(0, -1) +
            ' href="' +
            url.replace(/&/g, '&amp;').replace(/"/g, '&quot;') +
            '">'
          );
        });
      });
      return opening + visible + closing;
    }
  );
  // These pages repeat the same select above and below the list. Only one set
  // may feed the continuation helper, or the final page loops to the first.
  return transformed.replace(
    /<select\b/i,
    '<select data-nori-toc-pages="true"'
  );
}

export function decodedBody(root, selector, nori) {
  const node = nori.dom.select(root, selector);
  if (!node) nori.fail('value_invalid', '源站没有找到本章正文。', '/content');
  return nori.dom
    .html(node)
    .replace(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi, (tag, script) => {
      const segments = [
        ...script.matchAll(
          /document\.writeln\s*\(\s*qsbs\.bb\s*\(\s*(['"])([A-Za-z0-9+/=\s]+)\1\s*\)\s*\)\s*;?/g
        )
      ];
      const calls =
        script.match(/document\.writeln\s*\(\s*qsbs\.bb\s*\(/g) || [];
      if (calls.length !== segments.length) {
        nori.fail(
          'unsupported_feature',
          '源站正文编码已变化，未返回缺少段落的正文。',
          '/content/encoding'
        );
      }
      if (!segments.length) {
        return tag;
      }
      // Each call has independent padding. Concatenating the Base64 first loses paragraphs.
      return segments
        .map((match) => nori.codec.base64Decode(match[2].replace(/\s+/g, '')))
        .join('\n');
    });
}

export function sameChapter(firstURL, candidateURL, nori) {
  const first = nori.url.parse(firstURL);
  const candidate = nori.url.parse(candidateURL, firstURL);
  const stem = (path) =>
    path.replace(/(\/(?:read_)?\d+)(?:_\d+)?\.html$/i, '$1.html');
  return (
    first.host.replace(/^www\./, '') === candidate.host.replace(/^www\./, '') &&
    stem(first.path) === stem(candidate.path)
  );
}

function stringLiteral(expression) {
  const match = expression.match(
    /^\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')\s*(?=,|$)/
  );
  if (!match) return null;
  return (match[1] ?? match[2]).replace(
    /\\(?:x([\da-f]{2})|u([\da-f]{4})|([\\/'"]))/gi,
    (_, hex, unicode, literal) =>
      literal || String.fromCharCode(parseInt(hex || unicode, 16))
  );
}

function assignedURL(name, scripts) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const assignment = new RegExp(
    '(?:^|[;,{\\s])(?:var\\s+|let\\s+|const\\s+)?' +
      escaped +
      '\\s*=\\s*([^;\\n]+)',
    'm'
  );
  for (const script of scripts) {
    const match = script.match(assignment);
    if (match) return stringLiteral(match[1]);
  }
  return null;
}

export function contentNext(root, response, nori, selector, nextVariable) {
  const scripts = nori.dom
    .selectAll(root, 'script:not([src])')
    .map((node) => nori.dom.html(node));
  const targets = [];
  for (const script of scripts) {
    // Read only the right-arrow assignment; never execute page JavaScript.
    const keyboard = script.match(
      /\bkey\s*={2,3}\s*39\s*\)\s*\{?\s*(?:window\.)?location(?:\.href)?\s*=\s*([^;\n}]+)/
    );
    if (keyboard) {
      const name = keyboard[1].trim().match(/^([A-Za-z_$][\w$]*)\s*$/);
      const value = name
        ? assignedURL(name[1], scripts)
        : stringLiteral(keyboard[1]);
      if (value === null)
        nori.fail(
          'value_invalid',
          '无法解析本章键盘续页地址。',
          '/content/pagination'
        );
      targets.push({ value, explicit: false });
    }
  }
  for (const node of nori.dom.selectAll(root, selector)) {
    const title = nori.dom.text(node).trim();
    if (
      !/下一[章页頁]|下[页頁]|继续/.test(title) &&
      !/\bkafekhf\b/.test(nori.dom.attr(node, 'class') || '')
    )
      continue;
    const value = nori.dom.attr(node, 'href') || '';
    const explicit = /下一[页頁]|下[页頁]|继续/.test(title);
    if (!value || /^(?:#|javascript:)/i.test(value)) {
      if (explicit)
        nori.fail(
          'value_invalid',
          '源站声明还有续页，但没有可读取的地址。',
          '/content/pagination'
        );
      continue;
    }
    targets.push({ value, explicit });
  }
  if (nextVariable) {
    const value = assignedURL(nextVariable, scripts);
    if (value !== null) targets.push({ value, explicit: false });
    else if (
      scripts.some((script) =>
        new RegExp('\\b' + nextVariable + '\\s*=').test(script)
      )
    ) {
      nori.fail(
        'value_invalid',
        '无法解析源站正文续页变量。',
        '/content/pagination'
      );
    }
  }
  const resolved = targets
    .filter((target) => target.value && target.value !== 'END')
    .map((target) => ({
      url: nori.url.resolve(target.value, response.url),
      explicit: target.explicit
    }));
  for (const target of resolved) {
    if (target.explicit && !sameChapter(response.url, target.url, nori)) {
      nori.fail(
        'value_invalid',
        '源站续页地址不属于本章，未返回半章。',
        '/content/pagination'
      );
    }
  }
  const continuation = resolved.find((target) =>
    sameChapter(response.url, target.url, nori)
  );
  return continuation ? continuation.url : null;
}
