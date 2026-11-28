# Relatório de bugs: Flux Code

> Caça a bugs feita em 2026-11-28. Foram lidos `src/core` inteiro (interpretador, valores, tipos, validação, edição, link/backup e geradores), `App.tsx`, `EditorScreen`, `FunctionSheet`, `RunScreen`, `InputPanel` e `storage/programs.ts`.
> Os bugs marcados **[teste]** foram provados com testes temporários em `tests/_bughunt/`, que rodaram o interpretador do app, o **Python 3.14** e o **g++ 6.3 (`-std=c++11`)** de verdade, como o `tests/equivalence.test.ts` faz. A pasta foi apagada no final.
> Os marcados **[leitura]** foram confirmados lendo o código com cuidado.
> Nenhum arquivo de `src/`, `tests/` ou de configuração foi alterado.

Programa mínimo: a notação é a do fluxograma (`x = ...`, `escreva(...)`, `para i de A até B`).

---

## Bugs confirmados

> **2026-11-28: os 19 bugs estão corrigidos.** Cada um ganhou um programa em `tests/programs.ts` (equivalência com Python e g++ reais) ou um teste em `src/core/bugs.test.ts`. No bug 13 (acento no C++), a correção é um aviso na tela Código: o `string` do C++ conta bytes de verdade.

### 1. Função pronta usada numa posição de vetor (ou no Leia) não gera `import`/`#include`/`inclua` — **alto** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/codegen/common.ts:99-127` (`exprsOf`) e `:149-177` (`usedBuiltins`).
- **Descrição:** `exprsOf` não devolve as **posições** (`indices`) de uma Atribuição nem de um Leia: no `assign` devolve só `[s.value]`, e no `read` devolve `[]`. O `usedBuiltins` usa o `exprsOf`, então uma função pronta que aparece só dentro de `v[...] = ...` ou de `leia(v[...])` fica de fora. Com isso somem o `import random`/`import math` do Python, os `#include` e a função auxiliar (`sorteia`, `arredondar`...) do C++ e o `inclua biblioteca` do Portugol. O programa passa na validação e roda no app.
- **Reproduzir:** vetor `v` inteiro[5]. Blocos: `v[sorteia(0, 4)] = 1` e `escreva("ok")`. (Sortear uma posição do vetor é um exercício comum.)
- **Esperado:** o código gerado funciona. **Obtido:**
  - no app: `ok`;
  - no Python: `NameError: name 'random' is not defined`;
  - no C++: `error: 'sorteia' was not declared in this scope` (não compila).
- **Correção:** fazer o `exprsOf` devolver também `s.indices` no `assign` e no `read` (ou usar `statementExprs` do `ast.ts`, que já faz isso). Esse único conserto também resolve os bugs 4, 15 e parte do 16.

### 2. Constante com função pronta não gera `import`/`#include`/`inclua` — **alto** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/codegen/common.ts:149-177` (`usedBuiltins` só olha os blocos, não o valor das constantes). Também `cpp.ts` e `portugol.ts` (as bibliotecas vêm de `usedBuiltins`).
- **Descrição:** o teclado da constante (`VariableSheet.tsx:196`) oferece a aba "ƒ Prontas", e a validação só proíbe variáveis no valor. Uma constante `R = raiz(2.0)` é aceita e roda no app, mas o código gerado não tem a biblioteca.
- **Reproduzir:** constante real `R = raiz(2.0)`. Bloco: `escreva(R)`.
- **Esperado:** `1.4142135623730951` nas três linguagens. **Obtido:**
  - no app: certo;
  - no Python: `NameError: name 'math' is not defined`;
  - no C++: `error: 'sqrt' was not declared in this scope` (`const double R = sqrt(2.0);` aparece antes de qualquer `#include <cmath>`).
- **Correção:** no `usedBuiltins`, visitar também `program.variables.filter(v => v.constValue).map(v => v.constValue)`. Outra saída é proibir funções prontas no valor da constante (na validação e no teclado).

### 3. Referência a variável ou função apagada torna o programa impossível de compartilhar e de restaurar do backup — **alto** [teste] — ✅ corrigido em 2026-11-28

- **Onde:**
  - `src/core/share.ts:33-35`: `vi`/`fi` devolvem `-1`;
  - `share.ts:162`: no leitor, `variables[-1]` → `bad()`;
  - `src/core/edit.ts:288-305`: `functionUsage` não desce em `builtin`;
  - `src/editor/FunctionSheet.tsx:109`: tirar um parâmetro não confere se ele é usado.
- **Descrição:** o programa pode ficar com uma referência pendurada (um `varId` ou `fnId` que não existe mais) por dois caminhos:
  1. **Função chamada só dentro de uma função pronta** (ex.: `raiz(dois())`): o `functionUsage` dá **0**, o botão "Apagar função" aparece e apaga.
  2. **Parâmetro usado no corpo tirado no "×"** do painel da função.

  Um programa assim é empacotado com o índice `-1`, e o `unpackProgram` devolve `null`. Consequências:
  - o link e o QR Code abrem como "link quebrado";
  - no backup, o programa entra no arquivo, mas é **descartado na restauração** ("1 com defeito ficou de fora"). O aluno pode perder o trabalho sem perceber, porque o backup avisou "Backup com N programas".
- **Reproduzir:** função `dois()` real que retorna `2.0`. Bloco no principal: `escreva(raiz(dois()))`. Abra a função e toque em "Apagar função", que aparece liberado. Depois compartilhe ou faça backup e restaure.
- **Esperado:** não deixar apagar (a função é chamada em 1 lugar), e um link ou backup sempre reabre o que foi salvo. **Obtido:** `functionUsage = 0`, `unpackProgram(packProgram(p)) === null` e `decodeBackup(...).skipped === 1`.
- **Correção:**
  - no `functionUsage`, visitar também `e.kind === 'builtin'` (e, de preferência, reaproveitar um percorredor de expressões único);
  - no `FunctionSheet`, avisar ou bloquear a retirada de um parâmetro usado;
  - no `packProgram`, empacotar uma referência pendurada como um valor tolerado (ex.: `null`). O leitor transforma isso numa variável ou função "apagada" (o editor já mostra `???` e a validação já acusa), em vez de recusar o programa inteiro.

### 4. Para → `range` do Python errado quando o contador é lido depois do laço dentro de `v[i]`, função pronta ou chamada — **alto** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/codegen/python.ts:108-127` (`readsOutside`: `mentions` só desce em `var`/`unary`/`group`/`binary`). Também `exprsOf` (bug 1), que esconde as posições do Leia e da Atribuição.
- **Descrição:** a decisão de usar `while` em vez de `range` (CLAUDE.md §6, "contador do Para depois do laço") não enxerga o contador quando ele aparece:
  - dentro de `v[i]`;
  - dentro de uma chamada `f(i)` ou de uma função pronta;
  - na posição de uma Atribuição ou de um Leia.

  O Python gerado usa `range`, e o contador termina em `até` em vez de `até + 1`.
- **Reproduzir:**
  - (a) vetor `v` inteiro[5] e `i` inteiro. Blocos: `para i de 0 até 3 { v[i] = 0 }`, depois `v[i - 1] = 9`, depois `escreva(v[3], " ", v[4])`;
  - (b) `para i de 1 até 3 { }` seguido de `escreva(valor_absoluto(i))`.
- **Esperado × obtido:**
  - (a) app `0 9`; Python `9 0`;
  - (b) app `4.0`; Python `3.0`.
- **Correção:** trocar o `mentions` por `exprVarIds(e).includes(loop.varId)` (do `ast.ts`, que já desce em todos os tipos de nó) e usar `statementExprs` no lugar de `exprsOf`.

### 5. Para → `range` do Python errado quando o "até" usa vetor, função pronta ou chamada — **alto** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/codegen/python.ts:89-106` (`forNeedsWhile`/`collect`: não desce em `index`, `call`, `builtin`).
- **Descrição:** o Portugol e o C++ recalculam o "até" a cada volta (decisão de 2026-11-27). Se o "até" é `lim[0]`, `numero_caracteres(s)` ou `f()`, o gerador:
  - não percebe que o corpo muda `lim[0]` ou `s`;
  - não percebe que `f()` tem efeito (escreve na tela);

  e usa `range`, que calcula o "até" uma vez só.
- **Reproduzir:**
  - (a) vetor `lim` inteiro[1]. Blocos: `lim[0] = 3`, depois `para i de 1 até lim[0] { escreva(i); lim[0] = 2 }`;
  - (b) função `tres()` inteiro com `escreva("*")` e `retorne 2`, e o bloco `para i de 1 até tres() { }`.
- **Esperado × obtido:**
  - (a) app `1 2`; Python `1 2 3`;
  - (b) app e C++ `* * *` (três vezes); Python `*` (uma vez).
- **Correção:** no `collect`, descer em `index` (vigiar a variável do vetor e os índices), `builtin` e `call`. Se houver `call` (efeito ou recursão possíveis), forçar o `while`.

### 6. Python: parâmetro `real` que recebe um inteiro continua inteiro (mostra `7` em vez de `7.0`) — **médio** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/codegen/python.ts:33` (chamada em expressão) e `:230-231` (bloco Chamar): os argumentos saem crus. O interpretador converte (`interpreter.ts:609`, `convertTo(p.type, ...)`).
- **Descrição:** a mesma armadilha da §6 ("Real recebendo inteiro"), já tratada na Atribuição e no Retorne, mas não na passagem de parâmetro.
- **Reproduzir:** função `mostra(real x)` com `escreva(x)`. No principal: `mostra(7)`.
- **Esperado:** `7.0`. **Obtido:** app `7.0`; Python `7`.
- **Correção:** ao gerar a chamada, para cada parâmetro `real` cujo argumento é `inteiro`, emitir `7.0` (literal) ou `float(arg)`, como no `assign`.

### 7. Python: constante `real` com valor que não é um literal inteiro direto fica inteira — **médio** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/codegen/python.ts:260` (só trata `value.kind === 'int'`).
- **Reproduzir:** constantes reais `K = -5` (o "menos" vira nó `unary`) e `K2 = 2 * 3`. Bloco: `escreva(K, " ", K2)`.
- **Esperado:** `-5.0 6.0`. **Obtido:** app `-5.0 6.0`; Python `-5 6`.
- **Correção:** usar a mesma regra do `assign`: se `typeOf(value) === 'inteiro'` e a constante é real, emitir `float(...)` (ou o literal com `.0`, inclusive debaixo de um `neg`).

### 8. Literal inteiro acima de 2.147.483.647 é aceito sem erro (o limite de 32 bits é furado) — **médio** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/tokens.ts:69` e `:169-172` (o número não tem limite de tamanho), `src/core/interpreter.ts:821-822` (`intValue(expr.value)` sem `checkInt`) e `src/core/validate.ts` (não confere). O teclado de fichas (`ExpressionKeyboard.tsx:194-201`) não limita a quantidade de dígitos.
- **Descrição:** a decisão "Inteiro tem 32 bits" vale para as contas, mas não para o número digitado.
- **Reproduzir:** `x` inteiro. Blocos: `x = 3000000000` e `escreva(x)`.
- **Esperado:** erro ou aviso para o aluno ("use real"). **Obtido:**
  - validação sem problemas;
  - app e Python: `3000000000`;
  - C++: `-1294967296` (estouro);
  - já `x = 3000000000 + 0` dá o erro de inteiro grande demais no app. É incoerente.
- **Correção:** na validação (ou no `parsePrimary`), recusar um literal `int` maior que `INT_MAX` ("Esse número não cabe num inteiro: use real"). O link (`share.ts`, `ex` com número) precisa da mesma conferência.

### 9. Comentário com quebra de linha vindo de link injeta código no Python e no C++ — **médio** [teste] — ✅ corrigido em 2026-11-28

- **Onde:**
  - `src/core/share.ts:85` (o comentário aceita qualquer texto de até 500 letras, inclusive `\n`);
  - `src/core/codegen/python.ts:228` (`# ${s.text}`);
  - `cpp.ts:178` e `portugol.ts` (`// ${s.text}`);
  - `src/core/validate.ts:104` (o comentário não é conferido).
- **Descrição:** o campo do editor é de uma linha só, mas um link pode trazer `"oi\nprint(...)"`. A segunda linha sai do comentário e vira **código executável** no Python (e no C++). A validação não acusa nada, e o SVG do fluxograma junta as linhas, então o aluno não vê a linha escondida. Quem copiar o código e rodar no PC executa o que o link mandou. Na mesma linha, texto e pergunta do Leia com `\n` vindos de link geram código que não compila (`SyntaxError: unterminated string literal`), porque o `quoteText` (`format.ts:14`) não escapa a quebra de linha.
- **Reproduzir:** `unpackProgram([1, 'x', [], [['c', 'oi\nprint("INJETADO")']]])` e depois rodar o Python gerado.
- **Esperado:** o link é recusado (ou a quebra de linha vira espaço). **Obtido:** validação `[]`, e o Python imprime `INJETADO`.
- **Correção:**
  - no `unpackProgram`, recusar (ou trocar por espaço) os caracteres de controle em comentários, textos, perguntas e nomes;
  - nos geradores, escrever o comentário linha por linha (cada uma com `#` ou `//`);
  - no `quoteText`, escapar `\n`, `\r`, `\t`.

### 10. Formato de número real diferente do Python em números grandes e pequenos — **médio** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/format.ts:10-12` (`formatNumber`: `toFixed(1)` / `String(v)` do JavaScript).
- **Descrição:** o JavaScript só usa notação científica a partir de 1e21, e o Python já usa a partir de 1e16. Nos pequenos, o JS escreve `1e-7` e o Python `1e-07`. O caso típico é a própria mensagem do app: "O inteiro vai só até 2.147.483.647. Para números maiores, use real". O aluno troca para real o fatorial e vê no app um número diferente do Python.
- **Reproduzir:** `f` real. Blocos: `f = 1.0`, `para i de 1 até 20 { f = f * i }`, `escreva(f)`, depois `x = 1.0 / 10000000.0` e `escreva(x)`.
- **Esperado:** igual ao Python. **Obtido:** app `2432902008176640000.0` e `1e-7`; Python `2.43290200817664e+18` e `1e-07`.
- **Correção:** escolher uma regra (a do Python é a referência mais próxima do aluno): exponencial quando `|v| >= 1e16` ou `< 1e-4`, com expoente de dois dígitos. Outra saída é avisar na tela Código, como já se faz para o C++.

### 11. C++: Leia de cadeia com `getline(cin >> ws, ...)` engole linha vazia e espaços do começo — **médio** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/codegen/cpp.ts:112`.
- **Descrição:** o `ws` pula todos os espaços e **linhas vazias** antes de ler. O app (e o Python) aceitam texto vazio e mantêm os espaços do começo.
- **Reproduzir:** `a` e `b` cadeia. Blocos: `leia(a)`, `leia(b)`, `escreva("[", a, "|", b, "]")`. Entradas: (vazio) e `  Ana`.
- **Esperado:** `[|  Ana]`. **Obtido:** app e Python `[|  Ana]`; C++ `[Ana|]` (o primeiro Leia "comeu" a segunda linha e o segundo ficou vazio).
- **Correção:** emitir `getline(cin, nome)`, e fazer um `cin.ignore(numeric_limits<streamsize>::max(), '\n')` depois de cada `cin >>` de número, caracter ou logico. A outra saída é aceitar a diferença e avisar na tela Código.

### 12. C++: `escreva` com chamadas de função que escrevem sai em outra ordem — **médio** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/codegen/cpp.ts:117-121` (todas as partes num único `cout << f(1) << " " << f(2)`).
- **Descrição:** no app (e no Python) as partes são calculadas antes e escritas depois. No C++11 a ordem de cálculo dos operandos de `<<` não é definida, e o g++ 6.3 calculou `f(2)` antes de `f(1)`. No C++17 o resultado seria intercalado (`<1>` `1 <2>` `2`), também diferente. O mesmo vale para `x = f(1) + f(2)` com funções que escrevem.
- **Reproduzir:** função `f(inteiro k)` inteiro com `escreva("<", k, ">")` e `retorne k`. Bloco: `escreva(f(1), " ", f(2))`.
- **Esperado:** `<1>` `<2>` `1 2`. **Obtido:** app e Python `<1>\n<2>\n1 2`; C++ `<2>\n<1>\n1 2`.
- **Correção:** quando uma parte do Escreva (ou uma conta) tem `call`, o gerador C++ guarda cada chamada numa variável temporária, na ordem, antes do `cout`. Outra saída é avisar na tela Código.

### 13. C++: funções de texto contam bytes, e não letras, com acento — **médio** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/builtins.ts:180` (`numero_caracteres` → `.length()`), `:192` e `:206` (`toupper`/`tolower` byte a byte) e `:224` (`substr`). O aviso de acento do C++ (`cpp.ts`, `usesAccentedChar`) só olha o tipo caracter.
- **Reproduzir:** `escreva(numero_caracteres("ação"))`, `escreva(caixa_alta("ação"))`, `escreva(extrair_subtexto("ação", 0, 2))`.
- **Esperado:** `4`, `AÇÃO`, `aç`. **Obtido:** app e Python certos; C++ `6`, `AçãO` e `a` seguido de um byte quebrado. A tela Código não mostra nenhum aviso. Ainda há um detalhe: `toupper` com `char` negativo (byte UTF-8) é comportamento indefinido.
- **Correção:** quando uma função de texto é usada, mostrar um aviso no C++ ("o string do C++ conta bytes: letras com acento ocupam 2"), e no helper usar `toupper((unsigned char)c)`.

### 14. C++: nenhum aviso de que o real precisa de ponto, e não vírgula — **baixo** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/codegen/cpp.ts`, na lista de `notes`. O Python tem o aviso (`python.ts:287`), o C++ não.
- **Reproduzir:** `leia(x)`, `leia(y)` (reais) e `escreva(x + y)`, com as entradas `7,5` e `1`.
- **Esperado:** `8.5`, ou pelo menos um aviso. **Obtido:** app `8.5`; C++ `7` (o `cin` para na vírgula e o segundo Leia falha em silêncio).
- **Correção:** repetir a nota do Python no C++ quando `readsType(program, vars, 'real')`.

### 15. Avisos de `/` e `%` entre inteiros não aparecem quando a conta está dentro de chamada, função pronta ou posição — **baixo** [teste] — ✅ corrigido junto com o 1 (2026-11-28)

- **Onde:** `src/core/codegen/common.ts:79-97` (`usesIntOp` só desce em `binary`/`unary`/`group`) e `exprsOf` (bug 1). A mesma limitação está em `usesAccentedChar` (`cpp.ts`).
- **Reproduzir:** `n = -7`. Bloco: `escreva(valor_absoluto(n / 2))`.
- **Esperado:** o aviso do `//` com negativos na aba Python. **Obtido:** `notes: []`, e os resultados divergem (app `3.0`, Python `4.0`).
- **Correção:** percorrer todas as subexpressões (`call`, `builtin`, `index`) com um visitante único.

### 16. Python: `arredondar` de um inteiro devolve inteiro — **baixo** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/builtins.ts:127` (`round(x, casas)`: com `x` int, o `round` do Python devolve **int**).
- **Reproduzir:** `n = 7` (inteiro). Bloco: `escreva(arredondar(n, 0))`.
- **Esperado:** `7.0`. **Obtido:** app `7.0`; Python `7`.
- **Correção:** emitir `round(float(x), casas)`, ou converter o argumento quando ele é inteiro, como no bug 6.

### 17. Menos zero: o app mostra `0.0`, o Python mostra `-0.0` — **baixo** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/interpreter.ts:888` (`realValue(-val.v)` sem o `|| 0` que o `applyBinary` usa). Também `0.0 * -1`, que o app transforma em `0.0` e o Python mostra `-0.0`.
- **Reproduzir:** `a = 0.0`, `b = -a`, `escreva(b)`.
- **Obtido:** app `0.0`; Python `-0.0`.
- **Correção:** decidir uma regra (o Portugol Studio/Java mostra `-0.0`). Manter o `-0` também no interpretador (e mostrar `-0.0`) deixa o app igual ao Python e ao Java. O C++ mostra `-0`.

### 18. Função recursiva não pode ser apagada — **baixo** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/edit.ts:288-305` (`functionUsage` conta também as chamadas que a função faz a si mesma).
- **Reproduzir:** função `fat(k)` com `retorne fat(k)` e nenhuma chamada no principal. Abra a função.
- **Esperado:** botão "Apagar função". **Obtido:** "fat é chamada em 1 lugar. Para apagar, tire as chamadas primeiro". O aluno precisa desmontar a recursão para conseguir apagar.
- **Correção:** não contar as chamadas que estão no corpo da própria função (`programBodies` com `owner !== fnId`).

### 19. C++: `??!` e outros trigrafos num texto viram outro símbolo — **baixo** [teste] — ✅ corrigido em 2026-11-28

- **Onde:** `src/core/format.ts:14` (`quoteText`), usado em `cpp.ts`.
- **Descrição:** com `-std=c++11` (o modo dos testes de equivalência), o g++ troca `??!` por `|`, `??=` por `#` etc. No modo `gnu++11` (o do Arduino) isso não acontece.
- **Reproduzir:** `escreva("Tem certeza??!")`. **Obtido** no C++: `Tem certeza|`.
- **Correção:** no gerador C++, escapar `?` repetidos (`"??"` → `"?\?"`).

---

## Suspeitas não confirmadas

- **IndexedDB lento vira "não está salvando"** (`src/storage/programs.ts`, `openDb`, prazo de 4 s): num Android fraco, na primeira abertura depois de reiniciar, o banco pode demorar mais que 4 s. O app cai para a memória e a sessão parece sem programas, e o que for feito nela se perde. Não foi testado em aparelho.
- **Nomes globais do C++ com `using namespace std`:** uma constante ou função global com nome igual a um da biblioteca (`count`, `size`, `data`, `y1`, `log`...) pode dar "ambiguous" ou "redeclared" em compiladores mais novos (C++17 tem `std::size`/`std::data`). No g++ 6.3 do MinGW, `count` e `y1` compilaram. Vale testar com um g++ recente e, se der erro, incluir esses nomes no `reserved.ts`.
- **Função com Retorne só num dos caminhos:** o app dá erro na hora certo; o C++ compila (só um aviso) e devolve lixo, e o Python devolve `None`. A divergência existe, mas o app trata do jeito "certo". Vale um aviso na validação ("nem todo caminho tem Retorne").
- **Leia de caracter recusa espaço no fim** (`values.ts`, `parseInput` não faz `trim` no caracter): se o teclado do celular puser um espaço automático depois da letra, o aluno recebe "digite só uma letra". Não testado em aparelho.
- **Salvamento automático e apagar o programa aberto** (`App.tsx`): o temporizador de 0,4 s do efeito de salvar é limpo quando `current` muda, então não deve ressuscitar o programa apagado. Não deu para provar sem o navegador.

---

## Resumo priorizado

| # | Gravidade | Bug | Como confirmado |
|---|---|---|---|
| 1 | alto | Função pronta em `v[...]` ou no Leia: falta import/include (Python `NameError`, C++ não compila) | teste |
| 2 | alto | Constante com função pronta: falta import/include | teste |
| 3 | alto | Referência pendurada (função dentro de função pronta apagável; parâmetro removido): link quebrado e **programa descartado na restauração do backup** | teste |
| 4 | alto | Contador do Para lido depois do laço em `v[i]`/função: `range` errado no Python | teste |
| 5 | alto | "Até" do Para com vetor, função pronta ou chamada: `range` errado no Python | teste |
| 6 | médio | Parâmetro real recebendo inteiro: Python mostra `7` | teste |
| 7 | médio | Constante real `-5` ou `2 * 3`: Python mostra inteiro | teste |
| 8 | médio | Literal inteiro acima de 32 bits aceito (C++ estoura) | teste |
| 9 | médio | Comentário com `\n` vindo de link injeta código executável | teste |
| 10 | médio | Real grande ou pequeno formatado diferente do Python | teste |
| 11 | médio | C++ `cin >> ws` engole linha vazia e espaços | teste |
| 12 | médio | C++ muda a ordem de chamadas com efeito dentro do `cout` | teste |
| 13 | médio | C++ conta bytes nas funções de texto com acento, sem aviso | teste |
| 14 | baixo | C++ sem aviso sobre a vírgula no real | teste |
| 15 | baixo | Aviso de `//`/`%` não aparece dentro de chamada/posição | teste |
| 16 | baixo | `arredondar(inteiro, n)` no Python devolve int | teste |
| 17 | baixo | `-0.0` mostrado como `0.0` | teste |
| 18 | baixo | Função recursiva não pode ser apagada | teste |
| 19 | baixo | Trigrafos `??!` no C++ (`-std=c++11`) | teste |

**Por onde começar:** os bugs 1, 4, 5 e 15 têm a mesma raiz: há vários percorredores de expressão parciais (`exprsOf`, `mentions`, `collect`, `usesIntOp`, `functionUsage`, `usesAccentedChar`). Trocar todos por um visitante único e completo (como `exprVarIds`/`statementExprs` do `ast.ts`) corrige quatro bugs de uma vez. **Cada bug corrigido deve ganhar um programa em `tests/programs.ts`**, como manda a §6.
