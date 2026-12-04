# Recorrências geradas sob demanda, com lançamento próprio só quando a pessoa age

Uma recorrência é guardada como uma regra (tipo, valor, descrição, data inicial, intervalo e data final opcional), e as ocorrências são calculadas na hora, para a janela da projeção. Uma ocorrência só vira um lançamento de verdade, ligado à regra pela data da ocorrência, quando a pessoa age sobre ela: confirmar com o check ou editar "só este". Esse lançamento passa a valer no lugar da ocorrência calculada. Excluir "só este" não cria lançamento: grava uma exceção na tabela `recurrence_skip` (regra e data da ocorrência), e a ocorrência calculada com essa data deixa de aparecer. Assim o lançamento continua só com os status previsto e confirmado, e `signedAmount` e `entryStatus` não precisam conhecer um status "cancelado".

Gerar sob demanda evita um processo que crie lançamentos todo dia, que a Vercel não oferece no plano Hobby, e evita milhares de linhas para uma recorrência diária. Guardar tudo como lançamentos tornaria "deste em diante" e "todos" fáceis de aplicar, mas obrigaria a manter as linhas à frente da janela. Com a regra, "todos" altera a regra e os lançamentos já ligados a ela, "deste em diante" encerra a regra e cria outra, e o aviso de "todos" conta os lançamentos ligados que estão confirmados. Uma ocorrência prevista com data passada é atrasada, como qualquer lançamento, e conta no saldo de hoje; o saldo de hoje e a projeção saem do mesmo cálculo.

Excluir a regra inteira apaga a regra e as ocorrências ainda calculadas, mas mantém os lançamentos já confirmados, porque o dinheiro de fato se moveu.

Excluir a regra também apaga as exceções dela e as ocorrências previstas que já tenham lançamento próprio (as de "editar só este"). Um lançamento ligado e confirmado não pode ser excluído sozinho, porque o dinheiro se moveu e a ocorrência calculada voltaria como atrasada; um ligado e previsto é excluído com "excluir só esta", que o troca por uma exceção.

Uma recorrência paga no cartão (#13) usa um vínculo opcional com o cartão e gera compras que compõem a fatura. O fechamento e o vencimento são guardados com a compra ou a regra. Assim, editar um cartão mantém os vencimentos já previstos. Confirmar uma fatura registra o pagamento e o total das compras usado para calcular a diferença. Editar uma recorrência conserva as compras com parcelas já pagas e aplica os novos valores às demais.

Para não encher o dia de hoje de atrasados, uma regra nova que começaria com mais de 400 ocorrências antes de hoje é recusada.

## Editar por escopo (#10)

- **Só esta**: cria o lançamento ligado (previsto, com a data e os valores novos) ou, se a ocorrência já tem um, edita esse. Uma ocorrência excluída (exceção) não pode ser editada.
- **Esta e as seguintes**: a regra termina no dia anterior e nasce outra a partir da ocorrência, com os valores novos e a mesma repetição e data final. Os lançamentos ligados e as exceções dessa data em diante passam para a regra nova; os previstos recebem os valores novos (mantendo a própria data, mesmo que tenham sido editados em "só esta"), e os confirmados mantêm seus valores. Se for a primeira ocorrência, não sobra nada antes: a própria regra é alterada, sem criar outra. Numa regra mensal ou anual, a regra nova guarda o dia âncora (`anchorDay`) da original: dividir uma regra do dia 31 em 28/02 continua gerando 31/03, 30/04, e os lançamentos ligados a essas datas continuam batendo com as ocorrências.
- **Todas**: altera tipo, valor e descrição da regra e de todos os lançamentos ligados, os confirmados também, sem mexer nas datas. Antes disso o aviso mostra quantos confirmados mudam e quanto o saldo muda (`allEditImpact`, função pura). O aviso vem do servidor: o formulário volta com a contagem e o impacto que a pessoa viu, e se a edição mudou os números o aviso aparece de novo. Um confirmado já igual ao novo valor não conta.
- A data do formulário só vale para "só esta"; nos outros escopos a data de cada ocorrência vem da regra.
- Excluir "só esta" cria a exceção; só um lançamento previsto pode ser trocado por ela.

O botão de desfazer confirmação devolve o lançamento ao status previsto com sua data e seu valor atuais. A tela de recorrências permite restaurar a exceção de uma ocorrência e alterar a frequência ou a data final. Lançamentos confirmados que deixarem de corresponder a uma ocorrência continuam como lançamentos independentes.
