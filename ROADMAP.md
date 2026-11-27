# ROADMAP

> Legenda: `[ ]` pendente · `[~]` em andamento · `[x]` concluído
> Regra: ao concluir um item, marcar aqui **e** registrar no "Registro de sessões" do [CLAUDE.md](CLAUDE.md).

---

## Fase 0 — Concepção
- [x] Definir problema, público e escopo do MVP
- [x] Escolher o estilo do pseudocódigo (Portugol Studio)
- [x] Definir linguagens geradas (Python e C++)
- [x] Criar CLAUDE.md e ROADMAP.md
- [x] Protótipo visual das telas (Editor, Inserir bloco, Montar expressão, Executar, Código). Link no CLAUDE.md, §11
- [ ] Validar o protótipo com o professor
- [ ] (Opcional) Mostrar o protótipo para alguns alunos e anotar reações
- [ ] Responder as "Perguntas em aberto" do CLAUDE.md (nome, vetores/funções, faca-enquanto/escolha)

## Fase 1 — Fundação ✅ (2026-11-27)
- [x] Criar o projeto (Vite + React + TypeScript)
- [x] Configurar PWA (manifesto, ícone, service worker, offline)
- [x] Definir o modelo da árvore de blocos (tipos TypeScript): `src/core/ast.ts`
- [x] Validação de nomes de variáveis e palavras reservadas (Portugol, C++, Python): `src/core/names.ts`, `reserved.ts`
- [x] Verificação de tipos nas expressões: `src/core/typecheck.ts`
- [x] Fichas → expressão (parser com precedência e mensagens de erro): `src/core/tokens.ts`
- [x] Validação do programa inteiro: `src/core/validate.ts`
- [x] Configurar testes (Vitest): 41 testes passando
- [x] Hospedar as fontes Inter e JetBrains Mono no próprio app (feito na Fase 2, via `@fontsource`, só subconjunto latino)

## Fase 2 — Editor de fluxograma ✅ (2026-11-27)
- [x] Desenhar a árvore como fluxograma SVG (layout de cima para baixo): `src/flow/layout.ts` + `FlowChart.tsx`
- [x] Inserir bloco pelo "+" entre blocos (inclusive dentro de Se e laços)
- [x] Editar, mover (subir/descer) e apagar bloco no painel de baixo; apagar bloco com blocos dentro pede confirmação
- [x] Declarar variáveis (nome + tipo), editar, apagar (bloqueado se estiver em uso); criar variável sem sair do bloco
- [x] Teclado de fichas para montar expressões, com abas Contas/Comparar e validação ao vivo
- [x] Blocos Se/Senão, Enquanto e Para com ramos aninhados
- [x] Zoom e rolagem com o dedo (pinça), Ctrl+roda e botões −/100%/+; abre ajustado à largura da tela
- [x] Desfazer / refazer (até 100 passos)
- [x] Problemas aparecem no bloco (borda vermelha + "!") e numa pílula "N problemas" que leva ao primeiro

### Pendências descobertas na Fase 2
- [x] Hoje o app sempre abre com o exemplo e **perde as edições ao recarregar** (resolvido na Fase 5: salvamento automático)
- [ ] Mover bloco só funciona dentro da mesma lista (não dá para tirar um bloco de dentro de um Se, por exemplo)
- [x] Renomear o programa (Fase 5: tocar no título do Montar ou no menu da lista)
- [ ] Testar em celular Android de verdade (pinça e teclado do sistema foram testados só em simulação)

## Fase 3 — Interpretador e execução ✅ (2026-11-27)
- [x] Avaliador de expressões (com a semântica do Portugol Studio): `src/core/interpreter.ts`, `values.ts`
- [x] Execução dos comandos (Leia, Escreva, Atribuição, Se, Enquanto, Para)
- [x] Execução passo a passo com destaque do bloco atual (a tela rola até ele) e explicação de cada passo
- [x] Controle de velocidade (Devagar, Normal, Rápido, Na hora), executar, pausar, recomeçar
- [x] Teste de mesa (uma linha por passo que muda variável, célula destacada; guarda as últimas 500)
- [x] Console de entrada/saída; Leia com teclado numérico do app, botões verdadeiro/falso
- [x] Mensagens de erro amigáveis (divisão por zero, variável sem valor, inteiro grande demais, valor digitado errado, laço infinito)
- [x] Escreva com opção "Pular linha no final"

### Pendências descobertas na Fase 3
- [ ] Trocar de aba (Montar/Código) zera a execução. Avaliar manter a execução ao ir para a aba Código (útil na Fase 4 para comparar)
- [ ] Explicar o caminho tomado também nas setas (destacar a seta Sim/Não usada)
- [ ] Validar no Portugol Webstudio as decisões de erro (variável sem valor, limite do inteiro, real ÷ 0)
- [ ] Testar o teclado numérico e o teclado do celular (cadeia) num Android de verdade

## Fase 4 — Geração de código ✅ (2026-11-27)
- [x] Gerador Portugol (estilo Portugol Studio): `src/core/codegen/portugol.ts`
- [x] Gerador Python: `python.ts` (`//`, `str()`, `range` ou `while`, parênteses do `not`)
- [x] Gerador C++: `cpp.ts` (`<<` no cout, `to_string`, `getline`, verdadeiro/falso)
- [x] Mapa linha ↔ bloco e destaque cruzado (tocar no bloco ou na linha)
- [x] Botão copiar código
- [x] Testes de equivalência: `npm run test:equiv` (13 programas, Python e g++ reais)
- [x] Avisos na tela Código quando as linguagens dão resultados diferentes

### Pendências descobertas na Fase 4
- [ ] Mostrar a "cerimônia" do C++ recolhida (hoje só esmaecida)
- [ ] Destacar no código a linha que está executando (ligar a tela Executar com a Código)
- [ ] Caracter com acento (ex.: 'ç') não cabe num `char` do C++: avisar ou bloquear
- [ ] Rodar `npm run test:equiv` também num Linux (g++ moderno) quando houver CI

## Fase 5 — Salvar e compartilhar ✅ (2026-11-27)
- [x] Salvar programas no celular (IndexedDB), automático: `src/storage/programs.ts`
- [x] Lista "Meus programas" (novo, abrir, renomear, fazer cópia, apagar com confirmação)
- [x] Compartilhar por link (programa compactado no `#p=...`): `src/core/share.ts`
- [x] Compartilhar por QR Code (e "Compartilhar…" do celular, que abre o WhatsApp etc.)
- [x] Programas de exemplo prontos: média, par/ímpar, maior de três, contagem regressiva, soma até zero, tabuada, fatorial
- [x] Receber programa por link (vira cópia; link quebrado avisa)

### Pendências descobertas na Fase 5
- [ ] Testar o QR Code com a câmera de um celular de verdade (depende de publicar o app)
- [ ] Exportar/importar todos os programas (backup), para quando o aluno trocar de celular
- [ ] Pedir armazenamento persistente (`navigator.storage.persist`) quando o app estiver instalado

## Fase 6 — Piloto e publicação
- [x] Escolher nome (**Flux Code**) e hospedagem (**GitHub Pages**)
- [x] Build pronto para subpasta e testado offline; publicação automática (`.github/workflows/publicar.yml`)
- [x] Roteiro da aula-piloto: `docs/roteiro-piloto.md`
- [~] Publicar o PWA: falta criar o repositório no GitHub, enviar o código e ativar o Pages (Settings → Pages → Source: GitHub Actions)
- [ ] Testar em celulares Android de verdade (pinça, teclado numérico, QR Code com a câmera)
- [ ] Teste em sala com uma turma
- [ ] Coletar feedback e corrigir
- [ ] Versão 1.0

---

## Depois do MVP (ver "Ideias futuras" no CLAUDE.md)
- [ ] Exercícios com correção automática
- [ ] Modo Arduino (setup/loop, LED e botão simulados)
- [ ] Gerador Java
- [ ] Estilo VisuAlg
- [ ] Vetores e funções (se não entrarem no MVP)
- [ ] Painel do professor / turmas (servidor + LGPD)
- [ ] Play Store via Capacitor
