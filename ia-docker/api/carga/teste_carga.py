"""Teste de carga da API de inspecao (POST /predict) com imagens reais do dataset.

Uso (com a API rodando, ex.: uvicorn main:app --port 8000):
    python carga/teste_carga.py --url http://127.0.0.1:8000 --niveis 1,2,4,8 --requisicoes 60 \
        --saida carga/resultado.json

Mede, para cada nivel de concorrencia: vazao (req/s), latencia p50/p95/p99/max e taxa de erro.
Requer: httpx (pip install httpx).
"""
import argparse
import asyncio
import json
import random
import statistics
import time
from pathlib import Path

import httpx

RAIZ_IA = Path(__file__).resolve().parents[2]  # pasta ia-docker/


def carregar_imagens(limite: int) -> list[bytes]:
    arquivos = sorted((RAIZ_IA / "dados").rglob("*.png"))
    arquivos = [a for a in arquivos if "debug" not in a.parts]
    if not arquivos:
        raise SystemExit("nenhuma imagem encontrada em ia-docker/dados")
    random.Random(42).shuffle(arquivos)
    return [a.read_bytes() for a in arquivos[:limite]]


def percentil(valores: list[float], p: float) -> float:
    if not valores:
        return float("nan")
    ordenados = sorted(valores)
    k = (len(ordenados) - 1) * p / 100
    f, c = int(k), min(int(k) + 1, len(ordenados) - 1)
    return ordenados[f] + (ordenados[c] - ordenados[f]) * (k - f)


async def rodar_nivel(url: str, imagens: list[bytes], concorrencia: int, total: int) -> dict:
    latencias, erros, codigos = [], 0, {}
    semaforo = asyncio.Semaphore(concorrencia)
    limites = httpx.Limits(max_connections=concorrencia, max_keepalive_connections=concorrencia)

    async with httpx.AsyncClient(base_url=url, timeout=60, limits=limites) as cliente:
        async def uma(i: int):
            nonlocal erros
            async with semaforo:
                inicio = time.perf_counter()
                try:
                    r = await cliente.post("/predict",
                                           files={"file": (f"{i}.png", imagens[i % len(imagens)], "image/png")})
                    codigos[r.status_code] = codigos.get(r.status_code, 0) + 1
                    if r.status_code != 200:
                        erros += 1
                except httpx.HTTPError:
                    erros += 1
                    codigos["excecao"] = codigos.get("excecao", 0) + 1
                latencias.append((time.perf_counter() - inicio) * 1000)

        inicio_total = time.perf_counter()
        await asyncio.gather(*(uma(i) for i in range(total)))
        duracao = time.perf_counter() - inicio_total

    return {
        "concorrencia": concorrencia,
        "requisicoes": total,
        "duracao_s": round(duracao, 2),
        "vazao_req_s": round(total / duracao, 2),
        "latencia_media_ms": round(statistics.fmean(latencias), 1),
        "latencia_p50_ms": round(percentil(latencias, 50), 1),
        "latencia_p95_ms": round(percentil(latencias, 95), 1),
        "latencia_p99_ms": round(percentil(latencias, 99), 1),
        "latencia_max_ms": round(max(latencias), 1),
        "erros": erros,
        "taxa_erro_pct": round(100 * erros / total, 2),
        "codigos_http": {str(k): v for k, v in codigos.items()},
    }


async def main_async(args):
    imagens = carregar_imagens(args.limite_imagens)
    async with httpx.AsyncClient(base_url=args.url, timeout=10) as c:
        saude = (await c.get("/health")).json()
    resultados = []
    for nivel in [int(n) for n in args.niveis.split(",")]:
        print(f"concorrencia={nivel} ...", flush=True)
        res = await rodar_nivel(args.url, imagens, nivel, args.requisicoes)
        print(json.dumps(res, ensure_ascii=False), flush=True)
        resultados.append(res)
    saida = {"url": args.url, "saude": saude, "imagens_usadas": len(imagens),
             "niveis": resultados, "gerado_em": time.strftime("%Y-%m-%d %H:%M:%S")}
    Path(args.saida).write_text(json.dumps(saida, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"salvo em {args.saida}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--url", default="http://127.0.0.1:8000")
    p.add_argument("--niveis", default="1,2,4,8")
    p.add_argument("--requisicoes", type=int, default=60)
    p.add_argument("--limite-imagens", type=int, default=60)
    p.add_argument("--saida", default="carga/resultado.json")
    asyncio.run(main_async(p.parse_args()))


if __name__ == "__main__":
    main()
