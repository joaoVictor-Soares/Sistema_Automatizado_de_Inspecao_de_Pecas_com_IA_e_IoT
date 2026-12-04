# Relatório de testes do backend

Este relatório descreve os testes automatizados do backend Spring (Java 21, Spring Boot 4.1.1) e o que cada um verifica. Os casos são rastreáveis pelo ID (T-xx) e pelo arquivo de teste.

## 1. Escopo

- **Incluído:** regras de negócio, segurança (token e limite de login), decisão da inspeção (IA, banco, cilindro), detecção de tampa verde, cliente HTTP da IA e comportamento do atuador.
- **Fora do escopo automatizado:** câmera real, ESP8266 real, banco PostgreSQL real e a esteira. Esses pontos são verificados manualmente, pelo roteiro `LEIA-ME-TESTE-BACKEND.md`, com os testes de bancada da seção 4.

## 2. Ambiente de execução

| Item | Valor |
|---|---|
| Linguagem / framework | Java 21, Spring Boot 4.1.1 |
| Ferramentas de teste | JUnit 5, Mockito, Spring Test (`MockRestServiceServer`) |
| Banco nos testes | H2 em memória (`application-test.properties`), sem Postgres |
| ESP e câmera | simuladas (`esp.simulado=true`, mocks) |
| Comando | `mvnw test` (Windows: `mvnw.cmd test`) |

## 3. Inventário de testes

| Arquivo | Testes | Cobre |
|---|---|---|
| `security/TokenServiceTest` | 8 | emissão e validação de token, validade, segredo |
| `security/LoginLimiterTest` | 3 | limite de tentativas de login por janela de tempo |
| `service/AtuadorServiceImplTest` | 5 | acionamento manual do cilindro, tempo configurável |
| `service/EspSimuladoGatewayTest` | 4 | escrita de bits no ESP simulado |
| `DemoApplicationTests` | 1 | subida do contexto Spring |
| `service/DemarcacaoDetectorTest` | 10 | detecção de tampa verde (pixel e fração da região) |
| `service/InspecaoOrchestratorServiceTest` | 8 | decisão da inspeção: aprovada, reprovada, falhas |
| `client/PythonMlClientTest` | 6 | chamadas à API de IA (predição e saúde) |
| **Total** | **45** | |

## 4. Casos de teste novos

### 4.1 Detecção de tampa verde (`DemarcacaoDetectorTest`)

| ID | Caso | Resultado esperado |
|---|---|---|
| T-01 | Verde vivo | classificado como verde |
| T-02 | Verde escuro | classificado como verde (presença da tampa) |
| T-03 | Vermelho, azul e preto | não são verdes |
| T-04 | Cinza (sem saturação) | não é verde |
| T-05 | Faixa de matiz configurável | verde puro fora de uma faixa 70–100 não é verde |
| T-06 | Imagem totalmente verde | fração 1,0 |
| T-07 | Esteira vazia (branca) | fração 0,0 |
| T-08 | Região cobrindo só metade verde | metade esquerda mede 1,0; metade direita mede 0,0 |
| T-09 | Região fora da imagem | não quebra; fração entre 0 e 1 |
| T-10 | Frame inválido | lança `CameraException` |

### 4.2 Decisão da inspeção (`InspecaoOrchestratorServiceTest`)

| ID | Caso | Resultado esperado |
|---|---|---|
| T-11 | Peça aprovada | não grava no banco e não aciona o cilindro |
| T-12 | Peça reprovada com `atuar=true` | grava no banco e aciona o cilindro depois do atraso |
| T-13 | Peça reprovada com `atuar=false` | classifica, sem gravar e sem acionar |
| T-14 | IA falha com fail-safe ligado | peça registrada como não verificada e desviada |
| T-15 | IA falha com fail-safe desligado | não desvia e não grava como recusada |
| T-16 | Banco falha ao gravar peça reprovada | o cilindro continua sendo acionado; erro é informado |
| T-17 | Inspeção manual | captura um frame da câmera |
| T-18 | Última inspeção | fica disponível em `ultimoResultado()` |

### 4.3 Cliente da API de IA (`PythonMlClientTest`)

| ID | Caso | Resultado esperado |
|---|---|---|
| T-19 | Envio para `/predict` | envia multipart POST e devolve a classificação |
| T-20 | IA responde erro HTTP | lança `IaException` |
| T-21 | Resposta sem `status` | lança `IaException` |
| T-22 | `/health` com modelo carregado | saudável |
| T-23 | `/health` com modelo não carregado | não saudável |
| T-24 | IA fora do ar | não saudável, sem exceção |

## 5. Resultados

| Grupo | Casos | Resultado | Data |
|---|---|---|---|
| Testes existentes (seção 3, cinco primeiros arquivos) | 21 | **21 aprovados, 0 falhas, 0 erros** | 2026-12-04 (Windows, `mvnw test`, BUILD SUCCESS em 34,9 s) |
| Testes novos (`DemarcacaoDetectorTest`, `InspecaoOrchestratorServiceTest`, `PythonMlClientTest`) | 24 | **pendente de execução** | — |

A saída completa da execução de 2026-12-04 está em `docs/qualidade/evidencias/backend/mvnw-test-saida-windows.txt`. Ela cobre apenas os 21 testes existentes: os 24 testes novos não aparecem nessa execução e ainda não foram executados. Eles foram escritos sem execução no ambiente de desenvolvimento, por falta de acesso às dependências do Maven nesse ambiente. Execute `mvnw.cmd test` com esses arquivos presentes e atualize esta tabela.

Observação: a execução registrou aviso de `seguranca.segredo` não definido (segredo aleatório nos testes de token, esperado nesse cenário) e avisos do Mockito sobre agente Java carregado dinamicamente. Não afetam o resultado.

## 6. Como executar

```bat
cd backend-spring-completo\backend-spring\demo
mvnw.cmd test
```

No Raspberry Pi, use `./mvnw test`.

## 7. Limites conhecidos

- Não há teste automatizado da comunicação serial real com a ESP, nem da captura real da câmera (ffmpeg). Esses pontos são validados nos testes de bancada.
- O tempo real do cilindro e o atraso até o desvio dependem do hardware. Os testes verificam a ordem dos eventos e o agendamento, não o tempo físico.
- Os testes não cobrem a acurácia da IA. Essa métrica está em `ia-docker/modelos/metricas_treino.json` e `avaliacao.json`.
