# Relatório de diretrizes do projeto

**Projeto:** Sistema Automatizado de Inspeção de Peças com IA e IoT
**Data:** 08/12/2026
**Base:** repositório inteiro, após `git fetch --all`. `origin/main` em `2bd6cd8` (04/12/2026) e `feat/ajustes-handoff` em `319764b` (merge de `origin/main`, sem diferença de conteúdo). A branch `feat/coleta-automatica-demarcacao` existe só localmente e não foi alterada (ver seção 2, item 7).
**Natureza:** consolidação das regras e decisões que já estão registradas no repositório. Nenhuma diretriz nova foi criada aqui. Onde o repositório não define uma regra, o item aparece na seção 9 como lacuna.

---

## 1. Objetivo e escopo

Este documento reúne, em um lugar só, as diretrizes que orientam o trabalho no projeto: como o código é organizado, como o sistema é operado, como as decisões são registradas, como os testes e as medições são feitos e como a documentação é escrita. Serve para quem entra no projeto depois, para a banca e para o próprio grupo na hora de decidir algo.

Fontes consultadas:

| Documento | O que traz |
|---|---|
| `README.md` | Visão geral, componentes, segurança, estrutura, como rodar, status |
| `COMO-RODAR-O-SISTEMA.md` | Passo a passo de operação, decisões **E2** e **E9**, calibração, problemas comuns |
| `CONTRATO-APP-MOBILE.md` | Convenções da API (autenticação, perfis, formato de dados, erros) |
| `app-react-native/AGENTS.md` | Regras de trabalho no app Expo |
| `docs/qualidade/PLANO-CORRECAO-SEGURANCA.md` | Ordem de prioridade e critérios de aceite das correções de segurança |
| `docs/qualidade/RELATORIO-CARGA-PI4.md` | Método e critérios de aceite da carga |
| `docs/apresentacao/ROTEIRO-FALA-SLIDES-5-10.md` | Regras de consistência entre fala, slides e planilhas |

---

## 2. Organização do repositório

1. **Uma pasta por parte do sistema.** O backend fica em `backend-spring-completo/backend-spring/demo/`, a API de IA e o treino em `ia-docker/`, o firmware em `mesa-de-lorenzo/mesa-de-lorenzo/`, o app em `app-react-native/`, e a captura Java opcional em `captura-java/`. Não misturar código de partes diferentes numa mesma pasta.
2. **Documentação de operação na raiz, documentação de qualidade em `docs/qualidade/`.** Guias de uso (`COMO-RODAR-O-SISTEMA.md`, `GUIA-RASPBERRY-PI.md`, `LEIA-ME-TESTE-BACKEND.md`) ficam na raiz. Relatórios de teste, carga, segurança e plano de correção ficam em `docs/qualidade/`. Evidências brutas (JSON, saídas de ferramentas) ficam em `docs/qualidade/evidencias/`.
3. **Documentação original não se reescreve.** `docs/` guarda o material original do projeto (DER em `docs/der.txt`, diagramas, lista de materiais). Mudanças de implementação vão para os relatórios e para os guias, não para o material original.
4. **Notas de alteração do firmware ficam em `backend-esp/`** (por exemplo, `ONDE-MUDAR.md`). Quando o firmware mudar, a nota é atualizada junto.
5. **Segredos não entram no repositório.** O `.gitignore` da pasta do app já ignora `.env`. Pela tarefa 9 do plano de segurança, o `.gitignore` da raiz também deve passar a ignorar `.env` e `.env.*`, com exceção de `.env.example`. Até essa tarefa ser feita, a regra vale só na pasta do app, e quem cria um `.env` na raiz precisa conferir com `git check-ignore`. Hoje o único arquivo `.env*` rastreado é `app-react-native/.env.example`.
6. **Binários e dados não são versionados sem decisão registrada.** Hoje o `origin/main` rastreia cinco arquivos `.tflite` (cerca de 35 MB, incluindo `modelo_producao.tflite` e `candidato.tflite`) e a pasta `ia-docker/dados/` com 942 imagens (cerca de 280 MiB), inclusive as pastas `debug/`. O `.gitignore` da raiz não cobre nenhum deles. A regra E5 manda tirar as pastas `debug/` dos datasets de treino, mas elas continuam no repositório. Também está versionado `estrutura.txt`, uma listagem de pastas gerada no Windows. Decidir se modelos e dados saem do Git (Git LFS, armazenamento externo ou `.gitignore`) e registrar a decisão.
7. **Branches.** `main` local era um histórico sem relação com `origin/main` (commit `de7aecc`, "adição", de 19/11). Esse commit foi preservado na branch `backup/main-local-de7aecc`, e `main` agora aponta para `origin/main`. A branch `feat/coleta-automatica-demarcacao` tem um commit local (`83180be`) que não foi enviado ao remoto. Ela remove grande parte do firmware de `mesa-de-lorenzo/` (cerca de 22 mil linhas), por isso não deve ser mesclada sem revisão. A funcionalidade de coleta automática já está em `origin/main` por outro caminho.

---

## 3. Código e configuração

### 3.1 Backend (Spring Boot)

- Java 21, Spring Boot 4, Maven pelo wrapper (`mvnw`, `mvnw.cmd`). Os comandos de referência usam `mvnw.cmd` no Windows e `./mvnw` no Linux.
- Configuração por variável de ambiente, com valor padrão apenas para desenvolvimento. Variáveis citadas no repositório: `DB_URL`, `DB_DDL_AUTO` (padrão `update`), `SEGURANCA_SEGREDO` (mínimo de 32 caracteres), `ADMIN_SENHA`, `CORS_ORIGENS`, `seguranca.habilitada`, `inspecao.falha-reprova` (padrão `true`).
- Segredo de assinatura de token é obrigatório para operação. Sem ele, os tokens deixam de valer a cada reinício.
- Erros de API seguem o formato **ProblemDetail** (ver seção 4.4).
- Testes com H2 em memória. Testes que dependem de Maven Central são executados pelo grupo no Windows, porque o ambiente de análise não tem acesso a esse repositório.

### 3.2 API de IA (Python)

- Python 3.11, mesma versão do `ia-docker/api/Dockerfile`. Não usar Python 3.13 no Raspberry Pi: o `numpy` 1.26.4 não tem roda para essa versão e a instalação falha ao compilar.
- Dependências em `ia-docker/api/requirements.txt`. Dependência usada nos testes de carga (`httpx`) deve entrar no requirements ou ficar explicitamente em um arquivo de ferramentas de teste.
- Configuração por variável: `MODEL_PATH` (padrão de Docker `/modelos/...`), `REFINAR`.
- O processo de inferência usa um `Lock`: uma inferência por vez. Isso é esperado e está medido (ver seção 5.3).
- Uma foto de peça não é aprovada sem passar pela classificação. Imagem sem peça e baixa confiança são tratadas como não aprovadas (tarefa 3 do plano de segurança; hoje ainda marcadas como `xfail`).

### 3.3 Firmware (ESP8266)

- PlatformIO, ESP8266 NodeMCU, comunicação serial a **115200 bps**.
- Protocolo: o backend envia `NOK:<ms>`, e a ESP aciona a saída do cilindro pelo tempo pedido. Qualquer mudança no protocolo precisa ser refletida em `backend-esp/` e em `COMO-RODAR-O-SISTEMA.md`.
- A ESP comanda o **atuador pneumático** da mesa seletora. Ela não comanda a esteira. Essa distinção vale em todo texto do projeto (README, apresentação, artigo).

### 3.4 Aplicativo (React Native / Expo)

Regras do `app-react-native/AGENTS.md`, que valem para qualquer alteração no app:

1. Antes de escrever código, verificar a versão major do Expo no `package.json` e consultar a documentação versionada em docs.expo.dev. Não confiar em memória para APIs do Expo.
2. Instalar ou atualizar pacotes com `npx expo install`, nunca com `npm install` direto para pacotes do Expo.
3. Não editar `ios/` nem `android/` à mão. Essas pastas são geradas.
4. Rotas ficam em `src/app/` (Expo Router).
5. Antes de declarar uma tarefa concluída: rodar `npx expo lint` e `npx tsc --noEmit`.
6. Builds passam pelo EAS.
7. Para versões incompatíveis, usar `npx expo install --fix`.

Regras do próprio app que vêm do contrato:

- O app é instalado no celular do operador e acessa o servidor pela rede local. Ele não roda dentro do servidor.
- Token guardado com `expo-secure-store` (chaves `pi_token` e `pi_usuario`).
- Chamadas HTTP pelo `api.js`: base vinda de `EXPO_PUBLIC_API_URL`, timeout de 15 s, cabeçalho Bearer automático, tratamento central de 401.
- Polling: 5 s no painel e 2 s durante a inspeção (ver `CONTRATO-APP-MOBILE.md`).
- Botões de ADMIN são escondidos para o perfil `OPERADOR`. Isso é conveniência de interface; a proteção real é do backend.

---

## 4. Convenções de API e de operação

### 4.1 Autenticação

- Login em `POST /api/auth/login`. Token Bearer válido por **8 horas**.
- Todas as rotas exigem token, exceto login e health check.
- Perfis: `OPERADOR` e `ADMIN`. Cadastro de usuários, criação de esteiras, início de produção e simulação são só de ADMIN.
- Login com limite de tentativas por IP e e-mail (`LoginLimiter`). Resposta 429 quando excedido.

### 4.2 Formato dos dados

- JSON com campos em `camelCase`.
- Datas em ISO 8601 sem fuso (`2026-11-26T14:05:12.345`). A exceção é `expiraEm` do login, que traz fuso.
- Números são números JSON, não texto.

### 4.3 Operação da inspeção

Ordem obrigatória, descrita em `COMO-RODAR-O-SISTEMA.md`:

1. Verificar câmera, ESP e IA com `GET /api/inspecao/verificacao`. Só seguir se `tudoOk` for verdadeiro.
2. Iniciar com `POST /api/inspecao/iniciar?confirmar=true`. A coleta nunca começa sem a confirmação explícita do operador.
3. Acompanhar com `GET /api/inspecao/coleta`.
4. Parar com `POST /api/inspecao/parar`.

Calibração na mesa, nesta ordem (seção 10 do guia): demarcação, atraso até o cilindro, tempo do cilindro, teste manual sem esteira, teste de uma foto sem acionar o cilindro.

### 4.4 Erros

Os códigos e a mensagem que o app mostra estão na tabela da seção 1.4 de `CONTRATO-APP-MOBILE.md`. Em resumo: 401 volta ao login, 403 mostra mensagem de permissão, 413 para arquivo acima de 10 MB, 429 para excesso de login, 502 quando a IA falha, 503 quando ESP ou câmera não respondem.

---

## 5. Decisões técnicas registradas

### 5.1 Decisões com código de referência no repositório

Varredura de todo o repositório na `origin/main`: os códigos abaixo aparecem em comentários de código, arquivos de configuração e documentos. Os números seguem a numeração original do grupo. E3, E10 e E13 não aparecem em lugar nenhum, e E7 e E14 aparecem só como comentário no `.gitignore`, sem definição.

| Código | Decisão | Onde está | Consequência para quem mexe |
|---|---|---|---|
| **E1** | A API de IA e o treino não treinam ao subir o contêiner. O treino roda só sob demanda. | `ia-docker/docker-compose.yml` (serviço `treino`, `TREINAR_AO_SUBIR: "false"`) | Para treinar, usar `docker compose run --rm -e TREINAR_AO_SUBIR=true treino`. |
| **E2** | A API de IA não sobe sem um modelo de produção validado. O treino gera um candidato e só o promove se passar no portão de qualidade (acurácia ≥ 85% e recall mínimo ≥ 75%, configuráveis). A API lê só `modelo_producao.tflite`, nunca o candidato. O modelo não é embutido na imagem Docker. | `COMO-RODAR-O-SISTEMA.md` (seção 5.1), `ia-docker/api/main.py` (`escolher_modelo`), `ia-docker/api/Dockerfile`, `docker-compose.yml` | Trocar o modelo exige rodar o treino e passar no portão. Não copiar `.tflite` à mão para `modelos/`. |
| **E4** | Portão de qualidade: só o candidato aprovado é copiado para o modelo de produção. | `ia-docker/treinamento/preparar_modelo.py` | Candidato reprovado não altera o modelo de produção. |
| **E5** | As pastas `debug/` (overlays com o círculo verde) são retiradas dos datasets de treino. | `ia-docker/treinamento/limpar_dataset.py` | Ver lacuna na seção 9: as pastas `debug/` ainda estão versionadas. |
| **E6** | A avaliação usa um conjunto de teste separado do treino. | `ia-docker/treinamento/avaliar_modelo.py` | Métricas de validação só valem se o conjunto não entrou no treino. |
| **E8** | Em produção, só o backend aciona o cilindro. O programa Java de captura só abre a serial com `--acionar-direto` e apenas em bancada, para que a porta COM7 tenha um único dono. | `captura-java/CapturaTampinha.java` | Em produção, nenhuma ferramenta além do backend pode abrir a serial da ESP. |
| **E9** | Política de falha em modo A (fail-safe): se a câmera ou a IA falhar, a peça é desviada como recusada (`inspecao.falha-reprova=true`). O modo B (alarme sem NOK) exige trocar a flag e revisar `InspecaoOrchestratorService`. | `backend-spring/.../application.properties`, `COMO-RODAR-O-SISTEMA.md` (seção 14) | Com a IA parada, a produção recusa tudo. Isso é seguro, mas aumenta refugo. Não desligar a flag sem decisão registrada. |
| **E11** | O backend envia `NOK:<ms>` e o firmware mantém a saída pelo tempo informado. O firmware é o dono único do tempo. | `backend-spring/.../service/EspSerialGateway.java` | Mudar o tempo do cilindro é mudança de comando, não de firmware. |
| **E12** | Se a IA demorar mais que `inspecao.atraso-atuacao`, o NOK sai imediatamente, e a peça pode já ter passado pelo cilindro. Isso gera um aviso no log. | `backend-spring/.../service/InspecaoOrchestratorService.java` | Latência alta da IA reduz a precisão do desvio. Medir na mesa (ver seção 10 do guia). |

### 5.2 Mapa das decisões sem código de referência

Estas decisões estão descritas em textos, mas não têm código. Ficam aqui para que a banca e o grupo encontrem a mesma versão.

### 5.2 Decisões registradas nos documentos do projeto (sem código próprio)

Estas decisões estão descritas no texto, mas não têm código de referência. Ficam aqui para que a banca e o grupo encontrem a mesma versão.

| Decisão | Registro | Justificativa registrada |
|---|---|---|
| Interface do operador no celular, não em tela fixa | `PERGUNTAS-BANCA.md`, pergunta 16 | O operador já tem o celular, sem custo de tela industrial no painel; a mesma API e o mesmo controle de perfis servem ao app e ao backend; o operador acompanha sem ficar preso à máquina. Limitação registrada: depende da rede local e da bateria. O backend controla a decisão, e a falha segura não depende do app |
| Acionamento do cilindro pela ESP8266, não pelo CLP | `README.md`, seção "Sobre o CLP" | O CLP Siemens S7-1500 previsto no plano original foi substituído pela ESP8266 pela porta serial |
| Hotspot com IP fixo para servidor e Raspberry Pi | Roteiro de fala, slide 8 | Rede privada independente da rede da empresa; permite acrescentar esteiras sem depender do IP da rede |
| TFLite para inferência, TensorFlow só no treino | Roteiro de fala, slide 5 | Incerteza sobre o servidor da empresa; modelo mais leve. Não há comparação de desempenho com TensorFlow completo |
| Consulta periódica (polling) em vez de SSE no app | `PERGUNTAS-BANCA.md`, pergunta sobre polling | Mais simples de depurar e não exige conexão aberta em Wi-Fi instável. Painel a cada 5 s, inspeção a cada 2 s. O stream SSE fica disponível para evolução |
| App nativo em vez de app web | `PERGUNTAS-BANCA.md` | Token guardado com segurança e interface mais estável em rede local. Web não descartada no futuro |

**Atenção:** o aplicativo móvel aparece no `README.md` como "ainda não implementado", mas o repositório tem o app em `app-react-native/`. A frase precisa ser revisada, ou a seção deve dizer que o app existe e está parcialmente validado.

### 5.3 Como registrar uma nova decisão

Não existe um registro central. Os códigos estão espalhados por comentários e não têm data, alternativas nem responsável. Recomendação para o grupo: criar `docs/DECISOES.md` com a lista da seção 5.1 (E1, E2, E4, E5, E6, E8, E9, E11, E12), mais as decisões da seção 5.2, cada uma com identificador, data, contexto, alternativas e consequências. Para novos códigos, usar número ainda não usado. E3, E10 e E13 estão livres. E7 e E14 aparecem no `.gitignore` sem definição, então o registro deve definir o que significam antes de qualquer reutilização. Enquanto o registro não existe, toda decisão nova deve aparecer no commit que a introduz e no guia afetado.

---

## 6. Testes, carga e segurança

### 6.1 Testes

- Cada suíte tem seu relatório em `docs/qualidade/` (backend em `docs/RELATORIO-TESTES-BACKEND.md`, geral em `docs/qualidade/RELATORIO-TESTES-GERAL.md`).
- Um teste que documenta uma falha conhecida usa `xfail` (strict). Quando a falha for corrigida, o `xfail` vira teste normal. Não apagar o teste para fazer a suíte passar.
- Saídas de comandos de teste são salvas como evidência em `docs/qualidade/evidencias/` antes de o relatório citar o resultado.
- Número de testes citado em relatório deve bater com a saída salva. Hoje: 21 testes do backend passando (04/12/2026, Windows). Os 24 testes novos (`DemarcacaoDetectorTest`, `InspecaoOrchestratorServiceTest`, `PythonMlClientTest`) ainda não foram executados.
- Testes de autorização (401, 403 e 200 por endpoint) fazem parte da tarefa 5 do plano de segurança.

### 6.2 Carga

- Método de `RELATORIO-CARGA-PI4.md`: 120 imagens reais do dataset, semente 42, 300 requisições por nível de concorrência (1, 2, 4, 8), critério de sucesso HTTP 200 em todas.
- Medir sempre na máquina real (Raspberry Pi 4) e registrar temperatura, `get_throttled` e memória antes e depois.
- Ao comparar com outro ambiente, informar o fator de diferença e não apenas os números.
- Cliente executado na mesma máquina do servidor deve ser declarado como limitação.
- Critério de aceite de intervalo entre peças depende de um valor da mesa ainda não definido (ver seção 9).

### 6.3 Segurança

- O checklist é o OWASP Top 10:2025 (`docs/qualidade/CHECKLIST-OWASP-TOP10-2025.md`).
- Correções seguem a ordem do `PLANO-CORRECAO-SEGURANCA.md`. Uma tarefa só fecha quando o critério de aceite passa e a evidência está anexada ao commit.
- Auditorias de dependência: `pip-audit` na API de IA e `npm audit --omit=dev` no app. As saídas ficam em `docs/qualidade/evidencias/seguranca/`.
- **Não executar `npm audit fix --force`.** A sugestão reduz o `expo` para a versão 52.
- Riscos aceitos, a registrar no relatório final: token sem revogação (validade curta mitiga), rate limit em memória (aceito para uma instância), sem DAST.

---

## 7. Documentação e escrita

1. **Português do Brasil**, com termos técnicos em inglês quando forem o nome do componente (ex.: `ProblemDetail`, `Bearer`, `xfail`).
2. **Relatórios com seção de objetivo, ambiente, cenário, resultados, critérios, conclusão e limites.** O modelo está em `RELATORIO-CARGA-PI4.md`.
3. **Número sempre com a fonte.** Todo valor de desempenho, custo ou métrica aponta para o arquivo de origem (JSON, planilha, saída de comando). Valor sem fonte sai do documento ou vira "estimativa do grupo", explicitada como tal.
4. **Uma só versão de cada número por documento.** Se a planilha de custos e a fala divergem, o documento que vai à banca usa a planilha e declara o escopo (ver seção 8).
5. **Limitação declarada, não escondida.** Exemplos já registrados: treino com defeitos grotescos, demonstração sem ciclo completo medido, Pi 4 específica, cliente de carga na mesma máquina.
6. **Data da medição confere com a data do arquivo.** Se o arquivo traz data diferente da data real, o relatório registra a divergência até ser confirmada.

---

## 8. Consistência entre apresentação, artigo e repositório

Regras tiradas do `ROTEIRO-FALA-SLIDES-5-10.md` e da revisão do artigo:

- A fala e o slide dizem a mesma coisa. Divergência entre os dois é corrigida antes da apresentação.
- Um desenho de arquitetura por fato. O backend aparece no mesmo lugar nos slides 7 e 8.
- Investimento: um total só, com escopo declarado. A planilha é a fonte. Faixas iguais entre fala e slide.
- Valor de mercado (industrial, manutenção) só entra com fonte citada ou como estimativa declarada.
- Resultado do artigo: usar os números da matriz de confusão de campo (TP 38, FN 7, FP 0, TN 24; acurácia 89,9%, recall 84,4%, precisão 100%). A seção 4.3 do artigo ainda traz números incorretos (FP = 7, precisão 84,4%, especificidade 77,4%, recall 100%) e precisa ser corrigida.
- Nenhuma frase diz "acerta todas as peças". Os falsos negativos são informados.

---

## 9. Lacunas do repositório

Itens que as diretrizes acima precisam, mas que o repositório ainda não tem:

| Lacuna | Situação | Ação sugerida |
|---|---|---|
| Arquivo central de decisões | Códigos E1 a E12 estão em comentários de código, sem data nem alternativas. E3, E10 e E13 não existem; E7 e E14 aparecem só em comentário do `.gitignore` | Criar `docs/DECISOES.md` (seção 5.3) |
| Binários e dados versionados | Cinco `.tflite` (cerca de 35 MB) e `ia-docker/dados/` (942 imagens, cerca de 280 MiB, com `debug/`) estão no Git. E5 manda retirar as `debug/` | Decidir Git LFS, armazenamento externo ou `.gitignore` (seção 2, item 6) |
| `estrutura.txt` na raiz | Listagem de pastas gerada no Windows, com caracteres corrompidos | Remover ou mover para fora do repositório |
| Branch local `feat/coleta-automatica-demarcacao` | Commit `83180be` só local, não enviado; remove firmware de `mesa-de-lorenzo/` | Revisar e decidir se é descartada (seção 2, item 7) |
| `CONTRIBUTING.md` e fluxo de branch | Não existe | Definir: branch por tarefa, PR para `main`, mensagem de commit com contexto |
| `.editorconfig` | Não existe | Padronizar indentação e fim de linha |
| CI | Não existe | Workflow com `pip-audit`, `npm audit`, `pytest` (tarefa 9) |
| `.gitignore` de `.env` na raiz | Só na pasta do app | Tarefa 9 do plano |
| Intervalo entre peças da mesa | Não definido | Medir na bancada e preencher em `RELATORIO-CARGA-PI4.md` |
| Testes dos 24 casos novos do backend | Não executados | Rodar `mvnw.cmd test` no Windows e salvar a saída |
| Cobertura com JaCoCo | Não medida | `mvnw.cmd verify` no Windows |
| Suíte de testes do app (41 testes) | Em `docs/qualidade/app-testes`, na `origin/main`, mas fora de `app-react-native` | Mover ou integrar em `app-react-native` |
| Testes de firmware F-01 a F-07 | Não executados | Rodar na bancada |
| Camadas treinadas do modelo | `metricas_treino.json` diz 30 camadas de ajuste fino; o código indica base congelada | Conferir no script de treino e corrigir o relatório |
| Função de foto pelo celular | Não verificada no código do app | Confirmar antes de citar na apresentação |
| Local de execução da IA na demonstração | Não confirmado (Windows ou Pi) | Confirmar com o grupo e registrar no roteiro |
| Data da medição de carga na Pi | Arquivo traz 01/12, medição foi em 04/12 | Rodar `date` na Pi e corrigir o JSON ou o relatório |

---

## 10. Próximos passos sugeridos

1. Criar `docs/DECISOES.md` e mover para lá E2, E9 e as decisões da seção 5.2.
2. Executar as tarefas 1 a 5 do plano de segurança, nessa ordem, com evidência.
3. Fechar as lacunas da seção 9 que afetam entregas com data (ver `calendario_entregas_projeto_final.pdf`).
4. Corrigir a seção 4.3 do artigo e a seção "Sobre o CLP" do README.
5. Atualizar este relatório quando uma lacuna for fechada.

---

## 11. Limites deste relatório

- Foi escrito a partir da leitura do repositório inteiro na `origin/main` (`2bd6cd8`) e da branch `feat/ajustes-handoff`, incluindo comentários de código e configurações. Não foi executado nenhum teste nem o sistema; as afirmações são sobre o que está escrito.
- A varredura de códigos E* usou busca textual. Uma decisão tomada e nunca escrita não aparece aqui.
- Não substitui os guias de operação nem os contratos. Em caso de conflito, prevalece o documento específico.
- As datas de entrega citadas vêm do calendário do projeto; este relatório não verifica o que já foi entregue.
