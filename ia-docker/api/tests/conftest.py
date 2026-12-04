import os
from pathlib import Path

import cv2
import numpy as np
import pytest

IA_DOCKER = Path(__file__).resolve().parents[2]  # pasta ia-docker/
MODELO = IA_DOCKER / "modelos" / "modelo_producao.tflite"

# main.py le estas variaveis no import: definir antes de importar a API
os.environ.setdefault("MODEL_PATH", str(MODELO))
os.environ.setdefault("REFINAR", "true")


def imagem_sintetica(cor_fundo=(255, 255, 255), cor_tampa=(60, 200, 80), tamanho=(480, 640)):
    """Imagem com uma tampa verde circular sobre fundo liso (esteira)."""
    img = np.full((tamanho[0], tamanho[1], 3), cor_fundo, dtype=np.uint8)
    cv2.circle(img, (tamanho[1] // 2, tamanho[0] // 2), 120, cor_tampa, -1)
    ok, buf = cv2.imencode(".jpg", img)
    assert ok
    return buf.tobytes()


def imagem_dataset():
    """Uma imagem real do dataset do repositorio (pula o teste se nao existir)."""
    for pasta in ("dados/aprovada_refinada", "dados/reprovada_refinada"):
        candidatos = sorted((IA_DOCKER / pasta).glob("*.png"))
        if not candidatos:
            candidatos = sorted((IA_DOCKER / pasta / "debug").glob("*.png"))
        if candidatos:
            return candidatos[0].read_bytes()
    pytest.skip("dataset de imagens nao encontrado")


@pytest.fixture(scope="session")
def client():
    from fastapi.testclient import TestClient
    import main

    with TestClient(main.app) as c:
        yield c
