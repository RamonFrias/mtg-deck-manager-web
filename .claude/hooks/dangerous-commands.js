'use strict';
// H3 · PreToolUse (Bash|PowerShell)
// Bloqueia comandos que apagam trabalho sem volta:
// - git: reset --hard, clean -f, checkout/restore de tudo, stash clear/drop;
// - remoção recursiva de pastas raiz do projeto (node_modules, dist e coverage podem).
// Também limita os comandos que o agent qa pode rodar.

const L = require('./lib');

const isShortFlagWith = (arg, letter) => /^-[a-zA-Z]+$/.test(arg) && arg.includes(letter);

function checkGit(tokens) {
  const { sub, args } = L.gitCommand(tokens, '.');
  const has = (...flags) => args.some((a) => flags.includes(a));
  const all = (a) => a === '.' || a === '*' || a === ':/';
  if (sub === 'reset' && has('--hard')) return 'git reset --hard descarta alterações sem volta. Use git stash ou peça ao usuário.';
  if (sub === 'clean' && (has('--force') || args.some((a) => isShortFlagWith(a, 'f')))) return 'git clean -f apaga arquivos não versionados sem volta.';
  if (sub === 'checkout' && !args.some((a) => ['-b', '-B', '-c'].includes(a)) && args.some(all)) return 'esse comando descarta todas as alterações locais sem volta.';
  if (sub === 'restore' && !has('--staged', '-S') && args.some(all)) return 'esse comando descarta todas as alterações locais sem volta.';
  if (sub === 'stash' && (args[0] === 'clear' || args[0] === 'drop')) return `git stash ${args[0]} apaga stashes sem volta.`;
  return null;
}

const ROOT_TARGETS = new Set(['.', '..', '/', '*', '~', 'src', 'public', 'docs', '.git', '.claude', '.github']);

function checkRecursiveDelete(tokens) {
  const cmd = tokens[0].toLowerCase();
  const recursiveRm = cmd === 'rm' && tokens.some((t) => /^-[a-zA-Z]*r/i.test(t) || t === '--recursive');
  const recursiveWin = ['remove-item', 'ri', 'rmdir', 'rd', 'del', 'erase'].includes(cmd) &&
    tokens.some((t) => /^-r(ecurse)?$/i.test(t) || /^\/s$/i.test(t));
  if (!recursiveRm && !recursiveWin) return null;
  const targets = tokens.slice(1).filter((t) => !t.startsWith('-') && !/^\/[a-z]$/i.test(t));
  const hit = targets.find((t) => {
    const clean = L.toPosix(t).replace(/^\.\//, '').replace(/\/+$/, '');
    return ROOT_TARGETS.has(clean || t);
  });
  return hit ? `remoção recursiva de "${hit}", uma pasta raiz do projeto.` : null;
}

// O agent qa (único do projeto com Bash) só roda comandos de leitura e de teste/build.
const GIT_READ = /^git\s+(log|diff|show|status|ls-files|blame|rev-parse|branch\s+--show-current)\b/;
const AGENT_COMMANDS = {
  qa: [
    GIT_READ,
    /^npm\s+(test|run\s+(test|lint|typecheck|build))\b/,
    /^npx\s+vitest\b/,
    /^cd\s+\S+$/,
  ],
};

function checkAgentCommand(agent, command) {
  const allowed = AGENT_COMMANDS[agent];
  if (!allowed) return null;
  const text = String(command);
  const withoutStderr = text.replace(/\d?>&\d|2>\s*(\$null|\/dev\/null|nul)/gi, '');
  if (/[<>`]|\$\(/.test(withoutStderr)) return `o agent ${agent} não pode usar redirecionamento (>, <) nem substituição de comando.`;
  for (const segment of L.segments(text)) {
    if (!allowed.some((re) => re.test(segment))) {
      return `o agent ${agent} só pode rodar leitura do git, os testes, o lint, o typecheck e o build. Recusado: \`${segment}\`.`;
    }
  }
  return null;
}

L.main((evt) => {
  const command = (evt.tool_input || {}).command;
  if (!command) return;

  const agentReason = checkAgentCommand(evt.agent_type, command);
  if (agentReason) return L.deny(`[dangerous-commands] ${agentReason}`);

  for (const segment of L.segments(command)) {
    const tokens = L.tokenize(segment);
    if (!tokens.length) continue;
    const reason = L.isGit(tokens) ? checkGit(tokens) : checkRecursiveDelete(tokens);
    if (reason) return L.deny(`[dangerous-commands] Bloqueado: \`${segment}\`. Motivo: ${reason}`);
  }
}, { guard: true });
