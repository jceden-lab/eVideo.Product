# A 阶段技术选择（可逆细化）
2026-11-24。A 只交付本机生命周期和连接状态，不作新 ADR。

采用本机 .NET Framework 4.8 WinForms 作为可替换原生启动壳，C# Desktop Bridge 管父子管道和受控回环 HTTP；独立 Runtime 用 Node 24 原生执行 TypeScript。无需 npm/NuGet 包、浏览器宿主或在线恢复。本壳只显示状态，不替未来制作 UI 选型；未来 Remote 在 Bridge 接口后另行实现，不增加远程 URL 设置。理由是已具备的 Windows Forms、编译器、Node 和桌面会话；不是全机型兼容或产品发行许可认定。

在独立空仓原创，不使用 A2、Toonflow 或厂商 SDK。负责人本轮仅授权建仓和 A；C4 另批；不实施 B–E。
