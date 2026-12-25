# A 工作包｜基线固化前风险与提交范围

**A_BASELINE_READY_FOR_OWNER_CONFIRMATION｜2026-11-24（上海）**。负责人已复核认可 A01–A12 在 Windows 11 开发机隔离验收配置中的结果。本次核对的是已交付证据，而非重跑测试。风险保留不撤销该限定结果；也不把它扩大为产品兼容性、企业安全、干净机或正式发行验收。首个本地提交仍待负责人单独确认。

## 工程风险（全部 OPEN）

| 项目 | 已有证据／尚未证明 | 何时、由谁、凭什么收口（建议） |
|---|---|---|
| R1 · Node.js 24.x 支持范围 | 构建脚本接受 24.x，本次实际运行版本为 **24.19.0**；没有覆盖其余补丁版本或证明整个 24.x 系列受支持。 | 发布支持声明前，桌面与 Runtime 维护角色提出最低／最高或精确准入版本，测试角色在候选矩阵复测启动、权限参数、回环和退出；以结果确定支持范围。 |
| R2 · 企业网络行为 | A10 有应用级拒绝用例和三次进程 TCP 采样，不是持续抓包、全协议审计、系统防火墙认证或企业网络验收。 | 企业部署前，在获准的隔离网段由安全与测试角色覆盖启动、诊断、断线重连、退出和异常退出；形成按进程归因的 DNS／TCP／UDP 等网络观测记录及企业策略复核结论。 |
| R3 · Windows 文件系统 | A08 验过指定的越根输入、真实 NTFS junction 和多硬链接；没有覆盖全部重解析标签、重定向用户目录或并发路径变更。 | 扩展文件入口或支持更多 Windows 环境前，由 Windows 与安全测试角色明确标签／文件系统矩阵，验证并发替换与重开时受限根及外部哨兵不被越权读写，记录拒绝行为。 |
| R4 · 干净机与发行 | 当前是开发机构建及隔离配置的真实窗口验证；**干净 Windows 安装、升级、卸载和发行签名均未验证**。 | 提供安装包或正式发行前，桌面与发行角色在可复位干净镜像验证安装、升级、卸载、用户数据保留／清理策略，并独立核验签名与信任链；另行授权，不使用本次 EXE 摘要代替签名。 |

## 首个本地提交的候选范围

当前分支 `codex/local-alpha-a`，0 个提交、0 个远端、0 个暂存条目。下列为仓根相对的 **23 个普通文本文件**（含本清单），不是已暂存清单。建议提交摘要：**固化 Local Alpha A：Windows Shell、Desktop Bridge、回环 Runtime、离线构建测试及开发机验收证据**。不包含 B–E、运行二进制、原始测试运行或企业发行能力。

~~~text
.gitignore
AGENTS.md
A_WORK_PACKAGE_ACCEPTANCE_REPORT.md
A_WORK_PACKAGE_IMPLEMENTATION_REPORT.md
README.md
apps/desktop/Bridge.cs
apps/desktop/Profile.cs
apps/desktop/Shell.cs
docs/ARCHITECTURE_AND_SECURITY.md
docs/A_BASELINE_RISKS.md
docs/TECHNICAL_CHOICE_A.md
docs/evidence/windows-dev-lifecycle.txt
docs/evidence/windows-dev-observations.txt
docs/evidence/windows-dev-run.json
docs/evidence/windows-dev.sha256
scripts/build.ps1
scripts/test.ps1
services/local-runtime/offline.mts
services/local-runtime/runtime.mts
tests/ContractChecks.cs
tests/WindowProbe.cs
tests/offline.test.mjs
tests/runtime.test.mjs
~~~

| 实际排除 | 数量与原因 |
|---|---|
| `dist/` | 11 个普通文件：桌面 EXE、两个 Runtime 模块副本、4 份验收配置和 4 份生命周期日志。可重建制品和本机状态，整目录忽略。 |
| `out/` | 30 个普通文件及 4 个 junction 条目：5 次运行的观测与元数据、4 个测试 EXE、配置／日志及合成哨兵（含 4 对硬链接）。全部保留在本机；目录链接只核验条目与目标位置，不跟随遍历。不能把中途失败或较早成功的运行混入最终通过证据。 |
| 用户运行根及 Git 内务 | 正常的 LocalApplicationData 应用目录不在仓内，本次核查时该 A 目录不存在。仓内 `.local/`、日志、密钥、数据库、媒体等由既有规则排除；`.git/` 属 Git 自身元数据，不是提交候选。 |

## 检查结果与本地使用限制

- **敏感内容：** 对候选文本用治理 P0 扫描器检查，并补查本产品会话凭据格式、JWT、含口令的连接地址等。候选中两条规则命中：`services/local-runtime/runtime.mts:7` 是参数类型声明；`tests/runtime.test.mjs:23` 是固定的合成拒绝标记。人工复核未见真实密钥、会话凭据、用户业务记录或意外运行文件；不是声称扫描器零告警。忽略树的文本亦检查，构建副本重复同一类型声明；5 个 EXE 仅作文件分类和可见字符串特征检查，不作完整二进制取证。
- **隐私及可携带性：** 实施报告的两处原件链接带有本机用户目录和会话定位信息。它们是本地来源元数据，不是业务素材或凭据；本提案仅用于私有本地历史。将来对外共享前，应重新审查并准备可携带的引用，本轮不改已验收报告。
- **证据完整性：** `docs/evidence/windows-dev.sha256` 的 14 项哈希，以及运行元数据里的 3 个制品哈希均匹配。最终运行 `b9da0f47-c307-4bb9-926e-379740e00b75` 的 3 份筛选存档与对应原始文本内容一致；12 条验收记录及 13 行准入生命周期日志可对应。README、实施报告、验收报告对 A 范围与验证层级一致。
- **字节复核：** 当前 Git 的 `core.autocrlf=true`。验收清单保存的是原始字节摘要，不是 Git 对象 ID；其他 Windows 检出可能将 LF 转为 CRLF，届时应先核对检出策略和原始字节，不以更改证据摘要消除差异。本轮不动 Git 配置或忽略规则。
- **受保护范围：** 治理仓按冻结口径的 42 项摘要、既有暂存／未暂存状态和索引均与基线相符；Phase 00 八份文档及收尾报告摘要一致。A2 按原口径的 11,253 项内容聚合与冻结值一致，保留其既有工作树状态；未启动实验。Toonflow 固定原件只读校验通过（2,411 文件，归档和索引匹配）。

**停止点：** 本清单不授权暂存、提交、建立远端、推送或发行；不自动进入 B。负责人确认后，若候选文件或证据摘要已变，需先复查实际差异。
