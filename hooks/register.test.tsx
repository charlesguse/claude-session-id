import { expect, test } from 'claude-code/testing'

const UUID = '8a2f0792-a0c6-5927-a115-55e0276dd322'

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

async function shown($: any): Promise<string | undefined> {
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const r = await $.command.run({ command: 'session-id', args: '' })
  return r?.text
}

test('a cloud session shows the session_ id', async ($, on) => {
  engine(on, 'cse_01Dxqcda3DTdRwnwXrWeUwwF')
  expect(await shown($)).toBe('`session_01Dxqcda3DTdRwnwXrWeUwwF`')
})

test('a local session shows the transcript id', async ($, on) => {
  engine(on, undefined)
  expect(await shown($)).toBe('`' + UUID + '`')
})
