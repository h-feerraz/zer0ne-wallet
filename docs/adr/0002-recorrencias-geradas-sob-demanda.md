# Recorrências geradas sob demanda, com lançamento próprio só quando a pessoa age

Uma recorrência é guardada como uma regra (tipo, valor, descrição, data inicial, intervalo e data final opcional), e as ocorrências são calculadas na hora, para a janela da projeção. Uma ocorrência só vira um lançamento de verdade, ligado à regra pela data da ocorrência, quando a pessoa age sobre ela: confirmar com o check ou editar "só este". Esse lançamento passa a valer no lugar da ocorrência calculada. Excluir "só este" não cria lançamento: grava uma exceção na tabela `recurrence_skip` (regra e data da ocorrência), e a ocorrência calculada com essa data deixa de aparecer. Assim o lançamento continua só com os status previsto e confirmado, e `signedAmount` e `entryStatus` não precisam conhecer um status "cancelado".

Gerar sob demanda evita um processo que crie lançamentos todo dia, que a Vercel não oferece no plano Hobby, e evita milhares de linhas para uma recorrência diária. Guardar tudo como lançamentos tornaria "deste em diante" e "todos" fáceis de aplicar, mas obrigaria a manter as linhas à frente da janela. Com a regra, "todos" altera a regra e os lançamentos já ligados a ela, "deste em diante" encerra a regra e cria outra, e o aviso de "todos" conta os lançamentos ligados que estão confirmados. Uma ocorrência prevista com data passada é atrasada, como qualquer lançamento, e conta no saldo de hoje; o saldo de hoje e a projeção saem do mesmo cálculo.

Excluir a regra inteira apaga a regra e as ocorrências ainda calculadas, mas mantém os lançamentos já confirmados, porque o dinheiro de fato se moveu.

Excluir a regra também apaga as exceções dela e as ocorrências previstas que já tenham lançamento próprio (as de "editar só este"). Por ora só existem lançamentos confirmados ligados, e um lançamento ligado não pode ser excluído sozinho, porque a ocorrência calculada voltaria como atrasada.

Uma recorrência paga no cartão (#13) ganhará na regra um campo opcional de cartão. Nesse caso a ocorrência gera uma compra no cartão, que cai na fatura, e não um lançamento; `OccurrenceEntry` serve só às regras de entrada, saída e economia.

Para não encher o dia de hoje de atrasados, uma regra nova que começaria com mais de 400 ocorrências antes de hoje é recusada.
