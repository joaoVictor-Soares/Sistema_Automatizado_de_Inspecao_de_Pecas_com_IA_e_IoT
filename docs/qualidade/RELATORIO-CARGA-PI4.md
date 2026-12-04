# Relatório de carga na Raspberry Pi 4

**Projeto:** Sistema Automatizado de Inspeção de Peças com IA e IoT
**Status:** **não medido.** Este relatório define o procedimento e a tabela de resultados. Os números serão preenchidos após a execução na Pi 4 real.
**Relação com o relatório anterior:** `RELATORIO-CARGA.md` mede a API de IA em um contêiner de análise em nuvem. Este documento mede o mesmo cenário na máquina de produção. Os dois devem ser comparados na conclusão.

---

## 1. Objetivo

Medir o tempo de inferência da API de IA na Raspberry Pi 4, que é a máquina real do sistema, e verificar se o tempo de uma classificação cabe no intervalo entre duas peças na esteira.

## 2. Ambiente (preencher na execução)

| Item | Valor |
|---|---|
| Modelo da Pi | Raspberry Pi 4 Model B, RAM: ____ GB |
| Sistema | Debian 13 (trixie), kernel: ____ |
| Python | ____ |
| FastAPI / uvicorn | ____ / ____ |
| Modelo | `modelo_producao.tflite`, SHA-256: ____ |
| Refinamento | `REFINAR=true` |
| Modo de execução | uvicorn direto **ou** contêiner `ia-docker` (escolher um e manter) |
| Temperatura ambiente | ____ °C |
| Fonte de alimentação | ____ (ver nota de alimentação) |
| Cliente | mesmo script `carga/teste_carga.py`, executado na própria Pi |

**Nota de medição:** cliente e servidor dividem a Pi. Isso influencia os números. A alternativa é executar o cliente em outro computador da rede, mas isso mede também a latência da rede. Registrar a opção escolhida.

**Nota de alimentação:** a Pi está ligada na fonte de 5 V 3 A? A queda de tensão causa estrangulamento (`vcgencmd get_throttled` diferente de `0x0`). Registrar o valor antes e depois da rodada.

## 3. Cenário

Idêntico ao da medição em nuvem, para permitir comparação direta:

- `POST /predict`, uma imagem por requisição, multipart.
- 120 imagens reais do dataset, sorteadas com semente 42.
- Concorrência: 1, 2, 4 e 8 requisições simultâneas.
- 300 requisições por nível.
- Critério de sucesso: HTTP 200 em todas as requisições.

## 4. Procedimento

Na Pi, com a API rodando:

```bash
cd ~/Sistema_Automatizado_de_Inspecao_de_Pecas_com_IA_e_IoT/ia-docker/api
source venv/bin/activate        # ou o ambiente usado
pip install httpx
vcgencmd get_throttled           # registrar antes
free -h                          # registrar antes
python carga/teste_carga.py --url http://127.0.0.1:8000 --niveis 1,2,4,8 --requisicoes 300 \
    --limite-imagens 120 --saida carga/resultado_pi4.json
vcgencmd get_throttled           # registrar depois
vcgencmd measure_temp            # registrar depois
free -h                          # registrar depois
```

Copiar o arquivo `carga/resultado_pi4.json` para `docs/qualidade/evidencias/carga/` e fazer commit com a data da medição.

**Para montar a tabela a partir do JSON:**

```bash
python3 -c "
import json
d = json.load(open('carga/resultado_pi4.json'))
print('| Concorrência | Requisições | Vazão (req/s) | Média | p50 | p95 | p99 | Máx. | Erros |')
print('|---|---|---|---|---|---|---|---|---|')
for n in d['niveis']:
    print(f\"| {n['concorrencia']} | {n['requisicoes']} | {n['vazao_req_s']:.2f} | {n['latencia_media_ms']:.1f} | {n['latencia_p50_ms']:.1f} | {n['latencia_p95_ms']:.1f} | {n['latencia_p99_ms']:.1f} | {n['latencia_max_ms']:.1f} | {n['erros']} |\")
"
```

## 5. Resultados

*Preencher após a execução.*

| Concorrência | Requisições | Vazão (req/s) | Média (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Máx. (ms) | Erros |
|---|---|---|---|---|---|---|---|---|
| 1 | 300 | | | | | | | |
| 2 | 300 | | | | | | | |
| 4 | 300 | | | | | | | |
| 8 | 300 | | | | | | | |

**Memória do processo da API:** ____ MB (pico), medido com `ps -o rss -p <pid>`.

**Temperatura:** início ____ °C, fim ____ °C, máximo ____ °C.

**`vcgencmd get_throttled`:** antes ____, depois ____. Valor diferente de `0x0` indica estrangulamento por tensão ou temperatura, e os números não representam o uso normal.

## 6. Comparação com a medição em nuvem

*Preencher após a execução.*

| Concorrência | p95 nuvem (ms) | p95 Pi 4 (ms) | Fator (Pi / nuvem) |
|---|---|---|---|
| 1 | 14,9 | | |
| 4 | 42,8 | | |
| 8 | 81,0 | | |

## 7. Critérios de aceite

| Critério | Limite | Resultado |
|---|---|---|
| Taxa de erro | 0% em todos os níveis | |
| p95 com concorrência 1 | menor que o intervalo mínimo entre peças na esteira | |
| Temperatura máxima | menor que 80 °C | |
| `get_throttled` durante a rodada | `0x0` | |

**Intervalo entre peças:** ____ ms (definir pela velocidade da esteira e pelo espaçamento das peças). A inferência é feita por peça, então a folga para a esteira é o intervalo menos o tempo de captura da câmera e o tempo de resposta do ESP.

## 8. Conclusão

*Preencher após a execução.* Dizer se a Pi suporta a velocidade pretendida da esteira com folga, e qual nível de concorrência não deve ser ultrapassado na operação real. Como a inspeção envia uma peça por vez, a concorrência esperada em produção é 1.

## 9. Limites

- Medição de uma Pi 4 específica, com a fonte e o cartão de memória usados na bancada.
- Rodadas curtas (menos de 1 minuto por nível). Não há teste de longa duração, que mostraria aquecimento e possível vazamento de memória.
- Não mede o caminho completo câmera → backend → IA → ESP8266. Esse caminho depende do backend e do hardware, e fica para a medição do ciclo de inspeção.
- Backend Spring sob carga: plano na seção 7 de `RELATORIO-CARGA.md`, ainda não executado.
