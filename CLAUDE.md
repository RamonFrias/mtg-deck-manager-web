# MTG Deck Manager Web · instruções para o Claude

Front web do app para cadastrar decks de Magic (React 19 + Vite + TypeScript). Repositório **público**: nada de segredo, dado pessoal ou nome de cliente no código, em commit ou em PR.

A API fica no [mtg-deck-manager-api](https://github.com/RamonFrias/mtg-deck-manager-api) (ADR 0006 de lá). O contrato entre os dois é o OpenAPI publicado pela API em `/openapi/v1.json` (documentação navegável em `/scalar`).

## Fluxo de trabalho

- Nada entra na `main` sem PR. Fluxo: branch → commits → push da branch → PR → o Ramon revisa e faz o merge no GitHub. Nunca fazer merge, nunca ativar auto-merge, nunca push direto na `main`.
- Commits em Conventional Commits, em português: `feat(decks): ...`, `fix(auth): ...`, `chore: ...`.
- Decisão de arquitetura do front → ADR em `docs/adr` (skill `adr`). Regras de negócio e decisões do produto todo ficam nos ADRs da API.
- Tela que depende de rota ou campo novo da API: o PR da API vem primeiro; o PR do front aponta para ele e só entra depois.
- Antes de criar hooks, skills ou agents novos: listar a proposta numerada e esperar o Ramon escolher.

## Estrutura

Padrão completo na skill `nova-tela`. Resumo:

- `src/pages/`: uma página por rota; só busca os dados e monta.
- `src/features/<recurso>/`: `api.ts` (chamadas e tipos do contrato), `queries.ts` (TanStack Query), `schemas.ts` (Zod), `components/`.
- `src/components/`: componentes genéricos (`TextField`, `SelectField`, `TextAreaField`, `CheckboxField`, `Button`, `ButtonLink`, `FormAlert`, `ConfirmDialog`). `src/lib/api.ts`: cliente HTTP (`api.get/getText/post/put/delete`, `signal` para cancelar, `ApiError` com ProblemDetails, extensões como `ruleErrors` e `retryAfterSeconds`).
- `src/lib/errors.ts`: `applyApiError` leva `errors.<campo>` da API para o `setError` do formulário (`cards[2].name` casa com o campo `cards.2.name`); 429, 5xx e falha de rede viram mensagem geral amigável.
- `src/router.tsx`: toda tela nova entra com `lazy` (carregada sob demanda), para o pacote principal não passar de 500 kB.
- Alias `@/` aponta para `src/`.

Tipos, schemas e chamadas da API ficam fora dos componentes: se o app mobile usar React Native, eles podem virar um pacote compartilhado.

## Regras de negócio (decididas na API, ADR 0005 de lá)

O front repete limites só para dar feedback rápido; quem decide é a API, e o erro dela sempre é tratado.

- Cores: Branco, Azul, Preto, Vermelho, Verde; nenhuma = incolor.
- Formatos de 60 cartas: mínimo de 60, sideboard até 15, até 4 cópias. Commander: exatamente 100, singleton, sem sideboard. Limitado: mínimo de 40. Casual: sem regras.
- Terrenos básicos são ilimitados em todos os formatos.
- Passar de um máximo bloqueia o salvamento (a API responde 422); ficar abaixo do mínimo e o que depende da Scryfall só avisam.
- Deck público ou privado; só o dono edita ou exclui.
- Autocomplete de cartas sempre pela API, nunca direto na Scryfall (debounce de 300 ms, mínimo de 2 letras).
- Os limites dos formatos vêm de `GET /api/formats` (`useFormats`); não escreva os números no front. As checagens do editor (`features/decks/rules.ts`) só avisam e nunca bloqueiam o salvamento: a API conhece exceções que o front não conhece. O 422 dos decks traz `ruleErrors` e `warnings` (`deckRulesProblem`).
- No editor, a carta entra com a quantidade do campo "Quantidade" (1 a 250, volta para 1 depois de adicionar); a mesma carta na mesma zona soma na linha. A dica ao lado vem de `copyLimitHint` (`rules.ts`), a partir de `/api/formats`.
- Filtros da comunidade ficam na URL, com nomes em português (`/comunidade?formato=commander&cores=UR&busca=...&dono=...&pagina=2`).
- Ação destrutiva (excluir deck) pede confirmação com `ConfirmDialog` (foco no Cancelar, Tab preso, Esc fecha).

## Sessão e segurança

- A sessão é um cookie HttpOnly da API. Nada de token ou dado de sessão em `localStorage`, `sessionStorage` ou URL.
- Front e API na mesma origem: proxy do Vite em dev, proxy reverso em produção. Por isso as chamadas usam `/api/...` relativo.
- Variável `VITE_*` vai para o bundle e qualquer um lê: nunca ponha segredo nela.
- Nada de `dangerouslySetInnerHTML` com conteúdo de usuário.
- Sessão no front = `useCurrentUser()` (query `['auth', 'me']`; `null` = deslogado, porque o 401 do `/me` não é erro). Login, confirmação do e-mail e logout atualizam essa query; login e confirmação marcam como velho o que foi buscado sem sessão (ex.: `isOwner` de um deck), e o logout tira do cache o resto do que foi buscado com a sessão.
- A conta só entra depois de confirmar o e-mail: o cadastro (201) NÃO cria sessão e vai para `/confirmar-email`; o login com e-mail não confirmado responde 403 com `code: "email_not_confirmed"` (`isEmailNotConfirmed`) e também vai para lá. O usuário vai no `state` da navegação (`ConfirmEmailState`), nunca na URL. O reenvio do código responde 202 sempre e a mensagem não diz se a conta existe.
- Rotas que exigem login ficam dentro do `RequireAuth` em `router.tsx`, que manda para `/entrar?voltar=<caminho>`. Todo `?voltar=` passa por `safeReturnPath` (só caminho interno; `//`, barra invertida, caractere de controle e URL absoluta caem no início) para não virar open redirect.

## Comandos

```bash
npm install
npm run dev                                    # http://localhost:5173 (precisa da API em :5080)
npm run format:check && npm run lint && npm run typecheck && npm test && npm run build
node --test .claude/hooks/tests/hooks.test.js  # testes dos hooks
```

Gotchas:

- TypeScript 7 (compilador nativo) e Vite 8; lint é o oxlint, não o ESLint.
- React Router 8: `RouterProvider` vem de `react-router/dom`.
- O Vitest só procura testes em `src/` (`test.include` em `vite.config.ts`).
- O `package.json` da raiz é `"type": "module"`; os hooks são CommonJS por causa do `.claude/package.json`.

## Configuração do Claude Code neste repositório

- Hooks em `.claude/hooks` (descritos no README de lá). Bloqueiam segredos, push/commit na `main` e comandos destrutivos; formatam com Prettier e oxlint ao editar; rodam typecheck, lint e os testes ligados ao que mudou ao encerrar.
- Skills em `.claude/skills`: nova-tela, rodar-local, entregar, adr.
- Agents em `.claude/agents`: arquiteto, frontend-ux, qa, seguranca.
