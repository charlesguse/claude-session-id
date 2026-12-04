import { expect, test } from 'claude-code/testing'

const UUID = '8a2f0792-a0c6-5927-a115-55e0276dd322'
const CSE = 'cse_01Dxqcda3DTdRwnwXrWeUwwF'
const SESSION = 'session_01Dxqcda3DTdRwnwXrWeUwwF'

// Each hook here stands for the engine, beneath the plugin.
function engine(on: any, remote: string | undefined) {
  on('command.register', () => ({ value: { command: 'session-id' } }))
  on('ui.status', () => ({ value: {} }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('env.get', () => ({ value: remote }))
  on('session.info', () => ({
    value: { transcriptPath: `/root/.claude/projects/-x/${UUID}.jsonl` },
  }))
}

async function shown($: any, args = ''): Promise<string | undefined> {
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const r = await $.command.run({ command: 'session-id', args })
  return r?.text
}

// The band's words at a width in cells.
async function band($: any, columns: number): Promise<string | undefined> {
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({
    plugin: 'session-id',
    surface: 'desktop',
    component: 'AbovePrompt',
    props: {},
    viewport: { columns, rows: 40 },
  })
  const text = (await ui.find({ type: 'Text' }))?.text
  await ui.unmount()
  return text?.trim()
}

test('a cloud session shows the session_ id', async ($, on) => {
  engine(on, CSE)
  expect(await shown($)).toBe('`' + SESSION + '`')
})

test('a local session shows the transcript id', async ($, on) => {
  engine(on, undefined)
  expect(await shown($)).toBe('`' + UUID + '`')
})

test('a cloud session copies the teleport command', async ($, on) => {
  engine(on, CSE)
  on('ui.copy', () => ({ value: { isCopied: true } }))
  on('ui.toast', () => ({ value: {} }))
  expect(await shown($, 'resume')).toBe('`claude --teleport ' + SESSION + '` (copied)')
})

test('a local session copies the resume command', async ($, on) => {
  engine(on, undefined)
  on('ui.copy', () => ({ value: { isCopied: true } }))
  on('ui.toast', () => ({ value: {} }))
  expect(await shown($, 'resume')).toBe('`claude --resume ' + UUID + '` (copied)')
})

test('a narrow band tells cloud sessions apart', async ($, on) => {
  engine(on, CSE)
  expect(await band($, 200)).toBe('Session ID: ' + SESSION)
  expect(await band($, 60)).toBe(SESSION)
  expect(await band($, 30)).toBe('…XrWeUwwF')
})

test('a narrow band shows a local id by its first group', async ($, on) => {
  engine(on, undefined)
  expect(await band($, 30)).toBe('8a2f0792')
})
