// 悠久小说网; provenance: so-novel/bundle/rules/main.json.
import {
  searchBooks,
  urlSearch,
  loadDetail,
  loadChapters,
  loadContent,
  catalog as browse,
  filters as categories
} from './common.js';

export const site = {
  id: 'ujxsw',
  name: '悠久小说网',
  baseURL: 'http://www.ujxsw.org/',
  intervalMs: 500,
  searchIntervalMs: 0,
  searchDisabled: false,
  notes:
    '2026-11-27 原生有/无结果搜索、首页、真实分类两页、详情、1027 项目录与首/中/最新实际章通过；详情 /book/{id}/ 与目录 /read/{id}/ 保持分离。末尾“新书已肥”含源站占位内容，未当正文成功。不需要账号，App 界面未验证。',
  bookPattern: /^\/book\/(\d+)\/$/
};
const detailSelectors = {
  title: '#maininfo > div.coverecom.w_770.left > div.tabstit > a:nth-child(4)',
  author: '#bookinfo > div.bookright > div.d_title > h1 > em > a',
  summary: '#bookintro',
  category: '#count > span:nth-child(1)',
  updatedAt: '#bookinfo > div.bookright > div.new > span.new_p',
  latest: '#bookinfo > div.bookright > div.new > span.new_t > a',
  cover: '#bookimg > a > img'
};
function catalogURL(url, nori) {
  const match = nori.url.parse(url).path.match(site.bookPattern);
  return nori.url.resolve('/read/$1/'.replace('$1', match[1]), site.baseURL);
}

export async function search(input, nori) {
  return searchBooks(
    input,
    nori,
    site,
    {
      method: 'POST',
      url: 'http://www.ujxsw.org/searchbooks.php',
      form: { searchkey: input.query }
    },
    {
      rows: '#main > div.shuku_list > div.shulist > ul',
      title: 'li.three > a',
      author: 'li.four > a',
      category: 'li.two',
      status: 'li.six',
      updatedAt: 'li.five',
      latest: 'li.three > span > a'
    }
  );
}
export async function catalog(input, nori) {
  return browse(input, nori, site);
}
export async function filters(input, nori) {
  return categories(input, nori, site);
}
export async function detail(input, nori) {
  return loadDetail(input, nori, site, detailSelectors, catalogURL);
}
export async function chapters(input, nori) {
  return loadChapters(input, nori, site, {
    selector: '#readerlist > ul > li > a'
  });
}
export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#mlfy_main_text > div.read-content > p',
    title: '#mlfy_main_text > h3',
    remove: ['script', 'style'],
    filter: new RegExp(
      '【悠久小説網ωωω.ＵＪХＳw.ｎｅｔ】，免费小说无弹窗免费阅读！|佰度搜索 【悠久小說網 ＷＷＷ.ＵＪХＳw．ＮＥＴ】 全集TXT电子书免费下载！|《.*》悠久小说网全文字更新,牢记网址:www.ujxsw.org|1秒记住网：',
      'g'
    )
  });
}
