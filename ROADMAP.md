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
- [~] Responder as "Perguntas em aberto" do CLAUDE.md (nome, vetores/funções e faca-enquanto/escolha respondidos em 2026-11-27; falta validar no Portugol Webstudio)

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
- [x] Mover bloco só funciona dentro da mesma lista: agora tem **⇄ Mover** (toca no "+" de destino, inclusive dentro/fora de Se e laços)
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
- [x] Trocar de aba não zera mais a execução (ela mora no App; sair da aba só pausa)
- [x] Destacar o rótulo Sim/Não do caminho seguido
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
- [x] "Cerimônia" do C++ recolhida (botão "▸ 5 linhas de preparo")
- [x] Linha que está executando aparece em verde na aba Código (com "▶")
- [x] Caracter com acento (ex.: 'ç') não cabe num `char` do C++: aviso na aba Código
- [x] Rodar `npm run test:equiv` também num Linux (g++ moderno): roda no GitHub Actions a cada push

## Fase 5 — Salvar e compartilhar ✅ (2026-11-27)
- [x] Salvar programas no celular (IndexedDB), automático: `src/storage/programs.ts`
- [x] Lista "Meus programas" (novo, abrir, renomear, fazer cópia, apagar com confirmação)
- [x] Compartilhar por link (programa compactado no `#p=...`): `src/core/share.ts`
- [x] Compartilhar por QR Code (e "Compartilhar…" do celular, que abre o WhatsApp etc.)
- [x] Programas de exemplo prontos: média, par/ímpar, maior de três, contagem regressiva, soma até zero, tabuada, fatorial
- [x] Receber programa por link (vira cópia; link quebrado avisa)

### Pendências descobertas na Fase 5
- [ ] Testar o QR Code com a câmera de um celular de verdade (depende de publicar o app)
- [x] Backup: "Salvar backup" baixa um .json com todos os programas; "Restaurar backup" acrescenta (não apaga nada)
- [x] Pede armazenamento persistente quando o app está instalado

## Fase 6 — Piloto e publicação
- [x] Escolher nome (**Flux Code**) e hospedagem (**GitHub Pages**)
- [x] Build pronto para subpasta e testado offline; publicação automática (`.github/workflows/publicar.yml`)
- [x] Roteiro da aula-piloto: `docs/roteiro-piloto.md`
- [x] Publicar o PWA: **https://abilio-devs.github.io/flux-code/** (repositório `abilio-devs/flux-code`; cada push na `main` testa e publica)
- [ ] Testar em celulares Android de verdade (pinça, teclado numérico, QR Code com a câmera)
- [ ] Teste em sala com uma turma
- [ ] Coletar feedback e corrigir
- [ ] Versão 1.0

## Fase 7 — Mais comandos (no fluxograma atual) ✅ (2026-11-27)
> Escopo ampliado em 2026-11-27 (CLAUDE.md, "Decisões tomadas"). O piloto da Fase 6 pode acontecer em paralelo com a versão já publicada.
- [x] **Faça-enquanto** (repete pelo menos uma vez; hexágono com a condição embaixo)
- [x] **Escolha-caso** no padrão do Python: cada caso termina sozinho; vários valores por caso; coluna "outro"; o caso seguido acende na execução
- [x] **Pare** dentro de Enquanto, Para e Faça-enquanto (recusado fora de repetição e direto num caso do Escolha)
- [x] **Constantes** (`const real PI = 3.14`), interruptor "Constante" na variável; não aceitam Leia nem atribuição
- [x] **Comentário** (folha amarela tracejada; não gasta passo; vira `//` ou `#`)
- [x] Interpretador, geradores (Portugol, Python, C++) e testes de equivalência (6 programas novos, incluindo o exemplo "Calculadora com menu")

## Fase 8 — Vetores e matrizes ✅ (2026-11-27)
- [x] Variável do tipo vetor (tamanho fixo, até 100) e matriz (até 20 × 20): "Guarda: Um valor / Vetor / Matriz" na tela da variável
- [x] Ficha `v[ ]` no teclado (abre o colchete; botão "]" aparece; na matriz o "[" da coluna abre sozinho); campos Posição/Linha/Coluna no Leia e na Atribuição
- [x] Teste de mesa mostra o vetor como uma fileira de casinhas (e a matriz como linhas de casinhas), com a que mudou destacada
- [x] Erro de aluno para posição que não existe ("vai de 0 até 4") e para posição sem valor
- [x] Geradores (Python cria `[0.0] * 5` e a matriz com list comprehension) + equivalência (notas, maior, busca com pare, matriz) + exemplo "Notas da turma (vetor)"

## Fase 9 — Área de trabalho ✅ (2026-11-27)
- [x] **Arrastar bloco com o dedo:** toque longo (0,38 s; se o dedo andar antes, é rolagem), o bloco segue o dedo, os encaixes válidos acendem e o mais perto (até 64 px) vira ímã; rolagem automática perto da borda; soltar fora cancela. No computador, arrastar com o mouse
- [x] Os botões ⇄ Mover e ↑ ↓ continuam (nunca depender só de arrastar)
- [x] **Área de trabalho** com **cartões** (`layoutWorkspace`): cada cartão tem o próprio fluxograma; com um cartão só, fica igual ao fluxograma de antes (sem moldura)
- [x] Cartões se arrastam pelo cabeçalho e **grudam na grade** de 24 px (fundo pontilhado); posição salva em `program.cards` (com desfazer); botão "Organizar". Aparecem quando existirem funções (Fase 10)
- [x] Formato do programa **versão 2**: link/backup com funções e posição dos cartões; programas e links da versão 1 continuam abrindo

## Fase 10 — Funções ✅ (2026-11-28)
- [x] Criar função (nome, parâmetros com tipo e "[ ]" para vetor, devolve um tipo ou "vazio") pelo botão "ƒ Função"; cada função é um cartão; tocar no cabeçalho edita
- [x] Blocos **Chamar função** e **Retorne** (só dentro de função); ficha `ƒ media( )` e vírgula no teclado
- [x] Escopo: cada função enxerga os parâmetros, as variáveis dela e as constantes; a faixa mostra as variáveis do cartão em foco
- [x] Execução: entra e sai da função no passo a passo (Início/Fim do cartão acendem), barra "Dentro de: Programa principal → media", colunas de cada função no teste de mesa, recursão com limite de 200, vetor por referência, `e`/`ou` não chama a função à toa
- [x] Geradores (Portugol com constantes fora do `inicio`, `def` no Python, protótipos no C++) + 5 programas de equivalência + exemplo "Média com funções"

## Fase 11 — Funções prontas ✅ (2026-11-28)
- [x] Matemática: potencia, raiz, arredondar, valor_absoluto (`src/core/builtins.ts`: uma tabela com tipos, explicação, cálculo e tradução)
- [x] Sorteio: sorteia (exemplo novo "Adivinhe o número"). O "aguardar" ficou de fora (não faz sentido no passo a passo)
- [x] Texto: numero_caracteres, extrair_subtexto, caixa_alta, caixa_baixa
- [x] Conversão: cadeia_para_inteiro, cadeia_para_real, inteiro_para_cadeia
- [x] Aba "ƒ Prontas" no teclado, com explicação ao tocar; Portugol com `inclua biblioteca`, Python com `import math/random`, C++ com `#include` e funções auxiliares; 3 programas de equivalência
---

## Correções dos relatórios (2026-11-28)
Relatórios em `docs/relatorios/bugs.md` (19 bugs) e `docs/relatorios/ux.md` (20 problemas, 12 quick wins).
- [x] Bugs altos 1 a 5: percorredor único de expressões (`subExprs`/`someExpr`/`forEachExpr` no `ast.ts`), bibliotecas das constantes, Para → `while` no Python com vetor/chamada, função usada dentro de função pronta não pode ser apagada, parâmetro usado não pode sair, link/backup com referência apagada abre assim mesmo
- [x] Bugs médios (6 a 13) e baixos (14 a 19): Python com real nos parâmetros, constantes e `arredondar`; inteiro acima de 32 bits recusado; texto de link sem quebra de linha; real mostrado como no Python (`2.43290200817664e+18`, `1e-07`, `-0.0`); C++ com `getline(cin, ...)`, Escreva com chamadas calculado antes do `cout`, `\?` contra trigrafos e avisos de acento e de vírgula; função recursiva pode ser apagada
- [x] UX média e baixa (P5 a P20): atalhos do Escreva, cursor no teclado de fichas, Pronto no pé do teclado, faixa de valores no Executar, cartões empilhados com atalhos, problemas da função no painel, rótulos com maiúscula, "+" descrito para leitor de tela
- [x] UX que ficou para depois: Pronto no rodapé dos painéis e Apagar só com a lixeira (P9b), dica de arrastar que aparece uma vez (P10), tema escuro seguindo o celular (P20)
- [x] Teste de uso: bubble sort montado pelo app (vetor, dois Para, Se, troca) e rodado; virou caso de equivalência. Achados corrigidos: Para escolhia o vetor como contador, Python usava `while` à toa com vários "para i", "+" vazios sem nome para leitor de tela
- [x] Quick wins de UX (11 de 12; o cabeçalho "funcao ..." do cartão continua em Portugol, de propósito)
- [x] Problemas de UX de severidade alta (P1 a P4): painel mexido não fecha ao tocar fora, controles do Executar fixos no pé da tela, rolagem que desvia do zoom e refaz ao mudar o tamanho, "+" com 44 px em qualquer zoom

## Pedidos do professor (2026-11-28)
- [x] Escolha vira `match`/`case` no Python (com aviso de Python 3.10+)
- [x] Exemplos "Ordenar números (bubble sort)" e "Biblioteca (vetor de livros)", montados primeiro pelo app
- [ ] Escolha com muitos casos fica largo no celular (cada caso é uma coluna): pensar num desenho em lista para 4+ casos
- [ ] Escolha poderia já vir com a variável do Leia de logo antes escolhida

## Feedback do aluno-testador (2026-11-28)
Relatório em `docs/relatorios/feedback-aluno.md` (nota 8,0).
- [x] Executar com o celular deitado, console e teste de mesa maiores
- [x] Escreva aceita o texto digitado no Pronto; Leia sugere a pergunta
- [x] Aviso na tela Montar de variável sem valor; erro cita o bloco
- [x] Toque duplo em Novo programa, link em texto, aviso no topo
- [x] Variável ia para a função errada (atalhos dos cartões não trocavam o cartão ativo)
- [ ] Mostrar sempre o número como o aluno digitou (7,5 vira 6.75 / 7 vira 7.0 confunde)
- [ ] Foco automático no campo de nome ao abrir "Nova variável"; "palavra reservada" em linguagem de aluno; nome acessível dos botões de tipo; "cópia criada" ao tocar num exemplo

## Depois do MVP (ver "Ideias futuras" no CLAUDE.md)
- [ ] Exercícios com correção automática
- [ ] Modo Arduino (setup/loop, LED e botão simulados)
- [ ] Gerador Java
- [ ] Estilo VisuAlg
- [ ] Painel do professor / turmas (servidor + LGPD)
- [ ] Play Store via Capacitor
