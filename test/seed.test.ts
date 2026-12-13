// 播种器静态与 apply 级校验：
// 1. 种子 profile 满足 llm-pi-ai 路由的硬性要求（api、baseURL、非空
//    models —— 缺失会提交到 Host 才被拒）；
// 2. 规格基准守卫：种子恰为三个 Gemini 4 家族模型，关键字段与 models.dev
//    google 条目 / 安装版 pi-ai 目录同 id 条目一致（模型跟进改种子时须同步本基准）；
// 3. patch 不目标 `llm-pi-ai` 行（多 bundle 覆盖问题的回归守卫）；
// 4. shouldSeed 判定：路由缺失或与种子不深度一致（任意层来源）即覆写，
//    深度一致才跳过；
// 5. apply 级守卫：不一致经 settings 覆写为种子、一致不写、缺 settings /
//    缺 llm-pi-ai 条目时告警跳过不抛错。
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply, name, ROUTE, seedProfile, shouldSeed } from '../src/index.ts'

const root = fileURLToPath(new URL('..', import.meta.url))

test('seed profile satisfies the route requirements', () => {
  const profile = seedProfile()
  assert.ok(profile.api.length > 0, 'api 必填')
  assert.ok(/^https?:\/\//.test(profile.baseURL), 'baseURL 必须是 http(s) URL')
  assert.ok(profile.apiKeyEnv.length > 0, 'apiKeyEnv 必填（凭证引用名）')
  assert.ok(profile.models.length > 0, '至少一个模型，否则 Host 以 resolves no models 拒绝')
  for (const model of profile.models) {
    assert.ok(model.id.length > 0, '模型 id 必填')
    assert.ok(model.contextWindow > 0, '模型 contextWindow 必须为正')
    assert.ok(model.maxTokens > 0, '模型 maxTokens 必须为正')
    assert.ok(model.input.length > 0, '模型 input 非空')
    assert.ok(Object.keys(model.reasoningEfforts).length > 0, '模型需声明推理等级映射')
  }
})

test('seed offers exactly the three Gemini 4 family models with the documented specs', () => {
  const profile = seedProfile()
  assert.equal(ROUTE, 'google')
  assert.equal(profile.displayName, 'Google Gemini')
  assert.equal(profile.apiKeyEnv, 'GEMINI_API_KEY')
  assert.equal(profile.api, 'google-generative-ai')
  assert.equal(profile.baseURL, 'https://generativelanguage.googleapis.com/v1beta')
  // 路由级默认推理等级：全部种子模型均支持 high
  assert.equal(profile.reasoning, 'high')

  // 恰为这三个模型；顺序即选择器顺序：按厂商官方能力定位由高到低
  // （现任旗舰 Carbon → 快速前沿 Neon → 日常 Hydrogen；上代旗舰 Argon 已移除）
  assert.deepEqual(profile.models.map((m) => m.id), [
    'gemini-4-carbon',
    'gemini-4-neon',
    'gemini-4-hydrogen',
  ])
  const byId = new Map(profile.models.map((m) => [m.id, m]))

  // 规格据 models.dev google 条目（2026-12-12 核实）。档位 low/medium/high：
  // off 按 2026-12-13 需求移除；neon/hydrogen 线上另有 xhigh，但安装版 pi-ai
  // 的 google 分发只接受 minimal/low/medium/high，故不声明（请求被钳到 high）。
  // google-generative-ai 协议不读取 profile compat 开关，种子不声明 compat。
  const EFFORTS = { low: 'low', medium: 'medium', high: 'high' }
  const expected: Record<string, { name: string, contextWindow: number, maxTokens: number }> = {
    'gemini-4-carbon': { name: 'Gemini 4 Carbon', contextWindow: 1048576, maxTokens: 32768 },
    'gemini-4-neon': { name: 'Gemini 4 Neon', contextWindow: 1048576, maxTokens: 65536 },
    'gemini-4-hydrogen': { name: 'Gemini 4 Hydrogen', contextWindow: 1048576, maxTokens: 65536 },
  }
  assert.deepEqual([...byId.keys()].sort(), Object.keys(expected).sort(), '模型集合应与基准一致')
  for (const [id, spec] of Object.entries(expected)) {
    const model = byId.get(id)!
    assert.equal(model.name, spec.name, `${id} name`)
    assert.equal(model.contextWindow, spec.contextWindow, `${id} contextWindow`)
    assert.equal(model.maxTokens, spec.maxTokens, `${id} maxTokens`)
    assert.deepEqual(model.input, ['text', 'image'], `${id} input`)
    assert.deepEqual(model.reasoningEfforts, EFFORTS, `${id} reasoningEfforts`)
    assert.equal((model as { compat?: unknown }).compat, undefined, `${id} 不应声明 compat`)
  }
  // 路由默认档位须被每个模型支持（否则 Host 描述模型时丢弃默认值）
  for (const model of profile.models) {
    assert.ok(Object.keys(model.reasoningEfforts).includes(profile.reasoning), `${model.id} 应支持路由默认档位 ${profile.reasoning}`)
  }
})

test('patch inserts own row and never targets the llm-pi-ai row', () => {
  const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8')
  assert.ok(patch.includes('- id: dsh-gemini-provider'), 'patch 应插入 dsh-gemini-provider 自身挂载行')
  assert.ok(!/^\s*-\s+id:\s*llm-pi-ai\s*$/m.test(patch),
    'patch 不得目标 llm-pi-ai 行（整行替换会覆盖其他 bundle 的 providers）')
})

test('shouldSeed overwrites when the route is missing or does not match the seed', () => {
  // 缺失 / 其他路由 → 需要播种
  assert.equal(shouldSeed(undefined), true)
  assert.equal(shouldSeed({}), true)
  assert.equal(shouldSeed({ 'kimi-coding-plan': {} }), true)
  // 与种子深度一致（无论来自哪个层）才跳过
  assert.equal(shouldSeed({ google: seedProfile() }), false)
  // 存在但不匹配：空对象 / 多余模型（目录全量）/ 滞后快照（含 argon 与 off 的
  // 旧四模型种子）/ 仅顺序不同 / 用户编辑 → 覆写为种子
  assert.equal(shouldSeed({ google: {} }), true)
  const extra = seedProfile()
  extra.models.push({ ...extra.models[0], id: 'gemini-3.8-flash' })
  assert.equal(shouldSeed({ google: extra }), true)
  assert.equal(shouldSeed({ google: legacyFourModelSeed() }), true)
  const reordered = seedProfile()
  reordered.models.reverse()
  assert.equal(shouldSeed({ google: reordered }), true)
  const edited = seedProfile()
  edited.displayName = 'My Gemini'
  assert.equal(shouldSeed({ google: edited }), true)
})

test('seed overwrites a mismatched route through the settings service', async () => {
  // apply 级守卫：生效路由与种子不一致（如用户层仍是旧版四模型快照）时经
  // settings.update 按 provider 键覆写为种子；一致时不产生写入。
  const updates: Array<[string, unknown]> = []
  const stale = legacyFourModelSeed()
  const makeSettings = (mismatch: boolean) => ({
    describe: () => [
      { ns: 'llm-pi-ai', value: { providers: { google: mismatch ? stale : seedProfile() } } },
    ],
    update: async (ns: string, patch: unknown) => {
      updates.push([ns, patch])
    },
  })
  const makeCtx = (mismatch: boolean) => ({
    logger: { warn: () => {}, info: () => {} },
    loader: { await: async () => {} },
    get: (n: string) => (n === 'settings' ? makeSettings(mismatch) : undefined),
  })
  // 不一致 → 恰好写入一次，payload 为种子
  apply(makeCtx(true))
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(updates.length, 1, '不匹配时应恰好写入一次')
  const [ns, patch] = updates[0] as [string, { providers: Record<string, unknown> }]
  assert.equal(ns, 'llm-pi-ai')
  assert.deepEqual(patch.providers[ROUTE], seedProfile())
  // 一致 → 不再写入
  apply(makeCtx(false))
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(updates.length, 1, '与种子一致时不应写入')
  assert.equal(name, 'dsh-gemini-provider')
})

test('seed skips quietly when settings or the pi-ai row is absent', async () => {
  const warnings: unknown[] = []
  const baseCtx = {
    logger: { warn: (msg: unknown) => warnings.push(msg), info: () => {} },
    loader: { await: async () => {} },
  }
  // 缺 settings 服务 → 告警跳过，不抛错
  apply({ ...baseCtx, get: () => undefined })
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(warnings.length, 1)
  // 有 settings 但组合无活跃 llm-pi-ai 条目 → 告警跳过，不写入
  const updates: unknown[] = []
  apply({
    ...baseCtx,
    get: (n: string) => n === 'settings'
      ? { describe: () => [], update: async (...args: unknown[]) => { updates.push(args) } }
      : undefined,
  })
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(warnings.length, 2)
  assert.equal(updates.length, 0)
})

/**
 * 旧版种子快照：仍含 gemini-4-argon 与 off 档位的四模型种子，模拟已播种到
 * 用户层的旧配置（重启后应被当前三模型种子覆写）。
 */
function legacyFourModelSeed() {
  const legacy = seedProfile()
  legacy.models.push({
    id: 'gemini-4-argon',
    name: 'Gemini 4 Argon',
    contextWindow: 1048576,
    maxTokens: 32768,
    input: ['text', 'image'],
    reasoningEfforts: { off: null, low: 'low', medium: 'medium', high: 'high' },
  })
  for (const model of legacy.models) {
    model.reasoningEfforts = { off: null, ...model.reasoningEfforts }
  }
  return legacy
}
