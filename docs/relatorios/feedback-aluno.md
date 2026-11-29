# Feedback de aluno: Flux Code

Testei no navegador em tela de celular (375x812) e também girado (812x375), no app publicado. Fiz coisa certa e muita besteira de propósito. Quando um número de toques aparece, é contagem aproximada.

Observação: no meio do teste o app foi atualizado sozinho (os botões "+" passaram a dizer "Inserir bloco aqui, antes de ..." e o Escreva ganhou "+ Texto / + Variável / + Conta"). Então parte do que vi pode já ter mudado.

---

## 1. Resumo

**Nota: 8,0 de 10.**

Primeira impressão: abri e já tinha um programa pronto, executei em 2 toques e vi o teste de mesa. Montar por "+" e por fichas é bem mais fácil do que digitar, e o app quase nunca me deixou fazer um programa inválido. As mensagens de erro são em linguagem de gente. Perde ponto por causa da tela girada (trava), de alguns textos que eu não entendi e de pequenos detalhes de acabamento.

---

## 2. O que eu gostei

- **Quase não digitei nada.** Montei "ler a, ler b, soma = a + b, escrever soma" só com toques. O único teclado do celular foi para nome de variável e de programa.
- **Teclado de fichas** (a, b, +, números). Quando eu colocava "+ +" ele dizia na hora: "Não dá para começar com "+": falta um valor antes dele". Quando montava certo: "Tudo certo! O resultado é do tipo inteiro." Parece jogo de Lego.
- **Nome de variável inválido** foi tratado com educação:
  - `média final` -> "O nome não pode ter espaços. Que tal "media_final"?" e ainda aparece um botão "Usar media_final".
  - `1a` -> "precisa começar com uma letra, não com um número".
  - `print` e `int` -> avisa que é palavra reservada. Repetir `a` -> "Já existe uma variável chamada "a"".
- **Pronto apagado** quando está faltando coisa (nome vazio, Leia sem variável). Não deu para "estragar" apertando Pronto sem preencher.
- **Erros na execução em português de aluno:**
  - Divisão por zero: "Você tentou dividir por zero no bloco "soma = a / b"..." e o bloco fica vermelho no fluxograma.
  - Variável sem valor: "A variável "x" ainda não tem valor. Antes de usar "x", guarde um valor nela com um Leia ou uma atribuição."
  - Laço infinito: parou sozinho em 100.000 passos e disse "confira se a condição um dia fica falsa". O celular não travou.
- **Apagar bloco com coisas dentro** pergunta: "Apagar este bloco e os 2 blocos que estão dentro dele?" com Cancelar. Desfazer e Refazer funcionaram direitinho várias vezes seguidas.
- **Explicação de cada passo** na execução: `escreva("Média: ", m) -> Mostrou na tela: Média: 6.75`. E "dobro devolveu 42 -> Volta para onde ela foi chamada." Isso ensina muito.
- **Teclado numérico próprio** no Leia (com vírgula e +/-). Aceitou `7,5`. O botão Enviar fica apagado se o campo estiver vazio.
- **Código gerado** em Portugol, Python e C++, com linha verde acompanhando a execução. Gostei de o C++ esconder as "linhas de preparo".
- **Funções:** o aviso "1 problema" é tocável e abre a função dizendo "A função dobro devolve número inteiro: coloque um bloco Retorne nela". Dentro da função o menu de blocos oferece Retorne, e na principal não.
- **Arrastar bloco** com o dedo/mouse funcionou e encaixou no lugar.
- **Modo escuro** automático, ficou bonito.
- Os exemplos viram **cópia**, dá para mexer sem medo.
- Link de compartilhar quebrado deu aviso: "Este link de programa está quebrado ou incompleto."

---

## 3. Onde eu travei ou errei

1. **Girei o celular na tela Executar (812x375) e não consegui responder o Leia.**
   - Tentei: rodar o exemplo "Notas da turma" na horizontal.
   - Aconteceu: o fluxograma ocupa tudo; o teclado do Leia, o Console e o Teste de mesa ficam escondidos atrás da barra Montar/Executar/Código. Rolar não ajudou. O programa fica "Esperando você digitar um valor" para sempre.
   - Esperava: o teclado aparecer (ou o app avisar "vire o celular").
2. **Leia sem "pergunta"**: no Console só aparece um cursor piscando. Eu não sabia o que digitar. (Meu "Soma e media" não tinha pergunta e a tela parecia travada.)
3. **Texto no Escreva:** digitei "Aprovado!" e apertei Pronto. O Pronto continuava apagado e a mensagem dizia "Adicione pelo menos um valor". Eu tinha acabado de adicionar! Só depois entendi que tinha que apertar **"Pôr"** (ou Enter). Esperava que o Pronto já aceitasse o texto digitado.
4. **Ordem errada dos blocos** (arrastei "Leia b" para depois da conta): o app deixou e não avisou nada na tela Montar. Só deu erro ao executar. Esperava um aviso amarelo "b é usado antes de receber valor". Além disso, essa mensagem de erro (diferente da divisão por zero) **não diz em qual bloco** foi.
5. **Muitas telas de "Pronto".** Para uma conta em uma atribuição: abrir bloco, escolher variável, tocar "montar o cálculo", fichas, Pronto da conta, Pronto do bloco. Cerca de 10 toques para `soma = a + b`. Funciona, mas eu fiquei procurando qual Pronto era o certo (têm dois: um em cima e um embaixo no Escreva e na função).
6. **"Palavra reservada do C++ e do Python"**: não entendi o que é isso quando tentei chamar a variável de `int`. Uma frase tipo "esse nome já é de uma linguagem, escolha outro" ajudaria.
7. **Números diferentes na tela:** digitei `7,5` e o Console mostrou `7,5`, mas o resultado saiu `Média: 6.75` com ponto. E num programa com vetor real, digitei 7 e saiu "Acima da média: 7.0". Fiquei sem saber se era vírgula ou ponto, ou se era erro.
8. **Teste de mesa no celular é minúsculo.** Na tela Executar só aparecem umas 4 linhas do teste de mesa e o vetor corta na lateral. O botão de zoom (- 100% +) fica por cima do fluxograma e cobre blocos.
9. **No teste de mesa do Para, o `i` termina em 5** depois de `para i de 0 até 4`. Achei que era erro (é o jeito do C). Explicação curta ajudaria.
10. **Lista de variáveis do topo** (a, b, soma, + Nova) corta na lateral; o "+ Nova" fica pela metade e eu não percebi que dava para rolar.
11. **Vários programas "Novo programa"** sem diferença na lista. Para achar qual era qual eu tive que abrir um por um. Só o contador de blocos e a hora ajudam.
12. **Toquei no exemplo achando que abria** e criou uma cópia ("Média com funções 2"). A frase "Ao tocar, o app faz uma cópia" estava lá, mas eu não li (aluno de verdade não lê).
13. Chips "Principal" / "dobro" no fim da tela com funções: achei que eram botões para voltar à tela, mas só rolam até o cartão. Demorei para entender de qual cartão eram as "variáveis" da faixa do topo.

---

## 4. Possíveis bugs

1. **Tela Executar na horizontal esconde teclado e console (grave).** Passos: abrir qualquer programa com Leia -> girar para 812x375 -> Executar -> Executar. Resultado: sem teclado, sem console, sem teste de mesa (as abas Console/Teste de mesa ficam por baixo da barra de navegação), programa preso esperando entrada.
2. **Toques rápidos criam vários programas.** Passos: em "Meus programas", tocar "Novo programa" várias vezes bem rápido (fiz 5). Resultado: 5 programas "Novo programa" vazios com nomes iguais. Uma pessoa com dedo nervoso pode fazer o mesmo.
3. **Variável aparecendo na função errada no código gerado (não tenho certeza da causa).** Passos: programa novo; criar função `dobro` (devolve inteiro, parâmetro `n`, `retorne n * 2`); tocar no chip "Principal"; criar variável `r`; no principal `r = dobro(21)`. Na aba Código (Portugol e C++) aparece `inteiro r` / `int r;` **também dentro de `dobro`**, onde ela nunca é usada (o Python não mostra). No exemplo "Média com funções" isso não acontece, então deve ter a ver com eu ter mexido nas variáveis logo depois de trocar de cartão. Não consegui isolar.
4. **Botão "Copiar link" falhou:** "Não deu para copiar o link." Pode ser limitação do navegador embutido onde testei (negou a área de transferência). Em todo caso, não existe plano B (mostrar o link para selecionar).
5. **Aviso do link quebrado aparece por cima do QR Code** e cobre o texto "Aponte a câmera...". Também vale: ao abrir um link quebrado com o painel de compartilhar aberto, o painel continua aberto.
6. **Falta de nome acessível:** os botões de tipo de retorno da função (vazio, inteiro...) aparecem como "radio" sem nome para leitor de tela; "ainteiro", "binteiro" são lidos grudados. Não afeta a maioria dos alunos.
7. Erro "variável ainda não tem valor" não cita o bloco (a divisão por zero cita).

---

## 5. O que faltou / sugestões

### Faria muita diferença
- **Corrigir a horizontal na tela Executar** (ou travar na vertical, ou esconder o fluxograma quando está esperando o Leia). Hoje trava a aula de quem gira o celular.
- **Mais espaço para o teste de mesa e o console** no celular: botão para "expandir" a parte de baixo e esconder o fluxograma, ou deixar o zoom flutuante menor/arrastável para não cobrir blocos.
- **Aviso na hora de montar** quando uma variável é usada antes de receber valor (bolinha de "1 problema" como já existe para função sem Retorne).
- **Texto do Escreva:** aceitar o texto digitado quando aperta Pronto (ou deixar o botão "Pôr" bem mais destacado), e uma mensagem tipo "Toque em Pôr para guardar o texto".
- **Leia sem pergunta:** sugerir/gerar pergunta automática ("Digite a:") ou mostrar o nome da variável no Console ("a = "), para o aluno saber o que digitar.
- **Padronizar o formato dos números** (vírgula ou ponto em tudo) e mostrar `7` em vez de `7.0` quando o aluno digitou inteiro, ou explicar uma vez "real sempre mostra .0".

### Seria legal
- Evitar nomes iguais ao criar: "Novo programa" ganhar nome automático ("Programa 1", "Programa 2") e ignorar toque duplo rápido.
- Exemplos prontos de "escreva meu nome", "par ou ímpar" simples e "maior de 3" já existem, mas faltam atalhos de **modelo rápido** (ex.: "Leia -> Escreva") para quem quer começar do zero.
- Fazer o campo de nome receber foco sempre que o painel de "Nova variável" abre (uma vez digitei antes do campo existir e perdi a letra).
- Mostrar o link do compartilhar também em texto (para copiar na mão) e botão "Compartilhar..." do celular.
- Mensagens de nome inválido com palavras mais simples ("esse nome é de uma linguagem").
- Ao tocar um exemplo, dar um aviso rápido "cópia criada".
- Explicar no Para por que `i` fica valendo 5 no fim.
- Faixa de variáveis com seta/sombra mostrando que dá para rolar.

### Detalhe
- Dois botões "Pronto" (topo e rodapé) na mesma tela.
- O rodapé de funções "Principal | dobro" poderia dizer "Ir para:".
- Dar um nome melhor para os cartões ("funcao inteiro dobro(inteiro n)" fica cortado).

---

## 6. O que eu acharia na aula, e dicas para o professor

**Como eu me sentiria:** animado nos primeiros 10 minutos. Ver o programa rodando e o bloco acendendo é muito mais legal que Portugol no caderno. O teclado de fichas faz sentido para quem só usa celular. Eu me perderia em dois pontos: quando o programa pede um valor e eu não sei o quê (Leia sem pergunta) e quando giro o celular. Depois que entendesse o "Pronto" duplo, ficaria rápido.

**Dicas para o professor:**
1. Avise para **usar o celular na vertical** (até corrigirem a tela girada).
2. Peça que **todo Leia tenha "pergunta"**; sem isso a tela parece travada.
3. Mostre uma vez: "+" para inserir, Pronto no cálculo e Pronto no bloco (são dois), e que o texto precisa do **Pôr**.
4. Ensine a velocidade: **"Na hora"** para repetições longas; no "Normal" medi uns 8 passos em 5 segundos (cada volta de laço gasta vários passos), então um laço longo demora minutos.
5. Mostre o **Desfazer** logo no começo, porque dá confiança para mexer.
6. Combine nomes de programa (nome + turma) ou eu vou ter 5 "Novo programa" no meu celular.
7. Deixe claro que o **real mostra ponto** (6.75), mesmo digitando vírgula, e que **inteiro / inteiro = inteiro** (como em C++); é bom usar essa pegadinha de propósito em aula.
8. Cuidado: o app **atualiza sozinho** quando publicarem uma versão nova; evite publicar na hora da aula.
9. O link/QR só funciona entre celulares com internet; teste antes se a rede da escola deixar o GitHub Pages abrir.
10. Peça um backup (Salvar backup) antes de trocar de celular. Apagar um programa não tem volta (o app avisa).
