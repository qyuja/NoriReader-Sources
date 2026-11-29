# 随阅小说合集作者项目

安装文件为 [`../dist/随阅.nori.json`](../dist/随阅.nori.json)，版本 `1.0.12`，共 23 个站点。`source.yaml` 是唯一的合集打包入口。

此小说合集作为独立入口发布，完整保留 23 站。根目录的 [主合集](../nori-sources.nori.json) 从 `1.2.1` 起已移除此多站成员，恢复原有 64 个成员。独立包的源 ID、站点、程序和账号接口保持不变。详见 [分离验证](validation/2026-11-29-collection-separation.yaml)；此前 `1.2.0` 的合并过程见 [历史合并记录](validation/2026-11-29-collection-merge.yaml)。

合集基于用户在 JSON 中筛选后的 19 个站点，依次追加番茄小说、七猫小说、微信读书和追书神器。站点总数和顺序保持 23 站；本轮仅更新微信读书的登录地址，使其直接显示官方授权二维码。其余 22 站配置、全部 35 个模块、站点身份和账号会话标识保持不变。此前番茄目录与分组、微信读书桌面模式和追书神器可选账号接入继续保留。番茄分组的历史验证见 [`validation/2026-11-28-fanqie-group.yaml`](validation/2026-11-28-fanqie-group.yaml)。先前已移除的 12 个无引用模块不会恢复；包内模块均为实际依赖。目录中其他分站 YAML/JS 保留为独立作者文件，不会自动加入合集，重新打包也不会恢复已删除站点。

微信读书现在直接打开官方微信授权二维码，使用官网公开的 AppID、授权范围和返回官网书架的回调地址，并以 `fast_login=0` 固定使用扫码。旧书架地址只显示搜索页；仅加 `#login` 虽能打开弹窗，却可能被官网固定开启的快捷登录头像卡片代替二维码。此前探针额外点击过网页登录按钮，未覆盖“从书源入口直接出现二维码”，本轮按实际账号入口重新验收并修正这一遗漏。

最终 `1.0.12` 包已在 iPhone 16 Pro / iOS 18.2 通过 App 的微信读书账号行连续打开两次，二维码均完整可见，期间没有激活网页按钮；额外验证系统默认手机浏览模式也能显示。此次只更新书源地址，无需为本次修复重新编译 App；在管理书源中使用“从文件更新”。真实扫码、账号保存和会员正文仍未验收。详见 [`validation/2026-11-29-weread-qr-entry.yaml`](validation/2026-11-29-weread-qr-entry.yaml)。此前 App 桌面模式修复继续保留，历史范围见 [`validation/2026-11-28-weread-desktop-login.yaml`](validation/2026-11-28-weread-desktop-login.yaml) 和 [`validation/2026-11-28-login-reading-fix.yaml`](validation/2026-11-28-login-reading-fix.yaml)。

用户截图中的《穿成强取豪夺哑巴男主的作精女友》已复现并修复：接口返回完整的 133 条 `item_data_list`，但辅助索引 `catalog_data` 为 `null`，旧代码误判目录不完整，导致详情和阅读入口加载失败。现在以章节列表和作品总章数校验完整性；辅助索引存在时仍核对其长度、编号及标题，重复章节继续拒绝。修复后 133 章的编号、标题及顺序与官网逐条一致，首章/中间章/末章、匿名与合成已登录状态、同设备重开及 ReadingGateway 链路均通过。见 [`validation/2026-11-28-fanqie-directory-fix.yaml`](validation/2026-11-28-fanqie-directory-fix.yaml)；此前只覆盖其他作品、尚未复现的排查记录保留在 [`validation/2026-11-28-fanqie-load-diagnosis.yaml`](validation/2026-11-28-fanqie-load-diagnosis.yaml)。

| 新站 | 已验证范围 | 限制 |
| --- | --- | --- |
| 番茄小说 | 搜索、详情、目录及免费网文正文使用官方 App 接口；此前《惊鸿》4446 章目录及多章正文通过，本轮新增截图作品 133 章目录、首/中/末章及重开验证。书库、分类及翻页仍用官网公开接口。 | 匿名 App 阅读不需要网页 SVIP；每章读取前检查官方 `need_pay`，付费或试读响应仍拒绝。新生成的匿名安装编号在本地复用，正文密钥仅存活于单次操作。搜索可能返回关联推荐，接口决定排序。真实账号、付费正文、App 界面和设备未实测。 |
| 七猫小说 | 有结果与无结果搜索、列表翻页、筛选、详情、完整目录和公开正文 | 官网 VIP 章节保持锁定，返回 `access_denied`；普通网页登录不能解锁。 |
| 微信读书 | 有结果与无结果搜索、列表翻页、真实分类与榜单、详情、目录和公开正文；已加入可选微信扫码登录 | 真实扫码、已购和会员正文未实测。账号分支按官网已购、按章购买和会员适用范围判断，登录本身不解锁；未授权的部分试读仍拒绝。当前正文支持 EPUB 和 TXT。 |
| 追书神器 | 搜索与列表翻页、男生/女生/出版物分类、详情和公开正文；原生运行时收齐短书 59 章及电脑阅读页中长书 7103 章。已加入可选手机号验证码登录，原生 WebKit 中输入框可见并可聚焦。 | 需更新配套 App；真实短信登录及账号保存尚未实测。电脑页可能落后于手机接口：实测手机接口有 7106 章，另有少量章节 ID、免费标记不同。正文继续核对手机端当前章 ID 与权限，付费或不匹配时拒绝；未接入已购正文解密。 |

追书神器的目录现在读取电脑阅读页的隐藏 `J_chapterList`，每次使用真实 HTTP Range 获取 512 KiB，并逐章解析，不把整个 HTML 放进 JS 内存。每个目录页最多请求三段，收齐数组和 HTML 属性的闭合标记后才结束；保留网页给出的章节 ID，不按序号生成新 ID。长书 HTML 约 8.46 MiB，单次请求仍低于 4 MiB，无需修改宿主。较小的书详情页只有章节链接，没有完整章节身份，因此使用阅读页中的结构化目录。完整验证和电脑、手机端差异见 [`validation/2026-11-28-zhuishu-doc.yaml`](validation/2026-11-28-zhuishu-doc.yaml)。

微信读书、番茄和追书神器现有可选官网账号入口，七猫尚未添加。追书神器直接使用官网手机号验证码表单，由原生层从官网 Cookie 提取凭据并发送到账号接口，书源脚本不读取令牌；仅当服务端确认账号身份时才标记已登录，存在 Cookie 本身不代表登录有效。已登录状态用于电脑站请求，公开手机正文通道继续独立检查章节权限。配套 App 必须支持新增的 `auth-cookie-v1` 能力，书源需在 App 内使用“从文件更新”。本轮的账号检查模拟、原生网页登录页面及匿名阅读验证见 [`validation/2026-11-28-zhuishu-login.yaml`](validation/2026-11-28-zhuishu-login.yaml)。

番茄 App 免费网文通道不使用官网 Cookie，不把网页登录当作 App 购买权限。登录检查、匿名阅读和隔离权限模拟分别记录；真实账号登录、App 内账号保存、实体设备和付费正文尚未执行，不能据此宣称所有作品及付费章节可读。

番茄 App 通道的实现、权限检查和字数核对见 [`validation/2026-11-28-fanqie-app.yaml`](validation/2026-11-28-fanqie-app.yaml)。请求直接访问官方服务，签名和正文解密在本机完成；采用的 MIT 协议实现已在 JS 模块中保留完整许可。书库筛选继续使用官网公开接口。

之前的搜索修复与网页签名调查见 [`validation/2026-11-28-fanqie-search.yaml`](validation/2026-11-28-fanqie-search.yaml)。网页 `a_bogus` 生成算法尚未移植，当前搜索和 App 阅读通道不依赖它，也不依赖外部代签服务。可选官网登录更新见 [`validation/2026-11-28-login.yaml`](validation/2026-11-28-login.yaml)。旧 JSON 目录接口的单次限制及其忽略 Range/分页参数的历史实测见 [`validation/2026-11-28-zhuishu-directory-limit.yaml`](validation/2026-11-28-zhuishu-directory-limit.yaml)；新 HTML 通道支持真实 206 分段，两者不同。

微信读书和追书神器首次接入的验证见 [`validation/2026-11-28-weread-zhuishu.yaml`](validation/2026-11-28-weread-zhuishu.yaml)。此前番茄、七猫的记录保留在 [`validation/2026-11-28-fanqie-qimao.yaml`](validation/2026-11-28-fanqie-qimao.yaml)。`validation/2026-11-27.yaml` 是之前 31 站的历史记录，不代表当前包的站点数量和验证状态。

在仓库根目录重新打包和检查：

```sh
uv run --with-requirements scripts/source_protocol/requirements.txt scripts/pack_source.py pack Nori-Source -o dist/随阅.nori.json --force
uv run --with-requirements scripts/source_protocol/requirements.txt scripts/pack_source.py validate dist/随阅.nori.json
uv run --with-requirements scripts/source_protocol/requirements.txt scripts/check_sources.py
git diff --check
```
