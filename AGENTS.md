# 随阅书源

本仓库维护 Nori JSON 源、制作文档、作者工具与配套示例。

- 文档入口为 `docs/nori-source-authoring.md`，SDK、Schema、模板和能力清单位于 `docs/nori-source/`。文档名称与路径使用 Nori JSON 源，不按协议代次命名。
- Nori JSON 源只维护当前一套接口，说明与能力依赖不附加代际后缀。发布包、合集、SDK 和工具的当前版本为 `26.0.1`，展示为 `v26.0.1`，后续按“年.大版本.小版本”递增；`schemaVersion` 是文件结构号，按 Schema 填写。
- Agent 制作、批量适配或修复源时，先读取 `docs/nori-source-agent-guide.md`，按其中的调查、实现、分层验证和交付流程执行。
- 发布入口是自包含 `.nori.json`；YAML 和 ES 模块是作者输入，示例修改后同步重新打包。保留格式字段、能力标识、源 ID 和站点 ID 的实际契约。
- `nori-sources.nori.json` 是稳定的已验证合集入口，草稿放在 `drafts/` 并在 README 说明验证状态。发布前校验合集结构、逐个子源及实际导入数量；保持源与已验收产物一致，避免上传本机路径或日志。
- 合集分组使用根 `groups` 与成员 `group`，可分为小说、漫画和 NSFW；分组元数据不改动子源程序与账号身份。
- `allowedHosts` 可省略，仅作为端点默认配置的匹配信息，不是访问白名单。未列出的 HTTP(S) 请求与资源仍应允许访问；源内客户端也不能因域名未列出而拒绝或省略封面。HTTP / TLS 能力及命名会话规则分别保留。
- 源不包含账号、Cookie、密码、测试登录信息、App 私有实现或本机文件。网络示例使用虚构地址，不宣称真实站点可读。
- 修改后安装 `scripts/source_protocol/requirements.txt`，运行 `python scripts/check_sources.py`、离线项目 init/pack/validate 和 `git diff --check`。
- 文档链接、静态打包、App 导入、真实网站、账号与设备验证分别报告；静态检查不代表阅读流程或远端服务可用。
- 保持改动聚焦，不恢复旧 JS 分发入口或无关兼容文档。
