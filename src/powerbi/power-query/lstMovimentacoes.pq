let
    Lista = LerLista("lstMovimentacoes", {
        {"IdMov", {"ID"}, Int64.Type},
        {"Tipo", {"field_1", "Tipo"}, type text},
        {"CodPlanta", {"CodPlanta", "field_2"}, type text},
        {"CodSala", {"CodSala", "field_4"}, type text},
        {"Forno", {"Forno", "field_5"}, Int64.Type},
        {"Trecho", {"Trecho", "field_6"}, type text},
        {"SituacaoAnterior", {"SituacaoAnterior", "field_7"}, type text},
        {"SituacaoPosterior", {"SituacaoPosterior", "field_8"}, type text},
        {"NomeUsuario", {"NomeUsuario", "field_12"}, type text},
        {"StatusGravacao", {"StatusGravacao", "field_14"}, type text},
        {"DataHoraMov", {"DataHoraMov", "field_16"}, type datetime},
        {"Estornada", {"Estornada", "field_17"}, type logical}
    }),
    // data/hora gravada com Now(): UTC -> Brasília
    Textos = Table.TransformColumns(Lista, {
        {"Tipo", each if _ = null then "" else Text.Upper(Text.Trim(_)), type text},
        {"CodPlanta", each if _ = null then null else Text.Trim(_), type nullable text},
        {"CodSala", each if _ = null then null else Text.Trim(_), type nullable text},
        {"Trecho", each if _ = null then null else Text.Trim(_), type nullable text},
        {"SituacaoAnterior", each if _ <> null and List.Contains({"OK", "PARCIAL", "QUEBRADA"}, Text.Upper(Text.Trim(_))) then Text.Upper(Text.Trim(_)) else "SEM_REGISTRO", type text},
        {"SituacaoPosterior", each if _ <> null and List.Contains({"OK", "PARCIAL", "QUEBRADA"}, Text.Upper(Text.Trim(_))) then Text.Upper(Text.Trim(_)) else "SEM_REGISTRO", type text},
        {"StatusGravacao", each if _ = null then "" else Text.Upper(Text.Trim(_)), type text},
        {"DataHoraMov", each if _ = null then null else _ + #duration(0, FusoHorario, 0, 0), type nullable datetime},
        {"Estornada", each _ = true, type logical}
    }),
    ComForno = Table.SelectRows(Textos, each [Forno] <> null and [DataHoraMov] <> null),
    Chave = Table.AddColumn(ComForno, "Chave", each [CodPlanta] & "|" & Text.From([Forno]), type text),
    ChaveTrecho = Table.AddColumn(Chave, "ChaveTrecho", each [CodPlanta] & "|" & [CodSala] & "|" & [Trecho], type text),
    // mureta inativada sai do histórico também, senão a soma da evolução não bate com a de hoje
    Muretas = LerLista("lstMuretas", {
        {"CodPlanta", {"CodPlanta", "field_1"}, type text},
        {"Forno", {"Forno", "field_4"}, Int64.Type},
        {"Ativo", {"Ativo", "field_9"}, type logical}
    }),
    Inativas = Table.AddColumn(Table.SelectRows(Muretas, each [Ativo] = false and [Forno] <> null), "ChaveInativa", each Text.Trim([CodPlanta]) & "|" & Text.From([Forno]), type text),
    SoAtivas = Table.RemoveColumns(Table.NestedJoin(ChaveTrecho, {"Chave"}, Inativas, {"ChaveInativa"}, "I", JoinKind.LeftAnti), {"I"}),
    // o ID manda na ordem: dois lançamentos no mesmo segundo não se confundem
    Validas = Table.AddIndexColumn(Table.Sort(Table.SelectRows(SoAtivas, each [StatusGravacao] <> "FALHA_SITUACAO"), {{"Chave", Order.Ascending}, {"IdMov", Order.Ascending}}), "Linha", 0, 1, Int64.Type),
    Chaves = List.Buffer(Validas[Chave]),
    Datas = List.Buffer(Validas[DataHoraMov]),
    Depois = List.Buffer(Validas[SituacaoPosterior]),
    Total = List.Count(Chaves),
    // até quando a situação valeu: a próxima movimentação da mesma mureta (a última vale até hoje)
    ValeAte = Table.AddColumn(Validas, "ValeAte", each if [Linha] + 1 < Total and Chaves{[Linha] + 1} = [Chave] then Datas{[Linha] + 1} else #datetime(2999, 12, 31, 0, 0, 0), type datetime),
    // a situação anterior tem q ser igual à posterior do lançamento de antes
    ForaDeOrdem = Table.AddColumn(ValeAte, "ForaDeOrdem", each [SituacaoAnterior] <> (if [Linha] > 0 and Chaves{[Linha] - 1} = [Chave] then Depois{[Linha] - 1} else "SEM_REGISTRO"), type logical),
    SemFalha = Table.AddColumn(ForaDeOrdem, "FalhaPendente", each false, type logical),
    // falha só é pendente se não teve lançamento válido depois dela na mesma mureta
    Falhas = Table.SelectRows(SoAtivas, each [StatusGravacao] = "FALHA_SITUACAO"),
    UltimoValido = Table.Group(Validas, {"Chave"}, {{"UltimoId", each List.Max([IdMov]), Int64.Type}}),
    FalhasAbertas = Table.ExpandTableColumn(Table.NestedJoin(Falhas, {"Chave"}, UltimoValido, {"Chave"}, "V", JoinKind.LeftOuter), "V", {"UltimoId"}),
    ComFalha = Table.AddColumn(Table.AddColumn(FalhasAbertas, "FalhaPendente", each [UltimoId] = null or [UltimoId] < [IdMov], type logical), "ForaDeOrdem", each false, type logical),
    Juntas = Table.Combine({Table.RemoveColumns(SemFalha, {"Linha"}), Table.RemoveColumns(ComFalha, {"UltimoId"})}),
    Nomes = [OK = "OK", PARCIAL = "Parcial", QUEBRADA = "Quebrada", SEM_REGISTRO = "Sem registro"],
    Gravidade = [OK = 0, PARCIAL = 1, QUEBRADA = 2, SEM_REGISTRO = -1],
    DeVerdade = Table.AddColumn(Juntas, "EhMudanca", each [Tipo] = "MUDANCA" and not [Estornada] and [StatusGravacao] <> "FALHA_SITUACAO", type logical),
    Sentido = Table.AddColumn(DeVerdade, "Sentido", each
        if not [EhMudanca] then null
        else if [SituacaoAnterior] = "SEM_REGISTRO" then "Primeiro registro"
        else if Record.Field(Gravidade, [SituacaoPosterior]) > Record.Field(Gravidade, [SituacaoAnterior]) then "Piorou"
        else "Melhorou", type nullable text),
    Mudanca = Table.AddColumn(Sentido, "Mudanca", each Record.Field(Nomes, [SituacaoAnterior]) & " → " & Record.Field(Nomes, [SituacaoPosterior]), type text),
    Dia = Table.AddColumn(Mudanca, "DataMov", each DateTime.Date([DataHoraMov]), type date),
    Final = Table.SelectColumns(Dia, {"IdMov", "Tipo", "Chave", "ChaveTrecho", "Forno", "CodSala", "Trecho", "SituacaoPosterior", "Mudanca", "Sentido", "EhMudanca", "Estornada", "NomeUsuario", "StatusGravacao", "DataHoraMov", "DataMov", "ValeAte", "ForaDeOrdem", "FalhaPendente"}, MissingField.UseNull)
in
    Final
