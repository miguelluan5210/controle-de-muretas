let
    // calendário geral: 2008 (início do histórico da área) até o fim do ano que vem
    Agora = DateTimeZone.RemoveZone(DateTimeZone.SwitchZone(DateTimeZone.UtcNow(), FusoHorario)),
    Hoje = DateTime.Date(Agora),
    Inicio = #date(2008, 1, 1),
    Fim = Date.EndOfYear(Date.AddYears(Hoje, 1)),
    Datas = List.Dates(Inicio, Duration.Days(Fim - Inicio) + 1, #duration(1, 0, 0, 0)),
    Base = #table(type table [Data = date], List.Transform(Datas, each {_})),
    Ano = Table.AddColumn(Base, "Ano", each Date.Year([Data]), Int64.Type),
    MesNum = Table.AddColumn(Ano, "MesNum", each Date.Month([Data]), Int64.Type),
    Mes = Table.AddColumn(MesNum, "Mes", each Text.Proper(Date.MonthName([Data], "pt-BR")), type text),
    MesAbrev = Table.AddColumn(Mes, "MesAbrev", each Text.Start([Mes], 3), type text),
    AnoMes = Table.AddColumn(MesAbrev, "AnoMes", each [Ano] * 100 + [MesNum], Int64.Type),
    MesAno = Table.AddColumn(AnoMes, "MesAno", each Text.Lower([MesAbrev]) & "/" & Text.End(Text.From([Ano]), 2), type text),
    InicioMes = Table.AddColumn(MesAno, "InicioMes", each Date.StartOfMonth([Data]), type date),
    TrimestreNum = Table.AddColumn(InicioMes, "TrimestreNum", each Date.QuarterOfYear([Data]), Int64.Type),
    Trimestre = Table.AddColumn(TrimestreNum, "Trimestre", each "T" & Text.From([TrimestreNum]), type text),
    AnoTrimestre = Table.AddColumn(Trimestre, "AnoTrimestre", each Text.From([Ano]) & "-T" & Text.From([TrimestreNum]), type text),
    // semana ISO (segunda a domingo): o ano da semana é o ano da quinta-feira
    QuintaDaSemana = Table.AddColumn(AnoTrimestre, "QuintaDaSemana", each Date.AddDays([Data], 3 - Date.DayOfWeek([Data], Day.Monday)), type date),
    SemanaISO = Table.AddColumn(QuintaDaSemana, "SemanaISO", each Number.IntegerDivide(Date.DayOfYear([QuintaDaSemana]) - 1, 7) + 1, Int64.Type),
    AnoSemanaISO = Table.AddColumn(SemanaISO, "AnoSemanaISO", each Date.Year([QuintaDaSemana]) * 100 + [SemanaISO], Int64.Type),
    InicioSemana = Table.AddColumn(AnoSemanaISO, "InicioSemana", each Date.StartOfWeek([Data], Day.Monday), type date),
    Dia = Table.AddColumn(InicioSemana, "Dia", each Date.Day([Data]), Int64.Type),
    DiaSemanaNum = Table.AddColumn(Dia, "DiaSemanaNum", each Date.DayOfWeek([Data], Day.Monday) + 1, Int64.Type),
    DiaSemana = Table.AddColumn(DiaSemanaNum, "DiaSemana", each Text.Proper(Date.DayOfWeekName([Data], "pt-BR")), type text),
    DiaSemanaAbrev = Table.AddColumn(DiaSemana, "DiaSemanaAbrev", each Text.Start([DiaSemana], 3), type text),
    DiaUtil = Table.AddColumn(DiaSemanaAbrev, "DiaUtil", each [DiaSemanaNum] <= 5, type logical),
    // deslocamentos em relação a hoje (calculados na atualização): 0 = hoje / mês atual
    OffsetDias = Table.AddColumn(DiaUtil, "OffsetDias", each Duration.Days([Data] - Hoje), Int64.Type),
    OffsetMeses = Table.AddColumn(OffsetDias, "OffsetMeses", each ([Ano] - Date.Year(Hoje)) * 12 + [MesNum] - Date.Month(Hoje), Int64.Type),
    Janela = Table.AddColumn(OffsetMeses, "Janela", each if [OffsetDias] > 0 then "Futuro" else if [OffsetDias] >= -89 then "Últimos 90 dias" else "Antes disso", type text),
    Final = Table.RemoveColumns(Janela, {"QuintaDaSemana"})
in
    Final
