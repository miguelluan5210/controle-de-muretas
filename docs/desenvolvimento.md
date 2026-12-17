# Desenvolvimento e decisões técnicas

[← Voltar ao README](../README.md)

Os trechos aqui são curtos e adaptados. O código completo está em [`src/`](../src/README.md).

## 1. Mapa no Power Apps sem 3D

O Power Apps não roda WebGL num app canvas comum. A saída foi usar imagens da cena 3D, uma por lado de cada sala, e desenhar as muretas por cima.

A fachada de um lado é um plano, então dá pra levar qualquer ponto dela pra imagem com uma homografia de oito coeficientes (`A` a `H`), guardados por foto. `u` é a distância ao longo da sala e `v` é a altura, em metros:

```
w = 1 + G·u + H·v
x = (A·u + B·v + C) / w
y = (D·u + E·v + F) / w
```

Uma fórmula nomeada percorre as muretas do lado e monta um `<path>` pra cada uma, com a forma da situação (`nfMolde`) e a cor. As mesmas contas dão a área de toque de cada trecho.

As coordenadas do SVG são inteiras, numa tela de 16.000 × 6.400. Em pt-BR, o Power Apps escreve número com vírgula, e vírgula no meio de um `path` quebra o desenho.

## 2. Gravação em duas etapas, com releitura

```powerfx
Set(varMurAtual, LookUp(lstMuretas, ID = varMurSel.ID));
If(
    Coalesce(varMurAtual.Situacao, "SEM_REGISTRO") <> Coalesce(varMurSel.Situacao, "SEM_REGISTRO"),
    // alguém mudou enquanto a janela tava aberta: mostra e deixa a pessoa decidir
    Set(varMurSel, varMurAtual); Notify("Alguém mudou essa mureta agora há pouco…"),
    // grava o histórico e só depois a situação
    Set(varMovNova, Patch(lstMovimentacoes, Defaults(lstMovimentacoes), {…}));
    Patch(lstMuretas, varMurAtual, {Situacao: locNova, DataSituacao: Now()});
    If(!IsEmpty(Errors(lstMuretas)), Patch(lstMovimentacoes, varMovNova, {StatusGravacao: "FALHA_SITUACAO"}))
)
```

Toda gravação liga `varGravando` no começo e desliga no fim, inclusive quando dá erro. Com ela ligada, os botões e a sincronização esperam.

## 3. Desfazer com regras

Uma fórmula nomeada (`nfBloqueioEstorno`) devolve texto vazio quando pode desfazer, ou o motivo quando não pode:

- já é um lançamento desfeito ou já foi desfeito;
- não salvou, então não tem o que desfazer;
- a mureta mudou de novo depois;
- o lançador não é o autor, não tem acesso à sala ou passou do prazo.

## 4. Situação em qualquer data

Contar mudanças por dia não diz quantas muretas estavam quebradas naquele dia. No Power Query, as movimentações são ordenadas por mureta e ID, e cada uma recebe a data da seguinte como fim da vigência:

```powerquery
ValeAte = Table.AddColumn(Validas, "ValeAte", each
    if [Linha] + 1 < Total and Chaves{[Linha] + 1} = [Chave]
    then Datas{[Linha] + 1}
    else #datetime(2999, 12, 31, 0, 0, 0), type datetime)
```

A medida conta as linhas que estavam valendo no fim do dia:

```dax
CALCULATE (
    COUNTROWS ( lstMovimentacoes ),
    REMOVEFILTERS ( dCalendario ),
    lstMovimentacoes[SituacaoPosterior] = "QUEBRADA",
    lstMovimentacoes[StatusGravacao] <> "FALHA_SITUACAO",
    lstMovimentacoes[DataHoraMov] < fim,
    lstMovimentacoes[ValeAte] >= fim
)
```

## 5. Conferência

Três checagens, todas com a lista do que precisa ser olhado:

- **Divergência:** a situação gravada é diferente da última do histórico.
- **Falha de gravação:** registro marcado como `FALHA_SITUACAO` sem um lançamento válido depois dele.
- **Fora de ordem:** a situação anterior de um lançamento não bate com a posterior do lançamento de antes.

## 6. O visual 3D

- Feito com a estrutura padrão de custom visual do Power BI (`pbiviz`), com Three.js.
- Quatro níveis: planta, sala, trecho e mureta.
- A mureta quebrada e a parcial têm blocos faltando, além da cor.
- As peças externas dos galpões são juntadas numa malha por cor, pra ter detalhe sem pesar.
- A câmera só desenha quando algo muda, o que poupa bateria no celular.
- Se os filtros deixarem só uma sala, o mapa já abre nela.
