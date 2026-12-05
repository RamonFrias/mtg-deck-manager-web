'use strict';
// H5 · PostToolUse (Write|Edit|MultiEdit)
// Formata só o arquivo alterado: Prettier e, para .ts/.tsx, oxlint --fix.
// Problema na formatação vira aviso (systemMessage); nunca bloqueia.

const fs = require('fs');
const path = require('path');
const L = require('./lib');

const PRETTIER = /\.(tsx?|jsx?|mjs|cjs|css|html|json|md|ya?ml)$/;
const LINT = /\.(tsx?|jsx?)$/;

function warn(text) { L.emit({ systemMessage: `[format-on-edit] ${text}` }); }

L.main((evt) => {
  const rel = L.relPath(evt, L.filePath(evt));
  if (!rel || rel.split('/').some((p) => L.SKIP_DIRS.has(p))) return;
  if (rel.startsWith('.claude/') || !PRETTIER.test(rel) || rel.endsWith('package-lock.json')) return;

  const root = L.projectRoot(evt);
  const prettier = path.join(root, 'node_modules', 'prettier', 'bin', 'prettier.cjs');
  if (!fs.existsSync(prettier)) return warn(`Prettier não instalado: rode npm install. ${rel} não foi formatado.`);

  const p = L.run(process.execPath, [prettier, '--write', '--log-level', 'warn', rel], { cwd: root, timeout: 30000 });
  if (!p.ok) return warn(`Prettier falhou em ${rel}: ${p.out.trim().slice(0, 300)}`);

  if (!LINT.test(rel)) return;
  const oxlint = path.join(root, 'node_modules', 'oxlint', 'bin', 'oxlint');
  if (!fs.existsSync(oxlint)) return;
  const o = L.run(process.execPath, [oxlint, '--fix', rel], { cwd: root, timeout: 30000 });
  if (!o.ok) warn(`oxlint encontrou problemas em ${rel}:\n${o.out.trim().slice(0, 800)}`);
});
