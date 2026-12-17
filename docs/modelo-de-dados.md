# Modelo de dados

[← Voltar ao README](../README.md)

Cinco listas do SharePoint. A chave de uma mureta é **planta + número do forno**. Tem um exemplo fictício de cada lista em [`examples/dados_ficticios/`](../examples/dados_ficticios/).

## lstMuretas: situação atual

| Coluna | Para que serve |
|---|---|
| `CodPlanta`, `CodLocal`, `CodSala` | Onde fica |
| `Forno` | Número do forno que está em cima da mureta |
| `Lado`, `Trecho`, `Vao` | Lado da sala, grupo de uns 10 vãos e ordem no lado |
| `Situacao` | OK, PARCIAL, QUEBRADA ou SEM_REGISTRO |
| `DataSituacao` | Desde quando está assim |
| `Ativo` | Inativa em vez de excluir |

## lstMovimentacoes: histórico

| Coluna | Para que serve |
|---|---|
| `Tipo` | CARGA_INICIAL, MUDANCA ou ESTORNO |
| `CodPlanta`, `CodLocal`, `CodSala`, `Forno`, `Trecho` | Qual mureta |
| `SituacaoAnterior`, `SituacaoPosterior` | Antes e depois |
| `Observacao` | Observação do lançamento ou motivo de desfazer |
| `CodTurno` | Turno calculado pelo horário |
| `Matricula`, `NomeUsuario`, `EmailUsuario` | Quem fez |
| `StatusGravacao` | OK ou FALHA_SITUACAO |
| `IdMovOrigem`, `Estornada` | Ligação do estorno com o lançamento original |
| `DataHoraMov` | Quando |

## lstInspecoes: trechos conferidos na semana

Uma linha por trecho e semana: `AnoSemana`, `InicioSemana`, sala, lado e trecho, a contagem por situação naquele momento (`QtdMuretas`, `QtdOK`, `QtdParcial`, `QtdQuebrada`), `QtdMudancas`, quem conferiu e quando (`DataHoraInspecao`).

## lstCadastros: tabelas de apoio numa lista só

O código fica em `Title` e a coluna `Tipo` separa: `LOCAL`, `SALA` (com o local), `TURNO` (com `HoraInicio` e `HoraFim`) e `PARAMETRO` (com `Valor`: prazo pra desfazer e dia em que a semana começa).

## lstAcessos: perfil por pessoa e local

`Email`, `Nome`, `Matricula`, `Perfil` (ADMIN, LANCADOR ou CONSULTA), `CodLocal` (`*` = todos) e `Ativo`.

## Modelo no Power BI

```mermaid
flowchart LR
    dTrecho --> lstMuretas
    dSituacao --> lstMuretas
    dTrecho --> lstMovimentacoes
    dCalendario --> lstMovimentacoes
    dTrecho --> lstInspecoes
    dCalendario --> lstInspecoes
```

Todas as relações são um pra muitos, com filtro numa direção só.

- `dTrecho` sai da própria lista de muretas, um por trecho.
- `dCalendario` é o calendário padrão que uso nos projetos.
- `Config` guarda a data de referência, o início da semana e a hora da atualização.
