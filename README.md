# MTG Deck Manager · Web

Front web do MTG Deck Manager: cadastre seus decks de Magic: The Gathering, lembre o que tem em cada um e compartilhe com a sua comunidade.

A API fica em outro repositório, o [mtg-deck-manager-api](https://github.com/RamonFrias/mtg-deck-manager-api). Os dois são separados para que o web e um futuro app mobile consumam a mesma API.

> Projeto em construção. Veja o [roadmap](#roadmap).

## Stack

| Parte         | Tecnologia                                 |
| ------------- | ------------------------------------------ |
| App           | React 19, Vite, TypeScript                 |
| Rotas e dados | React Router, TanStack Query               |
| Formulários   | React Hook Form + Zod                      |
| Estilo        | Tailwind CSS 4                             |
| Qualidade     | Vitest + Testing Library, oxlint, Prettier |
| CI            | GitHub Actions                             |

As decisões e o porquê de cada uma estão em [docs/adr](docs/adr). As regras de negócio (formatos, limites de cartas, autenticação) estão nos ADRs da API.

## Estrutura

```
src/
  pages/        uma página por rota
  features/     código por assunto (decks, auth, cards): chamadas da API, hooks, schemas
  components/   componentes genéricos
  lib/          cliente HTTP e utilidades
  test/         configuração dos testes
docs/adr/       decisões de arquitetura do front
```

## Rodando localmente

Pré-requisitos: [Node 24](https://nodejs.org) e a [API](https://github.com/RamonFrias/mtg-deck-manager-api) rodando em http://localhost:5080 (o README de lá explica como subir).

```bash
npm install
npm run dev
```

Abra http://localhost:5173. O Vite repassa as chamadas `/api` para a API, então front e API ficam na mesma origem e o cookie de login funciona sem CORS.

### Scripts

| Comando             | O que faz                    |
| ------------------- | ---------------------------- |
| `npm run dev`       | servidor de desenvolvimento  |
| `npm test`          | testes (Vitest)              |
| `npm run lint`      | oxlint                       |
| `npm run typecheck` | checagem de tipos            |
| `npm run format`    | formata com Prettier         |
| `npm run build`     | build de produção em `dist/` |

## Deploy

Em produção, o web e a API ficam no mesmo domínio, atrás de um proxy reverso com HTTPS: o web em `/`, a API em `/api`. O guia completo (VPS, DNS, `.env`, migrations e backup) está na seção [Deploy do README da API](https://github.com/RamonFrias/mtg-deck-manager-api#deploy), e as decisões, no ADR 0011 de lá. O compose de produção da API builda a imagem deste repositório.

A imagem (`Dockerfile`) faz `npm ci && npm run build` com Node 24 e serve o `dist/` com um Caddy sem privilégios, na porta 8080 (`Caddyfile`):

- `/assets/*` (nome com hash): cache de um ano, `immutable`;
- `index.html` e o resto: `no-cache`, para uma versão nova aparecer assim que publicada;
- rota do React Router que não é arquivo devolve o `index.html`.

HTTPS, compressão e cabeçalhos de segurança ficam no proxy da frente. Para testar a imagem sozinha:

```bash
docker build -t mtgdecks-web .
docker run --rm -p 127.0.0.1:8080:8080 mtgdecks-web   # http://localhost:8080 (sem a API)
```

## Roadmap

- [x] Fundação: app React, CI
- [x] Telas de cadastro, login e logout
- [x] Decks: lista, edição e visualização, com contadores por formato e autocomplete de cartas
- [x] Comunidade: ver os decks públicos de outros jogadores, com filtros por formato, cor, nome e dono
- [x] Importar e exportar lista no formato do MTG Arena
- [x] Confirmação do e-mail com código de 6 números antes de entrar

As telas de decks, comunidade e importar/exportar dependem das rotas de decks da API (ainda em PR lá). A confirmação do e-mail depende das rotas `/api/auth/confirm-email` da API.

### Telas

| Rota                | O que tem                                                                   | Login |
| ------------------- | --------------------------------------------------------------------------- | ----- |
| `/confirmar-email`  | código de 6 números enviado ao e-mail; reenviar a cada 60 s                 | não   |
| `/comunidade`       | decks públicos, filtros na URL e paginação                                  | não   |
| `/decks/:id`        | deck por zona, avisos, exportar para o Arena; editar/excluir só para o dono | não   |
| `/decks`            | meus decks                                                                  | sim   |
| `/decks/novo`       | editor com autocomplete de cartas e contadores do formato                   | sim   |
| `/decks/:id/editar` | o mesmo editor                                                              | sim   |
| `/decks/importar`   | colar a lista do MTG Arena                                                  | sim   |

## Contribuindo

Toda mudança entra por pull request na `main`, com o CI verde. Mensagens de commit seguem [Conventional Commits](https://www.conventionalcommits.org/pt-br/).

## Aviso legal

MTG Deck Manager é um projeto de fãs, sem vínculo com a Wizards of the Coast. Magic: The Gathering é marca registrada da Wizards of the Coast LLC. Dados de cartas fornecidos pela [Scryfall](https://scryfall.com).

## Licença

[MIT](LICENSE)
