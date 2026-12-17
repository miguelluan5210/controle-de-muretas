let
    Lista = LerLista("lstInspecoes", {
        {"IdInsp", {"ID"}, Int64.Type},
        {"InicioSemana", {"InicioSemana", "field_2"}, type datetime},
        {"CodPlanta", {"CodPlanta", "field_3"}, type text},
        {"CodSala", {"CodSala", "field_5"}, type text},
        {"Trecho", {"Trecho", "field_7"}, type text},
        {"QtdMudancas", {"QtdMudancas", "field_12"}, Int64.Type},
        {"DataHoraInspecao", {"DataHoraInspecao", "field_17"}, type datetime},
        {"Ativo", {"Ativo", "field_18"}, type logical}
    }),
    // trecho reaberto no app fica com Ativo = não e deixa de contar
    Ativas = Table.SelectRows(Lista, each [Ativo] <> false and [InicioSemana] <> null),
    // InicioSemana é data de dia: +12h antes de cortar a hora. DataHoraInspecao é Now(): UTC -> Brasília
    Textos = Table.TransformColumns(Ativas, {
        {"InicioSemana", each DateTime.Date(_ + #duration(0, 12, 0, 0)), type date},
        {"CodPlanta", each if _ = null then null else Text.Trim(_), type nullable text},
        {"CodSala", each if _ = null then null else Text.Trim(_), type nullable text},
        {"Trecho", each if _ = null then null else Text.Trim(_), type nullable text},
        {"DataHoraInspecao", each if _ = null then null else _ + #duration(0, FusoHorario, 0, 0), type nullable datetime}
    }),
    ChaveTrecho = Table.AddColumn(Textos, "ChaveTrecho", each [CodPlanta] & "|" & [CodSala] & "|" & [Trecho], type text),
    Final = Table.SelectColumns(ChaveTrecho, {"IdInsp", "ChaveTrecho", "InicioSemana", "QtdMudancas", "DataHoraInspecao"})
in
    Final
