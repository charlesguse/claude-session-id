import type { Register } from 'claude-code'

const GLYPH = '⧉' // copy-like icon
const TERMINAL = '>_' // terminal prompt: copies the resume command

let id = ''
// Whether the person turned the terminal's mouse clicks off with
// CLAUDE_CODE_DISABLE_MOUSE or CLAUDE_CODE_DISABLE_MOUSE_CLICKS.
let isMouseOff = false

// Whether this process was started from a shell that a Claude session runs:
// such a shell sets these two to 1, and the session's own process has neither.
// A read that fails counts as not set, so a cloud session keeps its cloud id.
async function isNested($: any): Promise<boolean> {
  try {
    return !!(await $.env.get('CLAUDECODE')) || !!(await $.env.get('CLAUDE_CODE_CHILD_SESSION'))
  } catch {
    return false
  }
}

// In a cloud session, the id /status shows: the remote session id, which the
// environment carries as `cse_<x>` and /status spells `session_<x>`. Otherwise
// the transcript file's name; session.start's own session_id is the fallback.
// A `claude` started inside a cloud session's shell inherits that variable
// but is a session of its own, so it keeps its transcript id.
async function findId($: any, e: any): Promise<string> {
  try {
    const remote = await $.env.get('CLAUDE_CODE_REMOTE_SESSION_ID')
    if (remote?.startsWith('cse_') && !(await isNested($))) return 'session_' + remote.slice(4)
  } catch {}
  try {
    const info = await $.session.info()
    const m = /([0-9a-f-]{36})\.jsonl$/i.exec(info.transcriptPath ?? '')
    if (m?.[1]) return m[1]
  } catch {}
  return e?.session_id ?? ''
}

// The command that opens the session again from a terminal: a cloud session
// is brought down with --teleport, any other is resumed by its transcript id.
function resumeCommand(): string {
  return id.startsWith('session_') ? `claude --teleport ${id}` : `claude --resume ${id}`
}

// The id in 8 characters. A transcript id's first group, as git does. A cloud
// id starts with `session_` and then characters that sessions made close
// together share, so its last 8 tell them apart.
function shortId(): string {
  return id.startsWith('session_') ? '…' + id.slice(-8) : id.slice(0, 8)
}

// A flag as Claude Code reads it: true for 1/true/yes/on, false for
// 0/false/no/off, and undefined when it is missing, unrecognised or its read
// fails. Takes the read itself: $.env.get needs a literal name.
async function readFlag(read: () => Promise<string | undefined>): Promise<boolean | undefined> {
  try {
    const v = ((await read()) ?? '').trim().toLowerCase()
    if (['1', 'true', 'yes', 'on'].includes(v)) return true
    if (['0', 'false', 'no', 'off'].includes(v)) return false
    return undefined
  } catch {
    return undefined
  }
}

// Whether a click on the band reaches the mod. The terminal hears the mouse
// only in its fullscreen renderer (`/tui fullscreen`), and only while the
// person hasn't turned mouse input off. The desktop app always hears clicks.
// A viewport that doesn't say which renderer it is keeps the buttons.
function canClick(e: any): boolean {
  if (e?.surface !== 'terminal') return true
  return e.viewport?.isFullscreen !== false && !isMouseOff
}

async function copy($: any, text: string, surface?: string) {
  const r = await $.ui.copy({ text, surface })
  await $.ui.toast(r.isCopied ? 'Copied' : `Copy failed: ${r.reason}`)
}

// What the band shows for a width in cells: the full label, then the id
// alone, then its short form.
function bandText(columns: number | undefined, buttons: number): string {
  if (columns === undefined) return `Session ID: ${id}`
  // Each button with its padding and a margin, and a 30% allowance: the app's
  // cell count ran wider than the room a slim desktop window really had.
  const room = Math.floor(columns * 0.7) - 6 * buttons
  const full = `Session ID: ${id}`
  if (room >= full.length) return full
  if (room >= id.length) return id
  return shortId()
}

export const register: Register = (on, options) => {
  // Each option defaults to its manifest default when unset.
  const showBand = options?.showBand !== false
  const showMenuItem = options?.showMenuItem !== false
  const showResumeItem = options?.showResumeItem === true
  const showBandResume = options?.showBandResume === true
  const copyOnCommand = options?.copyOnCommand === true

  on('session.start', async ($, e, next) => {
    id = await findId($, e)
    // As Claude Code decides: CLAUDE_CODE_DISABLE_MOUSE wins whenever it is
    // set either way, and CLAUDE_CODE_DISABLE_MOUSE_CLICKS counts only if not.
    const mouse = await readFlag(() => $.env.get('CLAUDE_CODE_DISABLE_MOUSE'))
    const clicks = await readFlag(() => $.env.get('CLAUDE_CODE_DISABLE_MOUSE_CLICKS'))
    isMouseOff = mouse ?? clicks ?? false
    await $.command.register({
      name: 'session-id',
      description: 'Print the session id (copy: also copy it; resume: copy the resume command)',
    })
    $.ui.status(undefined)
    return next(e)
  })

  // Slash command: prints for the person only, the model never reads it.
  on('command.run', { command: 'session-id' }, async ($, e) => {
    const arg = (e.args ?? '').trim()
    const isResume = arg === 'resume'
    const isCopy = isResume || copyOnCommand || arg === 'copy'
    const shown = isResume ? resumeCommand() : id
    if (isCopy) await copy($, shown)
    return {
      text: id ? `\`${shown}\`${isCopy ? ' (copied)' : ''}` : 'not found',
      isTextDisplayOnly: true,
    }
  })

  // Band above the prompt: always one row, shrinking with the width.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (!showBand || !id || e.props.hasSurvey) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    // Buttons nobody can click are left off; /session-id copy still copies.
    const hasButtons = canClick(e)
    const buttons = hasButtons ? (showBandResume ? 2 : 1) : 0
    return (
      <Box>
        <Text dimColor wrap="truncate-end">
          {bandText(e.viewport?.columns, buttons)}
          {hasButtons ? ' ' : ''}
        </Text>
        {hasButtons && (
          <Button key="copy" label={GLYPH} onPress={(p: any) => copy($, id, p.surface)} />
        )}
        {hasButtons && showBandResume && (
          <Button
            key="copy-resume"
            label={TERMINAL}
            onPress={(p: any) => copy($, resumeCommand(), p.surface)}
          />
        )}
      </Box>
    )
  })

  // Right-click menu rows.
  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    if (!showMenuItem || !id) return next(e)
    const { Box, Button } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        <Button key="copy-id" onPress={(p: any) => copy($, id, p.surface)}>
          Copy Session ID
        </Button>
        {showResumeItem && (
          <Button
            key="copy-resume"
            onPress={(p: any) => copy($, resumeCommand(), p.surface)}
          >
            Copy resume command
          </Button>
        )}
      </Box>
    )
  })
}
