# Roteiro de fala: slides 5 a 10 (Desenvolvimento → Investimento)

**Apresentação:** `Apresentacao_Inspecao_Visual_Automatizada_ajustada.pdf` (13 slides).
**Tempo sugerido:** cerca de 1 min por slide, total de 6 a 7 minutos para este trecho.
**Quem fala:** pode ser dividido entre os integrantes. As sugestões estão marcadas como (quem).

---

## Slide 5: Desenvolvimento (cerca de 1 min)

**Na tela:** aplicativo em React Native, backend em Spring Boot na Raspberry Pi, módulo de visão em FastAPI, modelo de IA em TensorFlow, com os logos.

**Fala:**
"Para o desenvolvimento, dividimos o sistema em quatro partes. O aplicativo em React Native é a interface do operador. O backend em Spring Boot roda na Raspberry Pi e cuida das regras: coleta, decisão, histórico e comunicação com a ESP8266. O módulo de visão em FastAPI recebe a imagem e executa o modelo. O modelo foi treinado por nós, com TensorFlow, a partir de transfer learning sobre a MobileNetV2, uma rede leve, escolhida porque roda em CPU na Pi. Separamos as partes para que cada uma possa ser trocada sem afetar as outras."

**Transição:** "Vamos ao protótipo que montamos."

**Pontos de atenção:**
- Slide 5 diz "TensorFlow" e a inferência roda em TFLite. Se perguntarem, explique: treinamos em TensorFlow e exportamos para TFLite, que é o runtime de borda. Os logos não mostram TFLite; vale mencionar.
- Cuidado com "modelo desenvolvido pelos autores": o modelo foi treinado pelo grupo, mas a arquitetura base é uma rede pré-treinada (MobileNetV2). Diga isso com clareza.

---

## Slide 6: Protótipo (cerca de 1 min)

**Na tela:** três bullets (webcam captura e IA classifica; ESP8266 aciona o atuador pneumático; protótipo simula uma linha) e fotos da mesa, da ESP8266 e da Raspberry Pi.

**Fala:**
"O fluxo do protótipo é este. A webcam captura a peça que passa pela região de inspeção. A IA classifica como aprovada ou reprovada. Se for reprovada, o backend envia um comando à ESP8266, que aciona o atuador pneumático e desvia a peça da linha. O protótipo é uma mesa seletora, uma simulação de esteira. A intenção é que a mesma lógica sirva em uma esteira industrial."

**Transição:** "Esse é o diagrama de blocos, com as conexões entre as partes."

**Pontos de atenção:**
- "Simula uma linha" é honesto e deve ser mantido. Não diga que o protótipo está pronto para fábrica.
- Quando falar "desvia a peça", não diga "separa" sem explicar: a mesa é a separação física, e a ESP só comanda a saída.

---

## Slide 7: Diagrama de blocos (cerca de 1 min)

**Na tela:** fluxo Webcam → Módulo de visão (FastAPI + TensorFlow) → Backend (Spring Boot, dentro da Raspberry Pi, rede local) → ESP8266 → Válvula e atuador pneumático → Mesa seletora. O aplicativo React Native se conecta ao backend. Legenda: vermelho = hardware, preto = software.

**Fala:**
"Este diagrama mostra o caminho da peça. A webcam é o único sensor. A imagem vai ao módulo de visão, que devolve a classificação ao backend. O backend, que roda na Raspberry Pi, decide e manda o comando para a ESP8266. A ESP8266 comanda a válvula e o atuador, que atuam sobre a mesa seletora. O aplicativo conversa com o backend pela rede local, e não com a ESP diretamente."

**Transição:** "Agora, o mesmo sistema visto de cima, com a foto da bancada."

**Pontos de atenção:**
- **Inconsistência com o slide 8.** Aqui o backend está "dentro da Raspberry Pi". No slide 8, aparece um bloco "Servidor: API e banco de dados", separado da Pi. Antes da apresentação, defina onde roda cada coisa (Pi, PC ou servidor) e use o mesmo termo nos dois slides.
- O bloco do módulo de visão aparece como um componente separado. Na prática, o FastAPI também roda na Pi, em ambiente Python ou em contêiner. Diga isso se perguntarem.
- Não há sensor de presença. Quem aciona a captura é o verde da tampinha, na região demarcada. Se perguntarem, explique.

---

## Slide 8: Foto e diagrama de blocos da bancada (cerca de 1 min)

**Na tela:** foto da mesa seletora com o notebook e a fonte, e o diagrama com Servidor (API e banco), App React Native (operador), Raspberry Pi 4 (backend Spring Boot), Webcam USB, ESP8266 e mesa seletora. Rótulos das conexões: HTTP/API, rede, USB, USB serial, sinal de controle.

**Fala:**
"Esta é a bancada real. Do lado direito está o diagrama de conexões. A webcam é ligada por USB à Raspberry Pi 4, que roda o backend. A Pi se comunica com o servidor pela rede, e o aplicativo do operador conversa com o servidor por HTTP. A Pi também se liga à ESP8266 por USB serial, e a ESP8266 manda o sinal de controle para a mesa seletora."

**Transição:** "Na próxima tela, a demonstração do funcionamento."

**Pontos de atenção:**
- **Conflito de arquitetura.** O diagrama tem um "Servidor" com API e banco, e o slide 7 diz que o backend está na Pi. A banca pode perguntar quem roda o banco e onde. Pelo repositório, o backend roda na Pi e o PostgreSQL está na rede local, mas não temos certeza de que o "Servidor" do slide é outra máquina. Corrija o diagrama ou o texto antes.
- **Setas.** A seta entre App e Servidor diz "HTTP/API". A seta entre Pi e Servidor diz "rede". Explique que são HTTP sobre a rede local.
- **Legenda da foto.** A foto não tem legenda. Diga o que está na imagem: a mesa, o notebook com o backend, a fonte da bancada.

---

## Slide 9: Demonstração (cerca de 1 a 2 min)

**Na tela:** imagem de um vídeo da mesa com tampinhas verdes sobre a esteira e o atuador em ação.

**Fala:**
"Agora a demonstração. As tampinhas verdes entram pela esteira. Cada uma passa pela câmera, o sistema classifica, e a peça reprovada é desviada pelo atuador pneumático. [Se for ao vivo: mostrar a classificação aparecendo no aplicativo e a peça sendo desviada.] A demonstração que vemos é um momento do ciclo. Os números e o comportamento completo estão no artigo."

**Ação:**
- Decida antes se a demonstração é **ao vivo** ou **em vídeo**. Se for ao vivo, teste a bancada 30 minutos antes, com o backend, a IA e a ESP ligados. Se for vídeo, diga que é um registro da bancada.
- Tenha um plano B: se o sistema não responder, mostre o vídeo e siga em frente.

**Pontos de atenção:**
- O slide mostra uma imagem de vídeo, não a interface do aplicativo. Se houver tempo, mostre a tela de inspeção do app.
- Não diga "o sistema acerta todas as peças". Os números do artigo mostram 7 falsos negativos em 45 peças não conformes.

---

## Slide 10: Investimento (cerca de 1 min)

**Na tela:** tabela de componentes (Raspberry Pi R$ 450 a 650; Webcam R$ 70 a 150; ESP8266 R$ 25 a 45; Válvula pneumática R$ 179,90; Atuador pneumático R$ 320 a 550; Total R$ 1.045 a 1.575).

**Fala:**
"Para o investimento, listamos os componentes do protótipo com a faixa de preço de cada um. O total fica entre R$ 1.045 e R$ 1.575. Para comparação, as soluções comerciais citadas no artigo partem de R$ 40.000 em licença, com hardware adicional, e os valores são de 2022. O custo é a principal razão para esta proposta."

**Pontos de atenção (importante):**
- **O total do slide não bate com as planilhas de orçamento do grupo.** O slide diz R$ 1.045 a 1.575. Nas planilhas: O1 (Pi, ESP8266 e webcam, sem válvula e sem atuador) fica entre R$ 715 e R$ 1.155. O2 (esteira e pneumático) fica entre R$ 3.110 e R$ 3.935, e inclui compressor de R$ 1.469,90, que não aparece no slide. Escolha um número e use o mesmo em todo o trabalho. Se a banca comparar, a diferença precisa ser explicada.
- **O slide mistura escopos.** O total inclui válvula e atuador, mas não inclui a esteira nem o compressor. Diga o que está incluído e o que não está. Sugestão de fala: "Este total é do protótipo com a mesa. Não inclui a esteira industrial, o compressor nem a engenharia."
- **Os valores de Raspberry Pi e atuador são faixas.** Diga de onde vieram, ou aponte que são estimativas de mercado.
- **Comparação com o comercial.** O R$ 40.000 é de 2022 e de licença, não de solução completa. Diga "a partir de R$ 40.000 em licença, em 2022", e não compare como se fosse o mesmo escopo.

**Transição (para o slide 11, Conclusão):** "Com isso, o protótipo automatiza a classificação e a separação, com custo baixo e processamento local. A validação quantitativa e a medição de desempenho são os próximos passos."

---

## Resumo das correções antes de apresentar

1. **Diagrama (slides 7 e 8):** definir onde roda o backend e o banco, e usar o mesmo termo nos dois slides.
2. **Investimento (slide 10):** alinhar o total com as planilhas, ou explicar a diferença de escopo.
3. **TFLite:** mencionar no slide 5 ou na fala, porque a inferência roda em TFLite.
4. **Demonstração (slide 9):** decidir se é ao vivo ou em vídeo, e testar a bancada.
5. **Legenda da foto (slide 8):** descrever o que aparece.
