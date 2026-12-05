'use strict';
// H6 · Stop (chamado pelo stop-checks.js)
// Ao fim do turno, se o Claude mexeu em código ou configuração de build: `tsc -b` e oxlint.
// Devolve as falhas para o stop-checks decidir.

const fs = require('fs');
const path = require('path');
const L = require('./lib');

const STEP_TIMEOUT_MS = 240000;

function summarize(output) {
  const all = output.split(/\r?\n/).filter((l) => l.trim());
  const relevant = all.filter((l) => /\berror\b|\bfailed\b|falh|erro|×|✗/i.test(l));
  return [...new Set((relevant.length ? relevant : all).slice(-60))].join('\n');
}

function steps(root) {
  const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  const oxlint = path.join(root, 'node_modules', 'oxlint', 'bin', 'oxlint');
  if (!fs.existsSync(tsc)) return [{ name: 'typecheck', missing: 'dependências não instaladas (rode npm install)' }];
  return [
    { name: 'tsc -b', cmd: process.execPath, args: [tsc, '-b'], cwd: root },
    fs.existsSync(oxlint)
      ? { name: 'oxlint', cmd: process.execPath, args: [oxlint], cwd: root }
      : { name: 'oxlint', missing: 'oxlint não instalado (rode npm install): o lint não rodou' },
  ];
}

/** @returns {{ ran: boolean, failures: string[], passed: string[], notes: string[] }} */
function check(evt) {
  const root = L.projectRoot(evt);
  const changed = L.readState(evt, 'pending-build', []);
  const result = { ran: false, failures: [], passed: [], notes: [] };
  if (!changed.length) return result;
  result.ran = true;

  const planned = steps(root);
  for (const step of planned) {
    if (step.missing) { result.notes.push(step.missing); continue; }
    const r = L.run(step.cmd, step.args, { cwd: step.cwd, timeout: STEP_TIMEOUT_MS });
    if (r.error && r.error.code === 'ETIMEDOUT') { result.notes.push(`${step.name} passou do tempo limite`); continue; }
    if (r.ok) result.passed.push(step.name);
    else result.failures.push(`### ${step.name}\n${summarize(r.out) || 'sem saída'}`);
  }
  // Só esquece as alterações se todas as etapas rodaram e passaram; etapa que não rodou (timeout,
  // dependência ausente) é refeita no próximo Stop.
  if (result.passed.length === planned.length) L.clearState(evt, 'pending-build');
  return result;
}

module.exports = { check };
