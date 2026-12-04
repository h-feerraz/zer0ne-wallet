# Recorrências geradas sob demanda, com lançamento próprio só quando a pessoa age

Uma recorrência é guardada como uma regra (tipo, valor, descrição, data inicial, intervalo e data final opcional), e as ocorrências são calculadas na hora, para a janela da projeção. Uma ocorrência só vira um lançamento de verdade, ligado à regra pela data da ocorrência, quando a pessoa age sobre ela: confirmar com o check, editar "só este" ou excluir "só este". Esse lançamento passa a valer no lugar da ocorrência calculada.

Gerar sob demanda evita um processo que crie lançamentos todo dia, que a Vercel não oferece no plano Hobby, e evita milhares de linhas para uma recorrência diária. Guardar tudo como lançamentos tornaria "deste em diante" e "todos" fáceis de aplicar, mas obrigaria a manter as linhas à frente da janela. Com a regra, "todos" altera a regra e os lançamentos já ligados a ela, "deste em diante" encerra a regra e cria outra, e o aviso de "todos" conta os lançamentos ligados que estão confirmados. Uma ocorrência prevista com data passada é atrasada, como qualquer lançamento, e conta no saldo de hoje; o saldo de hoje e a projeção saem do mesmo cálculo.

Excluir a regra inteira apaga a regra e as ocorrências ainda calculadas, mas mantém os lançamentos já confirmados, porque o dinheiro de fato se moveu.
