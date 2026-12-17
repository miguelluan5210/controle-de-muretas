let
    // lê uma lista do app e devolve só as colunas do mapa, já com nome e tipo certos. Cada coluna usa o 1º nome q existir:
    // o conector 2.0 traz o nome de exibição, mas o Tipo bate com a coluna de sistema e vem como field_1.
    // Se uma coluna sumir (renomeada ou apagada no SharePoint), a atualização para com erro em vez de mostrar número errado
    LerLista = (lista as text, mapa as list) as table =>
        let
            Fonte = SharePoint.Tables("https://empresa.sharepoint.com/sites/processos", [Implementation = "2.0", ViewMode = "All"]),
            Itens = Fonte{[Title = lista]}[Items],
            Origem = List.Transform(mapa, (c) =>
                let
                    Achados = List.Select(c{1}, each Table.HasColumns(Itens, _))
                in
                    if List.IsEmpty(Achados)
                    then error Error.Record("Coluna não encontrada", "A lista " & lista & " não tem a coluna " & c{0} & ". Confira se ela foi renomeada ou apagada no SharePoint.", c{0})
                    else Achados{0}),
            Colunas = Table.SelectColumns(Itens, Origem),
            Renomeado = Table.RenameColumns(Colunas, List.Select(List.Zip({Origem, List.Transform(mapa, each _{0})}), each _{0} <> _{1})),
            Tipos = Table.TransformColumnTypes(Renomeado, List.Transform(mapa, each {_{0}, _{2}}))
        in
            Tipos
in
    LerLista
