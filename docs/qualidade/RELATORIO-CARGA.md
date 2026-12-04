# Relatório de teste de carga

**Projeto:** Sistema Automatizado de Inspeção de Peças com IA e IoT
**Data da medição:** 04/12/2026
**Status:** API de IA medida. Backend Spring e Raspberry Pi 4 **não medidos** (ver seção 6).

---

## 1. Objetivo

Verificar como a API de inspeção (`ia-docker/api`, endpoint `POST /predict`) se comporta com requisições simultâneas: vazão, latência, taxa de erro e consumo de memória. A pergunta prática é se a classificação de uma peça termina antes de a próxima peça chegar à região de inspeção, na esteira.

## 2. Ambiente de medição

| Item | Valor |
|---|---|
| Servidor | `uvicorn main:app` (1 processo, 1 worker), FastAPI 0.165, Python 3.13 |
| Modelo | `ia-docker/modelos/modelo_producao.tflite` (o modelo validado pelo portão de qualidade) |
| Refinamento | ligado (`REFINAR=true`): localiza a tampa, foca, recorta e amplia antes da classificação |
| Máquina | contêiner de análise em nuvem, **não é a Raspberry Pi 4** |
| Cliente | script `ia-docker/api/carga/teste_carga.py` (httpx assíncrono), na mesma máquina do servidor |

**Atenção:** cliente e servidor dividem a mesma máquina, então o cliente disputa CPU com a API. Os números são **uma referência de capacidade relativa**, não o desempenho na Raspberry Pi 4. A medição na Pi deve ser repetida com o mesmo script (seção 7).

## 3. Cenário

- Requisições: `POST /predict` (multipart), uma imagem por requisição.
- Imagens: 120 imagens reais do dataset do repositório (`ia-docker/dados`), sorteadas com semente fixa (42) e reutilizadas em rodada.
- Níveis de concorrência: 1, 2, 4 e 8 requisições simultâneas.
- Volume: 300 requisições por nível (1.200 no total).
- Critério de sucesso: resposta HTTP 200 em todas as requisições.

## 4. Resultados

Medição de `2026-12-04 19:02` (arquivo `docs/qualidade/evidencias/ia/carga-ia-sandbox.json`). Latências em milissegundos.

| Concorrência | Requisições | Vazão (req/s) | Média | p50 | p95 | p99 | Máx. | Erros |
|---|---|---|---|---|---|---|---|---|
| 1 | 300 | 82,11 | 12,2 | 11,5 | 14,9 | 17,7 | 18,4 | 0 |
| 2 | 300 | 122,13 | 16,3 | 16,0 | 21,8 | 24,6 | 28,1 | 0 |
| 4 | 300 | 135,02 | 29,5 | 28,6 | 42,8 | 51,7 | 60,3 | 0 |
| 8 | 300 | 134,28 | 59,1 | 58,3 | 81,0 | 90,0 | 104,8 | 0 |

![Vazão e latência por concorrência](evidencias/ia/carga-ia-sandbox.png)

**Memória:** o processo do servidor ficou entre 156 MB e 160 MB durante a rodada (medido com `ps`).

**Taxa de erro:** 0% em todos os níveis (1.200 requisições, todas com HTTP 200).

## 5. Interpretação

1. **A inferência é serializada.** O interpretador TFLite não é thread-safe, e o código usa um `Lock` em volta da inferência. Por isso a vazão sobe de 82 para cerca de 135 req/s e depois estaciona: acima de 4 requisições simultâneas, o ganho de vazão some e só a latência cresce.
2. **Latência cresce de forma previsível.** Com concorrência 8, a latência média é de cerca de 59 ms, aproximadamente 5 vezes a de uma requisição isolada (12 ms), que é o esperado para uma fila com um atendente.
3. **Folga para a esteira.** Uma peça por requisição, em fila de no máximo 1, é atendida em cerca de 12 ms neste ambiente. Na Pi 4, o tempo de inferência deve ser maior, por isso a medição na Pi é obrigatória antes de dimensionar a velocidade da esteira.
4. **Estabilidade.** Nenhuma falha ou timeout em 1.200 requisições, e memória estável (sem crescimento entre o início e o fim da rodada).

## 6. Limites e o que não foi medido

- **Raspberry Pi 4:** não medida. O CPU da Pi é bem mais lento, e a latência real deve ser várias vezes a desta medição.
- **Backend Spring:** não medido sob carga. O backend depende de PostgreSQL, câmera e ESP8266 reais, que não existem neste ambiente. O cenário de carga do backend (login, consulta de status, eventos SSE, disparo de inspeção) fica como plano na seção 7.
- **Duração:** rodadas curtas (menos de 2 s cada). Não há teste de longa duração (horas), que mostraria aquecimento, vazamento de memória e limite térmico.
- **Carga realista:** o script envia uma imagem por vez, sem a câmera. Não mede o caminho completo câmera → backend → IA → ESP.
- **Ponto único de falha:** a API é um único processo. Não há teste de queda e reinício.

## 7. Como repetir na Raspberry Pi 4

Na Pi, com a API rodando (o `uvicorn` ou o contêiner `ia-docker`):

```bash
cd ~/Sistema_Automatizado_de_Inspecao_de_Pecas_com_IA_e_IoT/ia-docker/api
pip install httpx
python carga/teste_carga.py --url http://127.0.0.1:8000 --niveis 1,2,4,8 --requisicoes 300 \
    --limite-imagens 120 --saida carga/resultado_pi4.json
```

Anote também a memória (`free -h`) e a temperatura durante a rodada (`vcgencmd measure_temp`). Se a temperatura passar de 80 °C, há estrangulamento térmico e os números não representam o uso normal.

**Cenário do backend (plano, não executado):** com o backend e o banco na Pi, medir com `k6` ou `locust`:
1. `POST /api/auth/login` (com limite de tentativas);
2. `GET /api/inspecao/status` e `GET /api/inspecao/coleta` a cada 1 s por 10 usuários simultâneos;
3. `GET /api/eventos?depois=0` para polling;
4. `POST /api/inspecao/disparar` com a câmera real, em série, para medir o ciclo completo.

Critérios sugeridos: p95 abaixo de 500 ms nas consultas de status, nenhum erro 5xx e tempo do ciclo completo (câmera → IA → resposta) menor que o intervalo entre peças na esteira.
