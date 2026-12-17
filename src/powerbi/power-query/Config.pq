let
    Cadastro = LerLista("lstCadastros", {
        {"Codigo", {"Title", "Título", "Codigo"}, type text},
        {"Tipo", {"field_1", "Tipo"}, type text},
        {"Nome", {"Nome", "field_2"}, type text},
        {"Ordem", {"Ordem", "field_3"}, Int64.Type},
        {"Valor", {"Valor", "field_7"}, type text},
        {"Ativo", {"Ativo", "field_8"}, type logical}
    }),
    Agora = DateTimeZone.RemoveZone(DateTimeZone.SwitchZone(DateTimeZone.UtcNow(), FusoHorario)),
    Hoje = DateTime.Date(Agora),
    // dia em q a semana do lançamento começa (2 = segunda), o mesmo parâmetro do app
    Linhas = Table.SelectRows(Cadastro, each [Tipo] = "PARAMETRO" and [Codigo] = "DIA_INICIO_SEMANA"),
    Lido = try Number.RoundDown(Number.FromText(Linhas{0}[Valor], "en-US")) otherwise 2,
    DiaInicio = if Lido = null or Lido < 1 or Lido > 7 then 2 else Lido,
    InicioSemana = Date.AddDays(Hoje, -Number.Mod(Date.DayOfWeek(Hoje, Day.Sunday) + 1 - DiaInicio + 7, 7)),
    Tabela = #table(
        type table [AtualizadoEm = datetime, Hoje = date, InicioSemana = date, UrlApp = text, Fuso = number],
        {{Agora, Hoje, InicioSemana, URL_App, FusoHorario}}
    )
in
    Tabela
