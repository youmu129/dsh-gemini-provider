# dsh-gemini-provider

DSH 插件：向 `llm-pi-ai` 用户层播种 Google Gemini 供应商路由（`https://generativelanguage.googleapis.com/v1beta`），**提供下表四个 Gemini 4 家族模型**。与 dsh-openrouter / dsh-opencode / dsh-zhipu / dsh-kimi / dsh-aliyun-bailian-provider 同款「种子权威」播种机制，不含用量 pill。

## 功能范围

- **播种**：每次启动 loader settle 后，把生效配置中的 `google` 路由与种子深度比对（`node:util` isDeepStrictEqual），缺失或不一致即经 settings 服务按 provider 键覆写用户层（profile `cordis.patch.yml`）——与 Web Models 页「自定义模型 API」同一条写入路径，只影响 `google` 这一个路由；
- **模型种子**（路由键取 pi-ai 内置目录的 `google`，协议 `google-generative-ai`——Gemini 原生端点，非 OpenAI 兼容；全部模型 text+image 输入；规格据 [models.dev](https://models.dev) 的 google 供应商条目，2026-12-12 核实，并与安装版 pi-ai 目录的同 id 条目交叉校准——argon 在运行版 1.3.0 与 npm 版 1.5.2 目录均逐字段一致）。**排序**：按厂商官方能力定位由高到低：

  | 模型 id | 显示名 | 定位 | 上下文 | 最大输出 | 推理档位 |
  | --- | --- | --- | --- | --- | --- |
  | `gemini-4-carbon` | Gemini 4 Carbon | 现任旗舰：复杂软件工程、深度数学/科学与长程自主 agent | 1,048,576 | 32,768 | off / low / medium / high |
  | `gemini-4-neon` | Gemini 4 Neon | 快速前沿级编码、知识工作与科学工作流 | 1,048,576 | 65,536 | off / low / medium / high |
  | `gemini-4-hydrogen` | Gemini 4 Hydrogen | 日常编码与 agentic 工作流 | 1,048,576 | 65,536 | off / low / medium / high |
  | `gemini-4-argon` | Gemini 4 Argon | 上一代旗舰（models.dev 已标 deprecated，由 Carbon 接替） | 1,048,576 | 32,768 | off / low / medium / high |

  路由默认推理等级 `high`（全部模型支持）。两处对 models.dev 的有意偏离：
  - **xhigh 不声明**：neon / hydrogen 线上列出 xhigh，但安装版 pi-ai 的 google-generative-ai 档位分发只接受 minimal/low/medium/high，声明 xhigh 会在请求时抛错；不声明即被 llm-pi-ai 钉为不支持，xhigh 请求被钳到 high；
  - **off 无值**（`off: null`）：沿用安装版目录 argon 条目的声明——off 可选、不发送档位值（pi-ai 对档位控制型模型发送 `thinkingBudget: 0`）。

  google-generative-ai 协议不读取 profile 的任何 compat 开关（strict 工具采样由模型 id 把关——gemini ≥ 3 支持，工具声明 json_schema constrainedSampling 才进 VALIDATED 模式），种子不声明 compat。carbon / neon / hydrogen 尚未进入安装版 pi-ai 目录，按 models.dev 手工声明；argon 与目录同 id 条目逐字段一致；
- **凭证**：路由经 `apiKeyEnv` 引用 `GEMINI_API_KEY`，由 DSH 凭证机制按请求解析。凭证只存放于 DSH 凭证机制，不入库、不写入日志与文档。

## 种子权威的含义

种子是 `google` 路由的唯一事实源：模型跟进只需改种子并重启，生效配置自动同步。代价是用户在 Models 页对该路由的手工编辑会在下次启动被种子覆平；要自定义或移除请卸载本插件，或在 profile patch 中禁用本挂载行（`disabled: true`）。播种会把当时生效的 providers 全量快照进用户层（与手动使用一次 Models 页相同），此后其他 bundle 层对该字典的更新被这份快照遮蔽，直至用户手动编辑用户层文件。

## 构建与测试

```sh
pnpm install
pnpm build   # tsdown：src/index.ts → lib/index.js（host 半面，ESM）
pnpm test    # Node ≥24 原生 type-strip 跑 node:test，单进程聚合入口 test/run-all.ts
```

## 安装

```powershell
dsh plugin --profile web add https://github.com/youmu129/dsh-gemini-provider
```

或本地开发安装：先 `pnpm install && pnpm build`（link 安装不构建被链目录、不安装其依赖），再经 DSH **Plugins > Add plugin** 选择本目录，或 `dsh plugin --profile <name> add <本目录绝对路径>`。安装后重启 profile，Models 页应出现 Google Gemini 供应商且含上表四个模型；已装旧版的 profile 在下次重启时由种子权威自动把路由覆写为当前种子，无需手工同步用户层。

## 状态

- 初版（2026-12-12）：四模型种子（Gemini 4 Carbon / Neon / Hydrogen / Argon），build + 9 单测全绿；种子经运行版 llm-pi-ai（0.2.3-alpha.3 + pi-ai 1.3.0）Config 严格解析 + assertServiceable / resolveProfiles('strict') 物化校验，桩 fetch 抓包 20 个请求（四模型 × off/low/medium/high/xhigh）符合 Gemini 线上约定（端点 / thinkingConfig 档位 / xhigh 钳到 high / 输出上限 / strict 工具 VALIDATED 模式）。
- 安装（2026-12-12）：link 安装进 web profile（`plugin_manager install_bundle`，`application: applied`，插件行 active）。HMR 挂载路径的播种写入不落盘（系列插件同款行为），用户层尚未含 `google` 路由；**待重启后端走标准播种**（种子权威自动覆写用户层）+ GUI 目检 Models 页 + `GEMINI_API_KEY` 凭证录入（设置 > 凭证）。
- 2026-12-13：设立 GitHub 远程 `git@github.com:youmu129/dsh-gemini-provider.git`（public）并推送 `master`。

## 约定

- 提交遵循元仓库 `git-commit` 技能规范（Conventional Commits 本地化变体）；
- 临时文件放工作台 `tmp/`，不进本仓库；
- 插件机制与 API 以 `repos/deepseek-harness` 源码及本机安装的 DSH 为基准。
