# Complete a Lista

Aplicativo web de adivinhação de listas por categoria no estilo trivia, construído com Node.js puro (sem dependências externas) e HTML/CSS/JavaScript vanilla.

## Funcionalidades

- **Dicas inteligentes:** exibe a primeira letra de cada palavra (sem diacríticos) e a quantidade total de letras entre parênteses — ex.: `Escova de dente` → `E????? D? D???? (13)`.
- **Validação automática flexível:** ignora acentos, sinais diacríticos, pontuação e diferença entre maiúsculas e minúsculas; aceita sinônimos/aliases configurados em cada item (como nomes de clubes em português e no idioma original).
- **Ordem alfabética (`pt-BR`):** categorias, listas e todos os itens dentro de cada lista são ordenados alfabeticamente.
- **Menu lateral com busca:** barra lateral recolhível à esquerda com busca instantânea, toggle principal e subtoggles por categoria.
- **Catálogo completo (`/listas`):** página dedicada com todas as listas disponíveis, busca e filtro por categoria.
- **Controles de jogo:** botão de dica por letra, confirmação modal antes de revelar todas as respostas, reinício, cronômetro e progresso salvo no `localStorage`.
- **Temas claro e escuro:**
  - **Modo claro:** tons pastéis de verde, laranja, rosa e roxo.
  - **Modo escuro:** grafite, marrom, violeta e marfim.

## Como executar

Requisitos: Node.js 18+ (testado no Node.js 24).

```powershell
npm start
```

Acesse `http://localhost:3000` no navegador.

## Testes

```powershell
npm test
```

## Publicação no GitHub Pages (GitHub Actions)

Para gerar o build estático localmente na pasta `dist/`:

```powershell
npm run build:pages
```

O workflow [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) executa `npm test` e `npm run build:pages` automaticamente a cada push na branch `main` e publica a pasta `dist/` no GitHub Pages (certifique-se de selecionar **GitHub Actions** em **Settings → Pages → Source**).

## Endpoints da API

- `GET /api/lists`: lista todas as listas disponíveis em ordem alfabética (suporta `?q=` e `?category=`).
- `GET /api/lists/:slug`: retorna uma lista completa com seus itens e dicas pré-computadas.
- `GET /api/categories`: retorna as categorias em ordem alfabética com suas respectivas listas.

## Como adicionar novas listas

Crie um arquivo `.json` em `data/lists/` com a estrutura:

```json
{
  "slug": "minha-lista",
  "title": "Minha Lista",
  "category": "Categoria",
  "description": "Descrição da lista.",
  "tags": ["palavra-chave"],
  "items": [
    "Item simples",
    { "name": "Item com sinônimo", "aliases": ["Sinônimo"], "suffix": "(OPCIONAL)" }
  ]
}
```
