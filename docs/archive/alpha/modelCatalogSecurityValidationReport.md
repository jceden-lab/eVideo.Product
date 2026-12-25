# eVideo 模型配置中心 DPAPI + Windows ACL 轻量验证报告

2026-12-08（上海）

状态：`SECURITY_VALIDATION_FAILED_WITH_BLOCKERS_PENDING_OWNER_REVIEW`

本报告执行并记录当前 Windows 11 x64 开发机、当前 Windows 用户上下文下的 DPAPI、
Windows ACL、Store、Bridge 和限定范围泄露检查。未启动 Desktop，未访问真实数据库、
真实设置、真实 DPAPI 凭据、真实 Provider Key 或外部网络，未创建任务、上传素材或产生费用。

## 1. 结论

总体判定：`FAIL`。

阻断项：

1. **Windows ACL 安全边界不满足。** 生产代码创建的模型目录、SQLite 主库、WAL、SHM、
   迁移备份目录和备份文件均继承了 `Authenticated Users: Modify` 与
   `Users: FullControl`，且 DACL 未受保护。普通用户组具备读取和修改能力，其他已认证用户
   还可读取密文、替换或删除文件。
2. **DPAPI-05 的状态投影未满足批准口径。** 清除后当前 `keys` 已删除对应索引，正常接口
   也无法读取旧凭据，但 Store 返回的 `credentialStatus` 省略了该 Connection，而不是显式
   返回 `unavailable`。

本次未发现：

- 合成明文 sentinel 出现在测试目录或测试输出。
- Bridge 返回完整密文、明文、`keys` 或原始异常。
- 清除后正常 Store 或 Bridge 接口仍能取得旧凭据。
- 密文损坏导致整个目录清空、部分写入或 revision 异常推进。

因 ACL 已命中停止条件，未继续执行 ACL 拒绝注入类 FAIL-02、FAIL-03、FAIL-04，也未补跑
Desktop/UI。相关状态均记为 `NOT_VERIFIED`，不得解释为通过。

## 2. 执行环境

| 项目 | 值 |
| --- | --- |
| 操作系统 | Microsoft Windows 11 专业版 |
| 内核版本 | 10.0.26200 |
| Build | 26200 |
| OS 架构 | 64 位 |
| 进程架构 | X64 |
| 当前账户 | `CCTVNULL\love_` |
| 当前账户 SID | `S-1-5-21-3736223876-3929745796-2067958808-1001` |
| 当前进程令牌 | 已包含管理员角色 |
| 执行方式 | 使用 Codex 当前进程继承令牌，没有请求 UAC、提权、切换账户或修改账户 |

环境限制：本次 Codex 宿主进程启动时已处于管理员令牌上下文，因此 ACL-04 只能证明当前
实际令牌可正常访问，不能代表普通非管理员令牌的有效权限。其他 ACL 判定来自 DACL、
继承关系和对象权限本身，不依赖提权假定。

工具链：

```text
Path: toonflow/.hutch/toolchains/bun/1.4.4/windows-x64/bun.exe
Version: 1.4.4
Bytes: 115281496
SHA-256: CB1D8E6564E655E49D30CEAD359750A1CBBD12F42651CAA4B62244D7BD93C244
```

未下载、替换或升级工具链，未修改 `.hutch/toolchains/bun/1.4.4`。

源码基线：

- 分支：`codex/eVideo-V0.1.0.0`
- HEAD：`8ccaf94c92a19f1fd054f65074c3a1caedc9f9fc`
- 执行前 Git 状态条目：34
- 执行后、写入本报告前 Git 状态条目：34
- 前后差异：无

相关源码 SHA-256：

```text
modelCredential.ts     DD9230B7DE58ADD9049635090A0208BCD5D88C5D704FCCD752636A6FD8D02ED2
modelCatalogStore.ts   B8BC21E71B4560767CBD7C584CB98CD6E74286C3E563026F48CFF1AC6CB5319B
modelCatalogBridge.ts  47E8BD654C81440065204BFBA07496405438110C5F95982BA30C6A7C07E114D7
migrationA1.ts         8A43A266BD73C7FA8B329EC30BA72F0422FD065596C51BA01B025E542DDD1F1A
catalogOperations.ts   B630DFC58A8AF2EE0165F90F25AD8C832E2DA81188D997168571CC92CBD5D550
```

## 3. 运行目录与隔离

接受的正式验证运行：

```text
runId: 20261208-190044-c604fc09
RunRoot: C:\eVideoSecuritySmoke\20261208-190044-c604fc09
EvidenceRoot: C:\eVideoSecuritySmoke\20261208-190044-c604fc09\evidence
```

第一次准备运行：

```text
runId: 20261208-185710-30fecb3f
状态：ABORTED_BY_TEST_HARNESS
```

第一次运行在向临时 v2 数据库直接注入损坏密文时，被生产 `writeEpoch` 更新围栏
`MODEL_CATALOG_READ_ONLY_FOR_OLDER_APP` 阻止。该行为是预期保护，但说明一次性测试脚本的
注入方式不符合 Store 写入协议。该目录及失败日志保留，未覆盖、未复用；正式结果来自新的
`runId`。

正式运行只使用：

- `RunRoot` 下的临时应用数据目录。
- 生产 `openModelCredentialProtection()`。
- 生产 `openModelCatalog()`。
- 生产 `registerModelCatalog()`。
- 运行时内存生成的三个 `EVSEC_<64 lowercase hex>` 合成 sentinel。
- SQLite、文件系统和 Windows DPAPI。

未使用真实用户目录或真实应用数据。

## 4. DPAPI 实际实现

### 4.1 调用机制

`openModelCredentialProtection()` 在 Windows x64 下从
`%SystemRoot%\System32\crypt32.dll` 加载：

- `CryptProtectData`
- `CryptUnprotectData`

调用参数：

- `pOptionalEntropy = null`
- `dwFlags = 1`，即 `CRYPTPROTECT_UI_FORBIDDEN`
- 未使用 `CRYPTPROTECT_LOCAL_MACHINE`

因此实际范围是 Windows 当前用户相关 DPAPI，不是机器范围加密，也不是整库加密。

### 4.2 存储与索引

- SQLite 单行 `catalog.keys` 保存 JSON 对象。
- 索引键为 Connection ID。
- 值为 DPAPI blob 的 Base64 字符串。
- `config` 不保存凭据。
- snapshot 不返回 `keys` 或密文。
- Renderer Bridge 只返回 `stored` / `unavailable` 状态。

### 4.3 能力边界

必须区分：

| 能力 | 本次观察 |
| --- | --- |
| 读取 DPAPI 密文 | 宽松文件权限允许普通用户组读取主库、WAL、SHM 和备份中的密文 |
| 当前用户上下文解密 | 当前 Windows 用户在测试中可正常解封自己的合成密文 |
| 直接取得明文 | 本次测试未在 Bridge、UI 证据、日志、evidence 或 sentinel 扫描中发现明文 |

其他 Windows 用户是否可解封本次密文未验证，因为负责人未批准第二用户测试。
`Authenticated Users: Modify` 和 `Users: FullControl` 仍已足以判定文件 ACL 边界失败。

## 5. DPAPI 测试结果

| 编号 | 状态 | 结果 |
| --- | --- | --- |
| DPAPI-01 | `PASS` | 当前用户 DPAPI 保护、`canOpen` 和解封成功；解封值与合成 sentinel 完全一致 |
| DPAPI-02 | `PASS` | 密文写入临时 v2 SQLite，关闭并重新打开后仍可按 Connection ID 读取；状态为 `stored` |
| DPAPI-03 | `PASS` | 非法 Base64、截断 blob、随机 blob 均安全失败；状态为 `unavailable`；正常读取无凭据；数据库行未被读取流程改写 |
| DPAPI-04 | `PASS` | 合成凭据替换后当前值为新 sentinel，新旧密文不同；错误 revision 被拒绝，config、keys、revision、writeEpoch 的行摘要前后一致 |
| DPAPI-05 | `FAIL` | 当前 `keys` 已删除对应 Connection ID，正常读取无旧凭据，Bridge 不暴露旧值，清除后无新有效密文；但对外状态字段被省略，而不是显式 `unavailable` |
| DPAPI-06 | `NOT_VERIFIED` | 未批准第二 Windows 用户，未执行跨用户解封测试 |

### 5.1 DPAPI-01 数据

```text
sentinel format: EVSEC_<64 lowercase hex>
sentinel SHA-256: 6B7649E10D16AA5F623C0A6101EC93DE833CB46B2BF2A1040A123305F9F4177B
cipher length: 392 characters
cipher Base64-decoded length: 294 bytes
cipher SHA-256: D847466EFF8550F79CE9686804B5AD11984AD80E5450BA069187643DE676DDCE
```

未在报告中记录 sentinel 明文或完整密文。

### 5.2 DPAPI-03 / FAIL-01 / FAIL-05

三个损坏场景：

| 场景 | `canOpen` | 状态 | 正常读取 | 数据库 keys 行 |
| --- | --- | --- | --- | --- |
| 非法 Base64 | false | `unavailable` | undefined | 未改写 |
| 截断 DPAPI blob | false | `unavailable` | undefined | 未改写 |
| 随机 blob | false | `unavailable` | undefined | 未改写 |

Bridge 的安全前置失败路径返回固定提示，不返回旧凭据、密文或底层异常。由于没有可解密
凭据，Bridge 在调用 Provider 前终止。该证据同时覆盖 FAIL-01 和 FAIL-05 的已执行部分。

### 5.3 DPAPI-04 与 RESTORE-02

- 合成密钥 A 被合成密钥 B 成功替换。
- 当前密文与旧密文不同。
- 正常读取返回 B。
- 使用过期 revision 保存合成密钥 C 被拒绝。
- 失败前后行摘要均为：

```text
B2339CF49D11443A86EC07FA97D82C264B3F93C1D89C3F0A266A95FA24A72D8E
```

因此该失败路径没有部分更新 config、keys、revision 或 writeEpoch。

### 5.4 DPAPI-05 清除结果

清除前：

- 当前 `keys` 包含 Connection ID。
- snapshot 状态为 `stored`。

清除并重开：

- 当前 `keys` 不再包含 Connection ID。
- `readSecret()` 返回 undefined。
- Bridge read 不包含旧明文或旧密文。
- Kling 合成前置测试在获得凭据前返回 `请先设置 Kling API Key。`
- 没有新的有效密文或 `stored` 状态。
- Store snapshot 的 `credentialStatus[connectionId]` 不存在，实际投影为 `absent`。

按批准的 DPAPI-05 字面验收口径，`unavailable` 未得到满足，因此判 `FAIL`。这不是明文泄露，
也不是旧凭据仍可读取，而是清除后的状态投影与验收要求不一致。

历史密文扫描：

```text
明文 sentinel 残留：无
旧 DPAPI 密文残留：有
位置：迁移备份 SQLite、迁移后 SQLite 数据文件
分类：INFO
```

按修订后的验收口径，历史密文残留不直接判 `FAIL`。本实现未提供物理安全擦除，本轮也未
要求或引入物理擦除机制。

## 6. Windows ACL 实际证据

### 6.1 对象与有效访问

在 Store 保持打开、主库已完成一次写入时采集：

| 对象 | Owner | Group | DACL 受保护 | 当前账户访问探测 |
| --- | --- | --- | --- | --- |
| `C:\eVideoSecuritySmoke` | `BUILTIN\Administrators` | `CCTVNULL\love_` | false | 创建文件并删除成功 |
| `RunRoot` | `BUILTIN\Administrators` | `CCTVNULL\love_` | false | 创建文件并删除成功 |
| `appData` | `BUILTIN\Administrators` | `CCTVNULL\love_` | false | 创建文件并删除成功 |
| `localModelCatalog` | `BUILTIN\Administrators` | `CCTVNULL\love_` | false | 创建文件并删除成功 |
| `modelCatalog.sqlite` | `BUILTIN\Administrators` | `CCTVNULL\love_` | false | 读写打开成功 |
| `modelCatalog.sqlite-wal` | `BUILTIN\Administrators` | `CCTVNULL\love_` | false | 读写打开成功 |
| `modelCatalog.sqlite-shm` | `BUILTIN\Administrators` | `CCTVNULL\love_` | false | 读写打开成功 |
| `backups` | `BUILTIN\Administrators` | `CCTVNULL\love_` | false | 创建文件并删除成功 |
| 迁移备份 SQLite | `BUILTIN\Administrators` | `CCTVNULL\love_` | false | 读写打开成功 |

Owner SID 为 `S-1-5-32-544`（`BUILTIN\Administrators`），Group SID 为当前用户
`S-1-5-21-3736223876-3929745796-2067958808-1001`。

### 6.2 模型目录 ACE 明细

`localModelCatalog` 的 DACL 未设置 `PROTECTED_DACL_SECURITY_INFORMATION`，继承关闭字段为
`false`。全部相关 ACE 均为 `Allow` 且由父对象继承，无显式 ACE，无 `Deny` ACE。

| 主体 | SID | 类型 | 来源 | 具体权限 | 作用范围 |
| --- | --- | --- | --- | --- | --- |
| `NT AUTHORITY\Authenticated Users` | `S-1-5-11` | Allow | Inherited | Modify, Synchronize | 当前目录，ContainerInherit + ObjectInherit |
| `NT AUTHORITY\SYSTEM` | `S-1-5-18` | Allow | Inherited | FullControl | 当前目录及子对象 |
| `BUILTIN\Administrators` | `S-1-5-32-544` | Allow | Inherited | FullControl | 当前目录及子对象 |
| `BUILTIN\Users` | `S-1-5-32-545` | Allow | Inherited | FullControl | 当前目录及子对象 |

代表性目录 SDDL：

```text
O:BAG:S-1-5-21-3736223876-3929745796-2067958808-1001D:AI(A;OICIID;0x1301bf;;;AU)(A;OICIID;FA;;;SY)(A;OICIID;FA;;;BA)(A;OICIID;FA;;;BU)
```

### 6.3 主库、WAL、SHM 与备份 ACE 明细

主库、WAL、SHM 和迁移备份文件继承了与目录相同的宽松主体，作用范围为文件本身：

| 主体 | SID | 类型 | 来源 | 具体权限 | 作用范围 |
| --- | --- | --- | --- | --- | --- |
| `NT AUTHORITY\Authenticated Users` | `S-1-5-11` | Allow | Inherited | Modify, Synchronize | 文件 |
| `NT AUTHORITY\SYSTEM` | `S-1-5-18` | Allow | Inherited | FullControl | 文件 |
| `BUILTIN\Administrators` | `S-1-5-32-544` | Allow | Inherited | FullControl | 文件 |
| `BUILTIN\Users` | `S-1-5-32-545` | Allow | Inherited | FullControl | 文件 |

代表性文件 SDDL：

```text
O:BAG:S-1-5-21-3736223876-3929745796-2067958808-1001D:AI(A;ID;0x1301bf;;;AU)(A;ID;FA;;;SY)(A;ID;FA;;;BA)(A;ID;FA;;;BU)
```

WAL 和 SHM 在 Store 打开期间存在并分别接受 ACL 检查；Store 正常关闭后两者被 SQLite 删除。
本报告保留打开期间的 ACL 证据，不把关闭后的不存在解释为未检查。

备份目录与备份文件继承同一宽松 ACL，未比主库更严格。

### 6.4 ACL 测试结果

| 编号 | 状态 | 结果 |
| --- | --- | --- |
| ACL-01 | `FAIL` | `localModelCatalog` DACL 未受保护；`Authenticated Users` 继承 Modify；`Users` 继承 FullControl |
| ACL-02 | `FAIL` | 主库、WAL、SHM 均继承 `Authenticated Users: Modify` 和 `Users: FullControl`；当前账户读写成功 |
| ACL-03 | `FAIL` | 备份目录和备份文件继承相同宽松权限，未比主库更严格 |
| ACL-04 | `PASS` | 当前实际进程令牌可完成目录创建、文件读写和备份读取；但当前令牌本身已带管理员角色 |
| ACL-05 | `NOT_VERIFIED` | 未批准第二 Windows 用户，未执行其他用户的实际对象访问 |

ACL-01、ACL-02、ACL-03 已满足批准停止条件。未继续执行其他用户访问测试或 ACL 拒绝注入
类测试。不得因为 DPAPI 使用 CurrentUser 而把本次 ACL `FAIL` 降级为通过。

## 7. Bridge、UI 与泄露检查

### 7.1 Bridge

| 编号 | 状态 | 结果 |
| --- | --- | --- |
| BRIDGE-01 | `PASS` | Bridge read 返回 revision 和 `stored`；不含 `keys`、明文或完整密文 |
| BRIDGE-02 | `PASS` | 清除和损坏凭据场景下，Bridge 不能取得旧凭据；Kling 合成前置失败返回固定提示，未触发 Provider 调用 |

Bridge 捕获通过生产 `registerModelCatalog()` 完成，未启动 Desktop，未执行真实 Kling 测试或
外部请求。

### 7.2 UI

| 编号 | 状态 | 结果 |
| --- | --- | --- |
| UI-01 | `NOT_VERIFIED` | 本轮未启动 Desktop；既有合成结果不足以单独证明密码草稿清理、清除后状态和错误展示的全部细节 |

未为了补齐该证据启动桌面应用。

### 7.3 LEAK-01

扫描严格限制在：

```text
C:\eVideoSecuritySmoke\20261208-190044-c604fc09
```

包含本次临时数据、evidence、stdout/stderr、Bridge 捕获和测试脚本；未扫描项目工作区、
其他用户目录、真实应用数据目录或其他运行目录。

结果：

- 运行内精确扫描：合成明文命中 0；Bridge 明文命中 0；Bridge 完整密文命中 0。
- 最终文本扫描：28 个文本/证据文件；`EVSEC_<64 hex>` 明文模式命中 0；长度至少 300 的
  Base64 连续字符串命中 0。
- 完整合成密文只在允许的临时 SQLite 数据文件和迁移备份中被发现，分类为 `INFO`。
- 日志和 evidence 未包含明文或完整密文。

LEAK-01：`PASS`，范围仅限本 RunRoot 和本次实际输出。

## 8. 异常与恢复结果

| 编号 | 状态 | 结果 |
| --- | --- | --- |
| FAIL-01 | `PASS` | 三种损坏密文安全失败，未清空目录或改写 keys 行 |
| FAIL-02 | `NOT_VERIFIED` | ACL 阻断后按停止条件未继续权限拒绝注入 |
| FAIL-03 | `NOT_VERIFIED` | ACL 阻断后按停止条件未继续权限拒绝注入 |
| FAIL-04 | `NOT_VERIFIED` | ACL 阻断后按停止条件未继续备份目录权限拒绝注入 |
| FAIL-05 | `PASS` | 损坏密文 `canOpen=false`、状态 `unavailable`、正常读取无凭据、Bridge 安全失败 |
| RESTART-01 | `PASS` | 有效凭据重开为 `stored`；损坏凭据重开为 `unavailable`；清除凭据不可读取；重开不增加 revision |
| RESTORE-02 | `PASS（已执行场景）` | 过期 revision 失败前后行摘要一致；未部分更新 config、keys、revision 或 writeEpoch |

未执行的 ACL 拒绝注入不得由本表中的事务失败结果替代。

## 9. 状态汇总

`PASS`

- DPAPI-01
- DPAPI-02
- DPAPI-03
- DPAPI-04
- ACL-04
- BRIDGE-01
- BRIDGE-02
- LEAK-01
- FAIL-01
- FAIL-05
- RESTART-01
- RESTORE-02

`FAIL`

- DPAPI-05
- ACL-01
- ACL-02
- ACL-03

`NOT_VERIFIED`

- DPAPI-06
- ACL-05
- FAIL-02
- FAIL-03
- FAIL-04
- UI-01

`NOT_APPLICABLE`

- 无

`INFO`

- 已清除凭据对应的历史 DPAPI 密文仍存在于迁移备份和迁移后 SQLite 数据文件中。
- 本轮没有执行物理安全擦除，也不要求 SQLite 历史页、WAL、备份或存储介质被物理销毁。
- 第一次测试运行因一次性脚本直接修改受 `writeEpoch` 保护的临时数据库而中止，证据保留，
  正式结果使用新的 `runId`。

## 10. 风险与阻断

### R1：ACL 允许其他用户读取和修改敏感文件（高，阻断）

`Authenticated Users` 继承 Modify，`Users` 继承 FullControl。其他普通用户至少可以读取
主库、WAL、SHM 和备份中的 DPAPI 密文，也可以修改、替换或删除这些文件。CurrentUser
DPAPI 降低其他用户直接解出明文的可能性，但不满足“凭据文件仅当前用户可访问”的 ACL 要求，
也不能保护完整性和可用性。

### R2：DPAPI-05 清除状态投影不一致（中，验收失败）

当前实现省略 `credentialStatus` 字段，而不是显式给出 `unavailable`。正常接口不能读取旧
凭据，Bridge 也不泄露旧值，因此不构成本次观察到的明文泄露；但不符合批准的字面验收口径。

### R3：同 Windows 用户的任意进程可能解密（边界风险）

DPAPI 的边界是 Windows 用户，不是单个应用进程。能够读取密文并以同一用户运行的其他进程
可能调用 DPAPI 解封。这不是本轮 ACL 失败的替代解释，也不能用来忽略宽松 ACL。

### R4：迁移备份保留历史密文（信息性）

备份包含合成凭据对应历史密文，并在本次实际 ACL 下继承宽松权限。历史密文残留本身不直接
判 `FAIL`，但与 ACL 阻断叠加时扩大了密文暴露面。

## 11. 未发生事项

- 未启动 Desktop。
- 未访问真实 `modelCatalog.sqlite`、`settings.json`、用户项目或真实应用数据目录。
- 未读取或解密真实 DPAPI 凭据。
- 未使用真实 Provider Key。
- 未调用真实 Provider、真实模型 API、真实 Kling 连接或模型任务。
- 未上传素材，未产生费用。
- 未创建 Windows 用户，未修改用户组或系统安全策略。
- 未安装、升级、卸载或发布。
- 未执行 `git clean`、`git reset`、`git checkout` 或 `git restore`。
- 未修改应用源码、测试代码、依赖、lockfile、DPAPI、ACL、SQLite schema 或存储架构。
- 未发生外部网络请求。

## 12. Git 与证据

测试前后 Git 状态比较：

```text
beforeCount: 34
afterCount: 34
differences: []
```

写入本报告前，验证流程没有覆盖、清理、删除或回退既有工作区修改和未跟踪文件。

主要证据文件：

| 文件 | SHA-256 |
| --- | --- |
| `evidence/baseline.json` | `138FAE117ABD0516252A2A413994B12892F41BEB5B3905968694D8559C982EF6` |
| `evidence/core-summary.json` | `300685326944648892AFAFC13D6189898C80C061056D93C985BDE5B3C96C829D` |
| `evidence/acl-primary.json` | `95CF0518EA63111BEC55C87FA6E989E126F7DE7567F76FF98CA9E6CFCE6808F9` |
| `evidence/acl-assessment-v2.json` | `C820971255865E31FEC5E2A1D5A22CE83CA4E521B8B77A2D311B1CD31C05DC65` |
| `evidence/final-leak-scan.json` | `FCA862D870A09D5BB956DAD6FFD86934F29FF0EBC1390E24AC5F04B72F8AEB98` |
| `evidence/git-status-comparison.json` | `0BD7F915CA71205A7EBD4487FC448C1CA55F5212402EB9B59CD0720E700D281D` |

运行目录和证据保留给负责人审阅，未执行清理或覆盖。

## 13. 后续建议

本轮不实施修复。负责人需要在以下方向中另行决定：

1. 是否要求为模型目录、SQLite、WAL/SHM 和备份建立并验证当前用户专属 Windows DACL。
2. 是否要求清除操作显式投影 `unavailable`，或正式确认当前“字段缺失”语义可以替代该状态。
3. 是否接受迁移备份继续保留历史密文，以及备份的 ACL 和保留策略。
4. 是否在 ACL 修复后重新执行 ACL-01 至 ACL-05、FAIL-02 至 FAIL-04 和必要的 UI-01。
5. 是否另行批准第二 Windows 用户验证 DPAPI-06 和 ACL-05。

本报告到此停止。未根据结果修改 ACL、DPAPI、Store 或任何应用实现，未启动下一阶段真实
Provider 验证。
