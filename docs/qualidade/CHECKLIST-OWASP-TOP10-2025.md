# Checklist OWASP Top 10:2025: Sistema Automatizado de Inspeção de Peças com IA e IoT

**Entrega:** parcial 2 (aula 9, 16/10), item "checklist OWASP preenchido".
**Data da análise:** 04/12/2026.
**Código analisado:** branch `feat/ajustes-handoff`, commit `05b2235`, com `main` incorporada.
**Referência:** OWASP Top 10:2025 (A01 a A10).

## Metodologia e limites

- Leitura do código-fonte e das configurações do backend Spring (`backend-spring-completo/`), da API de IA (`ia-docker/api/`), do app (`app-react-native/`) e do `docker-compose.yml`.
- Auditoria de dependências executada nesta análise: `pip-audit` na API de IA e `npm audit --omit=dev` no app. Saídas em `docs/qualidade/evidencias/seguranca/`.
- Os testes do backend (21 aprovados em 04/12/2026) foram executados em outra sessão; os 24 casos novos ainda não foram executados.
- Não houve DAST nem pentest. A auditoria do Maven não foi possível, porque o Maven Central não está acessível no ambiente de análise.
- O relatório OWASP de outra entrega (repositório `projeto-integrador-4termo`, revisão de 30/10/2026) foi usado como referência. Ele analisa um estado anterior. Os IDs `SEC-xx` citados abaixo são os mesmos daquele relatório, quando o problema existe também aqui.

**Legenda:** *Atende*: controle implementado e verificado no código. *Parcial*: implementado com lacunas. *Não atende*: ausente ou com falha confirmada. *Não verificado*: depende de execução ou de ambiente não disponível.

## Resumo

| Categoria OWASP 2025 | Situação | Pendência principal |
|---|---|---|
| A01 Broken Access Control | Parcial | Acionamento manual do atuador liberado para OPERADOR; sem testes 401/403 |
| A02 Security Misconfiguration | Parcial | API de IA e porta 8000 publicadas em `0.0.0.0`; contêiner executa como root |
| A03 Software Supply Chain Failures | Não atende | 97 vulnerabilidades no Python e 8 no npm; sem CI nem Dependabot |
| A04 Cryptographic Failures | Parcial | Tráfego app ↔ servidor em HTTP |
| A05 Injection | Atende | Ressalva: validação de entrada com Bean Validation ausente |
| A06 Insecure Design | Parcial | Sem limiar de confiança; imagem sem peça pode ser aprovada; sem modelo de ameaças |
| A07 Authentication Failures | Parcial | Política de senha só por tamanho; sem revogação de token |
| A08 Software or Data Integrity Failures | Não atende | Modelo `.tflite` sem hash verificado na inicialização |
| A09 Security Logging & Alerting Failures | Não atende | Sem tabela de auditoria nem log de tentativas de login |
| A10 Mishandling of Exceptional Conditions | Parcial | Imagem "bomba" retorna HTTP 500 na API de IA |

Resultado: 1 categoria atendida, 5 parciais e 4 não atendidas. Nenhuma pendência é crítica para a bancada de laboratório. Duas são altas para a operação real: a API de IA exposta na rede e a classificação de imagem sem peça.

---

## A01: Broken Access Control: Parcial

| Item | Situação | Evidência | Pendência |
|---|---|---|---|
| Negar por padrão | Atende | `SecurityConfig`: `anyRequest().denyAll()` | |
| Endpoints `/api/**` exigem perfil | Atende | `SecurityConfig`: `hasAnyRole("OPERADOR","ADMIN")` | |
| Gestão de usuários e simulação só para ADMIN | Atende | `/api/usuarios/**`, `/api/simulacao/**` com `hasRole("ADMIN")` | |
| Criar esteiras e iniciar produção só para ADMIN | Atende | `POST /api/esteiras/**`, `POST /api/producao/**` com `hasRole("ADMIN")` | |
| Acionamento manual do cilindro restrito a ADMIN | **Não atende** | `POST /api/atuador/acionar` e `PUT /api/atuador/configuracao` caem em `/api/**` e aceitam OPERADOR | Adicionar `hasRole("ADMIN")` para esses dois endpoints. A decisão já foi tomada no projeto, mas não está no código. |
| Testes 401 / 403 para cada endpoint | **Não atende** | Nenhum teste de autorização no módulo `src/test` (9 arquivos, nenhum verifica status 401 ou 403) | Criar testes de autorização por perfil (plano de remediação, item 13) |

## A02: Security Misconfiguration: Parcial

| Item | Situação | Evidência | Pendência |
|---|---|---|---|
| Segurança ligada por padrão | Atende | `seguranca.habilitada=${SEGURANCA_HABILITADA:true}` | |
| Actuator restrito | Atende | `management.endpoints.web.exposure.include=health,info` | |
| CORS com origens configuráveis | Parcial | `app.cors.origens-permitidas=${CORS_ORIGENS:*}` | Definir a origem real em produção; o padrão `*` permite qualquer origem |
| Schema do banco sem alteração automática | Parcial | `spring.jpa.hibernate.ddl-auto=${DB_DDL_AUTO:update}` | Usar `validate` com migrations (Flyway) em produção. O próprio arquivo já registra essa recomendação. |
| API de IA escutando só em localhost | **Não atende** (SEC-13) | `ia-docker/api/main.py:8` documenta `--host 0.0.0.0`; `ia-docker/docker-compose.yml:25` publica `${IA_PORTA:-8000}:8000` em todas as interfaces | Publicar em `127.0.0.1:8000` ou só na rede interna do Docker. Desativar `/docs` e `/openapi.json` em produção. |
| Teste de autenticação da API de IA | Parcial | `test_exige_autenticacao` marcado como `xfail strict` (SEC-13) | Converter o teste após a correção |
| Contêiner executando sem usuário não-root | **Não atende** | `backend-spring-completo/backend-spring/demo/Dockerfile` não tem instrução `USER` | Criar usuário de execução e usar `USER` no Dockerfile |
| Senha inicial do administrador | Atende | Gerada com `SecureRandom` quando `seguranca.admin-senha` está vazio; exibida uma vez no log | Trocar a senha no primeiro acesso (`/api/auth/senha`) |

## A03: Software Supply Chain Failures: Não atende

**Auditoria executada nesta análise:**

- **Python (API de IA), `pip-audit` sobre `requirements.txt`:** 97 vulnerabilidades em 3 pacotes. Saída completa em `evidencias/seguranca/seguranca-pip-audit-ia.txt`.
  - `pillow` 11.0.0: 71 vulnerabilidades. Corrigida em 13.0.0.
  - `starlette` 0.41.3: 14 vulnerabilidades. É dependência do `fastapi` 0.115.6, que precisa ser atualizado junto.
  - `python-multipart` 0.0.20: 12 vulnerabilidades. Atualizar.
- **Node (app), `npm audit --omit=dev`:** 8 vulnerabilidades (2 críticas, 2 altas, 4 moderadas). Saída em `evidencias/seguranca/seguranca-npm-audit.json`.
  - Críticas: `cross-spawn` e `shell-quote`, ambas com correção disponível.
  - Altas: `follow-redirects` e `ws`, ambas com correção disponível.
  - Moderadas: `expo`, `@expo/fingerprint`, `minimatch` e `terser`. A sugestão automática aponta `expo@52`, que é um *downgrade* de versão maior. **Não aplicar.** Usar `npx expo install --fix` ou `overrides` no `package.json`.
- **Java (backend), Maven:** não executado. Pendente no Windows com `mvnw.cmd verify`.

**Outros itens:**

| Item | Situação | Evidência | Pendência |
|---|---|---|---|
| Lockfile versionado | Atende | `app-react-native/package-lock.json` | |
| Versões fixadas no Python | Parcial | `requirements.txt` com versões exatas, sem hashes | Gerar com `pip-compile --generate-hashes` |
| CI com auditoria de dependências | **Não atende** | Não existe pasta `.github/` | Criar workflow com `npm audit`, `pip-audit` e `mvn verify` |
| Dependabot | **Não atende** | Não existe `.github/dependabot.yml` | Criar a configuração |

## A04: Cryptographic Failures: Parcial

| Item | Situação | Evidência | Pendência |
|---|---|---|---|
| Hash de senha com algoritmo adequado | Atende | `BCryptPasswordEncoder` em `SecurityConfig`; `UsuarioService` usa `encoder.encode` | |
| Hash de senha falso para usuário inexistente | Atende | `UsuarioService`: `hashFalso` iguala o tempo de resposta e reduz enumeração de usuários | |
| Limite de tamanho de senha | Atende | Mínimo de 8 caracteres e máximo de 72 (limite do BCrypt) | |
| Token assinado | Atende | `TokenService`: HMAC-SHA256; segredo com no mínimo 32 caracteres, recusado se menor | |
| Segredo fora do código | Atende | `seguranca.segredo=${...}`; nenhum segredo literal encontrado no código versionado | |
| Tráfego app ↔ servidor com TLS | **Não atende** (SEC-01) | `app-react-native/.env.example`: `EXPO_PUBLIC_API_URL=http://...` | Servir a API em HTTPS com certificado da rede interna |

## A05: Injection: Atende

| Item | Situação | Evidência | Pendência |
|---|---|---|---|
| Consultas parametrizadas | Atende | Única `@Query` do projeto (`DadosProducaoRepository.incrementar`) usa `:id`, `:aprovadas`, `:recusadas` | |
| Sem SQL concatenado | Atende | Nenhum `createNativeQuery` ou `createQuery` com concatenação | |
| Execução de processo sem shell | Atende | `CameraService` usa `ProcessBuilder` com lista de argumentos; os valores vêm de configuração, não do cliente | |
| Validação de entrada com Bean Validation | **Não atende** | Nenhuma anotação `@Valid`, `@NotBlank` ou `@Size` nos DTOs | Adicionar nos DTOs de entrada (`AtuadorConfigDto`, `AlterarSenhaRequest`, etc.) |

## A06: Insecure Design: Parcial

| Item | Situação | Evidência | Pendência |
|---|---|---|---|
| Falha segura na inspeção | Atende | `inspecao.falha-reprova=${INSPECAO_FALHA_REPROVA:true}`: se câmera ou IA falharem, a peça é desviada | |
| Tempo do pulso do atuador limitado | Atende | `PUT /api/atuador/configuracao` valida `TEMPO_MIN_MS` e `TEMPO_MAX_MS` | |
| Intertravamento e parada de emergência cabeados | Não verificado | Depende do painel e da bancada | Executar os casos F-01 a F-07 do roteiro de bancada |
| Limiar de confiança com estado "revisão manual" | **Não atende** (SEC-15) | `ia-docker/api/main.py` usa `argmax` sem limiar | Implementar limiar e tratar baixa confiança como não aprovada |
| Imagem sem peça não vira "aprovada" | **Não atende** (SEC-15) | Teste `test_imagem_sem_peca_nao_vira_aprovada` com imagens preta, branca e ruído: `xfail` no código de origem | Checagem de brilho e variância, ou terceira classe |
| Modelo de ameaças (STRIDE) | **Não atende** | Não existe documento | Elaborar para as fronteiras celular ↔ Pi, Pi ↔ servidor e Pi ↔ ESP |

## A07: Authentication Failures: Parcial

| Item | Situação | Evidência | Pendência |
|---|---|---|---|
| Limite de tentativas de login | Atende | `LoginLimiter`: limite por chave (IP + e-mail) em janela configurável; 3 testes aprovados | Em memória: o contador é zerado ao reiniciar e não é compartilhado entre instâncias |
| Expiração do token | Atende | `seguranca.validade-token`; validade verificada em toda requisição | |
| Usuário relido do banco a cada requisição | Atende | Desativar o usuário tem efeito imediato | |
| Troca de senha | Atende | `POST /api/auth/senha` | |
| Política de senha | Parcial | Apenas tamanho mínimo de 8 caracteres | Exigir complexidade ou verificar contra listas de senhas comuns |
| Revogação e logout no servidor | **Não atende** | Token stateless, sem refresh token; logout só apaga o token no app | Aceitável com validade curta; registrar como risco residual |

## A08: Software or Data Integrity Failures: Não atende

| Item | Situação | Evidência | Pendência |
|---|---|---|---|
| Hash do modelo verificado na inicialização | **Não atende** (SEC-11) | `ia-docker/api/main.py` carrega `MODEL_PATH` sem checagem de hash | Registrar SHA-256 e recusar modelo divergente |
| Versão do modelo na resposta | **Não atende** | Resposta de `/predict` não inclui versão | Incluir `modelo_versao` e hash |
| Formato do modelo sem execução de código | Atende | TFLite (FlatBuffers) não executa código ao carregar | |
| Imagens de dependências com tag fixa | Parcial | `Dockerfile` usa `maven:3.9-eclipse-temurin-21` e `eclipse-temurin:21-jre` sem digest | Fixar digest da imagem |
| Migrações versionadas | **Não atende** | `ddl-auto=update` | Flyway |

## A09: Security Logging & Alerting Failures: Não atende

| Item | Situação | Evidência | Pendência |
|---|---|---|---|
| Tabela de auditoria | **Não atende** | Nenhuma ocorrência de "auditoria" no código Java | Registrar quem, quando, ação e resultado para login, troca de senha, acionamento manual e alteração de configuração |
| Log de tentativas de login | **Não atende** | `AuthController` e `LoginLimiter` não registram nada | Registrar falhas de login sem senha nem token |
| Logs sem dados sensíveis | Atende | Logs atuais não gravam senha nem token | Manter a regra ao criar novos logs |
| Alertas | **Não atende** | Não há | Definir alertas para falhas de login repetidas e perda de comunicação com a ESP |

## A10: Mishandling of Exceptional Conditions: Parcial

| Item | Situação | Evidência | Pendência |
|---|---|---|---|
| Tratamento global de exceções | Atende | `GlobalExceptionHandler` em `controller/` | |
| Respostas de erro sem stack trace | Atende | Respostas 401 e 403 em formato Problem JSON, sem detalhes internos | |
| API de IA não sobe sem modelo validado | Atende | `escolher_modelo()` lança `RuntimeError` se o arquivo não existir | |
| Falha da câmera ou da IA tratada como reprovada | Atende | Ver A06, `inspecao.falha-reprova` | |
| Imagem "bomba" (dimensões absurdas) | **Não atende** (SEC-14) | `ia-docker/api/main.py` captura apenas `UnidentifiedImageError` e `OSError`; teste `xfail` | Capturar `DecompressionBombError` e retornar 413; definir `Image.MAX_IMAGE_PIXELS` |

---

## Itens do calendário da disciplina

| Item pedido no calendário | Situação | Observação |
|---|---|---|
| Checklist OWASP Top 10:2025 | Parcial | Este documento |
| Hash de senha | Atende | BCrypt, A04 |
| Variáveis de ambiente (`.env`) | Parcial | Segredos e configuração lidos de `${...}`. O `.gitignore` da raiz não ignora `.env`; o do app ignora (`app-react-native/.gitignore:35`). Adicionar `.env` ao `.gitignore` da raiz. |
| Auditoria de dependências | Parcial | Executada nesta análise. Resultado: 97 vulnerabilidades no Python e 8 no npm. Maven pendente. |

## Prioridades de correção

1. **Atualizar dependências Python:** `pillow` 13.0.0, `fastapi` (e com ele `starlette`) e `python-multipart`. Reexecutar `pip-audit`.
2. **Restringir a API de IA:** publicar `127.0.0.1:8000` no `docker-compose.yml` e desativar `/docs` e `/openapi.json`.
3. **Restringir o acionamento manual** de `/api/atuador/*` ao perfil ADMIN.
4. **Adicionar testes de autorização** (401, 403 e 200) para cada endpoint.
5. **Implementar limiar de confiança** e tratamento de imagem sem peça (SEC-15).
6. **Verificar a integridade do modelo** por SHA-256 na inicialização (SEC-11).
7. **Atualizar o app** com `npx expo install --fix` e tratar as vulnerabilidades de `cross-spawn`, `shell-quote`, `ws` e `follow-redirects`.
8. **Criar `.github/workflows/ci.yml` e `dependabot.yml`**, e adicionar `.env` ao `.gitignore` da raiz.
9. **Usuário não-root no Dockerfile** do backend.
10. **Auditoria de acionamentos e de logins** (tabela `auditoria`).

## Reprodução

```bash
# API de IA
cd ia-docker/api
pip-audit -r requirements.txt

# App
cd app-react-native
npm audit --omit=dev

# Backend (Windows)
cd backend-spring-completo\backend-spring\demo
mvnw.cmd test
```
