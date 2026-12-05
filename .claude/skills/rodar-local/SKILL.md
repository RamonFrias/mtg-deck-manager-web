---
name: rodar-local
description: Sobe o front em modo de desenvolvimento (Vite) apontando para a API local e confere se está tudo de pé. Use quando o usuário pedir para rodar, testar na mão ou ver o app funcionando.
---

# Rodar local

## 1. API

O front chama `/api` na própria origem e o Vite repassa para http://localhost:5080. Sem a API no ar, as telas que buscam dados mostram erro.

- Confira: `GET http://localhost:5080/api/health` responde `{"status":"ok"}`.
- Se não responder, a API sobe pelo repositório [mtg-deck-manager-api](https://github.com/RamonFrias/mtg-deck-manager-api) (skill `rodar-local` de lá: MySQL, connection string, migrations e `dotnet run`). Peça ao usuário ou rode lá; não tente subir a API a partir deste repositório.

## 2. Dependências

Se faltar `node_modules`: `npm install`.

## 3. Front

`npm run dev` em segundo plano (não bloqueie o terminal) → http://localhost:5173.

No app desktop, prefira o `preview_start` e abra no navegador embutido. Se ainda não existir, crie o `.claude/launch.json` com uma configuração `npm run dev` na porta 5173.

## 4. Conferir

- A página inicial em http://localhost:5173 mostra "API no ar".
- Se algo falhar, leia o log do Vite antes de tentar de novo:
  - porta 5173 ocupada;
  - erro de proxy (`ECONNREFUSED`): a API está fora do ar;
  - erro de tipo ou de import: rode `npm run typecheck`.
