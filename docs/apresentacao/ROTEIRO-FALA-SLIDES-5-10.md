# Roteiro de fala: slides 5 a 10 (Desenvolvimento → Investimento)

**Apresentação:** `Apresentacao_Inspecao_Visual_Automatizada_ajustada.pdf`.
**Base:** transcrição da fala gravada pelo grupo (`abc637f9-attachment.txt`), revisada contra o repositório.
**Tempo sugerido:** cerca de 1 min por slide, 6 a 7 minutos no total.

**Como ler:** cada slide tem a fala, já limpa de vícios de linguagem e com a ordem ajustada, e os **Ajustes** que precisam ser feitos antes. Os ajustes são de três tipos: correção de fato (a fala diz algo que o código não faz), inconsistência entre slides, e ponto que a banca vai cobrar.

---

## Slide 5: Desenvolvimento (cerca de 1 min)

**Fala:**
"Para o desenvolvimento, dividimos o sistema em quatro partes. O primeiro é o aplicativo mobile em React Native, usado pelo operador e pelo administrador para ver os dados da máquina e controlar o sistema. O segundo é o backend em Spring Boot, que roda na Raspberry Pi 4. A Pi é o cérebro da aplicação: a regra de negócio roda nela. O terceiro é o módulo de visão em FastAPI. Hoje ele roda no computador que usamos como servidor, e a ideia é que, numa implantação real, rode num servidor dedicado da empresa, onde as informações possam ser centralizadas. O quarto é o modelo de IA, treinado em TensorFlow. A inferência, porém, roda em TFLite. Escolhemos isso porque não sabíamos a qualidade do servidor que a empresa teria, e o TFLite economiza memória e é mais leve."

**Transição:** "Vamos ao protótipo."

**Ajustes:**
- A fala diz que o módulo de visão roda "no nosso servidor, que é o computador". Confirme com o grupo em qual máquina a API roda na demonstração, porque a API foi medida na Raspberry Pi 4 e o texto não deixa claro. Diga com essa precisão: "hoje roda no servidor da bancada, e a implantação alvo é um servidor dedicado".
- O slide 5 diz só "TensorFlow". A fala já menciona TFLite. Mantenha as duas coisas no slide.
- A fala diz que o TFLite foi escolhido pela incerteza sobre o servidor da empresa. Essa é a justificativa a usar, e é boa. Não diga que foi por desempenho sem medição: os números de carga da Pi confirmam que roda, mas não comparamos com TensorFlow completo.

---

## Slide 6: Protótipo (cerca de 1 min)

**Fala:**
"O fluxo do protótipo é este. A webcam captura a peça e a IA a classifica como aprovada ou reprovada. Dentro de um módulo dedicado, a ESP8266 aciona o atuador pneumático, que separa as peças conformes das não conformes. A mesa faz a separação física. A ESP participa do comando da separação, que é a parte lógica. O protótipo simula uma linha de produção e foi pensado para ser implantado em esteiras industriais. Usamos uma mesa seletora, e a intenção é que a mesma lógica sirva numa esteira real, porque ela não depende da esteira em si."

**Transição:** "Agora, como os componentes se comunicam."

**Ajustes:**
- **Correção de fato.** O slide 6 e a fala original dizem que a ESP "controla a esteira". Na implementação, a ESP comanda o atuador pneumático e a saída de rejeição. A esteira é a mesa seletora, que é movida pelo cilindro. Use "a ESP controla o atuador da mesa seletora".
- "Teoricamente, ela participa" soa como insegurança. Diga "a ESP recebe o comando do backend e aciona a saída".
- "Simula uma linha" é honesto e deve ser mantido. Não diga "pronto para fábrica".

---

## Slide 7: Diagrama de blocos (cerca de 1 min)

**Fala:**
"Este diagrama mostra o caminho da peça. A webcam captura a peça e envia a imagem ao módulo de visão. A classificação volta ao backend, que roda na Raspberry Pi. Se a peça for aprovada, nada acontece, e o backend só atualiza os dados no aplicativo. Se for reprovada, o backend envia um sinal pela serial à ESP8266, que aciona a válvula e o atuador pneumático, e a peça é recusada. O aplicativo conversa com o backend pela rede local."

**Transição:** "Agora, a comunicação física e a rede."

**Ajustes:**
- **Correção de fato.** A fala diz que, quando a peça é aprovada, "só atualiza os dados dentro do aplicativo". Os dados são gravados no backend, e o aplicativo os consulta. Diga "o backend registra o resultado, e o aplicativo mostra".
- **Inconsistência entre slides.** O slide 7 mostra o backend dentro da Raspberry Pi. O slide 8 mostra um "Servidor" com API e banco. Antes de apresentar, escolha um dos dois desenhos e use o mesmo nos dois slides.
- O bloco do módulo de visão aparece separado, mas roda no servidor. Deixe isso explícito no slide, para não parecer que a IA roda na Pi.

---

## Slide 8: Foto da bancada e diagrama de conexões (cerca de 1 min)

**Fala:**
"Agora, as conexões físicas. A Raspberry Pi 4 é o centro. A webcam está ligada a ela por USB. A ESP8266 também está ligada à Pi, por USB serial, e a ESP envia o sinal de controle à mesa seletora. A Pi se comunica com o servidor por HTTP, dentro de uma rede privada. Criamos um hotspot no próprio servidor, com IP fixo para o servidor e para a Pi. Assim, se a empresa quiser acrescentar outra esteira ou outro controlador, cada um entra na mesma rede sem depender do IP da rede da empresa. Com um servidor fixo, centralizamos as informações. Numa operação com várias filiais, dá para concentrar os dados em uma unidade, com a mesma regra de negócio e a mesma fonte. Isso exigiria uma etapa de comunicação em nuvem, que ainda não implementamos."

**Transição:** "Agora, o funcionamento."

**Ajustes:**
- **Correção de fato.** A fala diz que o aplicativo "roda dentro do servidor". Não é verdade: o app é instalado no celular do operador e acessa o servidor pela rede. Diga "o aplicativo, no celular do operador, acessa o servidor".
- **Hotspot.** A decisão de hotspot com IP fixo é uma decisão técnica forte e deve estar no slide, com a justificativa. A banca vai perguntar por que não a rede da empresa.
- **Nuvem.** A fala diz que a centralização "exigiria comunicação em nuvem". Está correto e é consistente com o repositório, onde a parte de nuvem ainda não existe. Não diga que o sistema já é centralizado.
- **Legenda da foto.** Descreva o que aparece: a mesa, o notebook e a fonte da bancada.

---

## Slide 9: Demonstração (cerca de 1 a 2 min)

**Fala:**
"Agora, a demonstração do funcionamento. Antes de iniciar, o sistema verifica a câmera, a ESP e a IA. Só depois dessa verificação a captura começa. Passamos as peças pela esteira, e o sistema recusa as reprovadas. Usamos defeitos bem grotescos para treinar a IA com os tipos de erro mais diferentes possíveis. Numa linha de produção, os erros provavelmente seriam mínimos ou menos óbvios, e isso exigiria mais tempo de treino. Aqui, o processo está funcionando, simulando uma esteira real, e os dados aparecem atualizados na tela do aplicativo."

**Ação:**
- Decida se a demonstração é ao vivo ou em vídeo. Se for ao vivo, teste a bancada 30 minutos antes. Tenha um plano B com o vídeo.

**Ajustes:**
- **Ponto que a banca vai cobrar.** A fala admite que o treino usou defeitos "bem grotescos", e isso ajuda a explicar os falsos negativos: o modelo pode não ter visto defeitos sutis. Essa frase precisa estar na apresentação como limitação conhecida, com a ação de treinar com defeitos mais sutis.
- A verificação na partida é confirmada pelo repositório: câmera, ESP e IA são checadas antes da coleta. Mantenha essa frase.
- Não diga "o sistema acerta todas as peças". O artigo mostra 7 falsos negativos em 45 peças não conformes.

---

## Slide 10: Investimento (cerca de 1 min)

**Fala:**
"Ainda nesta etapa, o pedido principal da empresa é um investimento de baixo custo. Usamos como base três itens: a Raspberry Pi, que roda o backend, a webcam e a ESP8266. A Raspberry Pi custa entre R$ 450 e R$ 550. A webcam nós pegamos emprestada, e uma webcam com qualidade adequada custa cerca de R$ 150. A ESP8266 entra com um valor pequeno, e o kit precisa de componentes adicionais. A válvula e o atuador dependem do que a empresa já tem. O compressor não dimensionamos, porque as empresas normalmente já possuem. No total, a implementação fica entre R$ 1.000 e R$ 1.500, sem contar engenharia, mão de obra e horas de trabalho. Para uma solução industrial, com CLP e câmera, passando por uma empresa de automação, pesquisamos e o valor fica acima de R$ 200.000, sem contar a manutenção, que costuma ser de 10 a 15% do valor por ano. Dependendo do tamanho da empresa, o projeto compensa muito."

**Ajustes (importante, antes de apresentar):**
- **Três números diferentes para o mesmo item.** O slide diz R$ 1.045 a 1.575. A fala diz R$ 1.000 a 1.500. As planilhas do grupo dão R$ 715 a 1.155 para o O1 (sem válvula nem atuador) e R$ 3.110 a 3.935 para o O2 (esteira e pneumático, com compressor de R$ 1.469,90). **Use um número só, o da planilha, e declare o escopo.** Se a banca comparar slide com fala, o grupo parece desorganizado.
- **Faixas da fala e do slide não batem.** A Pi é R$ 450 a 650 no slide e R$ 450 a 550 na fala. A webcam é R$ 70 a 150 no slide e "R$ 150" na fala.
- **Compressor.** A fala diz que o compressor não foi dimensionado, mas a planilha O2 tem o compressor a R$ 1.469,90. Se a planilha for usada, explique que ela inclui o compressor e o slide não.
- **Valores sem fonte.** "Mais de R$ 200.000" para a solução industrial e "manutenção de 10 a 15% ao ano" não têm fonte no artigo nem no repositório. Ou cite a fonte, ou diga "estimativa do grupo, com base em consulta a empresa de automação", e só se for verdade. Se não houver base, retire.
- **Comparação com a planilha O3.** A planilha O3 (solução industrial completa) dá R$ 131.000 a R$ 265.000. A fala diz "acima de R$ 200.000". Os dois números não batem. Use a planilha e cite a fonte.
- O artigo cita licenças comerciais "a partir de R$ 40.000" em 2022. Não use "acima de R$ 200.000" sem explicar a diferença. Escolha uma comparação e mantenha.

**Transição (para o slide 11):** "Com isso, o protótipo automatiza a classificação e a separação, com custo baixo e processamento local. A validação quantitativa e a medição de desempenho são os próximos passos."

---

## Resumo: o que mudar antes de apresentar

1. **Fala do app:** o aplicativo roda no celular do operador, não no servidor (slide 8).
2. **Fala da ESP:** a ESP comanda o atuador da mesa, não a esteira (slide 6).
3. **Desenho do backend e do banco:** um único desenho, usado nos slides 7 e 8.
4. **Investimento:** um total só, com escopo declarado, e as faixas iguais entre fala e slide (slide 10).
5. **Valores sem fonte:** citar ou retirar a estimativa de R$ 200.000 e a manutenção de 10 a 15%.
6. **Hotspot e IP fixo:** incluir no slide 8 a justificativa.
7. **Defeitos grotescos no treino:** assumir como limitação, com o plano de treinar com defeitos sutis.
8. **Foto do celular:** confirmar no código do app que a função de tirar foto da peça existe antes de falar dela. Esta revisão não verificou essa função.
