// host 半面入口：settings 播种器（种子权威，与 dsh-openrouter /
// dsh-opencode / dsh-zhipu / dsh-kimi / dsh-aliyun-bailian-provider 同款
// 机制，无用量 pill）。
//
// 本插件不拥有 `llm-pi-ai` 行（patch 层对目标行是整行替换 `config`，多个
// bundle 的 providers 无法合并），改在每次启动、全部条目挂载 settle 后读
// 生效配置，比对 google 路由与种子：缺失或不一致即经 settings 服务把
// 种子覆写进用户层（profile cordis.patch.yml）——与 Web Models 页「自定义
// 模型 API」完全同一条写入路径（update → mergeLayers，按 provider 键合并，
// 只覆写本路由、不整段覆盖）。种子因此是该路由的唯一事实源：模型跟进只需
// 改种子，重启即自动同步生效配置；代价是用户在 Models 页对该路由的编辑会在
// 下次启动被种子覆平——要自定义或移除请卸载本插件，或在 patch 中禁用本
// 挂载行（disabled: true）。
//
// 路由键取 pi-ai 内置目录的 `google`：目录提供端点/协议/兼容检测的
// 默认值，显式 models 列表把供给目录替换为种子列出的 Gemini 4 家族四模型。
// baseURL 显式声明为 https://generativelanguage.googleapis.com/v1beta
// （与安装版目录默认值一致）；协议 google-generative-ai（Gemini 原生
// generateContent/streamGenerateContent，非 OpenAI 兼容端点）。该协议不读取
// profile 的任何 compat 开关（strict 工具采样由模型 id 把关——gemini ≥ 3
// 支持，工具声明 json_schema constrainedSampling 才进 VALIDATED 模式），
// 故种子不声明 compat。
//
// 已知代价（与用户手动使用一次 Models 页相同）：播种会把当时生效的
// providers 全量快照进用户层；此后其他 bundle 层对该字典的更新被这份
// 快照遮蔽，直至用户手动编辑用户层文件。
//
// 凭证不落配置：路由经 apiKeyEnv 引用 GEMINI_API_KEY，由 harness
// 凭证机制按请求解析。

import { isDeepStrictEqual } from 'node:util'

/** The settings namespace (= profile entry id) of the pi-ai adapter row. */
const NS = 'llm-pi-ai'

/** The provider route this plugin seeds (exported for tests). */
export const ROUTE = 'google'

/** One seeded model; fields follow PiAiProviderProfile's model entry. */
interface SeedModel {
  id: string
  name: string
  contextWindow: number
  maxTokens: number
  input: string[]
  /**
   * 推理档位 → 线上值。声明的档位可选；未声明的档位被 llm-pi-ai 钉为
   * 不支持。`off: null` 表示 off 可选但不指定线上值（pi-ai 读作「支持、
   * 不发送」，google-generative-ai 对档位控制型模型发送 thinkingBudget 0）。
   */
  reasoningEfforts: Record<string, string | null>
}

/** The seeded provider profile; fields follow @deepseek-ai/dsh-llm-pi-ai's PiAiProviderProfile. */
interface SeedProfile {
  displayName: string
  apiKeyEnv: string
  api: string
  baseURL: string
  reasoning: string
  models: SeedModel[]
}

/**
 * The google route: the four Gemini 4 family models below, in picker order.
 *
 * 排序（2026-12-12）：按厂商官方能力定位由高到低——Carbon（现任旗舰，
 * 最难的推理与长程 agentic 工作）> Neon（快速前沿级编码与知识工作）>
 * Hydrogen（日常编码与 agentic 工作流）> Argon（上一代旗舰，models.dev
 * 已标 deprecated，由 Carbon 接替；按需求保留在家族清单末位）。
 *
 * 规格来源（2026-12-12 核实）：models.dev 的 google 供应商条目给出上下文 /
 * 最大输出 / 输入模态 / 推理档位，并与安装版 pi-ai 目录的 google 同 id 条目
 * 交叉校准（gemini-4-argon 在运行版 1.3.0 与 npm 版 1.5.2 目录均逐字段一致）。
 * 输入模态按 llm-pi-ai profile 词汇（仅 text / image）声明为 text+image。
 * carbon / neon / hydrogen 尚未进入安装版目录，按 models.dev 手工声明。
 *
 * 两处对 models.dev 的有意偏离：
 * - neon / hydrogen 线上列出 xhigh，但安装版 pi-ai 的 google-generative-ai
 *   档位分发（resolveGoogleThinkingLevel）只接受 minimal/low/medium/high，
 *   声明 xhigh 会在请求时抛错；故不声明 xhigh，llm-pi-ai 把它钉为不支持，
 *   xhigh 请求被钳到 high。
 * - off 沿用目录 argon 条目的无值声明（off: null）：off 可选、不发送
 *   档位值，与目录对 Gemini 4 家族的校准一致。
 */
const PROFILE: SeedProfile = {
  displayName: 'Google Gemini',
  apiKeyEnv: 'GEMINI_API_KEY',
  api: 'google-generative-ai',
  baseURL: 'https://generativelanguage.googleapis.com/v1beta',
  // 路由级默认推理等级：全部种子模型均支持 high
  reasoning: 'high',
  models: [
    {
      // Gemini 4 Carbon（2026-11-10 上线）：现任旗舰，面向复杂软件工程、
      // 深度数学/科学与长程自主 agent；档位 low/medium/high。最大输出
      // 32768 取 models.dev google 条目（OpenRouter 目录对同模型列 65536，
      // 直连端点以 google 条目为准）。
      id: 'gemini-4-carbon',
      name: 'Gemini 4 Carbon',
      contextWindow: 1048576,
      maxTokens: 32768,
      input: ['text', 'image'],
      reasoningEfforts: { off: null, low: 'low', medium: 'medium', high: 'high' },
    },
    {
      // Gemini 4 Neon（2026-11-18 上线）：快速前沿级编码、知识工作与科学
      // 工作流；线上档位 low/medium/high/xhigh，xhigh 不声明（见 PROFILE
      // 注释：安装版 pi-ai 的 google 分发不支持）。
      id: 'gemini-4-neon',
      name: 'Gemini 4 Neon',
      contextWindow: 1048576,
      maxTokens: 65536,
      input: ['text', 'image'],
      reasoningEfforts: { off: null, low: 'low', medium: 'medium', high: 'high' },
    },
    {
      // Gemini 4 Hydrogen（2026-11-12 上线）：日常编码与 agentic 工作流；
      // 线上档位 low/medium/high/xhigh，xhigh 不声明（同 Neon）。
      id: 'gemini-4-hydrogen',
      name: 'Gemini 4 Hydrogen',
      contextWindow: 1048576,
      maxTokens: 65536,
      input: ['text', 'image'],
      reasoningEfforts: { off: null, low: 'low', medium: 'medium', high: 'high' },
    },
    {
      // Gemini 4 Argon（2026-10-13 上线，models.dev 标 deprecated）：上一代
      // 旗舰，由 Carbon 接替；规格与安装版 pi-ai 目录（1.3.0 / 1.5.2）同 id
      // 条目逐字段一致（1M 上下文 / 32768 最大输出 / low/medium/high / off 无值）。
      id: 'gemini-4-argon',
      name: 'Gemini 4 Argon',
      contextWindow: 1048576,
      maxTokens: 32768,
      input: ['text', 'image'],
      reasoningEfforts: { off: null, low: 'low', medium: 'medium', high: 'high' },
    },
  ],
}

/**
 * 播种判定：生效 providers 里本路由缺失、或与种子不深度一致（无论来自哪个
 * 层：滞后快照、用户在 Models 页的编辑、其他 bundle 的同名注册）即需要覆写；
 * 写入按 provider 键合并，只影响 google 这一个路由。
 * @param providers 生效配置的 providers 字典（describe().value.providers）。
 * @returns 是否需要播种/覆写。
 */
export function shouldSeed(providers: unknown): boolean {
  const route =
    typeof providers === 'object' && providers !== null
      ? (providers as Record<string, unknown>)[ROUTE]
      : undefined
  return !isDeepStrictEqual(route, PROFILE)
}

/**
 * 种子 profile 的深拷贝（导出供测试断言形状；调用方拿到独立副本）。
 * @returns google 的 PiAiProviderProfile。
 */
export function seedProfile(): SeedProfile {
  return structuredClone(PROFILE)
}

export const name = 'dsh-gemini-provider'

export function apply(ctx: any): void {
  // 等 loader settle 再读生效配置：apply 时 llm-pi-ai 可能尚未 ACTIVE，
  // describe() 会过滤非 ACTIVE 条目导致误判「组合里没有该适配器」。
  void ctx.loader.await().then(seed).catch(report)

  async function seed(): Promise<void> {
    // settings 为可选依赖（组合里可能没有 dsh-settings），缺失时告警跳过
    const settings = ctx.get('settings')
    if (settings === undefined) {
      ctx.logger.warn('dsh-gemini-provider: settings 服务不可用，跳过 provider 播种（需要 dsh-base 组合）')
      return
    }
    const descriptor = settings.describe().find((row: { ns: string }) => row.ns === NS)
    if (descriptor === undefined) {
      ctx.logger.warn(`dsh-gemini-provider: 组合中没有活跃的 ${NS} 条目，跳过 provider 播种`)
      return
    }
    if (!shouldSeed((descriptor.value ?? {}).providers)) return
    // 无 expectedRevision：启动期没有交互写入方，last-write-wins 即正确语义
    await settings.update(NS, { providers: { [ROUTE]: seedProfile() } })
    ctx.logger.info(`dsh-gemini-provider: ${ROUTE} 缺失或与种子不一致，已覆写为种子到用户层（profile cordis.patch.yml）`)
  }

  function report(error: unknown): void {
    // 播种失败不阻断启动：路由缺失的后果（UNKNOWN_MODEL）比整进程退出轻
    ctx.logger.warn('dsh-gemini-provider: provider 播种失败')
    ctx.logger.warn(error)
  }
}
