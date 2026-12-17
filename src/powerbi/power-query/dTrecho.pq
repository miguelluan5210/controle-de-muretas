let
    Muretas = LerLista("lstMuretas", {
        {"CodPlanta", {"CodPlanta", "field_1"}, type text},
        {"CodLocal", {"CodLocal", "field_2"}, type text},
        {"CodSala", {"CodSala", "field_3"}, type text},
        {"Forno", {"Forno", "field_4"}, Int64.Type},
        {"Lado", {"Lado", "field_5"}, Int64.Type},
        {"Trecho", {"Trecho", "field_6"}, type text},
        {"Situacao", {"Situacao", "field_8"}, type text},
        {"Ativo", {"Ativo", "field_9"}, type logical}
    }),
    Ativas = Table.SelectRows(Muretas, each [Ativo] <> false and [Forno] <> null),
    Textos = Table.TransformColumns(Ativas, {
        {"CodPlanta", each if _ = null then null else Text.Trim(_), type nullable text},
        {"CodLocal", each if _ = null then null else Text.Trim(_), type nullable text},
        {"CodSala", each if _ = null then null else Text.Trim(_), type nullable text},
        {"Trecho", each if _ = null then null else Text.Trim(_), type nullable text},
        {"Situacao", each if _ <> null and List.Contains({"OK", "PARCIAL", "QUEBRADA"}, Text.Upper(Text.Trim(_))) then Text.Upper(Text.Trim(_)) else "SEM_REGISTRO", type text}
    }),
    Chave = Table.AddColumn(Textos, "ChaveTrecho", each [CodPlanta] & "|" & [CodSala] & "|" & [Trecho], type text),
    // um trecho por linha (uns 10 vãos), q é a unidade do lançamento da semana
    Trechos = Table.Group(Chave, {"ChaveTrecho"}, {
        {"CodPlanta", each List.First([CodPlanta]), type text},
        {"CodLocal", each List.First([CodLocal]), type text},
        {"CodSala", each List.First([CodSala]), type text},
        {"Lado", each List.First([Lado]), Int64.Type},
        {"Trecho", each List.First([Trecho]), type text},
        {"PrimeiroForno", each List.Min([Forno]), Int64.Type},
        {"QtdMuretas", each Table.RowCount(_), Int64.Type},
        {"TemDano", each List.Contains([Situacao], "QUEBRADA") or List.Contains([Situacao], "PARCIAL"), type logical}
    }),
    Cadastro = LerLista("lstCadastros", {
        {"Codigo", {"Title", "Título", "Codigo"}, type text},
        {"Tipo", {"field_1", "Tipo"}, type text},
        {"Nome", {"Nome", "field_2"}, type text},
        {"Ordem", {"Ordem", "field_3"}, Int64.Type},
        {"Valor", {"Valor", "field_7"}, type text},
        {"Ativo", {"Ativo", "field_8"}, type logical}
    }),
    Salas = Table.Distinct(Table.SelectRows(Cadastro, each [Tipo] = "SALA" and [Ativo] <> false), {"Codigo"}),
    ComSala = Table.ExpandTableColumn(Table.NestedJoin(Trechos, {"CodSala"}, Salas, {"Codigo"}, "S", JoinKind.LeftOuter), "S", {"Ordem"}, {"OrdemCadastro"}),
    // sala fora do cadastro continua aparecendo, só vai pro fim da lista
    OrdemSala = Table.AddColumn(ComSala, "OrdemSala", each if [OrdemCadastro] = null then 99 else [OrdemCadastro], Int64.Type),
    Rotulo = Table.AddColumn(OrdemSala, "SalaTrecho", each [CodSala] & " · " & [Trecho], type text),
    Final = Table.RemoveColumns(Rotulo, {"OrdemCadastro"})
in
    Final
