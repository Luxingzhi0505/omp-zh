# omp-zh

**oh-my-pi（omp）19.4 的运行时简体中文扩展**：汉化 `/` 命令菜单、OMP 设置，以及 Tern 原生模型和智能体面板。

不需要 fork 或重新编译 omp。安装扩展及词表后，重启 omp 或 Tern 会话即可。

## 覆盖范围

| 区域 | 状态 | 说明 |
| --- | --- | --- |
| `/` 命令菜单描述 | ✅ | 252 条命令 + 动态状态（`Plan: off`、`Loop: on (...)` 等）+ `(bundled)` 来源后缀 |
| OMP 设置面板 | ✅ | 2696 条设置文案（标签、分组、说明、选项），含 `${...}` 动态模板 |
| 终端斜杠补全 | ✅ | 只改显示字段，`value` / `label` / 执行逻辑不动 |
| Tern 原生命令面板 | ✅ | 模型中心、智能体管理、当前会话的子智能体与活动、用量面板；保留模型 ID、智能体名称和提示词原文 |
| Tern 原生界面 | 部分覆盖 | 审批按钮、设备选择及后台任务等；命令输出和部分终端界面仍保留英文 |
| Tern 自绘界面 | 不覆盖 | Tern 自己提供的按钮、聊天卡片和状态栏不在本扩展范围 |
| 模型提示词、工具描述 | ❌ 有意不翻 | 避免影响 agent 行为和 prompt cache |

## 安装

### 手动（推荐）

把以下文件复制到 `~/.omp/agent/extensions/`：

```text
extensions/omp-zh.ts
extensions/omp-zh.settings.json
extensions/omp-zh.settings-extra.json
extensions/omp-zh.models.json
extensions/omp-zh.agents.json
extensions/omp-zh.agent-activity.json
extensions/omp-zh/pending-native.ts
extensions/omp-zh/usage.ts
```

Windows：

```powershell
.\scripts\install.ps1
```

macOS / Linux / Git Bash：

```bash
./scripts/install.sh
```

从旧版 `omp-slash-zh` 升级时，安装脚本会把旧入口移到 `~/.omp/agent/omp-slash-zh.ts.disabled`，避免新旧扩展同时加载，不删除旧文件。手动安装时请先把 `omp-slash-zh.ts` 移出扩展目录。新版使用新缓存目录，首次检查时会重新下载词表。

重启 Tern 或 omp 会话后生效。

### 验证

在 omp 里运行：

```text
/omp-zh
```

应看到类似：

```text
[omp-zh] on · 命令 252 条 · 设置 2696 条 · 设置 patch 2 个 · provider 包装 1 次 · 未命中 0 条 · 设置未命中 0 条
```

- `provider 包装 0 次`：当前是 RPC / print 模式，没有补全 UI；
- `设置 patch 2 个`：设置面板的两个 patch 点已挂上。

其他子命令：

```text
/omp-zh on                     # 启用会话汉化
/omp-zh off                    # 关闭会话汉化
/omp-zh test <英文原文>        # 测试命令字典
/omp-zh settings <英文原文>    # 测试设置字典
/omp-zh misses                 # 命令未命中数量与文件位置
/omp-zh settings-misses        # 设置未命中数量与文件位置
/omp-zh update                 # 立即检查词表更新
```

切换后请关闭并重新打开设置或其他面板；已打开的界面不会自动完整重绘。

有补全界面的会话默认每天最多检查一次词表更新。下载成功会提示重启；翻译从下次会话起生效。离线或下载失败时继续使用最近有效词表。设 `OMP_ZH_AUTO_UPDATE=0` 可关闭后台检查，仍可手动运行 `/omp-zh update`。只下载经过审阅的静态词表，不更新扩展代码，也不上传会话内容。

## 工作原理

- `ctx.ui.addAutocompleteProvider(factory)`：包住内置补全 provider，只替换展示用的 `description` / `nativeDetail` / `state` / `hint`。
- `@oh-my-pi/pi-tui/native/reconcile`：在设置、模型、智能体及部分原生界面发送给 Tern 之前翻译显示字段。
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
omp-zh.ts
omp-zh.settings.json
omp-zh.settings-extra.json
omp-zh.models.json
omp-zh.agents.json
omp-zh.agent-activity.json
```

以及 `~/.omp/agent/extensions/omp-zh/` 目录、生成的 `omp-zh.misses.txt`、`omp-zh.settings-misses.txt`，和 `~/.omp/agent/cache/omp-zh/` 中的词表缓存。

## 开发与测试

需要 Node.js 24：

```bash
npm ci
npm test
```

测试会使用临时 HOME，不会写入真实扩展目录。

## 跟进 omp 新版本

默认分支每 6 小时查询一次 npm 的稳定版；维护者也可手动指定稳定版本。巡检只生成报告 PR 和完整的 `gaps.json`、`gaps.md` 工作流产物，不翻译、不自动批准或合并。仓库需允许 GitHub Actions 创建 PR；权限不足会失败，产物仍可下载。

1. 在报告 PR 里审阅 `missing`。可用现有 omp 会话按分区批量审译，把原文和来源位置连同[不汉化清单](不汉化清单.md)交给它；不需向 CI 提供模型密钥，也不上传会话。
2. 在同一 PR 提交译文。静态补译写入 `catalog/updates.json` 对应分区，增加 `revision`，并用对应菜单或面板确认命中。合并到 `main` 即发布；回滚也用更高修订号提交旧内容。动态模板和随安装版发布的译文写入现有词表。`needs-hook` 先补显示路径和交互回归测试，不可直接当成已覆盖。
3. 审完再合并版本标记。如需带着未解决项推进版本，把这些项连同原来源存入 `catalog/pending-gaps.json`，让下次报告继续跟踪。`keep` 不需要补译。

## 数据来源与许可

- 本项目代码：MIT，见 [LICENSE](LICENSE)。
- 设置字典与部分设置翻译逻辑派生自 [losewayy/omp-di18n](https://github.com/losewayy/omp-di18n)（MIT）。
- 上述字典又部分派生自 [LiuQingHuaYang/oh-my-pi-zh](https://github.com/LiuQingHuaYang/oh-my-pi-zh)（MIT）。
- 上游 omp：[can1357/oh-my-pi](https://github.com/can1357/oh-my-pi)（MIT）。

完整声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
