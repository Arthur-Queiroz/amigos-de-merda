# Amigos de Merda

Jogo de votação multiplayer em tempo real inspirado em *Amigos de Merda*, com visual Dark Caótico, bonecos ilustrados em SVG, revelação animada de quem votou em quem, painel `/admin` com baralhos persistidos em SQLite e suporte completo a PWA instalável.

🌐 **Produção:** https://amigos.devarthur.com.br

## Desenvolvimento Local

```bash
npm install
npm run build -w @amigos/shared
npm run dev
```

## Testes E2E (Playwright)

```bash
npm run build
npm run test:e2e
```
