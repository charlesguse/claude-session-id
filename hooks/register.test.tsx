import { expect, test } from 'claude-code/testing'

const UUID = '8a2f0792-a0c6-5927-a115-55e0276dd322'
const CSE = 'cse_01Dxqcda3DTdRwnwXrWeUwwF'
const SESSION = 'session_01Dxqcda3DTdRwnwXrWeUwwF'

// Each hook here stands for the engine, beneath the plugin.
function engine(on: any, remote: string | undefined, shell: Record<string, string> = {}) {
  on('command.register', () => ({ value: { command: 'session-id' } }))
  on('ui.status', () => ({ value: {} }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('env.get', (_: any, e: any) => ({
    value: e.name === 'CLAUDE_CODE_REMOTE_SESSION_ID' ? remote : shell[e.name],
  }))
  on('session.info', () => ({
    value: { transcriptPath: `/root/.claude/projects/-x/${UUID}.jsonl` },
  }))
}

// Stands for the clipboard: every text the mod copies.
function copies(on: any): string[] {
  const copied: string[] = []
  on('ui.copy', (_: any, e: any) => {
    copied.push(e.text)
    return { value: { isCopied: true } }
  })
  on('ui.toast', () => ({ value: {} }))
  return copied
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
    props: {} as any,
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
  const copied = copies(on)
  expect(await shown($, 'resume')).toBe('`claude --teleport ' + SESSION + '` (copied)')
  expect(copied).toEqual(['claude --teleport ' + SESSION])
})

test('a local session copies the resume command', async ($, on) => {
  engine(on, undefined)
  const copied = copies(on)
  expect(await shown($, 'resume')).toBe('`claude --resume ' + UUID + '` (copied)')
  expect(copied).toEqual(['claude --resume ' + UUID])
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

test('a remote id of another form falls back to the transcript id', async ($, on) => {
  engine(on, 'something-else')
  expect(await shown($)).toBe('`' + UUID + '`')
})

test('the band buttons copy the full id and the resume command', { options: { showBandResume: true } }, async ($, on) => {
  engine(on, CSE)
  const copied = copies(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({
    plugin: 'session-id',
    surface: 'desktop',
    component: 'AbovePrompt',
    props: {} as any,
    viewport: { columns: 30, rows: 40 },
  })
  await ui.press({ key: 'copy' })
  await ui.press({ key: 'copy-resume' })
  await ui.unmount()
  expect(copied).toEqual([SESSION, 'claude --teleport ' + SESSION])
})

// What a cloud session's shell hands a `claude` started in it, one at a time.
for (const name of ['CLAUDECODE', 'CLAUDE_CODE_CHILD_SESSION']) {
  test(`a claude started inside a cloud session keeps its own id (${name})`, async ($, on) => {
    engine(on, CSE, { [name]: '1' })
    expect(await shown($)).toBe('`' + UUID + '`')
  })
}

test('an empty marker does not count as nested', async ($, on) => {
  engine(on, CSE, { CLAUDECODE: '' })
  expect(await shown($)).toBe('`' + SESSION + '`')
})

test('a marker that cannot be read leaves the cloud id', async ($, on) => {
  on('command.register', () => ({ value: { command: 'session-id' } }))
  on('ui.status', () => ({ value: {} }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('env.get', (_: any, e: any) => {
    if (e.name !== 'CLAUDE_CODE_REMOTE_SESSION_ID') throw new Error('unreadable')
    return { value: CSE }
  })
  expect(await shown($)).toBe('`' + SESSION + '`')
})

// Whether the band draws its copy button, on a surface and renderer.
async function hasCopyButton($: any, surface: string, isFullscreen?: boolean): Promise<boolean> {
  await $.session.start({ cwd: '/', surface, isInteractive: true })
  const ui = await $.ui.mount({
    plugin: 'session-id',
    surface,
    component: 'AbovePrompt',
    props: {} as any,
    viewport: { columns: 200, rows: 40, ...(isFullscreen !== undefined && { isFullscreen }) },
  })
  const button = await ui.find({ type: 'Button' })
  await ui.unmount()
  return button !== undefined && button !== null
}

test('the desktop app always shows the copy button', async ($, on) => {
  engine(on, undefined)
  expect(await hasCopyButton($, 'desktop')).toBe(true)
})

test('the terminal shows the copy button in the fullscreen renderer', async ($, on) => {
  engine(on, undefined)
  expect(await hasCopyButton($, 'terminal', true)).toBe(true)
})

test('the terminal hides the copy button in the classic renderer', async ($, on) => {
  engine(on, undefined)
  expect(await hasCopyButton($, 'terminal', false)).toBe(false)
})

for (const name of ['CLAUDE_CODE_DISABLE_MOUSE', 'CLAUDE_CODE_DISABLE_MOUSE_CLICKS']) {
  test(`the terminal hides the copy button when ${name} is set`, async ($, on) => {
    engine(on, undefined, { [name]: '1' })
    expect(await hasCopyButton($, 'terminal', true)).toBe(false)
  })
}

test('a mouse variable set to 0 keeps the copy button', async ($, on) => {
  engine(on, undefined, { CLAUDE_CODE_DISABLE_MOUSE: '0' })
  expect(await hasCopyButton($, 'terminal', true)).toBe(true)
})

test('a terminal viewport that does not name its renderer keeps the copy button', async ($, on) => {
  engine(on, undefined)
  expect(await hasCopyButton($, 'terminal')).toBe(true)
})

// Claude Code reads these flags as 1/true/yes/on or 0/false/no/off.
for (const value of ['no', 'off', 'False']) {
  test(`a mouse variable set to ${value} keeps the copy button`, async ($, on) => {
    engine(on, undefined, { CLAUDE_CODE_DISABLE_MOUSE: value })
    expect(await hasCopyButton($, 'terminal', true)).toBe(true)
  })
}

test('a mouse variable set to yes hides the copy button', async ($, on) => {
  engine(on, undefined, { CLAUDE_CODE_DISABLE_MOUSE: 'yes' })
  expect(await hasCopyButton($, 'terminal', true)).toBe(false)
})

test('CLAUDE_CODE_DISABLE_MOUSE=0 overrides CLAUDE_CODE_DISABLE_MOUSE_CLICKS', async ($, on) => {
  engine(on, undefined, { CLAUDE_CODE_DISABLE_MOUSE: '0', CLAUDE_CODE_DISABLE_MOUSE_CLICKS: '1' })
  expect(await hasCopyButton($, 'terminal', true)).toBe(true)
})
