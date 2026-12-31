// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// PreToolUse-Hook von Claude Code: Links auf Claude-Code-Sessions sollen nicht versehentlich
// in Commits, Pull Requests oder anderen Diensten landen. Geprüft werden Aufrufe von git, gh
// und curl sowie Konnektoren (mcp__*): ihr Text und direkt angegebene Dateien (-F datei,
// --body-file datei, @datei, < datei, cat datei). Exit-Code 2 lehnt den Aufruf ab.
//
// Umwege über Skripte, Variablen oder kopierte Dateien erkennt der Hook bewusst nicht. Die
// fertige Commit-Nachricht prüft .githooks/commit-msg.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

const SESSION_LINK = /claude\.ai\\?\/code\\?\/session_[a-z0-9]/i
const SENDING_COMMAND = /\b(?:gh|curl|git\b.*\b(?:commit|tag|merge|notes))\b/s
const NAMED_FILE =
  /(?:\s-[a-zA-Z]*F|\s--(?:file|body-file|notes-file|input)|[@<]|\bcat\s)[\s=]*("[^"]+"|'[^']+'|[^\s"'<>|;&()]+)/g

function fileHasLink(path, cwd) {
  try {
    return SESSION_LINK.test(readFileSync(resolve(cwd, path), 'utf8'))
  } catch {
    return false // keine lesbare Datei
  }
}

function commandHasLink(command, cwd) {
  if (!SENDING_COMMAND.test(command)) return false
  if (SESSION_LINK.test(command)) return true
  return [...command.matchAll(NAMED_FILE)].some(([, path]) =>
    fileHasLink(path.replace(/^["']|["']$/g, '').replace(/^[^=]*=@/, ''), cwd),
  )
}

const { tool_name: tool, tool_input: input, cwd } = JSON.parse(readFileSync(0, 'utf8'))
const hasLink =
  tool === 'Bash'
    ? commandHasLink(input.command, cwd)
    : tool.startsWith('mcp__') && SESSION_LINK.test(JSON.stringify(input))

if (hasLink) {
  process.stderr.write(
    'Abgelehnt: Der Text oder die angegebene Datei enthält einen Link auf eine ' +
      'Claude-Code-Session. Entferne ihn (auch die Zeile „Claude-Session:“) und versuche es erneut.\n',
  )
  process.exitCode = 2
}
