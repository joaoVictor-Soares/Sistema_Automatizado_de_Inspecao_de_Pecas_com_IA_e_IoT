# Plano de correção de segurança

**Origem:** `CHECKLIST-OWASP-TOP10-2025.md` (análise de 04/12/2026, commit `87f7706`).
**Objetivo:** fechar os itens "Não atende" e "Parcial" do checklist, em ordem de risco e de custo.
**Como usar:** cada tarefa tem um critério de aceite verificável. Uma tarefa só é fechada quando o critério passar e a evidência estiver anexada ao commit ou ao PR correspondente.

## Prioridade

| Ordem | Risco | Tarefa | Ref. checklist | Esforço estimado |
|---|---|---|---|---|
| 1 | Alto | Atualizar dependências Python da API de IA | A03 | 1–2 h |
| 2 | Alto | Restringir a API de IA à interface local | A02, SEC-13 | 1 h |
| 3 | Alto | Limiar de confiança e tratamento de imagem sem peça | A06, SEC-15 | 0,5–1 dia |
| 4 | Alto | Restringir o acionamento manual do cilindro a ADMIN | A01 | 1 h |
| 5 | Médio | Testes de autorização 401, 403 e 200 por endpoint | A01, A07 | 0,5 dia |
| 6 | Médio | Verificação de hash do modelo na inicialização | A08, SEC-11 | 2 h |
| 7 | Médio | Tratar imagem "bomba" na API de IA | A10, SEC-14 | 1–2 h |
| 8 | Médio | Atualizar dependências do app | A03 | 2–4 h |
| 9 | Médio | CI com auditoria de dependências, Dependabot e `.gitignore` de `.env` na raiz | A03, A02 | 1–2 h |
| 10 | Médio | Usuário não-root no Dockerfile do backend; digest das imagens | A02, A08 | 1 h |
| 11 | Médio | Bean Validation nos DTOs de entrada | A05 | 2–3 h |
| 12 | Médio | Auditoria de login e de acionamentos (tabela `auditoria`) | A09 | 0,5–1 dia |
| 13 | Médio | Migrations com Flyway e `ddl-auto=validate` | A02, A08 | 0,5 dia |
| 14 | Baixo | TLS entre app e servidor | A04, SEC-01 | 0,5 dia (inclui certificado da rede) |
| 15 | Baixo | Política de senha com complexidade | A07 | 1 h |
| 16 | Baixo | Modelo de ameaças (STRIDE) das três fronteiras | A06 | 0,5–1 dia |
| 17 | Baixo | Definir a origem real do CORS | A02 | 0,5 h |

## Tarefas detalhadas

### 1. Dependências Python da API de IA
- **Arquivo:** `ia-docker/api/requirements.txt`.
- **Ação:** `pillow` para 13.0.0 ou superior. `fastapi` para uma versão que aceite `starlette` 1.3.1 ou superior. `python-multipart` para 0.0.31 ou superior.
- **Aceite:** `pip-audit -r requirements.txt` sem vulnerabilidades; `pytest` da API de IA continua passando.
- **Atenção:** `fastapi` 0.115.x fixa `starlette` abaixo de 0.42. Atualizar `fastapi` antes de `starlette` e rodar os testes.

### 2. Restringir a API de IA
- **Arquivos:** `ia-docker/docker-compose.yml` (linha da porta), `ia-docker/api/main.py` (comentário de execução).
- **Ação:** publicar `127.0.0.1:${IA_PORTA:-8000}:8000`. Em `main.py`, documentar `--host 127.0.0.1`. Passar `docs_url=None`, `redoc_url=None` e `openapi_url=None` ao criar o `FastAPI`, desde que o ambiente de produção seja definido por variável.
- **Aceite:** de outro dispositivo da rede, `curl http://<ip-do-pi>:8000/health` falha. O teste `test_exige_autenticacao` continua como `xfail` até a autenticação existir, ou é convertido se a restrição de rede bastar para o escopo.
- **Observação:** a Spring chama a API localmente na mesma Pi, então a restrição não afeta o fluxo.

### 3. Limiar de confiança e imagem sem peça
- **Arquivos:** `ia-docker/api/main.py`, `ia-docker/api/tests/test_main.py`.
- **Ação:**
  1. Acrescentar `LIMIAR_CONFIANCA` configurável por variável de ambiente.
  2. Se a confiança ficar abaixo do limiar, retornar `status = "revisao_manual"`.
  3. Checar brilho e variância mínimos antes da inferência e retornar `status = "sem_peca"`.
  4. No backend, tratar `revisao_manual` e `sem_peca` como não aprovadas.
- **Calibração:** definir o limiar sobre o conjunto de validação, não sobre o de treino. Registrar a escolha no relatório de métricas.
- **Aceite:** `test_baixa_confianca_nao_aprova_automaticamente` e `test_imagem_sem_peca_nao_vira_aprovada` deixam de ser `xfail` e passam. `InspecaoOrchestratorServiceTest` cobre o tratamento no backend.

### 4. Acionamento manual restrito a ADMIN
- **Arquivo:** `backend-spring-completo/backend-spring/demo/src/main/java/com/pi/demo/security/SecurityConfig.java`.
- **Ação:** acrescentar, antes de `requestMatchers("/api/**")`:
  ```java
  .requestMatchers(HttpMethod.POST, "/api/atuador/acionar").hasRole("ADMIN")
  .requestMatchers(HttpMethod.PUT, "/api/atuador/configuracao").hasRole("ADMIN")
  ```
- **Aceite:** teste de autorização (tarefa 5) com token de OPERADOR recebe 403 e com token de ADMIN recebe 200.

### 5. Testes de autorização
- **Arquivo novo:** `backend-spring-completo/backend-spring/demo/src/test/java/com/pi/demo/security/AutorizacaoEndpointsTest.java`.
- **Ação:** `@SpringBootTest` com `MockMvc`. Para cada endpoint de `controller/`, testar: sem token → 401; token de OPERADOR em endpoint de ADMIN → 403; token válido no perfil correto → 2xx.
- **Aceite:** `mvnw.cmd test` passa com todos os casos. Saída registrada em `docs/qualidade/evidencias/backend/`.

### 6. Verificação do hash do modelo
- **Arquivos:** `ia-docker/api/main.py`, `ia-docker/api/requirements.txt` (sem alteração).
- **Ação:** variável `MODEL_SHA256` opcional. Na inicialização, calcular o SHA-256 de `MODEL_PATH` e recusar subir se divergir. Incluir `modelo_versao` (os 12 primeiros caracteres do hash) na resposta de `/predict`.
- **Aceite:** teste com modelo alterado (um byte) falha na inicialização. `/predict` retorna `modelo_versao`.

### 7. Imagem "bomba"
- **Arquivo:** `ia-docker/api/main.py`.
- **Ação:** definir `Image.MAX_IMAGE_PIXELS` com um limite compatível com a câmera (exemplo: 20 Mpx). Capturar `Image.DecompressionBombError` e retornar 413.
- **Aceite:** `test_imagem_com_dimensoes_absurdas_retorna_4xx` deixa de ser `xfail` e passa.

### 8. Dependências do app
- **Arquivos:** `app-react-native/package.json`, `package-lock.json`.
- **Ação:** `npx expo install --fix`. Para as dependências transitivas (`cross-spawn`, `shell-quote`, `ws`, `follow-redirects`, `terser`, `minimatch`), usar `overrides` no `package.json` apontando para versões corrigidas. **Não aplicar** `npm audit fix --force`: a sugestão reduz o `expo` para a versão 52.
- **Aceite:** `npm audit --omit=dev` sem vulnerabilidades críticas ou altas. `npm test` passa (41 testes da suíte de serviços).

### 9. CI e Dependabot
- **Arquivos novos:** `.github/workflows/ci.yml` e `.github/dependabot.yml`.
- **Ação:** o workflow executa `pip-audit`, `npm audit --omit=dev` e `pytest` da API de IA. Dependabot para `npm`, `pip`, `maven` e `docker`.
- **Também:** adicionar `.env` e `.env.*` ao `.gitignore` da raiz, com exceção de `.env.example`.
- **Aceite:** primeiro PR com o workflow verde. `git check-ignore .env` retorna o padrão da raiz.

### 10. Dockerfile do backend
- **Arquivo:** `backend-spring-completo/backend-spring/demo/Dockerfile`.
- **Ação:** criar usuário sem privilégios e usar `USER` antes do `ENTRYPOINT`. Fixar a imagem base por digest, por exemplo `eclipse-temurin:21-jre@sha256:...`.
- **Aceite:** `docker run --rm <imagem> id -u` retorna valor diferente de 0.

### 11. Bean Validation
- **Arquivos:** DTOs em `backend-spring-completo/backend-spring/demo/src/main/java/com/pi/demo/dto/`.
- **Ação:** adicionar `spring-boot-starter-validation` ao `pom.xml` (hoje ausente). Anotar `@NotBlank`, `@Size` e `@Min`/`@Max` nos DTOs de entrada e `@Valid` nos parâmetros dos controllers.
- **Aceite:** teste com corpo inválido retorna 400, não 500.

### 12. Auditoria
- **Arquivos:** entidade nova `Auditoria`, repositório, serviço `AuditoriaService`.
- **Ação:** registrar: login (sucesso e falha, sem senha), troca de senha, acionamento manual, alteração de configuração, criação e remoção de usuário. Campos: quando, usuário, ação, alvo, resultado, IP.
- **Aceite:** teste confirma que um login falho gera registro e que a senha não aparece em nenhum campo.

### 13. Flyway
- **Arquivos:** `pom.xml`, `src/main/resources/db/migration/`.
- **Ação:** gerar a migração inicial a partir do DER (`docs/der.txt`). Trocar `ddl-auto` para `validate`.
- **Aceite:** a aplicação sobe com banco vazio aplicando as migrações.

### 14. TLS
- **Arquivos:** `app-react-native/.env.example`, configuração do servidor.
- **Ação:** certificado da rede interna (CA própria ou certificado válido para um nome interno). Trocar `http://` por `https://` no `.env.example`.
- **Aceite:** `curl https://...` com a CA instalada responde. O app recusa conexão sem TLS em build de produção.

### 15 a 17. Itens de baixo risco
- **Política de senha:** exigir ao menos uma letra e um número, e recusar senhas da lista de senhas comuns.
- **Modelo de ameaças:** documento `docs/seguranca/MODELO-DE-AMEACAS.md` com as fronteiras celular ↔ Pi, Pi ↔ servidor e Pi ↔ ESP8266, e as ameaças STRIDE de cada uma.
- **CORS:** trocar o padrão `*` por lista explícita em `CORS_ORIGENS`.

## Riscos aceitos (a registrar no relatório final)

- **Token sem revogação:** a validade curta mitiga. Aceito até existir refresh token.
- **Rate limit em memória:** o contador é zerado ao reiniciar. Aceito para uma única instância.
- **Sem DAST:** não há ambiente de teste com o sistema completo. Registrar como limitação.

## Reexecução da análise

Depois das tarefas 1 a 8, refazer:

1. `pip-audit` e `npm audit --omit=dev`, salvando a saída em `docs/qualidade/evidencias/seguranca/`.
2. `mvnw.cmd verify` com JaCoCo.
3. Atualizar o checklist (`CHECKLIST-OWASP-TOP10-2025.md`) com as novas situações.
