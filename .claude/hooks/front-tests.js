'use strict';
// H7 · Stop (chamado pelo stop-checks.js)
// Se o Claude mexeu em src/, roda só os testes ligados aos arquivos alterados (`vitest related`):
// o teste do próprio arquivo e os de quem o importa. Rápido o bastante para todo fim de turno.

const fs = require('fs');
const path = require('path');
const L = require('./lib');

function summarize(output) {
  const all = output.split(/\r?\n/).filter((l) => l.trim());
  const relevant = all.filter((l) => /FAIL|×|✗|AssertionError|Expected|Received|\berror\b|falh/i.test(l));
  return [...new Set((relevant.length ? relevant : all).slice(-60))].join('\n');
}

/** @returns {{ ran: boolean, failures: string[], passed: string[], notes: string[] }} */
function check(evt) {
  const root = L.projectRoot(evt);
  const result = { ran: false, failures: [], passed: [], notes: [] };
  // Arquivo apagado ou renomeado depois de editado não entra na lista.
  const changed = L.readState(evt, 'pending-tests', []).filter((rel) => fs.existsSync(path.join(root, rel)));
  if (!changed.length) {
    L.clearState(evt, 'pending-tests');
    return result;
  }
  result.ran = true;

  const vitest = path.join(root, 'node_modules', 'vitest', 'vitest.mjs');
  if (!fs.existsSync(vitest)) {
    result.notes.push('Vitest não instalado (rode npm install): testes não rodaram');
    return result;
  }
  const r = L.run(process.execPath, [vitest, 'related', '--run', '--passWithNoTests', ...changed], { cwd: root, timeout: 240000 });
  if (r.error && r.error.code === 'ETIMEDOUT') { result.notes.push('testes passaram do tempo limite'); return result; }
  if (r.ok) {
    result.passed.push('vitest related');
    L.clearState(evt, 'pending-tests');
  } else {
    result.failures.push(`### vitest related\n${summarize(r.out) || 'sem saída'}`);
  }
  return result;
}

module.exports = { check };
