'use strict';
// H9 · SessionStart
// Passa ao Claude o estado do projeto: branch, alterações sem commit, PRs abertos, ferramentas,
// dependências instaladas e se a API local está no ar (o proxy do Vite depende dela).

const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const L = require('./lib');

const API_HEALTH = 'http://localhost:5080/api/health';

function exec(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    cp.execFile(cmd, args, { timeout: opts.timeout || 8000, windowsHide: true, cwd: opts.cwd, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      resolve({ ok: !err, out: String(stdout || ''), err: String(stderr || '') });
    });
  });
}

function gitLines(root) {
  const inside = L.run('git', ['-C', root, 'rev-parse', '--is-inside-work-tree'], { timeout: 5000 });
  if (!inside.ok) return ['- Git: a pasta ainda não é um repositório git.'];
  const branch = L.run('git', ['-C', root, 'symbolic-ref', '--short', '-q', 'HEAD'], { timeout: 5000 });
  const status = L.run('git', ['-C', root, 'status', '--porcelain'], { timeout: 8000 });
  const pending = status.ok ? status.out.split(/\r?\n/).filter(Boolean).length : 0;
  const changes = pending ? `${pending} arquivo(s) alterado(s) sem commit` : 'sem alterações pendentes';
  if (!branch.ok) return [`- Git: HEAD destacado, fora de qualquer branch (${changes}).`];
  const name = branch.out.trim();
  const lines = [`- Branch: ${name} (${changes})`];
  if (name === 'main') lines.push('  Crie uma branch antes de commitar (git switch -c feat/<nome>); nada entra na main sem PR.');
  return lines;
}

async function prLines(root) {
  const r = await exec('gh', ['pr', 'list', '--state', 'open', '--limit', '10', '--json', 'number,title,headRefName,url'], { cwd: root, timeout: 10000 });
  if (!r.ok) return ['- PRs abertos: não consegui consultar (gh ausente, sem login ou sem remoto).'];
  const prs = JSON.parse(r.out || '[]');
  if (!prs.length) return ['- PRs abertos: nenhum.'];
  return ['- PRs abertos (aguardando revisão do Ramon):', ...prs.map((p) => `  #${p.number} ${p.title} [${p.headRefName}] ${p.url}`)];
}

async function apiLine() {
  try {
    const res = await fetch(API_HEALTH, { signal: AbortSignal.timeout(1500) });
    return res.ok
      ? `- API local: no ar (${API_HEALTH}).`
      : `- API local: respondeu ${res.status} em ${API_HEALTH}.`;
  } catch {
    return '- API local: fora do ar. Telas que chamam /api vão falhar; suba a API pelo repositório mtg-deck-manager-api (skill rodar-local).';
  }
}

L.main(async (evt) => {
  const root = L.projectRoot(evt);
  const [prs, api] = await Promise.all([prLines(root), apiLine()]);

  const lines = ['[mtg-deck-manager-web] Contexto da sessão', ...gitLines(root), ...prs];
  lines.push(`- Node ${process.version}`);
  if (!fs.existsSync(path.join(root, 'node_modules'))) lines.push('- Dependências: node_modules ausente; rode npm install antes de testar ou formatar.');
  lines.push(api);
  lines.push('- Regras e comandos do projeto: CLAUDE.md; decisões: docs/adr; regras de negócio: repositório da API.');
  L.addContext('SessionStart', lines.join('\n'));
});
