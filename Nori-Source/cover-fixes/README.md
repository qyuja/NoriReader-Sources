# 小说封面与开放网络修复

修复日期：2026-11-30。当前主合集与下列五个独立源均为 `v26.0.1`。保留源 ID、站点 ID、分组与书籍身份规则。

## 当前开放策略

App 的 Nori 网络层已允许访问未声明域名。`allowedHosts` 可以省略，只用于优先匹配端点默认头和元数据；源内客户端也必须遵守这一策略。

当前版本统一替换主合集 52 个小说源、草稿中 13 个源的旧 `endpointFor`：先匹配 `allowedHosts`，再匹配 baseURL 主机，最后使用 api 或首个端点。未匹配域名不会报 `access_denied`，也不会因此省略封面。网络修复时，其他 12 个主合集成员和 5 个草稿成员保持原对象，全部 ID、顺序与分组不变。

公开作者 Schema 已与 App 对齐，允许省略或留空 `allowedHosts`；静态工具不再按该字段拒绝外域 URL。合法 URL、HTTP / TLS 能力与命名会话规则仍保留。五站图片端点继续用于匹配实际需要的 Referer / User-Agent，不是访问前置条件。

## 原因与修改

这些站把网页和封面放在不同主机。旧包只声明网页端点，`client.js` 的 `endpointFor` 会拒绝未声明的图片地址；`source.js` 把封面视为可选项，在收到 `access_denied` 后省略 `book.cover`。因此文字列表正常，界面却只能显示书名占位。

初次封面修复 只为图片增加独立 `images` 端点，暂时恢复了五站封面。后续网络策略修复 进一步移除客户端的通用域名限制；没有改写正文解析或凭据逻辑，`source.js` 与原包相同，原有 HTTP / TLS 能力声明保持不变。

| 站点 | 新增图片主机 | 作者文件 | 独立导入包 |
| --- | --- | --- | --- |
| 唐人小说网 | `img.trxsw.com` | [source.yaml](tangren/source.yaml) | [tangren.nori.json](../../../dist/tangren.nori.json) |
| 小说阅读网（`readnovel.com`） | `bookcover.yuewen.com` | [source.yaml](readnovel/source.yaml) | [readnovel.nori.json](../../../dist/readnovel.nori.json) |
| 阅友小说 | `cdn.p.yueyouxs.com`、`p.yueyouxs.com` | [source.yaml](yueyou/source.yaml) | [yueyou.nori.json](../../../dist/yueyou.nori.json) |
| 神马小说 | `cdn.p.yueyouxs.com`、`p.yueyouxs.com` | [source.yaml](shenma/source.yaml) | [shenma.nori.json](../../../dist/shenma.nori.json) |
| 免费言情小说网 | `www.k798.org` | [source.yaml](k798/source.yaml) | [k798.nori.json](../../../dist/k798.nori.json) |

## 初次封面验证

使用当前 Nori 原生执行器对比修复前后返回值，并通过 App 共用的 `ReadingGateway.sourceAssetData` 下载真实封面，使用 ImageIO 解码及 CGContext 像素绘制。结果不等同于 App 界面或实体设备验收。

| 站点 | 列表 / 详情返回值 | 真实封面下载与解码 |
| --- | --- | --- |
| 唐人小说网 | 同类目录修复前 50 本 / 0 张封面，修复后 50 本 / 50 张；搜索和详情也返回封面 | 目录前三本 3 张通过，包括《65岁老农误闯国运副本》 |
| 小说阅读网 | 目录从 20 本 / 0 张恢复为 20 本 / 20 张；搜索 3 本 / 3 张，详情通过 | 目录前三本 3 张通过，包括《霸道总裁的最强女友》 |
| 阅友小说 | 目录从 6 本 / 0 张恢复为 6 本 / 6 张；搜索 5 本 / 5 张，详情通过 | 目录前三本 3 张通过，包括《豪门战神》 |
| 神马小说 | 目录从 5 本 / 0 张恢复为 5 本 / 5 张；搜索 5 本 / 5 张，详情通过 | 目录前三本 3 张通过，包括《逍遥小医仙》 |
| 免费言情小说网 | 《混沌天帝诀》详情从无封面恢复为返回封面；搜索仍使用原有文字列表规则 | 详情样本 2 张通过，含从真实搜索结果进入的样本；后者首次请求超时，未改源再次请求后通过 |

合计 14 张真实封面最终下载、解码与绘制通过；网络超时不能由端点修复消除。唐人小说网另完成搜索 → 详情 → 674 条目录项 → 首章请求，首章返回 78 个文字块、2149 字；本次未验收整本正文完整性。

当批五个作者项目打包通过，诊断均为 0 错误 / 0 警告；64 个成员逐包静态校验及完整合集原生导入通过。作者项目、独立包与合集内嵌对象一致，成员顺序 / 分组不变，当时其余 59 个成员与修复前逐对象相同。仓库 `check_sources.py` 与 `git diff --check` 通过。

还抽查了小说组 52 个入口页，用于寻找相同的图片域名遗漏，不把这次抽查当作 52 站完整阅读验收。新笔趣阁、武侠小说的入口请求本轮超时，歌笔趣吧返回验证页；这些站未按“域名遗漏”批量修改。免费言情小说网的搜索响应没有接入封面字段，首页目录规则也未命中本轮页面，不能把详情修复写成列表已完整支持。

原始响应、前后结果、打包报告和图片解码数据保存在忽略目录 `artifacts/cover-fix-20261130/`。未操作账号、真实设备、iCloud 或公开发布。

## 开放策略回归

- `Tests/test_network_policy.py` 在修复前复现三个 Schema / URL 子场景失败，以及所有 65 个分发客户端拒绝未列出主机。修复后 3 项测试通过，覆盖省略 / 留空 / 指定 allowedHosts、合法外域、默认端点、已知端点匹配，以及非法 URL / 无声明 HTTP 仍被拒绝。
- 另用唐人原有端点声明构造验证包，仅更新客户端，不添加 `img.trxsw.com` 或 images 端点；原生目录仍返回 50 本 / 50 张封面，资源使用 api 默认端点，前三张通过共用下载接口、ImageIO 解码与像素绘制。该场景用于证明不依赖逐站补域名。
- App 现有 3 项 Core 定向测试通过：未声明域名的请求 / 图片 / 续页 / 重定向、HTTP 能力与非法地址、生成图片保留命名会话。App 作者工具 4 项通过，转换器 31 项中 30 项通过、1 项外部夹具未配置跳过。
- 主合集 64 个、草稿 18 个成员逐包静态校验及原生导入通过；五个作者项目与独立包 / 合集内对象一致。当前 Schema 与 App 共享定义一致，仅文档标题不同；两仓库空白检查及公开仓库文档链接检查通过。
- 新记录位于 `artifacts/open-network-20261130/`；不把这一轮行为与静态检查写成全部站点实网或实体设备验收。

## 维护与更新

每个子目录保留 `source.yaml` 与三个 ES 模块。以唐人小说网为例，在仓库根目录重新打包：

```sh
uv run --with-requirements scripts/source_protocol/requirements.txt \
  scripts/pack_source.py pack Nori-Source/cover-fixes/tangren \
  -o dist/tangren.nori.json --force
```

将重新打包的源按既有 ID 替换主合集中的对应成员，保留成员 `group`，再核对 64 个成员及无关对象。修改端点默认配置时同时更新 YAML 和 `programs.js` 的 `endpoints`，保持元数据与客户端匹配一致；不要恢复按主机拒绝访问的旧 `endpointFor`。

已经安装主合集时，对原安装执行“从文件更新”或刷新已发布的完整合集；本地修复未发布时使用仓库内的完整 `nori-sources.nori.json`。普通添加同 ID 合集会保留已安装的重复成员，不能代替升级。独立包供单独安装与验证，不应拿它替换完整合集。
