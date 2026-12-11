# omp-slash-zh

**oh-my-pi（omp）19.4 的运行时简体中文扩展**：汉化 `/` 命令菜单、OMP 设置，以及 Tern 原生模型和智能体面板。

不需要 fork 或重新编译 omp。安装扩展及词表后，重启 omp 或 Tern 会话即可。

## 覆盖范围

| 区域 | 状态 | 说明 |
| --- | --- | --- |
| `/` 命令菜单描述 | ✅ | 252 条命令 + 动态状态（`Plan: off`、`Loop: on (...)` 等）+ `(bundled)` 来源后缀 |
| OMP 设置面板 | ✅ | 2696 条设置文案（标签、分组、说明、选项），含 `${...}` 动态模板 |
| 终端斜杠补全 | ✅ | 只改显示字段，`value` / `label` / 执行逻辑不动 |
| Tern 原生命令面板 | ✅ | 模型中心、智能体管理、当前会话的子智能体与活动；保留模型 ID、智能体名称和提示词原文 |
| Tern 自绘界面 | 不覆盖 | Tern 自己提供的按钮、聊天卡片和状态栏不在本扩展范围 |
| 模型提示词、工具描述 | ❌ 有意不翻 | 避免影响 agent 行为和 prompt cache |

## 安装

### 手动（推荐）

把以下文件复制到 `~/.omp/agent/extensions/`：

```text
extensions/omp-slash-zh.ts
extensions/omp-slash-zh.settings.json
extensions/omp-slash-zh.settings-extra.json
extensions/omp-slash-zh.models.json
extensions/omp-slash-zh.agents.json
extensions/omp-slash-zh.agent-activity.json
```

Windows：

```powershell
.\scripts\install.ps1
```

macOS / Linux / Git Bash：

```bash
./scripts/install.sh
```

重启 Tern 或 omp 会话后生效。

### 验证

在 omp 里运行：

```text
/slash-zh
```

应看到类似：

```text
[slash-zh] on · 命令 252 条 · 设置 2696 条 · 设置 patch 2 个 · provider 包装 1 次 · 未命中 0 条 · 设置未命中 0 条
```

- `provider 包装 0 次`：当前是 RPC / print 模式，没有补全 UI；
- `设置 patch 2 个`：设置面板的两个 patch 点已挂上。

其他子命令：

```text
/slash-zh test <英文原文>        # 测试命令字典
/slash-zh settings <英文原文>    # 测试设置字典
/slash-zh misses                 # 命令未命中数量与文件位置
/slash-zh settings-misses        # 设置未命中数量与文件位置
```

## 工作原理

- `ctx.ui.addAutocompleteProvider(factory)`：包住内置补全 provider，只替换展示用的 `description` / `nativeDetail` / `state` / `hint`。
- `@oh-my-pi/pi-tui/native/reconcile`：在设置、模型和智能体面板发送给 Tern 之前翻译显示字段。
- `@oh-my-pi/pi-tui/term/paint`：终端设置面板的 `prefs` painter 临时替换 props 渲染。
- 未命中时回退英文，并写入 `*.misses.txt`，不会阻断功能。

## 兼容性

- 主要针对 **omp 19.4.0**、Tern 0.9.40 验证。
- omp 更新可能改动 `pi-tui` 内部路径或设置节点结构；扩展会静默跳过失效 patch，保留未翻译原文。
- 设置面板依赖两个内部子路径；如果未来版本移除它们，设置面板会回退英文，但斜杠菜单仍可用。
- 扩展以进程内代码运行，拥有与 omp 相同的文件权限。请阅读源码后再安装。

## 卸载

删除 `~/.omp/agent/extensions/` 下的：

```text
omp-slash-zh.ts
omp-slash-zh.settings.json
omp-slash-zh.settings-extra.json
omp-slash-zh.models.json
omp-slash-zh.agents.json
omp-slash-zh.agent-activity.json
```

以及生成的 `omp-slash-zh.misses.txt`、`omp-slash-zh.settings-misses.txt`。

## 开发与测试

需要 Node.js 22+（使用内置 TypeScript 类型擦除）：

```bash
npm test
```

测试会使用临时 HOME，不会写入真实扩展目录。

## 数据来源与许可

- 本项目代码：MIT，见 [LICENSE](LICENSE)。
- 设置字典与部分设置翻译逻辑派生自 [losewayy/omp-di18n](https://github.com/losewayy/omp-di18n)（MIT）。
- 上述字典又部分派生自 [LiuQingHuaYang/oh-my-pi-zh](https://github.com/LiuQingHuaYang/oh-my-pi-zh)（MIT）。
- 上游 omp：[can1357/oh-my-pi](https://github.com/can1357/oh-my-pi)（MIT）。

完整声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
