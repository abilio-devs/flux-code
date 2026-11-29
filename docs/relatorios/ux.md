# Relatório de UX: Flux Code

> **Data:** 2026-11-28 · **Versão avaliada:** app publicado em https://abilio-devs.github.io/flux-code/ (após a Fase 11)
> **Como foi feito:** uso real no navegador embutido em **375 × 812** (celular), com toques simulados, medição dos elementos por script (tamanho dos alvos, fonte efetiva, contraste) e leitura do código das telas (`src/editor`, `src/run`, `src/code`, `src/programs`, `src/flow` e CSS).
> **Limites:** não foi testado num Android de verdade (pinça, teclado do sistema, câmera do QR). O arrastar com toque longo não foi exercitado de ponta a ponta (só pelo código). Nada no código foi alterado.

---

## 1. Resumo executivo

O Flux Code já cumpre a promessa central: **um aluno monta, executa passo a passo e vê o código sem digitar quase nada**. O programa "ler dois números, somar e mostrar" sai do zero em cerca de **30 toques e só 3 digitações curtas** (nome do programa, nomes das variáveis e o texto "Soma: "). Os pontos fortes são reais: o teclado de fichas com validação ao vivo ("Tudo certo! O resultado é do tipo inteiro."), o Leia com teclado numérico próprio, a explicação de cada passo (`retorne (8.0 + 7.0) / 2 → media devolve 7.5`), o teste de mesa com a célula que mudou destacada, a barra "Dentro de: Programa principal → media" e o contraste dos textos (nenhum texto medido ficou abaixo de 4,5:1).

Os problemas que mais vão atrapalhar uma turma de 16 anos num Android de entrada são de **ergonomia e de layout que se mexe**, não de conceito:

1. **Botões que mudam de lugar.** Na tela Executar, o botão **Passo** pula de y=492 para y=329 quando aparece o teclado do Leia. No painel do bloco, o **Pronto** desce 54 px quando o aluno escolhe a variável, e um toque no lugar antigo cai **fora do painel e joga fora o bloco sem avisar** (aconteceu no teste).
2. **O fluxograma fica pequeno demais no celular.** Ele abre ajustado à largura (78% no exemplo da média), então o texto dos blocos fica com ~11 px efetivos, a "pergunta" com ~8,6 px e a área de toque do "+" cai para **34 px** (22 px a 51%). Na tela Executar, com o teclado do Leia aberto, sobram **~150 px** de fluxograma, e o controle de zoom **cobre o bloco que está executando**.
3. **O problema não é explicado onde o aluno está.** A pílula "1 problema" abre o bloco, mas o painel não mostra a mensagem dos problemas de estrutura (ex.: Pare fora de repetição, função sem Retorne). Além disso, o **Pare tem exatamente as cores de erro** (vermelho), e o seletor oferece Pare e Chamar função onde eles não servem.
4. **Funções escondidas.** Com 3 ou mais variáveis, o botão "ƒ Função" some para fora da faixa. Os cartões das funções ficam lado a lado, à direita e fora da tela.
5. **Mãos e polegar.** Todos os **Pronto** ficam no canto superior direito, longe do polegar. O **Apagar** fica embaixo, onde o polegar alcança primeiro.

Nenhum desses pontos exige mudar a arquitetura. A maior parte é CSS ou poucas linhas de código; a seção 4 lista os quick wins.

### Toques medidos por tarefa

| Tarefa | Toques | Digitação | Observação |
|---|---|---|---|
| Abrir um exemplo | 1 (na primeira vez) / 2 (depois) | — | Ótimo. Abre direto no Montar |
| Programa novo "ler 2 números, somar, mostrar" | ~30 | nome do programa, `a`, `b`, `soma`, `"Soma: "` | 2 variáveis pela faixa e 1 criada de dentro do bloco (bom: já fica escolhida) |
| Montar `a + b` | 3 fichas + 2 "Pronto" | — | Dois "Pronto" seguidos (expressão e bloco) |
| Escreva `"Soma: ", soma` | 9 | `Soma: ` | Texto + variável é o caso mais comum e é o mais caro |
| Executar passo a passo até o fim | 5 Passos + 2 entradas (3 toques cada) | — | Botão Passo muda de lugar a cada Leia |
| Ver o teste de mesa | 1 (aba) | — | Console e teste de mesa não aparecem juntos |
| Ver o código | 1 (aba) + 1 (linguagem) | — | Bom destaque bloco ↔ linha |
| Compartilhar | 1 | — | QR aparece na hora |
| Desfazer uma mudança | 1 a 2 | — | "Pronto" sem mudança gasta um passo do desfazer |

---

## 2. Problemas encontrados

Severidade: **alta** = faz o aluno perder trabalho, travar ou desistir; **média** = atrasa ou confunde, mas ele segue; **baixa** = acabamento.

### P1. Tocar fora do painel apaga o bloco em edição, e o "Pronto" muda de lugar (alta) — ✅ corrigido em 2026-11-28
- **Tela:** Montar → painel do bloco (Leia, Atribuição, Escreva...), painel de variável e painel de função.
- **Evidência:** no Leia, o painel começa com a dica "Escolha em qual variável guardar o valor digitado." e o **Pronto em y=560**. Depois de tocar na variável `a`, a dica some, o painel encolhe e o **Pronto vai para y=614**. O toque seguinte em y=560 caiu no fundo escuro e **o bloco sumiu sem aviso** (precisei refazer). Código: `src/editor/Sheet.tsx:34-36` fecha ao tocar fora (`onClose`), e `PanelHeader` chama o X de "Fechar sem salvar" (`Sheet.tsx:77`).
- **Impacto:** o aluno "faz tudo certo" e o bloco não aparece. Ele não sabe o que houve e repete a tarefa, ou desiste. Em sala, com 30 alunos, vira "professor, sumiu!".
- **Recomendação:** (a) quando o rascunho foi mexido, tocar fora **não descarta**: ou salva (se for válido), ou pergunta "Descartar este bloco?" com "Continuar editando" em destaque; (b) dar ao painel uma **altura mínima estável**, ou reservar a linha da dica sempre (com `visibility` em vez de remover), para que nada se mova ao escolher a variável.

### P2. Na tela Executar, o botão Passo e o fluxograma mudam de lugar a cada Leia (alta) — ✅ corrigido em 2026-11-28
- **Tela:** Executar.
- **Evidência:** antes do Leia, **Passo em y=492** e fluxograma com ~330 px de altura. Com o teclado do Leia aberto, **Passo em y=329** e o fluxograma com **~150-180 px**. A explicação do passo também varia de 1 a 3 linhas (`run.css:26-28`, `min-height: 64px; max-height: 112px`), o que empurra os controles. A parte de baixo ganha a classe `is-input` (`RunScreen.tsx:204`) e cresce.
- **Impacto:** o ritmo do passo a passo é "toca, olha, toca, olha". Se o botão foge, o aluno toca na aba Console ou no teste de mesa. Com 150 px de fluxograma, ele não vê o bloco Leia que pediu o valor, e esse é o momento em que mais precisa ligar a entrada ao bloco.
- **Recomendação:** fixar a **altura da faixa de explicação** (ex.: 3 linhas, com rolagem interna) e manter a **barra de controles ancorada logo acima da barra de abas** (posição fixa a partir de baixo). O teclado do Leia pode **substituir** a área do console/teste de mesa em vez de empilhar sobre ela. Assim o fluxograma mantém a mesma altura nos dois estados.

### P3. O controle de zoom cobre o bloco que está executando (alta) — ✅ corrigido em 2026-11-28
- **Telas:** Executar e Código (também no Montar, sobre os últimos blocos).
- **Evidência:** capturas no passo 5 ("Escreva "Soma: ", soma") e no Leia do exemplo da média: o bloco destacado em laranja fica **atrás da pílula "− 100% +"**. A rolagem automática (`src/flow/FlowChart.tsx:150-176`) centraliza o bloco usando a altura inteira do quadro (`vp.clientHeight`), sem descontar os 56 px da pílula (`flow.css:252-262`). Ela também só roda quando muda o bloco ativo (`[activeKey, workspace]`), não quando o quadro encolhe por causa do teclado do Leia.
- **Impacto:** o destaque do bloco atual é o elo entre o fluxograma e a execução. Coberto, o aluno perde o fio.
- **Recomendação:** (a) na rolagem automática, usar como área útil `clientHeight - 64` (ou centralizar no terço de cima); (b) repetir a rolagem quando o tamanho do quadro mudar (`ResizeObserver`); (c) no Executar e no Código, encolher o zoom para dois botões verticais pequenos no canto **superior** direito, ou escondê-lo enquanto a execução roda.

### P4. Texto dos blocos e alvos do "+" pequenos demais no zoom inicial (alta) — ✅ corrigido em 2026-11-28
- **Tela:** Montar (e Executar/Código ao diminuir o zoom).
- **Evidência:** o exemplo "Média das notas" abre em **78%**: o código do bloco fica com 14 px × 0,78 ≈ **11 px**, a pergunta do Leia com 11 px × 0,78 ≈ **8,6 px**, os rótulos Sim/Não com ~9 px, e **os 9 botões "+" medem 34 × 34 px** (o alvo de 44 px de `flow.css:204-208` encolhe junto com o zoom). No exemplo com funções, a 51%, os "+" ficam com ~22 px e o título do cartão ("funcao real media(real a, real...") fica ilegível e cortado.
- **Impacto:** em Android de entrada (tela de 5,5" a 6", às vezes 720p), 8-11 px é ilegível para muitos alunos, e o "+" de 34 px causa toques errados em blocos vizinhos (o toque abre o editor do bloco em vez de inserir).
- **Recomendação:** (a) **zoom inicial mínimo de 90-100%**: rolar para os lados é melhor que não conseguir ler. Fluxograma largo pode abrir em 100% com o Início centralizado; (b) **compensar o zoom no "+"**: aplicar `transform: scale(1/zoom)` no botão (ou desenhar os "+" numa camada fora do conteúdo com zoom), para a área de toque continuar com 44 px; (c) a pergunta do Leia com 12-13 px no mínimo.

### P5. A mensagem do problema não aparece onde o aluno está (média) — ✅ corrigido em 2026-11-28 (painel do bloco e da função)
- **Tela:** Montar → pílula "N problemas" → painel do bloco.
- **Evidência:** inseri um **Pare** fora de repetição. O bloco ficou vermelho com "!", e a pílula "1 problema" abriu o painel do Pare, mas o painel **não mostra** "O Pare só funciona dentro de uma repetição (Enquanto, Para ou Faça-enquanto)." Essa mensagem existe (`src/core/validate.ts:84`), mas o painel só mostra os avisos de `checkStatement` (`src/editor/BlockEditor.tsx:66`), e os problemas de estrutura (`checkBreaks`, função sem Retorne em `validate.ts:72-74`) ficam de fora. Em `EditorScreen.tsx:95-100`, `openFirstIssue` não passa a mensagem adiante. O texto só aparece na tela Executar ("Arrumar no Montar"), que é onde o aluno não pode arrumar.
- **Impacto:** o aluno vê "!" e não sabe o motivo. A regra de UX §7 ("o bloco com erro fica destacado com uma explicação curta") não vale para esses casos.
- **Recomendação:** passar `issues.filter(i => i.blockId === id)` para o `BlockEditor` e mostrar no topo do painel (faixa vermelha `status--err`). Para problemas de função (`fnId`), mostrar no `FunctionSheet`. Na pílula, escrever a primeira mensagem curta ("1 problema: Pare fora de repetição").

### P6. O seletor oferece blocos que não cabem naquele lugar (média) — ✅ corrigido em 2026-11-28
- **Tela:** Montar → "+" → Inserir bloco.
- **Evidência:** no "+" entre Início e Fim (fora de repetição) aparecem **Pare** e **Chamar função**, mesmo sem nenhuma função criada. `EditorScreen.tsx:232` só exclui `return` no programa principal. O Pare entra e vira problema na hora.
- **Impacto:** contradiz a decisão "É impossível montar um fluxograma inválido" (CLAUDE.md §2). O aluno é premiado com um erro por usar o que o app ofereceu.
- **Recomendação:** esconder (ou mostrar apagado com a explicação "Só dentro de Enquanto, Para ou Faça-enquanto") o **Pare** fora de repetição e dentro de caso do Escolha. Fazer o mesmo com **Chamar função** quando não houver funções ("Crie uma função primeiro em ƒ Função"). A informação já existe em `canMoveTo` e `checkBreaks`.

### P7. O bloco Pare usa as cores de erro (média) — ✅ corrigido em 2026-11-28
- **Tela:** Montar, Executar, Código.
- **Evidência:** `flow.css:123` → `.shape--stop { fill: #fde2e2; stroke: #c8322f; }`, que são **os mesmos valores** de `--err-bg` e `--err-stroke` (`index.css:36-38`), usados no "!" e na pílula de problemas.
- **Impacto:** um Pare correto parece um erro; um Pare errado (vermelho + "!") quase não se distingue de um certo. O vermelho perde o sentido de "algo está errado".
- **Recomendação:** dar ao Pare uma cor da família da repetição (roxo escuro, `#5a2fa8`, com preenchimento `#efe6ff`) e um ícone de "sair" (⏏ ou ↳), ou um cinza-grafite. Reservar o vermelho só para erro.

### P8. "ƒ Função" e "+ Nova" somem da faixa de variáveis; cartões de função ficam fora da tela (média) — ✅ corrigido em 2026-11-28 (botões fixos, cartões empilhados, atalhos no topo)
- **Tela:** Montar.
- **Evidência:** com 3 variáveis, a faixa mostra "+ No" cortado e o **"ƒ Função" fica totalmente fora** (precisa rolar a faixa para o lado, sem nenhuma pista). No exemplo "Média com funções", a 100% só aparece um pedaço do segundo cartão. Os cartões são postos **lado a lado** (`src/flow/layout.ts:493-500`, `nextX = card.x + card.w + CARD_GAP`), e no celular em pé isso joga as funções para a direita, fora da tela.
- **Impacto:** a Fase 10 (funções) fica escondida. O aluno não descobre como criar uma função nem onde ela está.
- **Recomendação:** (a) tirar "+ Nova" e "ƒ Função" da rolagem: fixar os dois à esquerda (ou num botão "+" único que pergunta "Variável ou função?"); (b) no celular em pé, **organizar os cartões um embaixo do outro**; (c) pôr no topo do quadro uma fileira de "abas" dos cartões (`Programa principal · media · mostrarSituacao`) que rola até o cartão: navegação com 1 toque, sem pinça.

### P9. Pronto longe do polegar; Apagar perto dele (média) — ✅ corrigido em 2026-11-28 (Pronto no pé do teclado e dos painéis; Apagar virou lixeira pequena)
- **Telas:** todos os painéis (bloco, variável, função, teclado de fichas, renomear).
- **Evidência:** `PanelHeader` (`Sheet.tsx:60-93`) põe o **Pronto no canto superior direito** do painel. No teclado de fichas, que ocupa a tela toda, ele fica em **y=28**, a ~780 px do polegar. No painel do bloco, **"Apagar" é o botão mais baixo e mais largo** (`BlockEditor.tsx:534`), na zona natural do polegar. O "Limpar" do teclado de fichas (`ExpressionKeyboard.tsx:378-380`) apaga a expressão inteira, sem confirmação nem desfazer, colado em "falso" e no ⌫.
- **Impacto:** uso com uma mão (§7) prejudicado; risco de apagar sem querer exatamente com o botão mais fácil de alcançar.
- **Recomendação:** (a) **no teclado de fichas, pôr um "Pronto ✓" grande no lugar do "Limpar"** (canto inferior direito, como o "Enviar" do Leia) e mover o "Limpar" para o topo, ao lado do X, ou fazer ele só funcionar com um toque longo; (b) nos painéis, repetir o Pronto como botão largo no rodapé e trocar o "Apagar" largo por um ícone de lixeira menor no cabeçalho.

### P10. Arrastar bloco e toque longo não são descobríveis (média) — ✅ corrigido em 2026-11-28 (dica que aparece uma vez, ao chegar a 3 blocos, e dica no painel do bloco)
- **Tela:** Montar.
- **Evidência:** o arrastar existe (`FlowChart.tsx:13`, 380 ms, com vibração em `:243`), mas **não há nenhuma dica na interface**. Nenhum texto menciona "segure o bloco". O "⇄ Mover" do painel resolve, mas exige 3 toques e um modo.
- **Impacto:** o recurso da Fase 9 vai ficar sem uso; quem encontrar por acaso pode achar que "travou" (o bloco gruda no dedo).
- **Recomendação:** dica de uma vez só (guardada no `localStorage`), depois do terceiro bloco inserido: "Dica: segure um bloco para arrastar". No painel do bloco, escrever no botão "⇄ Mover (ou segure o bloco)".

### P11. Console e teste de mesa nunca aparecem juntos (média) — ✅ corrigido em 2026-11-28 (faixa de valores e a aba volta depois do Leia)
- **Tela:** Executar.
- **Evidência:** `RunScreen.tsx:205-213` usa abas. O Leia força a aba Console (`RunScreen.tsx:70`), então quem está olhando o teste de mesa é levado embora a cada entrada.
- **Impacto:** o teste de mesa é o centro pedagógico do app, e o aluno precisa ligar "digitei 8" com "n1 = 8". Alternar abas quebra essa ligação, principalmente em laços.
- **Recomendação:** mostrar **a última linha do teste de mesa** (ou uma mini-faixa "n1 = 8 · n2 = 7 · m = 7,5") fixa acima das abas, e/ou pôr na tabela uma coluna "Tela" com o que o Escreva mostrou naquele passo (é como o teste de mesa é feito no papel). Manter a aba escolhida quando o Leia termina.

### P12. "Pronto" sem mudança gasta um passo do Desfazer (média) — ✅ corrigido em 2026-11-28
- **Tela:** Montar.
- **Evidência:** subi o bloco `soma = a + b`, toquei **Pronto sem mexer** e depois **Desfazer**: nada mudou na tela. Foi preciso um segundo Desfazer. `history.ts:30` só ignora a mudança quando o objeto é o mesmo (`next === state.present`), mas `replaceStatement` sempre cria um objeto novo.
- **Impacto:** "o desfazer não funciona", e o aluno perde a confiança no botão que deveria dar segurança para experimentar.
- **Recomendação:** no `onSave` do `BlockEditor` em modo edição, não despachar se o bloco salvo for igual ao original (comparação estrutural, ex.: `JSON.stringify`), ou fazer o reducer comparar a estrutura.

### P13. Editar no meio de uma expressão exige apagar tudo (média) — ✅ corrigido em 2026-11-28 (tocar na ficha põe o cursor depois dela)
- **Tela:** teclado de fichas.
- **Evidência:** só existe "apagar a última ficha" e "Limpar" (`ExpressionKeyboard.tsx:354, 378`); as fichas da expressão não são tocáveis e não há cursor.
- **Impacto:** trocar `(n1 + n2) / 2` por `(n1 + n2) / 3` é fácil, mas trocar `n1` por `n3` exige apagar 6 fichas. Isso incentiva o "Limpar e refazer".
- **Recomendação:** permitir **tocar numa ficha** para pôr o cursor depois dela (inserção no meio) e/ou para **trocá-la** ("Trocar n1 por..."). Uma versão mínima: tocar numa ficha a remove.

### P14. Escrever "texto + variável" é a tarefa comum mais cara (média) — ✅ corrigido em 2026-11-28 (+ Texto, + Variável, + Conta)
- **Tela:** Escreva.
- **Evidência:** `"Soma: ", soma` custou 9 toques e dois "Pronto" de teclado (+ Adicionar valor → Texto → digitar → Inserir → Pronto → + Adicionar valor → soma → Pronto → Pronto).
- **Impacto:** é o bloco mais usado nas primeiras aulas.
- **Recomendação:** no painel do Escreva, dois botões diretos: **"+ Texto"** (abre só o campo de texto) e **"+ Variável"** (mostra as fichas de variável ali mesmo, 1 toque). O teclado de fichas fica para contas ("+ Conta"). Isso derruba a tarefa para ~5 toques.

### P15. Programa novo vazio não ensina o primeiro passo (média) — ✅ corrigido em 2026-11-28
- **Tela:** Montar (programa novo).
- **Evidência:** depois de dar o nome, aparece só Início, um "+" e Fim, sem nenhum texto.
- **Impacto:** o primeiro minuto decide se o aluno continua. "Onde eu clico?"
- **Recomendação:** enquanto o programa tiver 0 blocos, mostrar o "+" pulsando e o balão "Toque no + para colocar o primeiro bloco". Enquanto não houver variáveis, a faixa pode mostrar "Crie uma variável para guardar valores →".

### P16. Linhas e setas do fluxograma com contraste baixo (baixa) — ✅ corrigido em 2026-11-28
- **Tela:** todas com fluxograma.
- **Evidência:** `--edge: #9aa1b0` (`index.css:26`) sobre o fundo `#f4f5f7` dá **≈ 2,4:1**; WCAG 1.4.11 pede 3:1 para elementos gráficos que carregam sentido (setas que indicam o fluxo).
- **Impacto:** sob sol, ou com o brilho baixo para poupar bateria, as setas somem, e são elas que ensinam "o fluxo".
- **Recomendação:** `--edge: #7a8191` (≈ 3,7:1) ou mais escuro.

### P17. Rótulos de bloco inconsistentes (baixa) — ✅ corrigido em 2026-11-28 (rótulos com maiúscula; o título do cartão continua em Portugol)
- **Tela:** fluxograma.
- **Evidência:** `layout.ts:113-124` e outros: "**Leia**", "**Escreva**" com maiúscula; "**enquanto**", "**para**", "**chama**", "**retorne**" com minúscula. Cabeçalho do cartão "**funcao** real media(...)" sem acento, mas o bloco diz "**função** media(a, b)". O seletor chama de "Chamar função" e o bloco, de "chama".
- **Impacto:** pequeno, mas o aluno usa o fluxograma como "dicionário" da linguagem; misturar Portugol e português solto confunde.
- **Recomendação:** padronizar: rótulo em português com maiúscula (Leia, Escreva, Enquanto, Para, Chamar, Retorne) e o código exato só dentro do bloco; cabeçalho do cartão "Função media(a, b) → real".

### P18. Alvos menores que 44 px fora do fluxograma (baixa) — ✅ corrigido em 2026-11-28
- **Evidência (medida):** abas Contas / Comparar / ƒ Prontas com **113 × 36 px**; botão **Pronto 81 × 40**; **Continuar 120 × 40** no Executar.
- **Recomendação:** altura mínima de 44 px em `.seg__btn`, `.btn--primary` do cabeçalho e `.run__play`.

### P19. Textos que podem confundir um adolescente (baixa) — ✅ corrigido em 2026-11-28
- "**Voltar**" na faixa verde da aba Código (`CodeScreen.tsx:138`) leva para a tela Executar → "**Voltar para a execução**".
- "**Continuar**" fica ativo enquanto o app espera o Leia (estado "Esperando você digitar..."): tocar nele não faz nada visível → desativar ou trocar por "Digite o valor embaixo ↓".
- "(ele vai por referência: a função pode mudar o vetor de quem chamou)" no painel de função: o termo "referência" é técnico → "a função mexe no **mesmo** vetor, não numa cópia".
- O "Pronto" do seletor de bloco não existe: o "Cancelar" fica no fim de uma lista que já passa da tela (o "Comentário" fica cortado em 812 px) → pôr o X no cabeçalho, como nos outros painéis.
- "+ Nova" na faixa de variáveis não diz "variável" (o leitor de tela lê só "Nova") → `aria-label="Nova variável"`.

### P20. Acessibilidade de leitor de tela (baixa) — ✅ corrigido em 2026-11-28 (o "+" diz onde fica, inclusive "no caminho Sim"; tema escuro seguindo o celular)
- O console não é região viva (`ConsoleView`): o que o programa escreve não é anunciado. Os 9 "+" têm o mesmo nome "Inserir bloco aqui" (`FlowChart.tsx:518`) → "Inserir bloco depois de ‘Leia n1’".
- Não há tema escuro. Muitos alunos usam o celular no modo escuro; o app inteiro claro à noite cansa. (Baixo esforço com as variáveis já existentes em `index.css`; ver seção 3.)

---

## 3. Melhorias de funcionalidade sugeridas

Ordem por **impacto ÷ esforço**. "Escopo" diz se cabe no MVP (CLAUDE.md §2) ou é **ideia futura** (§8).

| # | Melhoria | Impacto | Esforço | Escopo |
|---|---|---|---|---|
| F1 | **Painéis que não descartam ao tocar fora** + altura estável (P1) | Alto | Baixo | MVP |
| F2 | **Layout fixo no Executar** (explicação com altura fixa, controles ancorados, teclado do Leia no lugar do console) + rolagem que desvia do zoom (P2, P3) | Alto | Médio | MVP |
| F3 | **Zoom inicial ≥ 90%** e **"+" com área de toque constante** em qualquer zoom (P4) | Alto | Baixo/Médio | MVP |
| F4 | **Mensagem do problema dentro do painel do bloco/função** e na pílula (P5) | Alto | Baixo | MVP |
| F5 | **Seletor de blocos sensível ao lugar** (sem Pare fora de laço, sem Chamar sem função) e Pare com cor própria (P6, P7) | Médio | Baixo | MVP |
| F6 | **Atalhos no Escreva**: "+ Texto" e "+ Variável" diretos (P14) | Alto | Baixo | MVP |
| F7 | **Criar o contador do Para com 1 toque**: chip "Criar i (inteiro)" no painel do Para quando não houver variável inteira livre | Médio | Baixo | MVP |
| F8 | **Faixa "últimos valores" fixa no Executar** e coluna "Tela" no teste de mesa (P11) | Alto | Médio | MVP |
| F9 | **Navegação entre cartões** (abas Programa principal / funções) e cartões empilhados no celular em pé; "ƒ Função" sempre visível (P8) | Médio | Médio | MVP |
| F10 | **Editar no meio da expressão** (tocar na ficha para pôr o cursor ou trocar) (P13) | Médio | Médio | MVP |
| F11 | **Botão Passo também na aba Código** (mesma execução), para ver a linha verde andar sem trocar de aba | Médio | Baixo | MVP |
| F12 | **Aviso antes de executar**: "b é usado no bloco 'soma = a + b' antes de receber valor" (análise simples de fluxo; hoje só aparece como erro durante a execução) | Médio | Médio | MVP |
| F13 | **Primeiro uso guiado** em 3 balões (toque no + · crie a variável · aperte Executar) e dica do arrastar (P10, P15) | Médio | Baixo | MVP |
| F14 | **Desfazer com recado**: faixa curta "Bloco apagado · Desfazer" por 4 s depois de apagar ou mover | Médio | Baixo | MVP |
| F15 | **QR em tela cheia** (toque no QR para ampliar e aumentar o brilho da tela) para compartilhar de carteira em carteira ou projetar | Baixo | Baixo | MVP |
| F16 | **Tema escuro** (`prefers-color-scheme`), reaproveitando as variáveis de `index.css` | Baixo/Médio | Médio | MVP (opcional) |
| F17 | **Exemplos agrupados por conteúdo** (Sequência · Decisão · Repetição · Vetores · Funções) com um selo de nível | Baixo | Baixo | MVP |
| F18 | "Desafio" num exemplo ("agora faça mostrar também a maior nota") | Alto | Alto | **Ideia futura** (exercícios, §8) |
| F19 | Professor projetar a tela de um aluno / receber programas da turma | Alto | Alto | **Ideia futura** (painel do professor, servidor + LGPD) |
| F20 | Narração por voz da explicação do passo (acessibilidade e alunos com dificuldade de leitura) | Médio | Médio | **Ideia futura** |

---

## 4. Quick wins (menos de 1 hora cada, sem mexer no núcleo)

> **2026-11-28: aplicados.** Exceção no item 9: o título do cartão continua `funcao real media(...)` (é a sintaxe do Portugol que o aluno vai escrever) e o bloco continua "Chamar função". O balão do programa vazio ficou abaixo do Fim, para não cobrir o "+".

1. **`--edge: #7a8191`** em `src/index.css:26` → setas legíveis (P16).
2. **Pare com cor própria**: trocar `src/flow/flow.css:123` e `:130` por roxo escuro (ex.: preenchimento `#efe6ff`, borda `#5a2fa8`, texto `#3e2475`) (P7).
3. **Mostrar os problemas do bloco no painel**: passar a lista de `issues` daquele `blockId` ao `BlockEditor` e renderizar com `status--err` no topo (P5).
4. **Excluir `break` do seletor** quando o "+" não estiver dentro de repetição, e `call` quando não houver funções: estender o `exclude` em `src/editor/EditorScreen.tsx:232` (P6).
5. **Não registrar "Pronto" sem mudança no histórico**: em `EditorScreen.tsx:262-265`, comparar `JSON.stringify(stmt)` com o original antes do `apply` (P12).
6. **Altura mínima de 44 px** em `.seg__btn` (abas do teclado), no Pronto do cabeçalho e no `.run__play` (P18).
7. **Rolagem automática desviando do zoom**: em `FlowChart.tsx:170`, usar `vp.clientHeight - 64` como altura útil (P3).
8. **Zoom inicial mínimo de 0,9** no ajuste à largura (P4a).
9. **Textos**: "Voltar" → "Voltar para a execução"; `aria-label="Nova variável"` no "+ Nova"; "Chamar função"/"chama" → "Chamar"; cabeçalho "funcao" → "Função" (P17, P19).
10. **Balão do programa vazio** "Toque no + para colocar o primeiro bloco" quando `program.body.length === 0` (P15).
11. **Fixar "+ Nova" e "ƒ Função" fora da rolagem** da faixa de variáveis (`.chips--scroll` em `EditorScreen.tsx:164-186`) (P8a).
12. **X no cabeçalho do seletor de blocos** (`BlockPicker.tsx`), no lugar do "Cancelar" no fim da lista (P19).

---

## Anexo: o que está funcionando muito bem (manter)

- Teclado de fichas com validação ao vivo e mensagens de tipo em português claro.
- Criar variável **de dentro do bloco**, já escolhida ao voltar.
- Leia com teclado numérico próprio (com "+/−" e vírgula) e a pergunta do Leia aparecendo no console ("Primeira nota: 8").
- Explicação de cada passo com a conta substituída (`retorne (8.0 + 7.0) / 2 → media devolve 7.5`) e a barra "Dentro de:".
- Teste de mesa com destaque da célula que mudou.
- Cerimônia do C++ recolhida e linha verde "▶" na aba Código.
- Exemplos viram cópia, salvamento automático com "Salvo no celular" visível, compartilhar com QR em 1 toque.
- Contraste dos textos: nenhum texto medido na tela Executar ficou abaixo de 4,5:1.
