# Preparação para a banca: perguntas prováveis e respostas

**Projeto:** Inspeção Visual Automatizada em Tempo Real (webcam, Raspberry Pi 4, ESP8266, FastAPI + TFLite, Spring Boot, React Native).
**Base:** artigo `ARTIGO_PINT.md`, repositório `feat/ajustes-handoff` (commit `3a362d8`) e os relatórios em `docs/qualidade/`.
**Ordem:** da pergunta mais provável à menos provável.

---

## Antes da banca: corrigir o artigo

Estes pontos são contradições entre o artigo e o próprio repositório. Um membro da banca que leia com atenção vai encontrá-los.

1. **Seção 4.3 contradiz a 4.2.** A 4.2 afirma 0 falsos positivos, precisão e especificidade de 100% e recall de 84,4%. A 4.3 afirma 7 falsos positivos, precisão de 84,4%, especificidade de 77,4% e recall de 100%. Os números da 4.2 são os que batem com a matriz de confusão: **TP = 38, FN = 7, FP = 0, TN = 24.** Recall = 38/45 = 84,4%; precisão = 38/38 = 100%; especificidade = 24/24 = 100%; acurácia = 62/69 = 89,9%. **Corrigir a 4.3 inteira.**
2. **"Armazenada na nuvem" (seção 3).** O repositório não tem nuvem. Em `docs/README.md`, o próprio projeto diz que "a parte de nuvem e o aplicativo móvel ainda não foram implementados". O que existe é PostgreSQL local e a tabela `pecas_recusadas`, que guarda só as imagens das peças reprovadas. Trocar por "armazenada localmente no PostgreSQL da rede" e registrar que somente as reprovadas são guardadas.
3. **Aplicativo.** A seção 3 e a conclusão dizem que o app "acompanha as inspeções, recebe alertas e consulta o histórico". O código do app existe em `app-react-native/`, mas a documentação do repositório diz que o app ainda não está implementado. Confirmar o que o app faz de fato e descrever apenas isso.
4. **Link do manual.** A seção 4.2 traz "[inserir o link do repositório]", e o manual "apresentado ao final do artigo" não existe no texto. Ou inserir o manual, ou tirar a menção.
5. **Datas.** "Data de aprovação 07/11/2026" é anterior à "data de submissão 30/11/2026", e o texto ainda tem "[2010?]" na seção 2.5. Revisar.
6. **Termo "válvula" e "cilindro".** O artigo usa "válvula" (seção 3) e "pistão/cilindro" (seção 3, mesa seletora). A implementação é um cilindro pneumático acionado por um sinal de tempo. Padronizar.
7. **Dados dos 3 ciclos.** A seção 4.1 descreve 69 peças em 3 ciclos. Essas peças e os resultados por ciclo precisam estar em uma tabela anexada ao repositório, para que a banca possa conferir.

---

## Grupo 1: resultados e validade (mais prováveis)

**1. Por que o sistema tem 7 falsos negativos e nenhum falso positivo? Isso é aceitável para controle de qualidade?**
Pelo critério adotado, sim: o sistema reprova com mais facilidade do que aprova, e o custo de deixar uma peça defeituosa passar (chegar ao cliente) é maior do que o de descartar uma boa. Os 7 FN são o ponto de atenção: 15,6% das peças não conformes passaram. A resposta honesta é que isso não é aceitável em produção sem medidas adicionais, como verificação por amostragem das aprovadas, e que o limiar de decisão ainda não foi calibrado (ver pergunta 9).

**2. 69 peças em 3 ciclos é uma amostra suficiente para afirmar 89,9% de acurácia?**
Não, e o artigo já diz isso na seção 5. Com 45 peças não conformes, o intervalo de confiança do recall é largo: aproximadamente de 71% a 92% (intervalo de Wilson, 95%). Os números devem ser lidos como indicativos e como prova de conceito. Próximo passo: ampliar o conjunto de testes e conduzir os ciclos com resultados por condição de iluminação e por tipo de defeito.

**3. Como o sistema se compara com a inspeção manual?**
Não se comparou. O artigo reconhece isso. Não é possível afirmar que o sistema é melhor que um inspetor humano. A pergunta tem que ser respondida com "não sabemos ainda, e esse é o principal trabalho futuro".

**4. Os dados de treinamento são suficientes e representativos?**
O conjunto tem 471 imagens (262 aprovadas e 209 reprovadas), com validação de 94 imagens, acurácia de 88,3% e recall de reprovadas de 81,6% (31 de 38). É pouco para uma linha real. Além disso, não há um conjunto de teste independente separado, e não foi verificado se imagens de uma mesma peça aparecem no treino e na validação. Essa última verificação deve ser feita antes da banca; se houver vazamento, o número de 88,3% está inflado.

**5. As imagens de teste da mesa foram capturadas nas mesmas condições das de treino?**
Provavelmente não, e não está documentado. Não há registro no repositório de como as imagens de treino foram capturadas nem de qual iluminação e posição da câmera foram usadas. Antes da banca, descrever essas condições. A diferença de condição é uma das causas prováveis dos falsos negativos, mas não foi testada.

**6. Qual o tempo de inspeção por peça, e a Pi aguenta a esteira?**
Na Pi 4, uma classificação leva cerca de 114 ms em média, com p95 de 142 ms e nenhum erro em 1.200 requisições. A vazão é de cerca de 9 peças por segundo com uma por vez, e satura em cerca de 16 req/s. A velocidade da esteira depende do intervalo entre peças, que ainda não foi definido. Sem esse valor, não há como afirmar que a folga é suficiente.

---

## Grupo 2: arquitetura e decisões técnicas

**7. Por que dividir o sistema em FastAPI, Spring Boot e ESP8266? Não seria mais simples em um só módulo?**
Cada componente tem uma função clara: o FastAPI roda o modelo, o Spring cuida de regras de negócio e persistência, e a ESP8266 controla as saídas da mesa. Essa separação permite trocar o modelo ou o controlador sem mexer no resto. O custo é maior complexidade operacional, e isso deve ser admitido.

**8. Por que a ESP8266 se comunica por porta serial e não por rede (MQTT, HTTP)?**
Na bancada, a Pi e a ESP estão fisicamente próximas, e a serial é determinística e não depende de Wi-Fi. O protocolo é simples: `NOK:<ms>\n`, em que o tempo de acionamento é enviado pelo backend. Confirmar no código de `EspSerialGateway` e no firmware: há um comentário dizendo que o acionamento é fixo de 5 s no firmware, e isso pode estar desatualizado. Verificar antes da banca.

**9. Como o sistema decide se uma peça é aprovada?**
A saída do modelo é uma classificação entre aprovada e reprovada, pelo maior valor (argmax). **Não há limiar de confiança.** Uma peça com probabilidade de 51% vira aprovada ou reprovada da mesma forma que uma com 99%. Isso foi identificado no teste de segurança (SEC-15). O caminho é calibrar um limiar no conjunto de validação e encaminhar a incerteza para revisão manual.

**10. O que acontece se a câmera, a IA ou a ESP falharem?**
A decisão é de falha segura: a configuração `inspecao.falha-reprova` está ativa por padrão, então uma falha de captura ou de classificação resulta em peça desviada. Isso custa retrabalho, mas não deixa peça defeituosa passar. A falha da ESP (sem resposta) está tratada no backend, mas precisa ser verificada na bancada (casos F-01 a F-07 do roteiro, ainda não executados).

**11. Por que React Native e não um app nativo ou uma interface web?**
React Native permite um código para Android e iOS, e o time já tinha experiência com JavaScript. O app consome a API do backend com um cliente HTTP único (`api.js`) e guarda o token no armazenamento seguro do aparelho. A alternativa web seria mais simples, mas o artigo pede um app para o operador, e isso foi atendido.

**12. Por que o modelo é MobileNetV2 com transfer learning?**
MobileNetV2 é leve e roda em CPU, o que é necessário para uma Pi 4 sem GPU. O transfer learning aproveita pesos pré-treinados no ImageNet e exige menos imagens do que treinar do zero. Confirmar no script de treino quantas camadas foram descongeladas: o `metricas_treino.json` registra 30 camadas de ajuste fino, enquanto o código de construção do modelo diz que a base está congelada. Esclarecer essa diferença antes da banca.

**13. Por que TFLite na inferência, se o treino foi em TensorFlow?**
O TFLite é o runtime pensado para dispositivos de borda. Ele reduz o consumo de memória e o tempo de inferência em CPU ARM, e foi a condição para rodar na Pi.

**14. Onde ficam as imagens e quem tem acesso?**
As imagens das peças reprovadas ficam no PostgreSQL da rede local. As aprovadas não são guardadas. A API de IA não tem autenticação e está publicada em todas as interfaces (SEC-13). Essa é uma limitação conhecida, e a correção está no plano de segurança.

---

## Grupo 3: segurança, qualidade e testes

**15. Quais testes foram feitos e o que eles cobrem?**
- Backend Spring: 21 testes existentes aprovados no Windows (04/12/2026). Os 24 testes novos ainda não foram executados.
- API de IA: 20 testes aprovados e 1 falha conhecida marcada como esperada (autenticação).
- App: 41 testes de serviços aprovados em uma suíte separada, ainda não integrada à branch principal.
- Carga: API de IA medida na nuvem e na Pi, sem erros.
Não há teste de ponta a ponta com câmera, ESP e mesa. Isso deve ser dito.

**16. Quais são as principais vulnerabilidades e o que já foi feito?**
Checklist OWASP Top 10:2025 preenchido em `docs/qualidade/CHECKLIST-OWASP-TOP10-2025.md`. Pontos já atendidos: senhas com BCrypt, token assinado, limite de tentativas de login e consultas parametrizadas. Pontos pendentes: API de IA exposta na rede, 97 vulnerabilidades em dependências Python, acionamento manual sem restrição de perfil. O plano de correção está em `docs/qualidade/PLANO-CORRECAO-SEGURANCA.md`.

**17. Como vocês garantem que o modelo que roda na Pi é o mesmo que foi validado?**
Hoje, o modelo é escolhido pelo caminho do arquivo, e não há verificação de hash na inicialização. O hash do modelo validado é `236e05f6…`. A verificação por SHA-256 está prevista no plano de correção (tarefa 6). A resposta honesta é que essa garantia ainda não existe no código.

---

## Grupo 4: custo, limitações e trabalhos futuros

**18. Qual é o custo do protótipo e como foi calculado?**
O orçamento O1 (Pi, ESP8266 e webcam) fica entre R$ 715 e R$ 1.155. O O2 (esteira e pneumático) fica entre R$ 3.110 e R$ 3.935. O O3 (solução industrial completa, com engenharia) fica entre R$ 131.000 e R$ 265.000, como referência de mercado. Os valores dos comerciais citados no artigo vêm de representantes em 2022 e devem ser apresentados como referência datada.

**19. O sistema foi testado em ambiente real?**
Não. Foi testado em bancada, simulando uma linha. O próprio artigo diz que a robustez a poeira e variação de iluminação precisa ser validada em fábrica.

**20. Por que os falsos negativos acontecem? Vocês sabem a causa?**
Não sabemos. Os registros foram consolidados por ciclo, sem separar por iluminação, poeira ou tipo de defeito. Hipóteses: iluminação diferente da de treino, poeira sobre a lente e defeitos sutis pouco representados. Para responder, seria preciso registrar cada teste por condição.

**21. Qual é a próxima versão do sistema?**
Calibrar o limiar de decisão, ampliar o conjunto de treino com defeitos sutis, separar os resultados por condição ambiental, implementar verificação por amostragem das aprovadas, fechar as vulnerabilidades do checklist e testar em esteira real.

---

## Grupo 5: autoria e equipe

**22. Quem fez cada parte do projeto?**
Use a matriz de contribuições. Antes de apresentar, **conferir o histórico do Git**: o `git shortlog` mostra 12 commits atribuídos a "Claude" (o assistente de IA usado no desenvolvimento) e 10 ao João Victor. Os quatro autores do artigo não aparecem como autores de commits. Se a banca consultar o histórico, essa diferença vai gerar perguntas. A resposta precisa ser: quais partes foram escritas por cada integrante, quais foram geradas com apoio de IA e revisadas por quem, e quem fez a revisão. Não apresentar commits de IA como trabalho de um integrante.

**23. Vocês conseguem explicar o código que disseram ter escrito?**
Cada integrante precisa saber explicar o módulo que construiu. Preparar: o fluxo da imagem (captura, refinamento, inferência, decisão, acionamento) e o que cada componente faz em uma frase.

**24. Por que o ciclo de decisão não usa a nuvem, como o plano original?**
O plano original previa um CLP Siemens S7-1500 com OPC-UA e uma API na nuvem. A implementação usa a ESP8266 e a rede local. O motivo foi custo e a exigência de funcionamento sem internet. A parte de nuvem não foi implementada.

---

## Checklist antes da apresentação

- [ ] Corrigir a seção 4.3 do artigo com os números da matriz de confusão.
- [ ] Trocar "armazenada na nuvem" e revisar a descrição do app.
- [ ] Preencher o link do repositório e o manual, ou retirar a menção.
- [ ] Verificar vazamento entre treino e validação.
- [ ] Confirmar o tempo de acionamento do cilindro (5 s ou configurável).
- [ ] Confirmar o número de camadas descongeladas no treino.
- [ ] Preparar a tabela com os 3 ciclos de teste.
- [ ] Conferir a matriz de contribuições com `git shortlog -sn --no-merges --all`.
- [ ] Ensaiar as respostas dos grupos 1 e 2 em voz alta.
