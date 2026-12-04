# 随阅书源 · NoriReader Sources

Nori JSON 源合集、制作指南、SDK 参考、打包工具与配套示例。当前只维护一套 Nori 接口，发布包、合集、SDK 与工具版本统一为 `v26.0.1`（年.大版本.小版本），能力依赖不附加版本后缀。源负责请求和解析，随阅负责原生界面、阅读、账号保管与阅读记录。

本轮版本与依赖同步的验证范围见 [当前版本验证记录](Nori-Source/validation/2026-12-04-current-version.yaml)。

导入此版本需使用支持 `v26.0.1` 能力名称的随阅 App；书源更新不会自动更新 App 安装包。

## 制作源

从[完整制作指南](docs/nori-source-authoring.md)开始，依次接入搜索、分类、详情、章节目录、小说正文或漫画图片，再验证完整阅读流程。

- [AI Agent 制作指南与任务提示词](docs/nori-source-agent-guide.md)
- [SDK、Schema 与作者资料](docs/nori-source/README.md)
- [打包与静态检查](docs/nori-source/packager.md)
- [完整 HTML 小说站模板](docs/nori-source/examples/web-novel/source.yaml)
- [小说、漫画与 NSFW 分组合集](docs/source-collections/README.md)

作者可以使用 YAML 配置和 ES 模块编写，发布时把模块嵌入一个 `.nori.json` 文件。示例中的网络接口是虚构地址，需要替换为实际站点的请求与解析规则。

## 导入源

在随阅的管理书源中添加下面的地址，或下载 [Nori 书源合集](nori-sources.nori.json) 后从文件导入：

```text
https://raw.githubusercontent.com/qyuja/NoriReader-Sources/main/nori-sources.nori.json
```

主合集版本为 `v26.0.1`，包含 **64 个书源成员、64 个站点**。小说组有 52 个成员，漫画组 7 个成员，NSFW 组 5 个成员。NSFW 组同时用于成人小说和成人漫画，目前主合集中该组的成员都是漫画。

原有 ziyong123 的 64 个成员保持原 ID、站点、账号声明及分组。当前包统一移除 52 个小说源内旧客户端的域名白名单；未列入 `allowedHosts` 的图片和请求使用默认端点，已知主机仍可匹配定制头。此前五站的图片端点保留为默认配置；作者文件、验证范围及更新方法见 [封面与开放网络修复记录](Nori-Source/cover-fixes/README.md)。[So Novel 小说站作者项目](Nori-Source/README.md) 单独发布，完整 23 站安装文件为 [随阅小说合集](dist/随阅.nori.json)。此前追加的 21 站已从主合集中移出；香书小说、东滩小说继续保留主合集原有成员。

原有成员此前完成了搜索、详情、章节目录和正文样本检查，漫画还检查了样本章节前最多三张图片的下载和 ImageIO 像素解码。此前分离时检查主合集结构、全部成员的静态规则与原生导入数量，未重新实读各站；范围见 [分离验证记录](Nori-Source/validation/2026-11-29-collection-separation.yaml)。封面修复时的验证范围见上方修复记录。独立小说合集的阅读与登录验证见其作者项目。

另有 [NSFW 适配草稿](drafts/nsfw.nori.json)，包含 11 条小说和 7 条漫画定义，含尚未通过完整阅读验证的源。草稿仅用于普通追加测试；不要用它“从文件更新”完整合集，否则会按子集替换。

GitHub 的 `/blob/main/…` 是网页地址；作者 YAML、分开的 JS 模块和检查报告都不是导入文件。

已有源需要在管理书源中主动刷新或更新。相同 ID 合集普通添加时追加新成员，已有成员保留；需要替换成员或修改已有成员的分组时，对原合集执行“从文件更新”或“从 URL 更新”。

已导入包含 So Novel 成员的主合集的用户，需要对原合集执行“从文件更新”或“从 URL 更新”才能应用本次移除。需要使用 So Novel 多站包时，单独导入上面的随阅小说合集。

首次制作源也可以先导入[离线示例](docs/nori-source/examples/offline.nori.json)，确认搜索、详情、目录和正文流程后再接入真实站点。

## 工具

需要 Python 3.10+ 和已安装的 `uv`。在仓库根目录执行：

```sh
uv run --with-requirements scripts/source_protocol/requirements.txt \
  scripts/pack_source.py init work/my-source --id org.example.reader --name 我的书源
uv run --with-requirements scripts/source_protocol/requirements.txt \
  scripts/pack_source.py pack work/my-source -o dist/my-source.nori.json
uv run --with-requirements scripts/source_protocol/requirements.txt \
  scripts/pack_source.py validate dist/my-source.nori.json
uv run --with-requirements scripts/source_protocol/requirements.txt \
  scripts/check_sources.py
```

也可以在 Python 虚拟环境中安装 requirements 文件，再使用该环境的 Python 执行上述脚本。仓库检查覆盖文档链接、示例结构和作者项目与发布包的一致性；真实网站、账号、漫画图片下载解码与设备试读需分别记录结果。

更新独立小说作者项目后，重新打包并检查：

```sh
uv run --with-requirements scripts/source_protocol/requirements.txt \
  scripts/pack_source.py pack Nori-Source -o dist/随阅.nori.json --force
uv run --with-requirements scripts/source_protocol/requirements.txt \
  scripts/pack_source.py validate dist/随阅.nori.json
uv run --with-requirements scripts/source_protocol/requirements.txt scripts/check_sources.py
```

主合集与独立包分别校验，独立包更新不会自动加入主合集。本机打包报告和原始网页证据不提交。
