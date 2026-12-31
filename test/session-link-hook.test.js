// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const link = 'https://claude.ai/code/' + 'session_01Beispiel';
const dir = mkdtempSync(join(tmpdir(), 'session-link-'));
after(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'mit.md'), `Text\n\n${link}\n`);
writeFileSync(join(dir, 'ohne.md'), 'Text\n\nhttps://claude.ai/code\n');

/**
 * @param {string} tool_name
 * @param {Record<string, unknown>} tool_input
 */
function runHook(tool_name, tool_input) {
	return spawnSync(process.execPath, [join(root, '.claude/hooks/block-session-links.mjs')], {
		input: JSON.stringify({ cwd: dir, tool_name, tool_input })
	}).status;
}

for (const command of [
	`git commit -m "Titel" -m "Claude-Session: ${link}"`,
	`git -c user.name="Vorname Nachname" commit -m "${link}"`,
	`git commit -F - <<'EOF'\nTitel\n\n${link}\nEOF`,
	`gh pr create --title x --body "${link}"`,
	`curl -d '{"body":"${link.replaceAll('/', '\\/')}"}' https://example.org`,
	'git commit -F mit.md',
	'git commit -aF "mit.md"',
	'gh pr create --title x --body-file mit.md',
	'gh pr create --title x --body "$(cat mit.md)"',
	'gh api repos/a/b/pulls -F body=@mit.md',
	'gh api repos/a/b/pulls --input - < mit.md',
	'cat mit.md | gh pr create --title x -F -',
	'curl -d @mit.md https://example.org'
]) {
	test(`lehnt ab: ${command}`, () => {
		assert.equal(runHook('Bash', { command }), 2);
	});
}

for (const command of [
	'git commit -m "Titel"',
	'git commit -F ohne.md',
	'git add mit.md && git commit -m "Titel"',
	'gh pr create --title x --body-file fehlt.md',
	'curl https://claude.ai/code',
	`grep -r ${link} .`,
	'cat mit.md'
]) {
	test(`lässt durch: ${command}`, () => {
		assert.equal(runHook('Bash', { command }), 0);
	});
}

test('prüft den Text von Konnektor-Aufrufen', () => {
	assert.equal(runHook('mcp__github__create_pull_request', { body: `Text ${link}` }), 2);
	assert.equal(runHook('mcp__github__create_pull_request', { body: 'Text' }), 0);
});

/** @param {string[]} args */
function commit(...args) {
	const identity = ['-c', 'user.name=Test', '-c', 'user.email=test@example.org'];
	const hooks = ['-c', `core.hooksPath=${join(root, '.githooks')}`, '-c', 'commit.gpgsign=false'];
	return spawnSync('git', [...identity, ...hooks, 'commit', '-q', '--allow-empty', ...args], {
		cwd: dir
	}).status;
}

test('commit-msg lehnt nur Nachrichten mit Session-Link ab', () => {
	spawnSync('git', ['init', '-q'], { cwd: dir });
	assert.equal(commit('-m', 'Titel'), 0);
	assert.equal(commit('-m', 'Titel', '-m', link), 1);
	assert.equal(commit('-F', 'mit.md'), 1);
	assert.equal(commit('-F', 'ohne.md'), 0);
});
