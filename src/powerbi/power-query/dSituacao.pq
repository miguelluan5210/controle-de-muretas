let
    // mesmos códigos q o app grava. A ordem é a da gravidade
    Tabela = #table(
        type table [CodSituacao = text, Situacao = text, Ordem = Int64.Type],
        {{"QUEBRADA", "Quebrada", 1}, {"PARCIAL", "Parcial", 2}, {"SEM_REGISTRO", "Sem registro", 3}, {"OK", "OK", 4}}
    )
in
    Tabela
