# dsh-gemini-provider

DSH 插件：向 `llm-pi-ai` 用户层播种 Google Gemini 供应商路由，提供三个 Gemini 4 家族模型。

## 功能

- **路由**：路由键 `google`，协议 `google-generative-ai`（Gemini 原生端点，非 OpenAI 兼容），端点 `https://generativelanguage.googleapis.com/v1beta`；
- **模型**：按厂商官方能力定位由高到低——

  | 模型 id | 显示名 | 定位 | 上下文 | 最大输出 | 推理档位 |
  | --- | --- | --- | --- | --- | --- |
  | `gemini-4-carbon` | Gemini 4 Carbon | 现任旗舰：复杂软件工程、深度数学/科学与长程自主 agent | 1,048,576 | 32,768 | low / high / max（max→xhigh） |
  | `gemini-4-neon` | Gemini 4 Neon | 快速前沿级编码、知识工作与科学工作流 | 1,048,576 | 65,536 | low / high / max（max→xhigh） |
  | `gemini-4-hydrogen` | Gemini 4 Hydrogen | 日常编码与 agentic 工作流 | 1,048,576 | 65,536 | low / high / max（max→xhigh） |

  全部模型支持 text + image 输入，路由默认推理等级 `high`；档位为 `low / high / max`（`max` 映射为 Google 的 XHIGH），不提供 `off`（关闭思考）与 `medium`。
- **凭证**：路由经 `apiKeyEnv` 引用 `GEMINI_API_KEY`，由 DSH 凭证机制按请求解析，插件不存储密钥；
- **种子权威**：每次启动都会把生效配置中的 `google` 路由与种子比对，缺失或不一致即覆写用户层。因此 Models 页对该路由的手工编辑会在下次启动被覆平；要自定义或移除请卸载本插件，或在 profile patch 中禁用本挂载行（`disabled: true`）。

## 安装

```powershell
dsh plugin --profile web add https://github.com/youmu129/dsh-gemini-provider
```

本地开发安装：先 `pnpm install && pnpm build`（link 安装不构建被链目录），再经 DSH **Plugins > Add plugin** 选择本目录，或 `dsh plugin --profile <name> add <本目录绝对路径>`。

## 使用

1. 安装后重启 profile，Models 页出现「Google Gemini」供应商与上表三个模型；
2. 在 **设置 > 凭证** 录入 `GEMINI_API_KEY`（或通过同名环境变量提供）；
3. 在模型选择器中选择模型，并选择 low / high / max 思考档位（max 即最高档）。
