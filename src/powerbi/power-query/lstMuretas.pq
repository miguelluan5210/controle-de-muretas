let
    Lista = LerLista("lstMuretas", {
        {"CodPlanta", {"CodPlanta", "field_1"}, type text},
        {"CodLocal", {"CodLocal", "field_2"}, type text},
        {"CodSala", {"CodSala", "field_3"}, type text},
        {"Forno", {"Forno", "field_4"}, Int64.Type},
        {"Lado", {"Lado", "field_5"}, Int64.Type},
        {"Trecho", {"Trecho", "field_6"}, type text},
        {"Vao", {"Vao", "field_7"}, Int64.Type},
        {"Situacao", {"Situacao", "field_8"}, type text},
        {"Ativo", {"Ativo", "field_9"}, type logical},
        {"DataSituacao", {"DataSituacao", "field_10"}, type datetime}
    }),
    // mesmo critério do app: Coalesce(Ativo, true)
    Ativas = Table.SelectRows(Lista, each [Ativo] <> false and [Forno] <> null),
    // situação vazia ou desconhecida conta como sem registro, igual no app. Data gravada com Now(): UTC -> Brasília
    Textos = Table.TransformColumns(Ativas, {
        {"CodPlanta", each if _ = null then null else Text.Trim(_), type nullable text},
        {"CodLocal", each if _ = null then null else Text.Trim(_), type nullable text},
        {"CodSala", each if _ = null then null else Text.Trim(_), type nullable text},
        {"Trecho", each if _ = null then null else Text.Trim(_), type nullable text},
        {"Situacao", each if _ <> null and List.Contains({"OK", "PARCIAL", "QUEBRADA"}, Text.Upper(Text.Trim(_))) then Text.Upper(Text.Trim(_)) else "SEM_REGISTRO", type text},
        {"DataSituacao", each if _ = null then null else _ + #duration(0, FusoHorario, 0, 0), type nullable datetime}
    }),
    Chave = Table.AddColumn(Textos, "Chave", each [CodPlanta] & "|" & Text.From([Forno]), type text),
    ChaveTrecho = Table.AddColumn(Chave, "ChaveTrecho", each [CodPlanta] & "|" & [CodSala] & "|" & [Trecho], type text),
    // última movimentação de cada mureta, pra conferir a situação gravada com o histórico (falha de gravação não conta)
    Mov = LerLista("lstMovimentacoes", {
        {"IdMov", {"ID"}, Int64.Type},
        {"Tipo", {"field_1", "Tipo"}, type text},
        {"CodPlanta", {"CodPlanta", "field_2"}, type text},
        {"Forno", {"Forno", "field_5"}, Int64.Type},
        {"SituacaoPosterior", {"SituacaoPosterior", "field_8"}, type text},
        {"Observacao", {"Observacao", "field_9"}, type text},
        {"StatusGravacao", {"StatusGravacao", "field_14"}, type text}
    }),
    MovTextos = Table.TransformColumns(Mov, {
        {"Tipo", each if _ = null then "" else Text.Upper(Text.Trim(_)), type text},
        {"CodPlanta", each if _ = null then null else Text.Trim(_), type nullable text},
        {"SituacaoPosterior", each if _ <> null and List.Contains({"OK", "PARCIAL", "QUEBRADA"}, Text.Upper(Text.Trim(_))) then Text.Upper(Text.Trim(_)) else "SEM_REGISTRO", type text},
        {"StatusGravacao", each if _ = null then "" else Text.Upper(Text.Trim(_)), type text}
    }),
    MovValidas = Table.SelectRows(MovTextos, each [StatusGravacao] <> "FALHA_SITUACAO" and [Forno] <> null),
    MovChave = Table.AddColumn(MovValidas, "ChaveMov", each [CodPlanta] & "|" & Text.From([Forno]), type text),
    Maiores = Table.Group(MovChave, {"ChaveMov"}, {{"UltimoId", each List.Max([IdMov]), Int64.Type}}),
    Ultimas = Table.NestedJoin(Maiores, {"UltimoId"}, MovChave, {"IdMov"}, "U", JoinKind.LeftOuter),
    UltimasAbertas = Table.ExpandTableColumn(Ultimas, "U", {"Tipo", "SituacaoPosterior", "Observacao"}, {"TipoUltima", "SituacaoUltima", "ObsUltima"}),
    ComHistorico = Table.NestedJoin(ChaveTrecho, {"Chave"}, UltimasAbertas, {"ChaveMov"}, "H", JoinKind.LeftOuter),
    Historico = Table.ExpandTableColumn(ComHistorico, "H", {"TipoUltima", "SituacaoUltima", "ObsUltima"}),
    SituacaoHistorico = Table.AddColumn(Historico, "SituacaoHistorico", each if [SituacaoUltima] = null then "SEM_REGISTRO" else [SituacaoUltima], type text),
    Diverge = Table.AddColumn(SituacaoHistorico, "Diverge", each [SituacaoHistorico] <> [Situacao], type logical),
    // a observação da carga inicial é sempre a mesma, não ajuda ninguém na rua
    UltimaObs = Table.AddColumn(Diverge, "UltimaObs", each if [TipoUltima] = "CARGA_INICIAL" or [ObsUltima] = null or Text.Trim([ObsUltima]) = "" then null else Text.Trim([ObsUltima]), type nullable text),
    Hoje = DateTime.Date(DateTimeZone.RemoveZone(DateTimeZone.SwitchZone(DateTimeZone.UtcNow(), FusoHorario))),
    Dias = Table.AddColumn(UltimaObs, "DiasNaSituacao", each if [Situacao] = "SEM_REGISTRO" or [DataSituacao] = null then null else Duration.Days(Hoje - DateTime.Date([DataSituacao])), Int64.Type),
    Nome = Table.AddColumn(Dias, "SituacaoNome", each Record.Field([OK = "OK", PARCIAL = "Parcial", QUEBRADA = "Quebrada", SEM_REGISTRO = "Sem registro"], [Situacao]), type text),
    Gravidade = Table.AddColumn(Nome, "Gravidade", each Record.Field([QUEBRADA = 1, PARCIAL = 2, SEM_REGISTRO = 3, OK = 4], [Situacao]), Int64.Type),
    NomeHistorico = Table.TransformColumns(Gravidade, {{"SituacaoHistorico", each Record.Field([OK = "OK", PARCIAL = "Parcial", QUEBRADA = "Quebrada", SEM_REGISTRO = "Sem registro"], _), type text}}),
    Rotulo = Table.AddColumn(NomeHistorico, "SalaTrecho", each [CodSala] & " · " & [Trecho], type text),
    Final = Table.SelectColumns(Rotulo, {"Chave", "SalaTrecho", "ChaveTrecho", "Forno", "CodSala", "Trecho", "Vao", "Situacao", "SituacaoNome", "Gravidade", "DataSituacao", "DiasNaSituacao", "UltimaObs", "SituacaoHistorico", "Diverge"})
in
    Final
