'use strict';
// Apoio aos hooks H6 e H7 · PostToolUse (Write|Edit|MultiEdit)
// Anota o que o Claude alterou nesta sessão, para os checks do Stop rodarem só o necessário:
// - "pending-build": código e configuração de build (build-check: tsc -b + oxlint);
// - "pending-tests": código em src/ (front-tests: só os testes ligados aos arquivos alterados).

const L = require('./lib');

const BUILD = /^(src\/.+\.(tsx?|jsx?|css|json)|(package|tsconfig(\.\w+)?|\.oxlintrc)\.json|vite\.config\.ts|index\.html)$/;
const TESTS = /^src\/.+\.(tsx?|jsx?)$/;

function add(evt, name, rel) {
  const list = L.readState(evt, name, []);
  if (!list.includes(rel)) {
    list.push(rel);
    L.writeState(evt, name, list);
  }
}

L.main((evt) => {
  const rel = L.relPath(evt, L.filePath(evt));
  if (!rel || rel.split('/').some((p) => L.SKIP_DIRS.has(p))) return;
  if (BUILD.test(rel)) add(evt, 'pending-build', rel);
  if (TESTS.test(rel)) add(evt, 'pending-tests', rel);
});
