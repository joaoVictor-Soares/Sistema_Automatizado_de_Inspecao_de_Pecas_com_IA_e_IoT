# Relatório de testes do sistema

**Projeto:** Sistema Automatizado de Inspeção de Peças com IA e IoT
**Data:** 04/12/2026
**Escopo:** todos os componentes com código ou comportamento a verificar: backend Spring, API de IA, modelo de classificação, app React Native e firmware da ESP8266 (mesa seletora).

Este relatório separa o que foi **medido** (executado e com resultado registrado) do que está **pendente** (escrito, mas não executado, ou dependente de hardware).

---

## 1. Resumo por componente

| Componente | Casos automatizados | Resultado medido | Cobertura medida | Situação |
|---|---|---|---|---|
| Backend Spring (Java 21) | 45 | **21 aprovados** (04/12/2026, Windows, `mvnw test`) | não medida | **24 casos novos pendentes** |
| API de IA (FastAPI) | 21 | **20 aprovados, 1 falha conhecida** (`xfail`) | 97% de `main.py` | medido nesta entrega |
| Modelo de classificação | avaliação de validação do treino | acurácia 88,3% | matriz de confusão | reprovadas: recall 81,6% |
| App React Native (serviços) | 41 | **41 aprovados** | 99% das instruções em `src/services` | medido nesta entrega |
| App React Native (telas e componentes) | 0 | — | — | **sem testes** |
| Firmware ESP8266 (`mesa-de-lorenzo`) | 0 automatizados | — | — | teste de bancada manual (seção 6) |
| Teste de carga | 1 medição da API de IA | ver `RELATORIO-CARGA.md` | — | backend e Pi pendentes |

## 2. Backend Spring

Detalhamento completo em `docs/RELATORIO-TESTES-BACKEND.md` (IDs T-01 a T-24 e casos anteriores).

| Arquivo de teste | Casos | Situação |
|---|---|---|
| `security/TokenServiceTest` | 8 | medido: aprovados |
| `security/LoginLimiterTest` | 3 | medido: aprovados |
| `service/AtuadorServiceImplTest` | 5 | medido: aprovados |
| `service/EspSimuladoGatewayTest` | 4 | medido: aprovados |
| `DemoApplicationTests` | 1 | medido: aprovado |
| `service/DemarcacaoDetectorTest` | 10 | **pendente** (escrito, não executado) |
| `service/InspecaoOrchestratorServiceTest` | 8 | **pendente** |
| `client/PythonMlClientTest` | 6 | **pendente** |

Os 21 casos medidos cobrem o token, o limite de tentativas de login e o acionamento do cilindro. Os 24 pendentes cobrem a detecção da tampa verde, a decisão da inspeção (aprovada, reprovada, falha da IA, falha do banco) e o cliente da API de IA.

**Limite:** a cobertura do backend não foi medida. O Maven Central não estava acessível no ambiente de análise, então o JaCoCo não foi executado.

**Execução registrada:** em 04/12/2026, no Windows, `mvnw.cmd test` retornou BUILD SUCCESS com 21 testes aprovados (saída em `evidencias/backend/mvnw-test-saida-windows.txt`). **Ação pendente:** executar os 24 casos novos, rodar `mvnw.cmd verify` com o JaCoCo ativo e registrar a cobertura.

## 3. API de IA (`ia-docker/api`)

Ambiente: Python 3.13, FastAPI 0.165, `ai-edge-litert` 2.5 (o `requirements.txt` fixa versões antigas, que não têm wheel para Python 3.13). Comando: `pytest --cov=main --cov-branch` a partir de `ia-docker/api`.

| Grupo | Casos | Resultado |
|---|---|---|
| Saúde e ciclo de vida (`/health`, falha sem modelo, 503 sem interpretador) | 3 | aprovados |
| Inferência (estrutura da resposta, ação por classe, imagem real do dataset, base64 puro e data URL) | 5 | aprovados |
| Entradas inválidas (vazio, não é imagem, base64 inválido, acima de 10 MB em ambos os endpoints) | 5 | aprovados |
| Funções internas (decodificação, pré-processamento, refinamento desligado) | 3 | aprovados |
| Entradas sem peça (preta, branca, ruído) não viram "aprovadas" | 3 | aprovados |
| Imagem com dimensões absurdas não gera erro 500 | 1 | aprovado |
| Autenticação exigida (SEC-13) | 1 | **falha conhecida** (`xfail strict`) |

**Cobertura de `main.py`:** 97% (linhas e ramos). As linhas não cobertas são o *fallback* de importação do TensorFlow e um ramo de tratamento de erro do refinamento.

Evidências: `docs/qualidade/evidencias/ia/pytest-saida.txt` e `coverage.json`.

### 3.1 Observações sobre o modelo

Os testes desta entrega usam o modelo de produção real. Três pontos importantes:

- **Qualidade do modelo na validação do treino** (`ia-docker/modelos/metricas_treino.json`, 94 imagens de validação): acurácia 88,3%. Matriz de confusão `[[52, 4], [7, 31]]`, com linhas = real e colunas = previsto (aprovadas, reprovadas).
  - **Recall de reprovadas: 81,6%** (31 de 38). Em cada 100 peças defeituosas, cerca de 18 passam como aprovadas. Esse é o erro caro do sistema, e o projeto ainda não define uma meta mínima para ele.
  - Precisão de reprovadas: 88,6% (31 de 35).
- **Entradas sem peça:** preta, branca e ruído são classificadas como **reprovadas** com confiança próxima de 100%. Por isso um limiar de confiança não as detecta (o modelo tem a mesma certeza que teria para uma peça real). O tratamento adequado é um detector de "sem peça" antes da classificação, por exemplo checando brilho e variância da região de inspeção.
- **Modelo em uso:** `modelo_producao.tflite` (SHA-256 `236e05f6…`, igual ao `candidato.tflite`). O `modelos/modelo_inspecao.tflite` é o backup colapsado, não o de produção. A pasta `ia-docker/api/` tem outro `modelo_inspecao.tflite` (SHA-256 `92a6f95a…`), que não é o usado pela API por padrão.

**Limite da avaliação:** as métricas vêm da divisão aleatória do treino. Não há um conjunto de teste separado, por peça, e não foi verificado se há imagens duplicadas entre treino e validação. Antes de afirmar qualquer desempenho para dados novos, é preciso coletar um conjunto de teste independente.

### 3.2 Relação com o relatório de segurança

O relatório OWASP anterior (SEC-15) relatava que a imagem "totalmente preta" era aprovada, e que a API não tinha limiar de confiança. Esses resultados foram medidos em uma versão anterior do modelo, em outra pasta do repositório. Com o modelo de produção desta entrega, a imagem preta e as outras entradas sem peça **não** são aprovadas. O defeito real, portanto, é outro: a peça reprovada que passa como aprovada, com recall de 81,6%.

A falha SEC-14 (imagem-bomba) também não se reproduz: a API responde com erro 4xx, não 500. A falha SEC-13 (sem autenticação) continua aberta.

## 4. App React Native (`app-react-native`, branch `main`)

Ambiente: Jest 30, babel-jest, `expo-secure-store` substituído por um stub em memória. O teste roda sobre os serviços, sem renderizar telas, porque o Expo 58 inteiro não é necessário para a lógica de serviços.

| Arquivo | Casos | Cobre |
|---|---|---|
| `api.test.js` | 6 | URL vinda de `EXPO_PUBLIC_API_URL`, timeout de 15 s, Bearer token, sessão expirada (401) fora e dentro do login, erro 500 sem encerrar a sessão |
| `authService.test.js` | 11 | normalização do e-mail, campos vazios, login com sucesso, resposta inválida, erros 401/403/429, erro do servidor com detalhe, falha de rede |
| `auth.test.js` | 5 | salvar, ler e encerrar a sessão, dado corrompido |
| `controleService.test.js` | 8 | verificação, iniciar (com `confirmar=true`), parar, estado, acionar cilindro, mensagens de erro |
| `monitoramentoService.test.js` + `monitoramentoExtra.test.js` | 11 | esteiras, produção, inspeção (204 e 200), disparo com `atuar`, eventos com paginação, análise de imagem em multipart, peças recusadas, atuador |

Resultado: **41 de 41 aprovados**. Cobertura de `src/services`: 99,0% das instruções e 83,7% dos ramos.

**Limites:**
- As telas (`OperadorScreen`, `ControleColeta`, `LoginScreen`) e os componentes não têm teste. A cobertura do app como um todo é menor que a dos serviços.
- O teste de sessão expirada chama `api.defaults.adapter` diretamente, sem um servidor real. O fluxo ponta a ponta com o backend não foi testado.
- Os testes estão em `docs/qualidade/app-testes/` e precisam ser copiados para `app-react-native/` na `main`, com o `package.json` atualizado (`jest`, `babel-jest`, `@babel/preset-env` como devDependencies e o script `test`).

Evidências: `docs/qualidade/evidencias/app/jest-saida.txt` e `coverage-summary.json`.

## 5. Teste de integração e ponta a ponta

**Não executados.** O fluxo completo (câmera → backend → IA → ESP8266 → cilindro → registro no banco) depende de hardware real e do banco PostgreSQL. Esse fluxo precisa ser coberto pelo roteiro de bancada da seção 6 e pelo teste de carga da Pi (`RELATORIO-CARGA.md`).

## 6. Firmware ESP8266 e mesa seletora (roteiro de bancada)

O firmware (`mesa-de-lorenzo/src/main.cpp`) não tem teste automatizado. Os casos abaixo devem ser executados na bancada e registrados com data e resultado.

| ID | Caso | Como verificar | Resultado esperado |
|---|---|---|---|
| F-01 | Comando `NOK:<ms>` pela serial | enviar `NOK:500` com um terminal a 115200 bps | saída do cilindro acionada por cerca de 500 ms |
| F-02 | Comando inválido | enviar `NOK:abc` e `XYZ` | ignorado, sem acionamento |
| F-03 | Tempo fora de faixa | enviar `NOK:0` e um valor muito alto | o firmware limita o tempo (confirmar no código) |
| F-04 | Pedido durante acionamento | enviar um segundo `NOK` antes de terminar | o firmware não acumula acionamentos (confirmar no código) |
| F-05 | Perda de serial | desconectar o USB durante a coleta | a Pi registra erro e a coleta para (`ESP` indisponível) |
| F-06 | Alimentação | medir a tensão na ESP com o cilindro acionado | sem reinicialização da ESP (ver risco de EMI na seção 7) |
| F-07 | Parada de emergência | acionar a parada cabeada | saída desligada independente do backend |

## 7. Riscos abertos

1. **Recall de reprovadas de 81,6%** no modelo. É o risco de maior impacto: peça defeituosa passa como aprovada.
2. **Sem conjunto de teste independente** para o modelo, e possível vazamento de imagens entre treino e validação.
3. **Backend compilado e 21 testes aprovados (04/12/2026), mas 24 casos novos não executados e cobertura não medida.**
4. **Firmware sem teste automatizado.** Depende de execução manual na bancada.
5. **EMI da mesa seletora** em 24 V: já identificada como risco para a alimentação da ESP e da câmera USB (ver histórico de diagnóstico). Ainda não há medição.
6. **Sem autenticação na API de IA** (SEC-13). Aceitável só com a API escutando em `127.0.0.1`.

## 8. Próximos passos, em ordem

1. Executar os 24 casos novos (`mvnw.cmd test`) e rodar `mvnw.cmd verify` com JaCoCo; registrar as saídas (fecha o backend).
2. Medir a carga na Pi com o script `carga/teste_carga.py` e preencher `RELATORIO-CARGA.md`.
3. Executar os casos F-01 a F-07 na bancada.
4. Coletar um conjunto de teste independente para o modelo e definir a meta de recall de reprovadas.
5. Integrar `docs/qualidade/app-testes/` ao app da `main`.

## 9. Como reproduzir

```bash
# API de IA
cd ia-docker/api
python -m venv .venv && . .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install fastapi uvicorn python-multipart pillow numpy opencv-python-headless ai-edge-litert pytest pytest-cov httpx
python -m pytest --cov=main --cov-branch --cov-report=term-missing

# App (serviços)
cd app-react-native
npm install -D jest@^30 babel-jest@^30 @babel/preset-env
npx jest --coverage

# Backend
cd backend-spring-completo/backend-spring/demo
./mvnw test          # Windows: mvnw.cmd test
```
