# Funcionalidades

[← Voltar ao README](../README.md)

## App

### Início
- **Lançar rápido:** digita o número do forno, vê a situação atual e toca em OK, Parcial ou Quebrada. Enquanto digita, aparecem os fornos que combinam.
- Botões pro forno anterior e pro próximo, pra lançar em sequência.
- Desfazer o último lançamento na mesma tela.
- Andamento do lançamento da semana e o próximo trecho.
- Contagem por situação, resumo por sala e trechos com mais dano.

![Lançar rápido, desfazer e mapa no celular](../assets/screenshots/05-app-celular.png)

### Mapa
- **Planta:** todas as salas, com a quantidade de quebradas em cada uma.
- **Sala:** foto do lado vista da rua, com as muretas desenhadas na cor e na forma da situação. Tocar num trecho abre ele.
- **Trecho:** uns 10 vãos de perto; tocar numa mureta abre a mudança de situação.
- Busca pelo número do forno, pra abrir direto na mureta.

![Trecho aberto no mapa](../assets/screenshots/07-app-mapa-do-trecho.png)

### Lançamento da semana
- Trechos de um lado da sala, com o que falta conferir.
- Muda só o que mudou e conclui o trecho. Dá pra reabrir.
- "Marcar as que faltam como OK" grava em lote as que estão sem registro e avisa se alguma não gravou.
- Pode começar pelas duas pontas, conforme o lado em que a pessoa está andando.

![Lançamento da semana](../assets/screenshots/08-app-lancamento-da-semana.png)

![Lançamento da semana e mapa da sala no celular](../assets/screenshots/06-app-celular-semana.png)

### Muretas
- Lista ordenada por gravidade, com busca por forno, sala ou situação.
- Detalhe com as vizinhas do trecho e as últimas mudanças.

![Lista de muretas](../assets/screenshots/09-app-muretas.png)

### Histórico
- Mudanças e trechos conferidos, por período, com busca.
- **Desfazer lançamento**, com motivo. A mureta volta pra situação de antes e o lançamento original continua no histórico, marcado.

![Histórico de mudanças](../assets/screenshots/10-app-historico.png)

### Cadastros (admin)
- **Acessos:** busca a pessoa na base de funcionários (ou preenche na mão), escolhe o perfil e as salas.
- **Sala nova:** cadastra uma sala que ainda não tem mureta na lista, já com os trechos montados.

![Acessos](../assets/screenshots/11-app-acessos.png)

## Power BI

| Página | O que mostra |
|---|---|
| Hoje | Quantas muretas em cada situação, trechos com dano e andamento da semana |
| Mapa 3D | A planta navegável, com a situação de cada mureta |
| Por sala | Comparação entre as salas e evolução das quebradas |
| Evolução | Situação ao longo do tempo, quantas pioraram, quantas melhoraram e trechos inspecionados |
| Muretas | Lista completa, com há quantos dias cada uma está na situação e a última observação |
| Conferência | Divergências entre a situação e o histórico, falhas de gravação e lançamentos fora de ordem |

### Mapa 3D
- Arrastar anda pela planta, a rolagem aproxima e o botão direito gira. No celular, funciona com toque.
- Clicar numa sala abre ela vista da rua, com os dois lados e todos os trechos embaixo.
- As outras salas ficam transparentes quando uma está aberta.
- Clicar numa mureta mostra a situação, desde quando e a observação.
- Respeita os filtros da página.
