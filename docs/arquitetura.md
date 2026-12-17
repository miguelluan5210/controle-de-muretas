# Arquitetura

[← Voltar ao README](../README.md)

## Peças

| Peça | Papel |
|---|---|
| Power Apps (canvas) | Lançamentos: situação das muretas, trechos da semana, desfazer e cadastros |
| SharePoint: 5 listas | `lstMuretas`, `lstMovimentacoes`, `lstInspecoes`, `lstCadastros`, `lstAcessos` |
| Base de funcionários ativos | Identifica o usuário (e-mail → nome e matrícula) |
| Power BI | Só leitura: situação, mapa, evolução e conferência |
| Custom visual 3D | O mapa da planta dentro do Power BI |

## Como uma mudança é gravada

```mermaid
sequenceDiagram
    autonumber
    participant U as Lançador
    participant App as Power Apps
    participant M as lstMuretas
    participant H as lstMovimentacoes

    U->>App: confirma a nova situação
    App->>M: relê a mureta
    alt outra pessoa mudou nesse meio tempo
        App-->>U: mostra a situação nova e pede pra confirmar de novo
    else está igual
        App->>H: Patch nova movimentação (StatusGravacao = OK)
        alt erro ao gravar o histórico
            App-->>U: avisa, a mureta não muda
        else gravou
            App->>M: Patch nova situação
            alt erro ao gravar a situação
                App->>H: marca FALHA_SITUACAO
                App-->>U: avisa que a mureta continua como estava
            else gravou
                App-->>U: mostra o antes e o depois
            end
        end
    end
```

O histórico vem primeiro de propósito. Se parar no meio, sobra um registro marcado, e não uma situação que mudou sem ninguém saber por quê.

## Trecho

As muretas são agrupadas em **trechos** de uns 10 vãos. É a unidade do lançamento da semana, do mapa e dos rankings do BI: é o que a pessoa enxerga andando na rua, e é mais fácil de agir do que uma mureta solta.

## Perfis

| Perfil | Pode |
|---|---|
| Administrador | Tudo, inclusive cadastros e desfazer qualquer lançamento |
| Lançador | Lançar nas salas dos locais liberados pra ele (ou em todas, com `*`). Desfaz só os próprios lançamentos, dentro do prazo |
| Consulta | Ver mapa, muretas e histórico |

Quem não está na lista de acessos é Consulta. O perfil organiza telas e botões; a segurança de verdade é a permissão do SharePoint.

## Sincronização

- Cada tela tem um timer de 15 s que relê as listas em coleções separadas (`colSync*`).
- Não roda gravando, carregando ou com uma janela de lançamento aberta, pra não perder o que está sendo digitado.
- A lista de muretas só é lida inteira se a última alteração mudou.
- Se a leitura falhar, a tela continua com os dados atuais e tenta de novo no próximo ciclo.
- Se o perfil do usuário mudar, o app avisa na hora.

## Power BI

- **Fontes:** as listas do SharePoint, pela função `LerLista`. Ela aceita o nome de exibição ou o interno (`field_N`) de cada coluna. Se uma coluna sumir, a atualização para com erro em vez de mostrar número errado.
- **Modelo:** estrela, com trecho, situação e calendário filtrando muretas, movimentações e inspeções.
- **Datas:** o SharePoint grava em UTC; o Power Query converte pro horário de Brasília.
- **Páginas:** Hoje, Mapa 3D, Por sala, Evolução, Muretas e Conferência.
