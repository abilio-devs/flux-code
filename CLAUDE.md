# CLAUDE.md — App de Lógica de Programação por Fluxogramas (celular)

> **Nome do projeto:** **Flux Code** (decidido em 2026-11-27)
> **Criado em:** 2026-11-27
> Este arquivo é a memória viva do projeto. Ele **deve crescer** a cada sessão.

---

## ⚠️ Regras de trabalho (ler SEMPRE)

1. **Antes de qualquer tarefa**, ler este arquivo inteiro **e** o [ROADMAP.md](ROADMAP.md). Não começar a trabalhar sem isso.
2. **Toda decisão nova** vai para a seção "Decisões tomadas", com data e motivo. Decisão que muda uma anterior: não apagar a antiga, marcar como ~~substituída~~ e apontar a nova.
3. **Ao concluir um item**, marcar no ROADMAP.md e registrar uma linha no "Registro de sessões" no fim deste arquivo.
4. **Público-alvo manda:** toda decisão de interface deve **minimizar a digitação**. Se uma tela exige teclado, justificar.
5. **Idioma:** tudo que o aluno vê é em **português do Brasil**. Identificadores de código em inglês; comentários podem ser em português.
6. Dúvida sobre a semântica do Portugol: **o Portugol Studio / Portugol Webstudio é a referência**. Na dúvida, testar lá antes de decidir.
7. Não inventar escopo: o que não está no MVP vai para "Ideias futuras", não para o código.

---

## 1. Contexto

- O autor é **professor de Desenvolvimento de Sistemas** no ensino médio (alunos de ~16 anos).
- Os alunos têm **muita dificuldade de digitar no computador**: toda a vida digital deles foi no celular.
- Não existe uma ferramenta **para celular** que monte programas por fluxograma **e execute** o programa. Apps de fluxograma só desenham; não rodam.
- Objetivo: ferramenta de **educação em lógica de programação**, pensada para o celular, em que o aluno monta o algoritmo como fluxograma, **vê ele rodando** e vê o código equivalente em linguagens reais.

### Referências existentes (e por que não resolvem)
| Ferramenta | O que faz | Limitação |
|---|---|---|
| StarUML | Modelagem UML | **Não executa programas** (era a referência inicial, mas a ideia real é a de baixo) |
| Flowgorithm / RAPTOR | Fluxograma executável | Desktop (Windows), não funciona em celular |
| Portugol Studio / Webstudio | Portugol em texto | Exige digitação |
| VisuAlg | Portugol em texto | Desktop, exige digitação |

### Caminho dos alunos depois da lógica
**Python** e **C++** (por causa de **Arduino** e **ESP-32**).

---

## 2. Escopo do MVP

**MVP = ferramenta livre:** montar o fluxograma, executar e ver o código. Sem exercícios, sem login, sem servidor.

Funcionalidades do MVP:
1. **Editor de fluxograma estruturado** (de cima para baixo), inserindo blocos por toque no "+" entre dois blocos. As setas são automáticas. É impossível montar um fluxograma inválido.
2. **Blocos:** Início/Fim, Declarar variável, Leia, Escreva, Atribuição, Se/Senão, Enquanto, Para, **Faça-enquanto, Escolha-caso, Pare, Comentário, Chamar função e Retorne** (os novos entram nas Fases 7 a 11 do ROADMAP).
3. **Montagem de expressões por fichas** (variáveis, operadores, números) num teclado próprio do app. Teclado do sistema só para nomes de variáveis e textos.
4. **Execução:** passo a passo com o bloco atual destacado, controle de velocidade, executar tudo, parar.
5. **Teste de mesa automático:** tabela de variáveis atualizada a cada passo.
6. **Console** para entradas (Leia) e saídas (Escreva).
7. **Erros em linguagem de aluno** (ex.: "Você tentou dividir por zero no bloco 'Calcular média'").
8. **Código gerado:** Portugol (estilo Portugol Studio), **Python** e **C++**, com destaque bloco ↔ linha.
9. **Salvar no celular**, compartilhar por **link/QR Code**, **funciona offline**.

Conteúdo coberto: **sequência, decisão, repetição, vetores e matrizes, funções** (com parâmetros e retorno), **constantes** e as **funções prontas** mais usadas (matemática, sorteio, texto, conversões). Decisão de 2026-11-27: "é o mínimo de uma linguagem de programação".

---

## 3. Decisões tomadas

| Data | Decisão | Motivo |
|---|---|---|
| 2026-11-27 | MVP é a **ferramenta livre** (sem exercícios nem correção automática) | Validar o núcleo (montar e executar) primeiro |
| 2026-11-27 | **Fluxograma estruturado** com inserção por "+" (sem tela livre com arrastar e conectar setas) | Tela livre no celular é frustrante; o modelo estruturado garante programas válidos |
| 2026-11-27 | **Linguagem completa no MVP:** vetores, matrizes, funções (parâmetros, retorno, recursão), faça-enquanto, escolha-caso, `pare`, constantes, comentários e funções prontas (Matemática, Util, Texto, Tipos do Portugol Studio) | Pedido do professor: é o mínimo de uma linguagem de programação |
| 2026-11-27 | **Área de trabalho maleável, sem perder o fluxograma estruturado:** (1) blocos se arrastam com o dedo e **encaixam como ímã** só nos pontos válidos (o desenho continua automático e o programa nunca fica inválido); (2) uma **área de trabalho infinita** (arrastar e zoom) onde o programa principal e cada função são **cartões** que se arrastam e **grudam numa grade**. Os botões (⇄ Mover, ↑ ↓) continuam existindo | Pedido do professor. O encaixe mantém a garantia de programa válido da decisão acima; os botões cumprem a regra de UX de nunca depender só de arrastar (§7) |
| 2026-11-27 | **Formato do programa vai para a versão 2** (funções, vetores, posições dos cartões), **com migração**: links, QR Codes e backups da versão 1 continuam abrindo | Já existem programas salvos e links compartilhados |
| 2026-11-27 | **Expressões montadas por fichas**, com o mínimo de digitação | Dificuldade de digitação do público |
| 2026-11-27 | **A árvore de blocos é a fonte da verdade.** Fluxograma, Portugol, Python e C++ são visões geradas | Evita conversões em cadeia (fluxograma → texto → linguagem) e erros acumulados |
| 2026-11-27 | **Pseudocódigo no estilo Portugol Studio / Portugol Webstudio** (não VisuAlg) | Usa `=` para atribuir e `==` para comparar, igual a C++ e Python; tem chaves `{}` como C++; existe versão web para quando forem ao PC |
| 2026-11-27 | **Linguagens geradas: Python e C++** (Java fica para o futuro) | É o caminho do curso (Python, e C++ para Arduino/ESP-32) |
| 2026-11-27 | **Divisão segue o Portugol Studio / C++:** inteiro ÷ inteiro = inteiro. Em Python o gerador emite `//` | Igual ao C++/Arduino, pegadinha clássica que vale aprender cedo. ~~Proposta anterior: `/` sempre real e `div` para inteira (estilo VisuAlg)~~ |
| 2026-11-27 | **Tipos obrigatórios** na declaração (`inteiro`, `real`, `caracter`, `cadeia`, `logico`) | C++ exige; ensina o conceito de tipo cedo; em Python basta omitir |
| 2026-11-27 | **Interpretador próprio** executa a árvore no celular. Não roda Python nem C++ no aparelho | C++ exigiria compilador; Python (Pyodide) pesa ~10 MB. O código gerado é para ler, comparar e copiar |
| 2026-11-27 | **PWA** (site instalável), offline, sem servidor no MVP | Abre por link/QR, sem loja, roda em Android fraco, funciona com Wi-Fi ruim |
| 2026-11-27 | Pseudocódigo é só uma visualização: pode ganhar "estilo VisuAlg" no futuro sem mexer no resto | Flexibilidade para outros professores |
| 2026-11-27 | ~~**Git só local** (branch `main`, sem remoto/GitHub por enquanto)~~ **Substituída** na Fase 6 pela linha "Publicar no GitHub Pages". Continua valendo: commits em português, um por item ou fase concluída | Decisão do professor; criar remoto só se ele pedir |
| 2026-11-27 | **Escreva pula linha por padrão**, com a opção "Pular linha no final" (campo `sameLine` no bloco). Portugol ganha `"\n"`, Python usa o `print` normal (`end=""` quando não pula), C++ usa `endl` | Sem isso, dois Escreva seguidos grudam ("AprovadoFim"); é o comportamento do `print` do Python. **Proposta a validar com o professor** |
| 2026-11-27 | **Usar variável sem valor é erro** na execução ("“x” ainda não tem valor") | C++ daria lixo e Python daria erro; o erro ensina e é igual nas duas. Validar o que o Portugol Studio faz |
| 2026-11-27 | **Inteiro tem 32 bits:** passar de 2.147.483.647 é erro ("use real") | É o limite do Portugol Studio (Java), do C++ no PC e no ESP-32. Python não tem limite, então o erro evita resultados diferentes entre as linguagens |
| 2026-11-27 | **Divisão (e resto) por zero é erro**, também com real | Python também dá erro; C++ daria `inf` com real. Mensagem: "Você tentou dividir por zero no bloco …" |
| 2026-11-27 | **Leia com valor inválido pede de novo** (não para o programa). Real aceita **vírgula ou ponto** | Aluno brasileiro digita 7,5; errar a digitação não deve "quebrar" o programa |
| 2026-11-27 | **Programa com problemas não executa** (a tela Executar manda arrumar no Montar) | Igual a um erro de compilação; evita execução com tipos errados |
| 2026-11-27 | **Laço infinito:** a execução para depois de **100.000 passos** e aponta a repetição | O celular não trava e o aluno entende o que aconteceu |
| 2026-11-27 | **Leia de número usa o teclado numérico do app** (dígitos, vírgula, sinal); logico usa dois botões; só cadeia/caracter abre o teclado do celular | Minimizar digitação; o teclado numérico do Android muitas vezes não tem o sinal de menos |
| 2026-11-27 | **Python mantém `//` e `%`** (mesmo diferindo do C++ com números negativos) e a tela Código mostra um aviso quando o programa usa essas contas | Código parecido com o que o aluno vai escrever de verdade; `int(a / b)` e `math.fmod` confundiriam mais do que ajudam |
| 2026-11-27 | **Para vira `range` no Python**, ou `while` quando o contador é usado fora do laço ou o corpo muda o contador ou o "até" | `range` é o Python de verdade; o `while` só aparece quando o `range` daria resultado diferente |
| 2026-11-27 | **Variáveis declaradas no começo**, uma por linha e sem valor inicial (Portugol e C++); Python não declara | Igual à faixa de variáveis do editor; valor inicial esconderia o erro "ainda não tem valor" |
| 2026-11-27 | **Nome do app: Flux Code** | Escolha do professor |
| 2026-11-27 | **Publicar no GitHub Pages**: o repositório ganha um remoto no GitHub e cada push na `main` testa e publica (GitHub Actions). Substitui "Git só local" | Escolha do professor; https grátis, atualização com um push, e os testes de equivalência rodam também no Linux |
| 2026-11-28 | **Escopo das funções:** cada função enxerga só os parâmetros, as variáveis dela e as constantes (constantes viram globais no código gerado). Vetor como parâmetro vai por referência (`dims: [0]` = qualquer tamanho); matriz ainda não pode ser parâmetro | Ensina a passar parâmetros; igual em Portugol, Python e C++ |
| 2026-11-28 | **Funções prontas numa tabela só** (`builtins.ts`) e nomes delas reservados (`potencia`, `raiz`, `mat`, `u`...). `arredondar` arredonda o meio para longe do zero (Portugol/C++); o Python avisa que o `round` dele é diferente. `sorteia` fica fora da comparação nos testes | Uma fonte de verdade para cálculo e tradução; evita nomes que colidem com o código gerado |
| 2026-11-28 | **Expressões se percorrem com `someExpr`/`forEachExpr`/`subExprs` (`ast.ts`)**, nunca com um `switch` parcial | Os bugs 1, 2, 4 e 5 do relatório vinham de percorredores que esqueciam vetor, chamada ou função pronta |
| 2026-11-28 | **Referência pendurada não derruba o link nem o backup:** o índice `-1` abre como "apagada" (o editor mostra `???` e a validação pede outra). E o app evita criar: função chamada em qualquer lugar não se apaga; parâmetro usado não sai | Antes o programa inteiro virava "link quebrado" e sumia do backup sem aviso |
| 2026-11-28 | **Pare com cor própria (roxo escuro, família da repetição)**; vermelho fica só para erro | Pare vermelho parecia bloco com problema (relatório de UX) |
| 2026-11-28 | **O seletor de blocos só oferece o que funciona ali:** sem Pare fora de repetição (ou direto num caso do Escolha), sem Chamar função quando não há funções, sem Retorne no programa principal (`breakAllowedAt` no `edit.ts`) | Reforça "impossível montar fluxograma inválido" |
| 2026-11-28 | **Zoom inicial de pelo menos 90%** (era 70%) e a rolagem automática da execução desvia da pílula do zoom | Texto dos blocos ficava com ~11 px e o "+" menor que 44 px |
| 2026-11-28 | **Painel mexido não fecha ao tocar fora** (`Sheet` com `dirty`): aparece "Para salvar, toque em Pronto. Para desistir, toque no X." Painel sem mudança continua fechando ao tocar fora. Vale para bloco, variável e função | No teste de UX o Pronto fugiu do dedo e o bloco sumiu sem aviso |
| 2026-11-28 | **Executar com controles fixos no pé da tela** (acima das abas); explicação do passo com altura fixa; no Leia o painel de baixo encolhe e rola por dentro, sem as abas Console/Teste de mesa; fluxograma com pelo menos 200 px | O Passo mudava de lugar a cada Leia e o bloco que pedia o valor sumia |
| 2026-11-28 | **O "+" compensa o zoom** (`scale(1/zoom)` quando o zoom é menor que 100%): a área de toque continua com 44 px | Com o desenho pequeno o "+" chegava a 22 px |
| 2026-11-28 | **Real no console igual ao Python** (`formatReal`): notação científica a partir de 10^16 e abaixo de 0,0001 (`2.43290200817664e+18`, `1e-07`), e o real guarda o `-0.0` | O Python e o Java do Portugol Studio mostram assim; o aluno compara o app com o Python |
| 2026-11-28 | **Inteiro digitado acima de 2.147.483.647 é problema** ("não cabe num inteiro, use real"), igual às contas | Antes o número digitado furava o limite e o C++ estourava |
| 2026-11-28 | **C++ lê texto com `getline(cin, x)`** e descarta o resto da linha depois de cada `cin >>` (só quando o programa lê texto); **Escreva com chamada de função** guarda cada parte numa variável `auto _vN` antes do `cout` | `cin >> ws` engolia linha vazia e espaços; a ordem das contas dentro do `cout` não é garantida no C++ |
| 2026-11-28 | **Texto vindo de link perde as quebras de linha** (viram espaço) e o `quoteText` escapa `\n`/`\t`; no C++ todo `?` vira `\?` | Um comentário com quebra de linha virava código de verdade no Python; `??!` vira `|` no C++11 |
| 2026-11-28 | **Cartões da área de trabalho um embaixo do outro**, com atalhos no topo (Principal, nome de cada função) | No celular em pé, lado a lado jogava as funções para fora da tela |
| 2026-11-28 | **Teclado de fichas com cursor** (tocar numa ficha põe o cursor depois dela) e **Pronto no pé do teclado**; o Limpar foi para o topo | Corrigir o meio da expressão sem apagar tudo; Pronto ao alcance do polegar e Limpar longe dele |
| 2026-11-28 | **Escreva com atalhos "+ Texto", "+ Variável" e "+ Conta"** | "Soma: ", soma custava 9 toques; o teclado de fichas fica para as contas |
| 2026-11-28 | **Executar mostra os valores atuais acima do console** e volta para a aba escolhida depois do Leia | Ligar "digitei 8" com "n1 = 8.0" sem trocar de aba |
| 2026-11-28 | **Pronto também no rodapé** dos painéis de bloco, variável e função (`PanelFooter`), e o Apagar do bloco virou uma lixeira pequena | Pronto ao alcance do polegar; o botão largo e fácil de alcançar era o de apagar |
| 2026-11-28 | **Tema escuro automático** (`prefers-color-scheme`): todas as cores são tokens em `index.css` (as telas não têm mais cor escrita direto, só o QR Code e o console, que já é escuro). No escuro, o texto sobre o azul de destaque é escuro (`--on-accent`) | Muitos alunos usam o celular no modo escuro |
| 2026-11-28 | **Dica do arrastar aparece uma vez** (guardada no `localStorage`), quando o programa chega a 3 blocos; o tempo só corre com ela à vista | O arrastar não era descobrível; uma vez basta |
| 2026-11-28 | **Python: um "para i" seguinte não conta como leitura do i** que o laço anterior deixou (ele dá valor novo antes de ler); cada Para continua `range` | No bubble sort os três Para viravam `while` sem precisar |
| 2026-11-28 | **Escolha vira `match`/`case` no Python** (substitui o `if/elif/else` da Fase 7). A tela Código avisa que precisa do Python 3.10+ | Pedido do professor: é o Python que o aluno vai ver hoje; os testes rodam em 3.12/3.14 |
| 2026-11-28 | **Python mais limpo:** `range(0, quantidade)` em vez de `range(0, quantidade - 1 + 1)`, e o faça-enquanto sai com `if opcao == 0: break` em vez de `if not (opcao != 0)` | Código parecido com o que o aluno escreveria |
| 2026-11-28 | **Exemplos novos: "Ordenar números (bubble sort)" e "Biblioteca (vetor de livros)"**, os dois montados primeiro pelo app como teste de uso | O professor teve dificuldade com a biblioteca; o exemplo mostra o padrão "vetor + quantidade" |
| 2026-11-28 | **Executar com o celular deitado** (altura até 520 px): duas colunas, com o fluxograma e os controles à esquerda e a explicação, o console e o teclado do Leia à direita; barras de cima e de baixo mais baixas; teclado numérico em 6 colunas | Em coluna única o teclado e o console sumiam sob a barra de abas e o programa ficava preso esperando a entrada (feedback do aluno-testador) |
| 2026-11-28 | **Console e teste de mesa maiores no retrato** (38% da tela, era 30%) e o controle de zoom fica meio apagado na execução | O aluno via só ~4 linhas e o zoom cobria blocos |
| 2026-11-28 | **Avisos (`warnings.ts`) não bloqueiam a execução:** variável usada antes de receber qualquer valor ganha um selo amarelo "?" no bloco e a mensagem em amarelo no painel dele. A análise só avisa quando NENHUM bloco anterior dá valor (quase nunca erra); não pega "só recebe valor dentro de um Se". Vetor passado inteiro a uma função não gera aviso (ela pode preenchê-lo) | O erro só aparecia na execução; avisar antes ajuda sem impedir quem sabe o que faz |
| 2026-11-28 | **O erro "variável ainda não tem valor" cita o bloco** (como a divisão por zero) | Feedback do aluno: não dizia onde |
| 2026-11-28 | **Pronto também vale para o texto digitado no "+ Texto" do Escreva** (sem precisar tocar em "Pôr"), e o Leia sem pergunta oferece "Usar: Digite x:" com um toque | O aluno perdia a frase e ficava com o console só com um cursor piscando |
| 2026-11-28 | **Toque duplo em "Novo programa" (ou exemplo) cria um programa só**; o aviso (toast) fica no topo, o painel de compartilhar fecha ao receber um link, e se copiar o link falhar o app mostra o link num campo para selecionar (`clipboard.ts` tenta o jeito antigo antes) | 5 toques rápidos criavam 5 programas; o aviso cobria o QR Code |
| 2026-11-28 | **Os atalhos dos cartões (Principal, funções) também trocam o cartão ativo** | A variável criada depois de tocar em "Principal" ia parar na função (apareceu no código gerado da função) |
| 2026-11-27 | **Salvamento automático** (0,4 s depois de cada mudança e ao sair do app), sem botão Salvar. O topo do Montar mostra "Salvo no celular" | Aluno esquece de salvar; ninguém perde trabalho |
| 2026-11-27 | **O app abre no último programa usado**; na primeira vez (ou se ele foi apagado), abre "Meus programas" com os exemplos | Volta direto ao que estava fazendo |
| 2026-11-27 | **Exemplos e programas recebidos viram cópias** em Meus programas (nome repetido ganha " 2") | O aluno pode mexer à vontade sem estragar o original |
| 2026-11-27 | **Link de compartilhamento no `#p=...`**: formato compacto (variáveis por posição, sem ids; ids novos ao abrir), deflate e base64url. A média vira um link de ~170 letras | O "#" nunca vai ao servidor (privacidade, hospedagem estática); link curto = QR Code fácil de ler |
| 2026-11-27 | **QR Code com a biblioteca `qrcode-generator`** (MIT, sem dependências, empacotada no app) | Funciona offline; desenhamos o SVG com React (sem `innerHTML`) |
| 2026-11-27 | **Tudo que chega por link é dado não confiável**: o leitor confere tipo, tamanho, profundidade e índices, e recusa com "link quebrado" | Link pode vir de qualquer lugar |
| 2026-11-27 | **Para segue o C/Portugol:** o "até" é recalculado a cada volta e o contador termina em `até + 1` (ou `até - 1` com passo negativo) | É a semântica do Portugol Studio e do C++. O gerador Python precisa cuidar disso (ver §6) |

### Stack técnica (confirmada em 2026-11-27)
- **React 19 + TypeScript 7 + Vite 8** (Node 24)
- Fluxograma em **SVG**, com layout calculado (sem biblioteca de diagramas de tela livre)
- **PWA** com `vite-plugin-pwa` 2 (generateSW, autoUpdate)
- Armazenamento local: **IndexedDB** (Fase 5)
- Testes: **Vitest 5** (unidade) + testes de equivalência dos geradores (ver §6)
- Futuro: empacotar com **Capacitor** se precisar ir para a Play Store
- Publicação: **GitHub Pages** via GitHub Actions (`.github/workflows/publicar.yml`). Build com `base: './'`: funciona na raiz ou numa subpasta

### Estrutura de pastas
```
src/
  core/          ← o coração do app: TypeScript puro, SEM React. Tudo testado.
    ast.ts         árvore de blocos (tipos + utilitários de percorrer)
    tokens.ts      fichas do teclado ↔ expressão (parser com precedência)
    typecheck.ts   tipos das expressões e regras de atribuição
    names.ts       validação de nomes de variáveis
    reserved.ts    palavras reservadas de Portugol, C++ e Python
    validate.ts    validação do programa inteiro (problemas por bloco/variável)
    examples.ts    programas de exemplo (13, todos nos testes de equivalência)
    edit.ts        operações IMUTÁVEIS de edição (inserir, trocar, apagar, subir/descer, mover para qualquer "+"; variáveis)
    format.ts      expressão → texto estilo Portugol (usado nos blocos); nome curto do bloco (blockLabel)
    values.ts      valores em execução, formato no console/teste de mesa, leitura do que o aluno digita
    interpreter.ts interpretador passo a passo (classe Execution: console, teste de mesa, erros)
    codegen/       geradores: portugol.ts, python.ts, cpp.ts (+ common.ts). Devolvem LINHAS com o id do bloco
    builtins.ts    funções prontas (tabela: tipos, explicação, cálculo, Portugol/Python/C++)
    share.ts       programa ↔ texto do link (formato compacto + deflate + base64url) e arquivo de backup, com conferência de tudo
    *.test.ts      testes ao lado de cada arquivo
  flow/          ← desenho do fluxograma
    layout.ts      árvore → posições (blocos, linhas, Sim/Não, botões "+") e área de trabalho (cartões na grade). Puro e testado
    FlowChart.tsx  desenha os cartões; rolagem nativa + zoom; arrastar bloco (toque longo, ímã) e cartão (grade)
    Shape.tsx      formas dos blocos (oval, paralelogramo, retângulo, losango, hexágono)
  editor/        ← tela Montar
    EditorScreen.tsx  junta fluxograma, faixa de variáveis, desfazer/refazer e os painéis
    history.ts     desfazer/refazer (reducer puro, até 100 passos)
    blocks.ts      nomes/descrições dos blocos e o "rascunho" de bloco em edição
    BlockPicker / BlockEditor / ExpressionKeyboard / VariableSheet / VarPicker / Sheet
  run/           ← tela Executar
    RunScreen.tsx  fluxograma com o bloco atual, explicação do passo, controles (Passo, Executar/Pausar, velocidade)
    ConsoleView / TraceTable (teste de mesa) / InputPanel (entrada do Leia com teclado numérico próprio)
  code/          ← tela Código
    CodeScreen.tsx fluxograma + código (abas Portugol/Python/C++), destaque bloco ↔ linha, copiar, avisos
  programs/      ← tela Meus programas
    ProgramsScreen.tsx  lista, novo, exemplos, menu (renomear, cópia, compartilhar, apagar)
    ShareSheet.tsx      QR Code (qrcode-generator) + Compartilhar…/Copiar link
    RenameSheet / ProgramsButton (pasta no topo das três abas)
  storage/programs.ts   IndexedDB (cai para memória se o navegador bloquear) + último programa aberto
  App.tsx        casca: abre o programa (link > último aberto > lista), salva sozinho, abas Montar / Executar / Código
  ui.css         componentes visuais compartilhados (botões, fichas, campos, avisos, painéis)
scripts/gerar-icones.mjs  gera os PNG do PWA a partir do desenho de public/icone.svg
public/          ícones
docs/roteiro-piloto.md   roteiro da aula-piloto (atividades, o que observar, perguntas)
.github/workflows/publicar.yml   tipos + testes + equivalência + build + GitHub Pages a cada push na main
tests/           testes de equivalência (programs.ts + equivalence.test.ts; tsconfig próprio com tipos do Node)
```

### Comandos
| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento (porta 5173) |
| `npm run test:run` | roda todos os testes uma vez (`npm test` fica observando) |
| `npm run test:equiv` | testes de equivalência: roda o código gerado com Python e g++ de verdade (~20 s) |
| `npm run typecheck` | checa os tipos |
| `npm run build` | checa os tipos e gera `dist/` com o PWA |
| `npm run preview` | serve o `dist/` (porta 4173), bom para testar o modo offline |
| `npm run icons` | regenera os ícones PNG |

O nome **"Flux Code"** está em `vite.config.ts` (manifesto), `index.html`, na tela Meus programas e no texto de compartilhar. O banco do celular continua com o nome interno `logica-em-fluxo` (trocar apagaria os programas salvos). Para testar o build numa subpasta (como no GitHub Pages): configuração `preview-subpasta` do `.claude/launch.json` (abre em `localhost:4174/flux-code/`).

### Convenções do núcleo (`src/core`)
- Expressões citam variáveis por **`varId`**, nunca pelo nome: renomear a variável atualiza o programa inteiro.
- Todo bloco tem **`id`** estável e curto (o programa vai codificado em link/QR Code).
- Parênteses que o aluno colocou viram um nó **`group`** e são preservados no código gerado.
- Precedência dos operadores = Portugol Studio / C: `ou` < `e` < `== !=` < `< <= > >=` < `+ -` < `* / %` < unários (`-`, `nao`).
- Mensagens de erro são **para o aluno**: português simples, dizem o que falta e, quando dá, sugerem a correção.

### Convenções da interface
- Funções passadas ao `dispatch({ type: 'apply', update })` precisam ser **puras**: crie ids (`newId()`) e objetos ANTES de despachar (o StrictMode chama o reducer duas vezes).
- **Foco inicial** de um painel: use o atributo `data-autofocus` no elemento, não o `autoFocus` do React (o StrictMode faz o painel perder o foco).
- **Enter em campo de texto** que fecha um painel: sempre `e.preventDefault()`. Sem isso o mesmo Enter "clica" no botão que recebe o foco depois.
- **Ligaduras desligadas** no app todo (`font-variant-ligatures: none`): a JetBrains Mono transformaria `>=` em `≥`, e o aluno precisa ver o que vai digitar no código.
- Erro de **montagem** da expressão (parêntese aberto, operador sobrando) **bloqueia** o Pronto. Erro de **tipo** só avisa (em amarelo) e deixa salvar; o bloco fica marcado com "!" no fluxograma.
- Alvos de toque ≥ 44px. O "+" mostra um círculo de 24px, mas a área de toque é de 44px.
- A **`Execution`** (interpretador) é um objeto que muda por dentro. O **App** guarda ela num `useState` (para sobreviver à troca de aba; programa mudou = `Execution` nova) e a tela Executar chama `bump()` (um contador `version`) depois de cada passo para redesenhar. Recomeçar = criar outra `Execution`. Nunca dar passos durante a renderização.
- Estilos compartilhados entre telas (botões, teclas `.key`, interruptor `.switch-row`) ficam em `ui.css`; cada tela tem o seu CSS.

---

## 4. Arquitetura

```
             ┌→ Editor de fluxograma (SVG)   ← edição acontece aqui
Árvore ──────┼→ Portugol (estilo Portugol Studio)
de blocos    ├→ Python
(AST)        ├→ C++
             └→ Interpretador (passo a passo, teste de mesa, console)
```

- **AST/árvore de blocos:** cada nó tem `id` estável (usado no destaque bloco ↔ linha e nas mensagens de erro).
- **Geradores** recebem a árvore e devolvem o código **mais um mapa linha → id do bloco**.
- **Interpretador** executa a árvore com a semântica do Portugol Studio; é a única "verdade" de execução no app.
- **Validação** roda a cada edição: nomes de variáveis, tipos e palavras reservadas.

---

## 5. Linguagem: Portugol (estilo Portugol Studio)

### Tipos
`inteiro`, `real`, `caracter`, `cadeia`, `logico` (valores `verdadeiro` / `falso`)

### Operadores
| Categoria | Portugol | C++ | Python |
|---|---|---|---|
| Atribuição | `=` | `=` | `=` |
| Aritméticos | `+ - * / %` | `+ - * / %` | `+ - * / %` (e `//` para inteiros) |
| Relacionais | `== != < <= > >=` | iguais | iguais |
| Lógicos | `e`, `ou`, `nao` | `&&`, `\|\|`, `!` | `and`, `or`, `not` |

### Comandos (MVP)
```
programa {
  funcao inicio() {
    real nota
    escreva("Digite a nota: ")
    leia(nota)
    se (nota >= 7) {
      escreva("Aprovado")
    } senao {
      escreva("Reprovado")
    }
    enquanto (cond) { ... }
    para (inteiro i = 1; i <= 10; i++) { ... }
  }
}
```

### Regras de nomes de variáveis
- Sem acentos, sem espaços, começa com letra; letras, números e `_`.
- **Proibidas** as palavras reservadas do Portugol, de C++ (`int`, `class`, `new`, `delete`...) e de Python (`print`, `input`, `def`, `class`, `list`...). O app recusa com mensagem amigável.

---

## 6. Geração de código: armadilhas e soluções

| Problema | Exemplo | Solução |
|---|---|---|
| Divisão inteira | `7 / 2` → `3` em C++, `3.5` em Python | Inteiro ÷ inteiro → `//` em Python |
| `para` inclusivo | `i <= 10` | Python: `range(1, 11)`; o gerador soma +1 |
| `faca-enquanto` | Não existe em Python | `while True: ... if not cond: break` |
| Entrada tipada | `leia(nota)` com `nota` real | Python `float(input())`; C++ `cin >> nota` |
| Saída com vários valores | `escreva("Média: ", m)` | Python `print("Média: ", m, sep="")`; C++ `cout << "Média: " << m << endl` |
| Formato de real | `7.0` vs `7` | Definir regra no interpretador; avisar que pode variar entre linguagens |
| Palavras reservadas | variável `print` | Bloqueada na validação |
| Cerimônia do C++ | `#include`, `int main()` | Mostrar esmaecido; destacar a lógica |
| `nao` em Python | `not` é mais fraco que comparações em Python: `nao a == b` ≠ `not a == b` | O gerador Python põe parênteses: `(not a) == b` |
| Juntar texto com número | `"Média: " + media` funciona em Portugol, mas não compila em C++ | Gerador C++ usa `to_string()` ou separa com `<<` |
| Divisão inteira com negativo | `-7 / 2` = `-3` em C++/Portugol, mas `-7 // 2` = `-4` em Python | O interpretador segue o C++. O Python continua com `//` (é o que o aluno vai usar na vida real) e a tela Código mostra um **aviso** quando o programa usa `/` ou `%` entre inteiros |
| Resto com negativo | `-7 % 2` = `-1` em C++, mas `1` em Python | Interpretador segue o C++. Python continua com `%`, com o mesmo aviso da linha de cima |
| Contador do Para depois do laço | `para i de 1 até 5`: em C++ `i` termina em 6; com `range` do Python termina em 5 | ✅ Se o programa usa o contador fora do laço, o gerador Python usa `while` em vez de `range`. Outro Para com o mesmo contador não conta (ele dá valor novo antes de ler) |
| "Até" do Para recalculado | Em C++ a condição `i <= n` é testada a cada volta; o `range` do Python calcula `n` uma vez só | ✅ Se o corpo muda as variáveis do "até" ou o contador, o gerador Python usa `while` |
| Escreva sem pular linha | Bloco com `sameLine` | Portugol sem `"\n"`; Python `print(..., end="")`; C++ sem `endl` |
| Real em C++ | `cout << 7.0` mostra `7`, o app mostra `7.0`; `to_string(7.5)` dá `7.500000` | ✅ Aviso na tela Código. Nos testes de equivalência, os números do C++ são comparados com 6 algarismos |
| Logico na tela | `print(True)` mostra `True` e `cout << true` mostra `1` | ✅ Python: `"verdadeiro" if ok else "falso"`; C++: `(ok ? "verdadeiro" : "falso")` |
| Real recebendo inteiro | Em Python `r = 7` continua inteiro e mostra `7` | ✅ Gerador Python escreve `r = 7.0` ou `float(a)` |
| Ler texto com espaço | `cin >> nome` lê só "Ana" de "Ana Maria" | ✅ C++ usa `getline(cin >> ws, nome)` |
| Ler logico | Não existe leitura direta de verdadeiro/falso | ✅ Python: `input() == "verdadeiro"`; C++ lê numa string e compara |
| Escolha-caso (Fase 7) | Python não tem `switch` (o `match` só existe a partir do 3.10) | ✅ Padrão do Python (decisão do professor): cada caso termina sozinho. ~~Python `if/elif/else`~~ **Python `match`/`case`** (desde 2026-11-28: vários valores com `\|`, caso contrário `case _`, aviso de Python 3.10+ na tela Código); Portugol `caso ...: ... pare`; C++ `switch` com `break`. Pare direto num caso é recusado (no C++ sairia só do switch) |
| Vetor (Fase 8) | Portugol e C++ têm tamanho fixo; lista do Python cresce | Python `v = [0] * 10`; índice fora do limite é **erro do aluno** no interpretador ("posição 10 não existe, o vetor vai de 0 a 9"), igual em todas |
| Vetor como parâmetro (Fase 10) | Em Portugol/C++ o vetor é passado por referência | Python já passa a lista por referência; C++ `int v[]`. Mostrar no teste de mesa que a função mudou o vetor de fora |
| Função antes do uso (Fase 10) | C++ exige a função declarada antes do `main` | Gerador C++ escreve os protótipos no começo; Python define as funções antes do código principal |
| Funções prontas (Fase 11) | `mat.potencia`, `u.sorteia`, `tx.numero_caracteres`... | Tabela de tradução: Python `math`/`random`/`len`, C++ `<cmath>`/`rand()`/`.length()`. `sorteia` não é testável na equivalência (sorteio): testar com semente fixa ou deixar de fora |
| Menos de menos | `--a` é outro operador em C++ | ✅ Vira `-(-a)` |

**Garantia de qualidade:** `npm run test:equiv` gera Python/C++ dos programas de `tests/programs.ts`, **roda com Python e g++ reais** e compara a saída com o interpretador do app (Python: igual letra por letra; C++: números com 6 algarismos). Linguagem que não estiver instalada é pulada. **Todo caso novo de armadilha ganha um programa em `tests/programs.ts`.**

---

## 7. Princípios de UX (mobile first)

- Alvo de toque ≥ 44px; uso com uma mão; nada de toque duplo nem arrastar como única forma de agir.
- Telas principais: **Editor**, **Executar** (fluxograma + teste de mesa + console) e **Código** (abas Portugol / Python / C++).
- Cores e formas clássicas de fluxograma: início/fim (oval), processo (retângulo), entrada/saída (paralelogramo), decisão (losango).
- Feedback imediato: o bloco com erro fica destacado com uma explicação curta.
- Funcionar bem em Android de entrada (pouca memória, tela pequena).

---

## 8. Ideias futuras (fora do MVP)

- **Exercícios com correção automática** (casos de teste prontos).
- **Painel do professor / turmas**: exige servidor e login. Alunos menores de idade → **LGPD com cuidado redobrado**.
- **Modo Arduino:** fluxograma com `setup()` / `loop()`, blocos como `ligar pino`, `ler botão`, `esperar ms`, e LED/botão **simulados na tela**.
- **MicroPython no ESP-32**: ponte do Python para o hardware.
- **Java** como linguagem gerada.
- **Estilo VisuAlg** como opção de visualização do pseudocódigo.
- ~~Vetores e funções (se não entrarem no MVP).~~ Entraram no MVP em 2026-11-27.
- Publicar na Play Store via Capacitor.

---

## 9. Perguntas em aberto

- [x] **Nome do app:** Flux Code.
- [x] **Vetores e funções** entram no MVP (com matrizes, constantes, comentários e funções prontas).
- [x] **`faca-enquanto` e `escolha-caso`** entram no MVP (com `pare`).
- [ ] Os celulares dos alunos: maioria Android? Têm internet na sala?
- [ ] **Validar no Portugol Webstudio:** divisão inteira, formato de saída de `real`, comportamento do `escreva` com vários argumentos, **concatenação** (`cadeia + numero`, `caracter + caracter`) e se atribuir `real` em `inteiro` dá erro. As regras atuais estão em `src/core/typecheck.ts`. Também: o que acontece ao **usar variável sem valor**, ao **passar do limite do inteiro** e ao **dividir real por zero** (o app trata os três como erro; ver `src/core/interpreter.ts`).
- [x] Onde hospedar o PWA: **GitHub Pages**. **Os links e QR Codes só funcionam entre celulares depois de publicado.**

### Propostas do protótipo (validar com o professor)
> **Todas já implementadas** (Fase 2: Leia com pergunta, variáveis no topo, hexágono roxo, validação ao vivo; Fase 3: teste de mesa e explicação de cada passo). Se o professor recusar alguma delas, é preciso mudar o código.

- [ ] **Escreva pula linha por padrão**, com o interruptor "Pular linha no final" (Fase 3).
- [ ] **Leia de número com o teclado numérico do app** (e não o do celular); logico com dois botões (Fase 3).

- [ ] **Leia com "pergunta" embutida:** o bloco Leia tem um texto opcional de pergunta e gera `escreva("...")` + `leia(x)` (em Python vira um `input("...")` só). Diminui o número de blocos.
- [ ] **Variáveis numa faixa no topo do editor** (fichas com nome e tipo), sem bloco de declaração no fluxograma. As declarações aparecem só no código gerado.
- [ ] **Hexágono roxo para repetição** (Enquanto / Para), como no Flowgorithm.
- [ ] **Teste de mesa com uma linha por bloco que altera variáveis**, destacando a célula que mudou.
- [ ] **Explicação de cada passo** em texto (ex.: `media >= 7 → 7.5 >= 7 → verdadeiro`).
- [ ] **Validação da expressão enquanto o aluno monta**, com mensagens como "Falta fechar um parêntese" e "O % só funciona com inteiros".

---

## 10. Glossário

- **Teste de mesa:** tabela que acompanha o valor das variáveis a cada passo do algoritmo.
- **AST / árvore de blocos:** estrutura de dados interna que representa o programa.
- **PWA:** Progressive Web App, site que se instala no celular como app e funciona offline.

---

## 11. Protótipo e referências visuais

- **App publicado:** https://abilio-devs.github.io/flux-code/ (GitHub: `abilio-devs/flux-code`, branch `main`; cada push roda os testes e publica)
- **Protótipo das telas (canvas de design):** https://claude.ai/artifact/TmJ3CGJ75dXxJVPxHXBb15
  - 1 · Montar (editor), 2 · Inserir bloco, 3 · Montar expressão (interativo), 4 · Executar + teste de mesa (interativo), 5 · Código gerado (interativo)
  - Programa de exemplo: **Média das notas** (lê n1 e n2, calcula a média, escreve Aprovado/Reprovado)
- **Cores por tipo de bloco** (preenchimento / borda / texto):
  - Início/Fim: `#E8EAEF` / `#5B6272` / `#1B1F2A` (oval)
  - Leia/Escreva: `#DDF3EE` / `#1F8A70` / `#0E4D3E` (paralelogramo)
  - Atribuição: `#E3EBFF` / `#2457D6` / `#15306F` (retângulo)
  - Decisão: `#FFEBD9` / `#C4620A` / `#6B3205` (losango)
  - Repetição: `#EFE6FF` / `#7A4BD1` / `#3E2475` (hexágono)
- Fontes: **Inter** (interface) e **JetBrains Mono** (código e expressões). Cor de destaque: `#2457D6`.

---

## 12. Registro de sessões

| Data | O que foi feito |
|---|---|
| 2026-11-27 | Concepção do projeto, decisões iniciais, criação do CLAUDE.md e do ROADMAP.md, protótipo visual das telas |
| 2026-11-27 | **Fase 1 concluída:** projeto Vite + React + TS, PWA (manifesto, ícones, service worker, verificado no navegador), núcleo em `src/core` (árvore de blocos, fichas → expressão, tipos, nomes, validação), 41 testes passando. As propostas do protótipo ainda não foram validadas pelo professor; o `prompt` do Leia já está no modelo como opcional. |
| 2026-11-27 | Git iniciado (só local). Primeiro commit da Fase 1. |
| 2026-11-27 | **Fase 2 concluída:** editor de fluxograma com layout próprio (Se, Enquanto, Para aninhados), inserir/editar/mover/apagar blocos, teclado de fichas com validação ao vivo, variáveis, desfazer/refazer, zoom por pinça, fontes offline. Testado no navegador em 375px: bugs do Enter abrindo painel de novo e do foco perdido com StrictMode corrigidos. 72 testes. |
| 2026-11-27 | Commit da Fase 2. |
| 2026-11-27 | **Fase 3 concluída:** interpretador próprio (`values.ts`, `interpreter.ts`) com semântica do Portugol Studio/C++ e erros para o aluno (divisão por zero, variável sem valor, inteiro grande demais, laço infinito). Tela Executar: bloco atual destacado com rolagem automática, explicação de cada passo (`media = (7.0 + 8.0) / 2 → 7.5`), Passo / Executar / Pausar / Recomeçar, 4 velocidades (inclusive "Na hora"), console, teste de mesa e entrada do Leia com teclado numérico próprio. Escreva ganhou "Pular linha no final". Testado no navegador em 375px (média, Para "Na hora", divisão por zero). 95 testes. |
| 2026-11-27 | Commit da Fase 3. |
| 2026-11-27 | **Fase 4 concluída:** geradores de Portugol, Python e C++ (`src/core/codegen`), cada linha ligada ao bloco. Tela Código: fluxograma + código com abas, destaque bloco ↔ linha nos dois sentidos, botão Copiar (com plano B para celular antigo) e avisos de diferença entre linguagens. Testes de equivalência (`npm run test:equiv`): 13 programas rodados com Python 3.14 e g++ 6.3 reais, saída igual à do interpretador. 113 testes de unidade + 39 de equivalência. |
| 2026-11-27 | Commit da Fase 4. |
| 2026-11-27 | **Fase 5 concluída:** salvamento automático no IndexedDB (com plano B na memória), tela Meus programas (novo, abrir, renomear, cópia, apagar com confirmação), 7 exemplos prontos (também nos testes de equivalência), renomear pelo título do Montar, compartilhar por link `#p=` e QR Code, receber link (vira cópia; link quebrado avisa). Testado no navegador em 375px: criar, renomear, recarregar sem perder, compartilhar, receber, apagar, copiar. 132 testes de unidade + 60 de equivalência. |
| 2026-11-27 | Commit da Fase 5. |
| 2026-11-27 | **Fase 6 (preparação):** nome Flux Code (manifesto, título, telas), build com caminhos relativos (testado em `/flux-code/`, inclusive **offline** com o servidor desligado), publicação automática no GitHub Pages (`.github/workflows/publicar.yml`, roda tipos, testes e equivalência antes) e roteiro da aula-piloto (`docs/roteiro-piloto.md`). Falta: criar o repositório no GitHub, enviar e ativar o Pages. |
| 2026-11-27 | **App publicado** em https://abilio-devs.github.io/flux-code/ (GitHub Pages). Primeiro push; Pages ativado pelo professor; a primeira execução rodou tipos, testes e equivalência no Linux com sucesso. Conferido no ar: https, 7 exemplos, service worker ativo. |
| 2026-11-27 | **Pendências técnicas das Fases 2 a 5:** mover bloco para qualquer "+" (dentro/fora de Se e laços), execução guardada no App (trocar de aba não zera), rótulo Sim/Não do caminho seguido destacado, linha executando em verde na aba Código, cerimônia do C++ recolhida, aviso de acento no `char`, backup em arquivo .json (salvar/restaurar) e armazenamento persistente no app instalado. Testado no navegador em 375px. 142 testes de unidade + 60 de equivalência. |
| 2026-11-27 | **Fase 7 concluída:** Faça-enquanto, Escolha (padrão do Python), Pare, Constantes e Comentário, no fluxograma, no interpretador, nos três geradores, no link/backup e na validação. Novo exemplo "Calculadora com menu". 150 testes de unidade + 78 de equivalência. |
| 2026-11-27 | **Fase 8 concluída:** vetores e matrizes (`dims` na variável, expressão `index`, posição no Leia/Atribuição), fichas `[ ]` no teclado, casinhas no teste de mesa, erros de posição inexistente/sem valor, geradores e link/backup. Exemplo "Notas da turma (vetor)". 158 testes de unidade + 93 de equivalência. |
| 2026-11-27 | **Fase 9 concluída:** arrastar bloco com toque longo e encaixe por ímã (testado com dedo e mouse simulados), área de trabalho com cartões (`layoutWorkspace`, grade de 24 px, `program.cards`, Organizar). O desenho mede os alvos no próprio conteúdo (o modo mover empurrava 76 px e errava o ímã). 160 testes de unidade. |
| 2026-11-28 | **Fase 10 concluída:** funções (`FunctionDef`), blocos Chamar/Retorne, ficha de função com vírgula, cartões por função, edição em qualquer cartão (`locate`/`ownerOf`), interpretador com pilha de chamadas (cálculo passo a passo das chamadas dentro das contas), validação por escopo, geradores e link versão 2. Exemplo "Média com funções". 163 testes de unidade + 111 de equivalência. |
| 2026-11-28 | **Fase 11 concluída:** 12 funções prontas (matemática, sorteio, texto, conversão) com aba "ƒ Prontas" no teclado, interpretador, geradores (bibliotecas/imports/includes) e link. Exemplo "Adivinhe o número". **Escopo das Fases 7 a 11 completo.** 165 testes de unidade + 120 de equivalência. |
| 2026-11-28 | Agentes de bug hunting e de UI/UX entregaram `docs/relatorios/bugs.md` e `ux.md`. **Bugs altos 1 a 5 corrigidos** (percorredor único de expressões, constantes com função pronta, Para no Python, referências penduradas). 6 programas novos de equivalência e 2 testes de unidade. 167 testes de unidade + 138 de equivalência. |
| 2026-11-28 | **Quick wins de UX:** setas mais escuras (`--edge #7a8191`), Pare roxo, problema do bloco no topo do painel, seletor filtrado, Pronto sem mudança não gasta Desfazer, alvos de 44 px (abas do teclado, `.btn--small`), zoom inicial 90%, rolagem desviando do zoom, X no seletor, "+ Nova"/"ƒ Função" fixos fora da rolagem, balão do programa vazio, textos. Conferido no navegador em 375px. 171 testes de unidade. Antes disso, o commit dos bugs altos foi publicado (Actions OK). |
| 2026-11-28 | **UX de severidade alta (P1 a P4):** painel mexido não fecha ao tocar fora, painel do bloco com altura estável ("Tudo certo: toque em Pronto."), controles do Executar fixos no pé da tela, Continuar desativado no Leia, rolagem refeita quando o quadro muda de tamanho (`ResizeObserver`), "+" com 44 px em qualquer zoom. Quick wins publicados antes (Actions OK). Conferido no navegador em 375px. |
| 2026-11-28 | **Bugs 6 a 19 e UX média/baixa (P5 a P20).** Bugs: ver as decisões do dia (real como no Python, limite do inteiro, link sem quebra de linha, C++ com getline, temporárias no cout, avisos, recursão). UX: atalhos do Escreva, cursor e Pronto no teclado de fichas, faixa de valores no Executar, cartões empilhados com atalhos, problemas da função no painel, rótulos. Rolagem imediata quando o quadro muda de tamanho (a suave era interrompida). 9 programas novos de equivalência e `src/core/bugs.test.ts`. 184 testes de unidade + 162 de equivalência. Conferido no navegador em 375px. |
| 2026-11-28 | **UX que tinha ficado para depois:** Pronto no rodapé dos painéis e lixeira pequena, dica do arrastar uma vez, tema escuro automático (cores todas em tokens). **Teste de uso: bubble sort montado pelo app** (5 números, dois Para, Se com troca) e rodado: saiu `1 3 4 5 8`. Achados corrigidos: Para escolhia o vetor como contador, Python com `while` desnecessário, "+" vazios sem nome. Bubble sort virou caso de equivalência. 185 testes de unidade + 165 de equivalência. |
| 2026-11-28 | **Escolha → `match`/`case` no Python** (com aviso de 3.10+), `range` e saída do faça-enquanto mais limpos. **Biblioteca montada pelo app** (vetor `livros[10]` + `quantidade`, menu com Escolha: cadastrar, listar, buscar, sair) e rodada com sucesso. Bubble sort e Biblioteca viraram exemplos (13 no total, todos na equivalência). Achados: valor do caso com botão "Enviar" (virou "Pôr"); Escolha com muitos casos fica largo no celular (anotado). 190 testes de unidade + 168 de equivalência. |
| 2026-11-28 | **Aluno-testador** (agente que usa o app publicado como um aluno de 16 anos, em `docs/relatorios/feedback-aluno.md`): nota 8,0. Corrigidos a pedido do professor: Executar em paisagem, console maior, avisos de variável sem valor, Escreva/Leia mais claros, toque duplo, link em texto e a variável que ia para a função errada. 197 testes de unidade + 168 de equivalência. Ficaram para depois: número com vírgula/ponto, foco do campo de nome, palavras mais simples, nome acessível dos botões. |
