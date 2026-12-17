# Controle de Muretas · Power Platform

Controle das muretas de contenção que ficam embaixo dos fornos de uma planta industrial. A situação de cada mureta é lançada num app em **Power Apps + SharePoint**, e o acompanhamento fica no **Power BI**, com um **mapa 3D** da planta que eu fiz como custom visual.

> Versão de portfólio. Nomes de locais, listas e fontes de dados foram trocados ou removidos, a numeração e a quantidade de fornos são fictícias, e os dados das telas e dos exemplos também. As páginas do BI são uma reprodução do layout com esses dados.

**In English:** Condition tracking for the containment walls under the furnaces of an industrial plant. Operators log each wall (OK, partial or broken) in a Power Apps + SharePoint app, and Power BI shows the current state and history, with a 3D plant map I built as a custom visual (TypeScript, Three.js/WebGL). Portfolio version: names, data sources and data were replaced or removed.

![Mapa 3D no Power BI](assets/screenshots/02-bi-mapa-3d.png)


## O desafio técnico

São centenas de muretas iguais, uma embaixo de cada forno, e quem lança está na rua, com o celular na mão. O difícil era mostrar **qual** mureta é, sem obrigar a pessoa a procurar numa lista. O Power Apps não roda 3D, então usei fotos da cena 3D e desenhei as muretas por cima com um SVG montado em Power Fx, projetando cada vão na perspectiva da foto. No Power BI, a mesma fábrica virou um mapa 3D navegável.

---

## Sumário

- [O problema](#o-problema)
- [A solução](#a-solução)
- [Como funciona na prática](#como-funciona-na-prática)
- [Arquitetura](#arquitetura)
- [Decisões técnicas](#decisões-técnicas)
- [Tecnologias](#tecnologias)
- [Limitações conhecidas](#limitações-conhecidas)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Autor](#autor)

---

## O problema

A mureta é uma parede baixa de blocos, na parte de baixo do galpão, com um vão por forno. O controle era uma planilha com uma célula por mureta, e a situação era a cor da célula. Ela mostrava o estado atual, mas não respondia:

- quem mudou a situação e quando?
- há quanto tempo essa mureta está quebrada?
- em que trecho os danos se concentram?
- está melhorando ou piorando?

## A solução

Dividi em duas ferramentas, cada uma com um papel:

| Ferramenta | Papel |
|---|---|
| **App (Power Apps + SharePoint)** | Só lançamento: mudar a situação de uma mureta, conferir os trechos da semana, desfazer um lançamento e cuidar dos cadastros |
| **BI (Power BI)** | Só consulta: situação de hoje, mapa 3D, comparação entre salas, evolução e conferência dos dados |

Cada mureta tem um de três níveis: **OK** (parede inteira), **Parcial** (faltam alguns blocos) ou **Quebrada** (caiu a maior parte). Quem ainda não teve lançamento aparece como **Sem registro**.

![Os três níveis](assets/screenshots/14-niveis.png)

## Como funciona na prática

1. O usuário entra pelo e-mail corporativo. O perfil vem da lista de acessos: **Administrador**, **Lançador** (por local) ou **Consulta**.
2. No **Início**, o caminho mais curto: digita o número do forno e toca em OK, Parcial ou Quebrada. Dá pra ir pro vizinho com um toque e desfazer na hora se errou.
3. No **Mapa**, abre a sala, escolhe o lado e toca no trecho que está vendo da rua.
4. No **Lançamento da semana**, percorre os trechos de uns 10 vãos: muda só o que mudou e conclui o trecho. O uso é opcional e serve pra saber o que já foi olhado.
5. No **Histórico**, vê quem mudou o quê e desfaz um lançamento, com motivo e regras de prazo e permissão.
6. No **Power BI**, acompanha os trechos com mais dano, a evolução e o mapa 3D.

Detalhes de cada tela em [`docs/funcionalidades.md`](docs/funcionalidades.md).

| Início do app | Sala no app, vista da rua |
|---|---|
| ![Início](assets/screenshots/01-app-inicio.png) | ![Sala no app](assets/screenshots/03-app-mapa-da-sala.png) |

O BI mostra onde atuar e como a situação muda a cada semana:

| Hoje | Evolução |
|---|---|
| ![Hoje](assets/screenshots/12-bi-hoje.png) | ![Evolução](assets/screenshots/13-bi-evolucao.png) |

No mapa 3D, dá pra abrir uma sala, com as quebradas marcadas e todos os trechos do lado embaixo:

![Sala no mapa 3D](assets/screenshots/04-bi-mapa-sala.png)

O app se adapta ao tamanho da tela. No celular, o menu vai pro rodapé:

![App no celular](assets/screenshots/05-app-celular.png)

## Arquitetura

```mermaid
flowchart LR
    U([Lançadores e administradores]) --> APP[Power Apps<br/>6 telas]
    APP <-->|Patch · leitura| SP[(SharePoint<br/>muretas · movimentações<br/>inspeções · cadastros · acessos)]
    APP -.->|e-mail → matrícula| FUNC[(Base de funcionários<br/>ativos)]
    T((timer 15 s)) -.->|relê e compara| SP
    SP --> PQ[Power Query]
    PQ --> PBI[Power BI<br/>hoje · mapa 3D · salas<br/>evolução · conferência]
    V3D[Custom visual 3D<br/>Three.js / WebGL] --> PBI
    G([Gestão]) --> PBI
```

Mais em [`docs/arquitetura.md`](docs/arquitetura.md).

## Decisões técnicas

**1. Situação + histórico.** A lista de muretas guarda a situação atual, e cada mudança gera uma linha na lista de movimentações, com a situação de antes e a de depois. A primeira serve pra consulta rápida, e a segunda pra saber quem, quando e quanto tempo.

**2. Relê antes de gravar.** Ao confirmar, o app busca a mureta de novo na lista. Se outra pessoa mudou enquanto a janela estava aberta, ele mostra a situação nova e pede pra confirmar de novo, em vez de gravar por cima.

**3. Falha de gravação marcada, não escondida.** O SharePoint não tem transação. Se o histórico grava e a situação não, o registro fica marcado como `FALHA_SITUACAO`, o usuário é avisado e o caso aparece na página de conferência do BI.

**4. Muretas desenhadas em cima da foto.** Cada foto tem oito coeficientes que levam um ponto da fachada (metros ao longo da sala e altura) pro lugar certo na imagem. Com eles, uma fórmula nomeada monta o SVG com a forma e a cor de cada mureta, e o toque na foto abre o trecho certo.

**5. Lançar sem navegar.** O mapa ajuda a achar, mas quem já sabe o número não precisa dele. Por isso o lançamento rápido fica no topo do Início, com a situação atual à vista e o desfazer logo embaixo.

**6. Situação em qualquer dia do passado.** No Power Query, cada movimentação ganha um `ValeAte`, que é a data da movimentação seguinte da mesma mureta. Assim o gráfico de evolução conta quantas estavam quebradas em cada data, e não só quantas mudaram.

**7. Conferência no BI.** Uma página compara a situação gravada com a última do histórico e lista divergências, falhas de gravação e lançamentos fora de ordem.

**8. Forma e texto junto da cor.** Nos desenhos, a mureta quebrada tem falhas no formato, não só outra cor. Na tela, a situação sempre vem escrita.

Mais detalhes em [`docs/desenvolvimento.md`](docs/desenvolvimento.md).

## Tecnologias

| Ferramenta | Como usei |
|---|---|
| **Power Apps** (canvas) | 6 telas, fórmulas nomeadas, layout responsivo pra celular, tablet e computador |
| **Power Fx** | `Patch` com checagem de `Errors()`, projeção em perspectiva e SVG montado em fórmula, coleções de sincronização |
| **SharePoint Online** | 5 listas: muretas, movimentações, inspeções, cadastros e acessos |
| **Power BI** | 6 páginas, 60 medidas, modelo estrela e layout próprio pra celular |
| **Power Query** | Leitura das listas com tipo definido e erro explícito se uma coluna sumir, vigência de cada situação |
| **Custom visual** (pbiviz, TypeScript, Three.js) | Mapa 3D navegável: planta, sala, trecho e mureta |

## Limitações conhecidas

- É a primeira versão. O critério dos três níveis ainda precisa ser validado com a área.
- Não existe transação no SharePoint. A consistência depende das marcações de falha e da conferência no BI.
- O app precisa de conexão pra lançar.
- O mapa do app usa fotos fixas. Se a planta mudar, as fotos precisam ser refeitas. O 3D navegável só existe no BI.
- O layout da planta é aproximado (fotos aéreas e croqui), e a posição das rampas de entrada também.
- O visual 3D depende de WebGL.

## Estrutura do repositório

```
├── README.md
├── src/                      código anonimizado (veja src/README.md)
│   ├── powerapps/            telas do app em Power Fx (.pa.yaml)
│   ├── powerbi/              medidas DAX e consultas Power Query
│   └── visual-3d/            código-fonte do custom visual (TypeScript + Three.js)
├── assets/
│   ├── screenshots/          telas do app e do BI, com dados fictícios
│   └── social-preview.png    capa do repositório
├── docs/
│   ├── arquitetura.md        listas, gravação, perfis e sincronização
│   ├── funcionalidades.md    o que cada tela e página faz
│   ├── desenvolvimento.md    decisões técnicas com trechos de código
│   └── modelo-de-dados.md    listas, colunas e modelo do BI
└── examples/
    └── dados_ficticios/      CSVs fictícios no formato das listas
```

Os arquivos originais (o app exportado e o arquivo do Power BI) não estão aqui, porque pertencem à empresa. O código em `src/` foi tirado deles, com conexões, endereços, e-mails e nomes trocados por valores genéricos.

O mapa 3D nasceu de outro projeto meu, o [mapa-termico-3d](https://github.com/miguelluan5210/mapa-termico-3d): a fábrica é a mesma, mas o foco lá é a temperatura dos fornos.

## Autor

**Miguel Santos.** Estudante de Química Industrial e estagiário de Engenharia de Processos na indústria. Trabalho entre processo e dados, com Power Platform, Power BI e SQL.

Desenvolvi o app, o BI e o visual 3D: modelo de dados, regras de lançamento e de desfazer, indicadores e mapa.

[LinkedIn](https://www.linkedin.com/in/miguellsantos) · [GitHub](https://github.com/miguelluan5210)
