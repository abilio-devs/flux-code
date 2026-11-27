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
- [ ] Hospedar as fontes Inter e JetBrains Mono no próprio app (para funcionar offline); hoje cai na fonte do sistema

## Fase 2 — Editor de fluxograma
- [ ] Desenhar a árvore como fluxograma SVG (layout de cima para baixo)
- [ ] Inserir bloco pelo "+" entre blocos
- [ ] Editar e excluir bloco (folha de baixo / bottom sheet)
- [ ] Declarar variáveis (nome + tipo)
- [ ] Teclado de fichas para montar expressões
- [ ] Blocos Se/Senão, Enquanto e Para com ramos aninhados
- [ ] Zoom e rolagem do fluxograma com o dedo
- [ ] Desfazer / refazer

## Fase 3 — Interpretador e execução
- [ ] Avaliador de expressões (com a semântica do Portugol Studio)
- [ ] Execução dos comandos (Leia, Escreva, Atribuição, Se, Enquanto, Para)
- [ ] Execução passo a passo com destaque do bloco atual
- [ ] Controle de velocidade, executar tudo, parar
- [ ] Teste de mesa (tabela de variáveis)
- [ ] Console de entrada/saída
- [ ] Mensagens de erro amigáveis (divisão por zero, tipo errado na entrada, laço infinito)

## Fase 4 — Geração de código
- [ ] Gerador Portugol (estilo Portugol Studio)
- [ ] Gerador Python
- [ ] Gerador C++
- [ ] Mapa linha ↔ bloco e destaque cruzado
- [ ] Botão copiar código
- [ ] Testes de equivalência: gerar, rodar com Python e g++ reais e comparar com o interpretador

## Fase 5 — Salvar e compartilhar
- [ ] Salvar programas no celular (IndexedDB)
- [ ] Lista "Meus programas"
- [ ] Compartilhar por link (programa codificado na URL)
- [ ] Compartilhar por QR Code
- [ ] Programas de exemplo prontos (média, par/ímpar, tabuada, contagem...)

## Fase 6 — Piloto e publicação
- [ ] Publicar o PWA (hospedagem a definir)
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
