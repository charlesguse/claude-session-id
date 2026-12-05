# session-id

A Claude Code mod that keeps the current session id in view, so you don't have
to run `/status` to find it. `/status` can't run mid-turn, and this mod still works then.

## What it adds

- **A band above the prompt** that shows `Session ID: <id>` and a `⧉` button
  that copies the id. An optional `>_` button copies the resume command:
  `claude --resume <id>`, or `claude --teleport <id>` in a cloud session.

  The band always stays one row. As the window narrows it drops the
  `Session ID:` label, and then shows a short form: the first 8 characters, or the last 8 of a
  cloud id. The buttons
  still copy the full id.
- **A right-click menu item** in the desktop app, *Copy Session ID*, plus an
  optional *Copy resume command*. For now it appears in local sessions
  only: in a cloud session the app does not ask mods for menu rows, so use
  the band's button or `/session-id copy` there.
- **`/session-id`** prints the id for you only. The model never sees it, and it
  costs no tokens. `/session-id copy` also copies the id, and
  `/session-id resume` copies the resume command.

## Settings

The band and the menu item are on by default. The resume extras and copy-on-command are off. You can change these when
you install the mod or later in the plugin's settings.

| Setting | Default | What it does |
| --- | --- | --- |
| `showBand` | on | The band above the prompt |
| `showBandResume` | off | The `>_` resume button on the band |
| `showMenuItem` | on | The right-click menu item(s) |
| `showResumeItem` | off | *Copy resume command* in the right-click menu |
| `copyOnCommand` | off | Every `/session-id` also copies the id |

## Install

At the prompt of a terminal session:

```
/plugin install session-id --marketplace charlesguse/claude-session-id
```

Answer `y` to add the marketplace, then pick a scope. User scope is the
first choice.

From a shell:

```
claude plugin install session-id --marketplace charlesguse/claude-session-id
```

In the desktop app, click **+** next to the prompt box, then **Plugins**, then
**Add marketplace** with `charlesguse/claude-session-id`, then **Add plugin**.

## Notes

In a cloud session the id is the one in the session's URL,
`session_…`, and the resume command is `claude --teleport` with it.
Everywhere else the id is the transcript file's name, the id
`claude --resume` takes. That includes a `claude` you start from a shell
inside a cloud session: it is a session of its own.

### Buttons in the terminal

The terminal only passes clicks to Claude Code in its fullscreen renderer, so
the band's buttons only appear there. In the classic renderer the band shows
the id alone, and `/session-id copy` copies it.

To turn on clicks, run `/tui fullscreen` in any session. Claude Code saves the
choice and restarts in the fullscreen renderer. `/tui default` switches back.
The buttons also stay hidden while `CLAUDE_CODE_DISABLE_MOUSE` or
`CLAUDE_CODE_DISABLE_MOUSE_CLICKS` is set, since those turn clicks off. See
[Fullscreen rendering](https://code.claude.com/docs/en/fullscreen) for more.

The mod has been tested in the desktop app's local sessions, in cloud
sessions, and in the terminal on Windows. VS Code is not tested yet.

## License

MIT
