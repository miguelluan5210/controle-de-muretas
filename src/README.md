# src/ — código anonimizado

Aqui está o código do projeto. Troquei por valores genéricos tudo que identifica a empresa: endereço do SharePoint, nomes de listas e da base de funcionários, e-mails, códigos de sala e de local e a numeração dos fornos. A quantidade de fornos por sala também é fictícia. A lógica está igual à original.

## Por onde começar

- `powerapps/App.pa.yaml`: `nfSvgMuretas` e `nfCaixas`, que projetam as muretas e a área de toque em cima da foto da sala
- `powerapps/scrMapa.pa.yaml`: `btnConfirmaMap`, a gravação que relê a mureta, grava o histórico e depois a situação
- `powerbi/power-query/lstMovimentacoes.pq`: o `ValeAte`, que diz até quando cada situação valeu
- `powerbi/medidas.dax`: `Quebradas no dia`, que usa essa vigência pra contar as quebradas em qualquer data
- `visual-3d/src/mapa.ts`: a navegação do mapa 3D

## powerapps/

Telas do app em Power Fx (.pa.yaml).

- `App.pa.yaml`: cores, perfis, situações, trechos e projeção do mapa, em fórmulas nomeadas
- `scrInicio.pa.yaml`: lançamento rápido, resumo das salas e pontos de atenção
- `scrMapa.pa.yaml`: planta, sala, trecho e mureta
- `scrInspecao.pa.yaml`: lançamento da semana por trecho
- `scrMuretas.pa.yaml`: lista com busca, filtros e detalhe da mureta
- `scrHistorico.pa.yaml`: mudanças, trechos conferidos e desfazer lançamento
- `scrCadastros.pa.yaml`: acessos e cadastro de sala

As fotos das salas (`MAPA_*`) e o logo não estão aqui.

## powerbi/

- `medidas.dax`: todas as medidas
- `power-query/`: uma consulta por tabela do modelo, mais a função `LerLista`, que lê as listas do SharePoint

## visual-3d/

Código-fonte do custom visual do mapa (TypeScript + Three.js).

- `src/visual.ts`: entrada do visual: lê os dados do Power BI e monta a lista de muretas
- `src/mapa.ts`: navegação, rótulos, legenda, ficha da mureta e faixa de trechos
- `src/muretas.ts`: situações, cores, trechos e contagens
- `src/cena-muretas.ts`: vãos, pilares e blocos das muretas em 3D
- `src/planta.ts`: posição e numeração das salas
- `src/cena.ts`: câmera, luz, cliques e render sob demanda
- `src/fabrica.ts`: parte externa dos galpões: fachada, chaminés, filtros, silos, passagens e rampas
- `src/cenario.ts`: cenário em volta (relevo, ruas, lago, prédios, mata)
- `src/layout.ts`: calcula a posição de cada forno
- `capabilities.json` e `pbiviz.json`: campos que o visual aceita e dados do visual

Pra compilar: `npm install`, depois `npx pbiviz package` (sai em `dist/`).

O app e o BI não rodam sozinhos: dependem das listas e das conexões da empresa, que não estão aqui.
