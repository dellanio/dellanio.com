# Arquitetura Agent-Ready — dellanio.com

O `dellanio.com` mantém paridade integral entre a cena 3D (React + Three.js) e o conteúdo estático lido por agentes de IA, leitores de tela e crawlers, sem depender de execução de JavaScript no cliente.

## O que é publicado

| Recurso | Finalidade | Content-Type |
|---|---|---|
| `/` e `/#texto` | Cena 3D padrão com `<main id="texto">` pré-renderizado no HTML e modo leitura acessível via `#texto` | `text/html` |
| `/cv`, `/portfolio`, `/servicos`, `/contato` | Páginas HTML estáticas por assunto com navegação e link para o hotspot 3D correspondente | `text/html` |
| `/cv.md`, `/portfolio.md`, `/servicos.md`, `/contato.md` | Espelhos Markdown com links absolutos e paridade literal com o HTML | `text/markdown; charset=utf-8` |
| `/llms.txt` | Índice curto (spec v2.1, `<= 16 KB`) apontando para os `.md`, `/llms-full.txt` e recursos externos | `text/plain; charset=utf-8` |
| `/llms-full.txt` | Concatenação integral dos espelhos Markdown (emitida apenas quando `<= 5 MB`) | `text/plain; charset=utf-8` |
| `/.well-known/security.txt` | Contato de segurança, idioma e validade | `text/plain; charset=utf-8` |
| `/sitemap.xml` e `/robots.txt` | Índice de páginas estáticas e permissão aberta para rastreamento | `application/xml` / `text/plain` |
| `/404.html` e respostas 404 | Rotas HTML inexistentes devolvem `404 text/html`; `.md`, `.txt`, `.json`, `.xml`, `.csv` e `/.well-known/*` inexistentes devolvem `404 text/plain` | `text/html` / `text/plain` |

## Fonte única de conteúdo

Todo o texto do site reside em [`content/site.json`](../content/site.json) (com artigos do Medium lidos em build time para `src/medium-posts.json`):

- [`src/content.js`](../src/content.js) importa `content/site.json` e alimenta os painéis 3D (`Hud.jsx`).
- [`seo.js`](../seo.js) carrega o mesmo módulo durante o `npm run build` e gera:
  - `<main id="texto">` e JSON-LD (`Person`, `WebSite`, `ProfilePage`) em `dist/index.html`;
  - as páginas estáticas `cv/portfolio/servicos/contato` em `.html` e `.md`;
  - `dist/llms.txt`, `dist/llms-full.txt`, `dist/.well-known/security.txt`, `dist/sitemap.xml` e `dist/404.html`.

As tags `<link rel="alternate" type="text/markdown">` e `<link rel="describedby" href="/llms.txt">` são injetadas no `<head>`, e o bloco Nginx em [`deploy/nginx-dellanio.conf`](../deploy/nginx-dellanio.conf) envia o header HTTP `Link` correspondente preservando `Strict-Transport-Security`.

## Como regenerar e validar

```bash
npm run build
node scripts/verify-agent-ready.mjs https://dellanio.com
```

Para publicar em produção após editar conteúdo ou templates:

```bash
deploy/deploy.sh
```
