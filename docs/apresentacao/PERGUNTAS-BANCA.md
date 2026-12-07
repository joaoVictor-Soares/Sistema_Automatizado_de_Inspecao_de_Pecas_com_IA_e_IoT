# Preparação para a banca: perguntas prováveis e respostas do grupo

**Projeto:** Inspeção Visual Automatizada em Tempo Real (webcam, Raspberry Pi 4, ESP8266, FastAPI + TFLite, Spring Boot, React Native).
**Base:** artigo `ARTIGO_PINT.md`, repositório `feat/ajustes-handoff` e os relatórios em `docs/qualidade/`.
**Como ler:** as respostas são dadas pelo grupo, na primeira pessoa do plural. Onde o repositório ainda não sustenta uma afirmação, a resposta diz isso. Não deve ser dito à banca nada que não esteja em um dos documentos acima.

---

## Antes da banca: corrigir o artigo

Estes pontos são contradições entre o artigo e o repositório. A banca vai encontrá-los se ler com atenção.

1. **Seção 4.3 contradiz a 4.2.** A 4.2 traz 0 falsos positivos, precisão e especificidade de 100%, recall de 84,4%. A 4.3 traz 7 falsos positivos, precisão de 84,4%, especificidade de 77,4% e recall de 100%. Os números corretos são os da 4.2: **TP = 38, FN = 7, FP = 0, TN = 24**. Recall = 38/45 = 84,4%; precisão = 100%; especificidade = 100%; acurácia = 62/69 = 89,9%. A 4.3 precisa ser reescrita.
2. **"Armazenada na nuvem" (seção 3).** O repositório não tem nuvem. `docs/README.md` diz que "a parte de nuvem e o aplicativo móvel ainda não foram implementados", o que contradiz o próprio app. O correto: PostgreSQL na rede local, com imagem guardada apenas das peças reprovadas.
3. **Descrição do app.** O artigo diz que o app "acompanha as inspeções, recebe alertas e consulta o histórico". No código, o app faz login, mostra o estado da coleta (`PARADO` ou `MONITORANDO`), inicia e para a coleta, e lista peças recusadas e eventos. Não há notificação push. Descrever exatamente isso.
4. **Link e manual.** A 4.2 traz "[inserir o link do repositório]", e o manual prometido ao final não existe no texto.
5. **Datas.** A aprovação (07/11/2026) é anterior à submissão (30/11/2026). Há "[2010?]" na seção 2.5.
6. **"Válvula" e "cilindro".** O artigo usa os dois termos. A implementação é um cilindro pneumático acionado por um sinal de tempo. Padronizar.
7. **Dados dos 3 ciclos.** A 4.1 descreve 69 peças em 3 ciclos. A tabela por ciclo precisa estar anexada.

---

## Grupo 1: resultados e validade

**1. Por que o sistema tem 7 falsos negativos e nenhum falso positivo? Isso é aceitável em controle de qualidade?**
Escolhemos um limiar que reprova com facilidade, porque o custo de uma peça defeituosa chegar ao cliente é maior que o de descartar uma boa. Mas os 7 falsos negativos são 15,6% das peças não conformes, e isso não é aceitável em produção sem medidas adicionais. Por isso propomos verificação por amostragem das peças aprovadas, e a calibração do limiar, que ainda não fizemos (ver pergunta 9).

**2. 69 peças em 3 ciclos bastam para afirmar 89,9% de acurácia?**
Não. Com 45 peças não conformes, o intervalo de confiança do recall (Wilson, 95%) vai de cerca de 71% a 92%. Apresentamos o resultado como prova de conceito. Estamos ampliando a amostra e registrando cada teste por condição de iluminação e por tipo de defeito.

**3. Como o sistema se compara com um inspetor humano?**
Não comparamos. Não sabemos se o sistema é melhor ou pior que um inspetor, e o artigo diz isso. A comparação é o principal trabalho futuro.

**4. Os dados de treino são representativos?**
São 471 imagens (262 aprovadas e 209 reprovadas). A validação tem 94 imagens, com acurácia de 88,3% e recall de reprovadas de 81,6% (31 de 38). É pouco para uma linha real. Também não temos um conjunto de teste independente, e ainda não verificamos se imagens de uma mesma peça estão no treino e na validação. Se estiverem, o número está inflado. Essa verificação é prioridade antes da banca.

**5. As imagens de teste foram capturadas nas mesmas condições das de treino?**
Não temos registro de como as imagens de treino foram capturadas, nem da iluminação e da posição da câmera. Essa diferença é uma hipótese para os falsos negativos, mas não a testamos. Vamos descrever essas condições na apresentação.

**6. Quanto tempo leva a inspeção, e a Pi aguenta a esteira?**
Na Pi 4, uma classificação leva em média 114 ms, com p95 de 142 ms e nenhum erro em 1.200 requisições. Com uma peça por vez, a vazão é de cerca de 9 por segundo, e satura em cerca de 16 por segundo. A velocidade da esteira depende do intervalo entre peças, que ainda não definimos. Sem esse valor, não podemos afirmar que há folga.

---

## Grupo 2: arquitetura

**7. Por que dividir em FastAPI, Spring Boot e ESP8266? Não bastaria um módulo?**
Cada peça tem uma responsabilidade. O FastAPI roda o modelo de visão, o Spring cuida das regras, da coleta, do histórico e da segurança, e a ESP8266 controla as saídas da mesa. Podemos trocar o modelo ou o controlador sem mexer no resto. O custo é mais serviços para subir e manter, e isso aceitamos conscientemente.

**8. Por que a ESP8266 se comunica por porta serial, e não por Wi-Fi com MQTT ou HTTP?**
A ESP fica ao lado da Pi, e a serial é determinística: não depende de rede, não perde mensagens por Wi-Fi e não precisa de broker. O protocolo é `NOK:<ms>\n`, em que o backend envia o tempo de acionamento. Também não há entrada de dados vinda da ESP: ela só recebe comandos. O firmware responde com estado das saídas na inicialização. Ressalva: um comentário no código diz que o acionamento é de 5 s fixos no firmware, enquanto o protocolo aceita o tempo enviado pelo backend. Vamos confirmar na bancada qual vale antes da apresentação.

**9. Como o sistema decide se a peça é aprovada?**
A saída do modelo é uma classificação entre aprovada e reprovada, pelo maior valor. **Não temos limiar de confiança.** Uma peça com 51% de probabilidade é decidida igual a uma com 99%. Reconhecemos isso, e foi o que o teste de segurança (SEC-15) apontou. O caminho é calibrar um limiar no conjunto de validação e mandar a incerteza para revisão manual.

**10. O que acontece se a câmera, a IA ou a ESP falharem?**
A configuração `inspecao.falha-reprova` vem ativa: se a captura ou a classificação falhar, a peça é desviada. Preferimos retrabalho a deixar peça defeituosa passar. Uma falha da ESP é tratada no backend, mas essa parte ainda depende dos casos F-01 a F-07 da bancada, que não rodamos.

**11. Por que a demarcação usa a cor verde e não um sensor de presença?**
A tampinha é verde, e a cor é o sinal mais barato de presença que temos na imagem. O backend procura o verde na região demarcada (máscara HSV), e usa a detecção de círculo como alternativa. Assim a captura acontece quando a peça entra no quadro, e não em intervalo fixo. A limitação é que outra peça verde na região dispara a captura. Por isso a demarcação é configurável.

**12. Por que capturar só uma imagem por peça, e não um vídeo?**
Porque a decisão é por peça. Um vídeo multiplicaria o processamento na Pi sem ganho para a decisão. A câmera tem descarte inicial de quadros (`framesDescartados`) para que a imagem não saia tremida ao ligar.

**13. Por que o modelo é MobileNetV2 com transfer learning?**
A MobileNetV2 é leve e roda em CPU, o que a Pi 4 exige. O transfer learning aproveita pesos treinados no ImageNet e exige menos imagens do que treinar do zero. Ponto a esclarecer: o script de treino congela a base, mas o `metricas_treino.json` registra 30 camadas de ajuste fino. Vamos confirmar a sequência exata antes da banca.

**14. Por que TFLite na inferência, se o treino foi em TensorFlow?**
O TFLite é o runtime para borda. Reduz o uso de memória e o tempo de inferência em CPU ARM. Sem ele, a Pi não sustentaria o tempo de resposta medido.

**15. Por que o modelo validado é escolhido por caminho de arquivo, e não por versão?**
É uma decisão de simplicidade: a API carrega `MODEL_PATH` e recusa subir sem o arquivo. Reconhecemos a falha: não há verificação de hash. O hash do modelo validado é `236e05f6…`, e a verificação por SHA-256 está no plano de correção.

---

## Grupo 3: interface e operação (novo)

**16. Por que o operador usa o celular, e não uma tela fixa na máquina?**
Três motivos. Primeiro, o operador já tem o celular e não precisamos comprar, instalar e proteger uma tela industrial no painel. Segundo, a mesma tela de login, o mesmo controle de perfis e a mesma API servem ao app e ao backend; uma tela local exigiria um segundo front-end para manter. Terceiro, o operador pode acompanhar a coleta, ver as peças recusadas e iniciar ou parar sem ficar preso ao lugar da máquina.
A limitação é real: o app depende da rede local e da bateria do aparelho. Não colocamos a segurança da máquina no celular. O backend controla a coleta e a decisão, e a falha segura não depende do app. Se o celular cair, o operador perde a visão, mas não o controle. Esse comportamento precisa ser testado na bancada antes da apresentação.

**17. A coleta pode ser iniciada sem querer?**
Não. O backend verifica câmera, ESP e IA antes de iniciar, e o início exige confirmação explícita (`POST /api/inspecao/iniciar?confirmar=true`). Qualquer usuário autenticado pode operar, mas cadastro de usuários, criação de esteiras, início de produção e simulação são só para ADMIN.

**18. Como o app recebe as atualizações da coleta?**
O app atualiza o painel a cada 5 segundos e a tela de inspeção a cada 2 segundos, chamando `GET /api/inspecao/coleta`. O backend também oferece um stream de eventos (SSE) no `EventoController`. Escolhemos a consulta periódica no app porque é mais simples de depurar e não exige manter conexão aberta em rede Wi-Fi instável. O stream fica disponível para evolução futura.

**19. Por que o acionamento manual do cilindro ainda aceita OPERADOR?**
Não deveria, e reconhecemos isso. O endpoint de acionamento manual é protegido só por autenticação, e a decisão de restringir a ADMIN não foi aplicada no código. Está no plano de correção como prioridade alta.

**20. Por que React Native?**
Um código para Android e iOS, e o grupo já tinha experiência com JavaScript. O app usa um único cliente HTTP (`api.js`) e guarda o token no armazenamento seguro do aparelho, com saída automática quando o token expira (8 horas).

**21. Por que não um app web?**
Um app web no celular exigiria mais cuidado com armazenamento de sessão e com acesso a recursos do aparelho. O app nativo guarda o token de forma segura e a interface é mais estável em redes locais. Não descartamos a web no futuro.

---

## Grupo 4: segurança, testes e qualidade

**22. Quais testes foram feitos e o que eles cobrem?**
- Backend Spring: 21 testes existentes aprovados no Windows, em 04/12/2026. Os 24 testes novos ainda não foram executados.
- API de IA: 20 testes aprovados e 1 falha conhecida, marcada como esperada (autenticação).
- App: 41 testes de serviços aprovados, em uma suíte que ainda não está integrada à branch principal.
- Carga: API de IA medida na nuvem e na Pi, sem erros.
Não temos teste de ponta a ponta com câmera, ESP e mesa. Dizemos isso antes que perguntem.

**23. Quais são as vulnerabilidades principais?**
O checklist OWASP Top 10:2025 está em `docs/qualidade/CHECKLIST-OWASP-TOP10-2025.md`. Atendemos: senhas com BCrypt, token assinado, limite de tentativas de login e consultas parametrizadas. Pendentes: a API de IA está publicada em todas as interfaces (SEC-13), há 97 vulnerabilidades em dependências Python, e o acionamento manual não tem restrição de perfil. O plano está em `docs/qualidade/PLANO-CORRECAO-SEGURANCA.md`.

**24. Como garantem que o produto em operação é o modelo validado?**
Hoje não garantimos por verificação. Escolhemos o modelo por caminho de arquivo e não checamos o hash. Está no plano de correção (tarefa 6).

---

## Grupo 5: custo, limitações e futuro

**25. Qual é o custo e como foi calculado?**
O O1 (Pi, ESP8266 e webcam) fica entre R$ 715 e R$ 1.155. O O2 (esteira e pneumático) fica entre R$ 3.110 e R$ 3.935. O O3 (solução industrial, com engenharia) fica entre R$ 131.000 e R$ 265.000, como referência de mercado. Os valores das soluções comerciais citadas no artigo são de 2022 e devem ser apresentados como referência datada.

**26. O sistema foi testado em ambiente real?**
Não. Testamos em bancada, simulando uma linha. A robustez a poeira e a variação de iluminação ainda precisa ser validada em fábrica.

**27. Por que os falsos negativos acontecem?**
Não sabemos com certeza. Não separamos os resultados por iluminação, poeira ou tipo de defeito. As hipóteses são iluminação diferente da de treino, poeira sobre a lente e defeitos sutis pouco representados.

**28. Por que o ciclo não usa nuvem, como o plano original?**
O plano original previa um CLP Siemens S7-1500 com OPC-UA e uma API na nuvem. Trocamos o CLP pela ESP8266 por custo e por operação sem internet. A parte de nuvem não foi implementada.

**29. Quem fez cada parte?**
Usamos a matriz de contribuições. Antes da banca, conferimos o histórico: o `git shortlog` mostra 12 commits atribuídos a "Claude", o assistente de IA que usamos, e 10 ao João Victor. Nenhum dos outros autores do artigo aparece como autor de commit. Vamos explicar isso com clareza: quais partes cada um escreveu, quais foram geradas com apoio de IA e quem revisou. Não apresentamos commit de IA como trabalho de um integrante.

**30. Vocês conseguem explicar o próprio código?**
Cada um de nós explica o módulo que construiu, do início ao fim: captura, refinamento, inferência, decisão, acionamento. Quando a pergunta sair do nosso módulo, dizemos quem conhece melhor.

---

## Checklist antes da apresentação

- [ ] Reescrever a seção 4.3 do artigo com os números da matriz de confusão.
- [ ] Trocar "armazenada na nuvem" e descrever o app como ele é.
- [ ] Preencher o link do repositório e o manual, ou tirar a menção.
- [ ] Verificar vazamento entre treino e validação.
- [ ] Confirmar o tempo de acionamento (5 s fixos ou enviado pelo backend).
- [ ] Confirmar o número de camadas descongeladas no treino.
- [ ] Testar na bancada: o que acontece com a coleta se o celular cair.
- [ ] Preparar a tabela com os 3 ciclos de teste.
- [ ] Conferir a matriz com `git shortlog -sn --no-merges --all`.
- [ ] Ensaiar as respostas de 1 a 6 e de 16 a 19 em voz alta.
