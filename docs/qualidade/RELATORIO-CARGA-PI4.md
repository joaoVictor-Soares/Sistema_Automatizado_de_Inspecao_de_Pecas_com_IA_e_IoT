# Relatório de carga na Raspberry Pi 4

**Projeto:** Sistema Automatizado de Inspeção de Peças com IA e IoT
**Status:** medido na Raspberry Pi 4 (API de IA). Backend Spring e ciclo completo com câmera e ESP8266 **não medidos**.
**Evidências:** `docs/qualidade/evidencias/carga/resultado-pi4.json` (Pi 4) e `resultado-ia-sandbox.json` (contêiner de análise em nuvem).
**Relação com o relatório anterior:** `RELATORIO-CARGA.md` mede a mesma API no contêiner de análise. Este documento compara as duas medições.

---

## 1. Objetivo

Medir o tempo de inferência da API de IA na Raspberry Pi 4, máquina real do sistema, e verificar se o tempo de uma classificação cabe no intervalo entre duas peças na esteira.

## 2. Ambiente

| Item | Valor |
|---|---|
| Equipamento | Raspberry Pi 4, usuário `usuario`, host `pi4termo` |
| Sistema | Debian 13 (trixie) |
| Python | 3.11 (mesma versão do `ia-docker/api/Dockerfile`), via `uv`. *Confirmar a versão exata usada.* |
| Dependências | `ia-docker/api/requirements.txt` (fastapi 0.115.6, pillow 11.0.0, numpy 1.26.4, ai-edge-litert 2.3.0) e `httpx` |
| Servidor | `uvicorn main:app --host 127.0.0.1 --port 8000`, 1 processo |
| Modelo | `ia-docker/modelos/modelo_producao.tflite` (*SHA-256 a confirmar: deve começar com `236e05f6`*) |
| Refinamento | ligado (`REFINAR=true`) |
| Cliente | `carga/teste_carga.py`, executado **na própria Pi**, mesmo dispositivo do servidor |
| Temperatura, `get_throttled`, memória | ver seção 5 |

**Nota de medição:** cliente e servidor dividem os 4 núcleos da Pi. Isso influencia a latência, principalmente no nível de concorrência 1, em que o cliente compete com a inferência por CPU.

## 3. Cenário

Idêntico ao da medição em nuvem:

- `POST /predict`, uma imagem por requisição, multipart.
- 120 imagens reais do dataset, sorteadas com semente 42.
- Concorrência: 1, 2, 4 e 8.
- 300 requisições por nível.
- Critério de sucesso: HTTP 200 em todas.

## 4. Resultados na Raspberry Pi 4

Latências em milissegundos. Arquivo: `evidencias/carga/resultado-pi4.json`.

| Concorrência | Requisições | Duração (s) | Vazão (req/s) | Média | p50 | p95 | p99 | Máx. | Erros |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 300 | 34,07 | 8,80 | 113,5 | 109,3 | 141,7 | 177,2 | 186,8 | 0 |
| 2 | 300 | 20,13 | 14,90 | 133,9 | 129,2 | 159,7 | 243,5 | 254,7 | 0 |
| 4 | 300 | 18,67 | 16,07 | 247,6 | 247,3 | 259,1 | 303,9 | 332,0 | 0 |
| 8 | 300 | 18,71 | 16,03 | 493,4 | 494,4 | 507,5 | 557,6 | 672,9 | 0 |

**Taxa de erro:** 0% em todos os níveis (1.200 requisições, todas HTTP 200).

## 5. Condições da Pi durante a rodada

| Medição | Temperatura | `get_throttled` | Memória (`free -h`) |
|---|---|---|---|
| Antes da rodada | 50,1 °C | `0x0` | 328 MiB usados de 3,7 GiB; 2,5 GiB livres |
| Depois da rodada | 64,2 °C | `0x0` | não medido |

- `get_throttled = 0x0` antes e depois: sem estrangulamento por tensão nem por temperatura registrado nesses dois instantes.
- A temperatura subiu 14 °C durante a rodada. Só temos os dois pontos (início e fim), então o pico real pode ter sido maior que 64,2 °C. Para fechar, rodar o `vcgencmd measure_temp` em intervalos durante a carga.
- A memória do sistema foi medida antes do teste. A memória do processo da API não foi medida; registrar com `ps -o rss -p <pid>` na próxima rodada.
- **Data da medição:** o arquivo traz `gerado_em: 2026-12-01 19:19`, mas a data de hoje é 04/12/2026. Confirmar com `date` na Pi.

## 6. Comparação com a medição em nuvem

| Concorrência | p95 nuvem (ms) | p95 Pi 4 (ms) | Fator de latência (Pi / nuvem) | Vazão nuvem (req/s) | Vazão Pi (req/s) | Fator de vazão (nuvem / Pi) |
|---|---|---|---|---|---|---|
| 1 | 14,9 | 141,7 | 9,5× | 82,11 | 8,80 | 9,3× |
| 2 | 21,8 | 159,7 | 7,3× | 122,13 | 14,90 | 8,2× |
| 4 | 42,8 | 259,1 | 6,1× | 135,02 | 16,07 | 8,4× |
| 8 | 81,0 | 507,5 | 6,3× | 134,28 | 16,03 | 8,4× |

Leitura: a Pi é de 6 a 9 vezes mais lenta que o contêiner de análise. A vazão máxima na Pi fica em cerca de 16 req/s, a partir de concorrência 4. Acima disso, só a latência cresce, porque o interpretador TFLite roda em um `Lock` (uma inferência por vez).

## 7. Critérios de aceite

| Critério | Limite | Resultado |
|---|---|---|
| Taxa de erro | 0% em todos os níveis | **Atende** (0% em todos) |
| p95 com concorrência 1 | menor que o intervalo mínimo entre peças na esteira | **Pendente:** intervalo da esteira ainda não definido |
| Temperatura máxima | menor que 80 °C | **Atende nos dois pontos medidos** (50,1 °C e 64,2 °C); pico durante a rodada não medido |
| `get_throttled` durante a rodada | `0x0` | **Atende** antes e depois (`0x0`) |

**Intervalo entre peças:** ____ ms. A inferência acontece por peça, então a folga é o intervalo menos o tempo de captura da câmera e o tempo de resposta do ESP. Com p95 de 141,7 ms em concorrência 1, a Pi suporta cerca de 7 peças por segundo no caso conservador (1 ÷ p95), ou 8,8 pela vazão medida em concorrência 1. Esses valores não contam a captura da câmera nem a comunicação com o ESP.

## 8. Conclusão

- A API de IA na Pi responde a todas as requisições, sem erros, em todos os níveis testados, sem estrangulamento térmico ou de tensão nos dois pontos medidos.
- Com uma peça por vez (concorrência 1), o p95 é de 141,7 ms. A capacidade da Pi para inspeção em série é de cerca de 8 a 9 peças por segundo, e a saturação ocorre a partir de 16 req/s.
- A velocidade da esteira só pode ser dimensionada depois de definido o intervalo entre peças e somado o tempo de captura e de comunicação com o ESP, que ainda não foram medidos.
- Concorrência esperada em produção: 1. Não ultrapassar 2 requisições simultâneas na operação, porque a latência já cresce sem ganho de vazão relevante.

## 9. Limites

- Uma Pi 4 específica, com a fonte e o cartão de memória usados na bancada.
- Rodadas de cerca de 20 a 35 s por nível. Não há teste de longa duração, que mostraria aquecimento e vazamento de memória.
- O cliente roda na mesma Pi, o que aumenta a latência no nível 1.
- Não mede o caminho completo câmera → backend → IA → ESP8266.
- Backend Spring sob carga: plano na seção 7 de `RELATORIO-CARGA.md`, ainda não executado.
