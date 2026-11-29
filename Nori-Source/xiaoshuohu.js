import {
  catalog as listCatalog,
  filters as listFilters,
  loadChapters,
  loadContent,
  loadDetail,
  urlSearch
} from './common.js';

export const site = {
  id: 'xiaoshuohu',
  name: '小说虎',
  baseURL: 'https://www.xiaoshuohu.com/',
  bookPattern: /^\/\d+\/(\d+)\/$/,
  intervalMs: 1000,
  hosts: ['www.xsh999.com', 'xsh999.com'],
  coverHosts: [],
  searchDisabled: true,
  requires: [],
  notes:
    '2026-11-27 完整 Chrome UA、中文 Accept-Language 下，www/裸域首页及已有别名 www.xsh999.com 均转 /WAF/VERIFY/CAPTCHA，HTTP 200 但为“身份验证”验证码页；浏览器同样显示 GOEDGE_WAF_CAPTCHA_CODE 表单，NoriSourceTool 真实 catalog 报 verification_required。该表单不是账号登录，已移除伪会话。真实搜索表单、分类链接、详情、目录和正文仍受阻，保留网址查书；作品ID为路径第二段数字，未更换身份或凭空恢复关键词搜索。'
};

export async function search(input, nori) {
  return urlSearch(input, nori, site);
}
export async function catalog(input, nori) {
  return listCatalog(input, nori, site);
}
export async function filters(input, nori) {
  return listFilters(input, nori, site);
}
export async function detail(input, nori) {
  return loadDetail(input, nori, site);
}
export async function chapters(input, nori) {
  return loadChapters(input, nori, site, { selector: '#list > dl > dd > a' });
}
export async function content(input, nori) {
  return loadContent(input, nori, site, {
    selector: '#content',
    title: '.bookname > h1',
    filter:
      /\(本章完\)|一秒记住[.。]?↘小说虎首\^发↘[.。]?手机用户输入地址：m\.xshbook\.com|支持[：:]?\s*(?:\^完\*本\*神\*站\*\^|↘完♂本♂神♂立占↙)(?:[.。]?把本站分享那些需要的小伙伴！找不到书请留言！|喜欢本站的朋友可以多多推荐给更多爱看书伙伴们！)|（记住本站网址，，方便下次或且百度输入“”，就能进入本站）|手机直接访问:m\.xshbook\s*\.com|记不住网址，可以百度搜索:【小说虎\s*】|↘完♂本♂神♂立占↙手机用户输入地址：m\.xshbook\.com|[首⾸]发免费看书搜：看书群kanshuqun\.com/g
  });
}
