"""Testes da API de inspecao (ia-docker/api/main.py), com o modelo de producao real."""
import base64
import struct
import zlib

import numpy as np
import pytest

import main
from conftest import imagem_dataset, imagem_sintetica


# ---------------------------------------------------------------- saude / ciclo de vida
def test_health_com_modelo_carregado(client):
    r = client.get("/health")
    assert r.status_code == 200
    corpo = r.json()
    assert corpo["status"] == "ok"
    assert corpo["model_loaded"] is True
    assert corpo["modelo"].endswith("modelo_producao.tflite")


def test_sobe_falha_sem_modelo(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "MODEL_PATH", str(tmp_path / "nao_existe.tflite"))
    with pytest.raises(RuntimeError):
        main.escolher_modelo()


def test_predict_retorna_503_sem_interpretador(client, monkeypatch):
    monkeypatch.setattr(main.state, "interpreter", None)
    r = client.post("/predict", files={"file": ("a.jpg", imagem_sintetica(), "image/jpeg")})
    assert r.status_code == 503


# ---------------------------------------------------------------- inferencia
def test_resposta_tem_estrutura_e_probabilidades_somam_100(client):
    r = client.post("/predict", files={"file": ("a.jpg", imagem_sintetica(), "image/jpeg")})
    assert r.status_code == 200
    corpo = r.json()
    assert set(corpo) == {"status", "confianca", "probabilidades", "acao"}
    assert corpo["status"] in main.CLASSES
    assert set(corpo["probabilidades"]) == set(main.CLASSES)
    assert sum(corpo["probabilidades"].values()) == pytest.approx(100.0, abs=0.1)
    assert corpo["confianca"] == pytest.approx(max(corpo["probabilidades"].values()), abs=0.01)


@pytest.mark.parametrize("status", main.CLASSES)
def test_acao_corresponde_ao_status(status):
    assert main.ACOES[status]
    if status == "reprovadas":
        assert "DESVIAR" in main.ACOES[status].upper() or "SIMPLES" in main.ACOES[status].upper()
    else:
        assert "DUPLA" in main.ACOES[status].upper()


def test_predict_com_imagem_real_do_dataset(client):
    r = client.post("/predict", files={"file": ("real.png", imagem_dataset(), "image/png")})
    assert r.status_code == 200
    assert r.json()["status"] in main.CLASSES


def test_predict_base64_aceita_base64_puro_e_data_url(client):
    dados = base64.b64encode(imagem_sintetica()).decode()
    puro = client.post("/predict/base64", json={"image": dados})
    data_url = client.post("/predict/base64", json={"image": "data:image/jpeg;base64," + dados})
    assert puro.status_code == 200 and data_url.status_code == 200
    assert puro.json()["status"] == data_url.json()["status"]


# ---------------------------------------------------------------- entradas invalidas
def test_arquivo_vazio_retorna_400(client):
    r = client.post("/predict", files={"file": ("vazio.jpg", b"", "image/jpeg")})
    assert r.status_code == 400


def test_nao_imagem_retorna_400(client):
    r = client.post("/predict", files={"file": ("texto.jpg", b"isto nao e uma imagem", "image/jpeg")})
    assert r.status_code == 400


def test_base64_invalido_retorna_400(client):
    r = client.post("/predict/base64", json={"image": "%%%nao-e-base64%%%"})
    assert r.status_code == 400


def test_upload_acima_de_10mb_retorna_413(client):
    grande = b"0" * (main.MAX_UPLOAD_BYTES + 10)
    r = client.post("/predict", files={"file": ("grande.jpg", grande, "image/jpeg")})
    assert r.status_code == 413


def test_base64_acima_de_10mb_retorna_413(client):
    grande = base64.b64encode(b"0" * (main.MAX_UPLOAD_BYTES + 10)).decode()
    r = client.post("/predict/base64", json={"image": grande})
    assert r.status_code == 413


# ---------------------------------------------------------------- funcoes internas
def test_decodificar_rejeita_bytes_invalidos():
    from fastapi import HTTPException

    with pytest.raises(HTTPException) as erro:
        main.decodificar(b"nao e imagem")
    assert erro.value.status_code == 400


def test_preprocess_gera_tensor_180x180_rgb():
    entrada = main.preprocess(imagem_sintetica())
    assert entrada.shape == (1, 180, 180, 3)
    assert entrada.dtype == np.float32


def test_refinamento_desligado_mantem_a_inferencia(client, monkeypatch):
    monkeypatch.setattr(main, "REFINAR", False)
    r = client.post("/predict", files={"file": ("a.jpg", imagem_sintetica(), "image/jpeg")})
    assert r.status_code == 200


# ---------------------------------------------------------------- falhas conhecidas (xfail strict)
# Cada teste descreve o comportamento CORRETO que a API ainda nao tem. Quando o defeito for
# corrigido, o xfail deixa de valer e o teste precisa ter a marcacao removida.

@pytest.mark.parametrize("nome,imagem", [
    ("preta", np.zeros((480, 640, 3), dtype=np.uint8)),
    ("branca", np.full((480, 640, 3), 255, dtype=np.uint8)),
    ("ruido", np.random.default_rng(1).integers(0, 256, (480, 640, 3), dtype=np.uint8)),
])
def test_imagem_sem_peca_nao_vira_aprovada(client, nome, imagem):
    """Entradas sem peca nao podem ser aprovadas. Observacao: o modelo classifica essas entradas
    como 'reprovadas' com confianca proxima de 100%, por isso um limiar de confianca nao as
    detecta; o tratamento correto e um detector de 'sem peca' (ver RELATORIO-TESTES-GERAL.md)."""
    import cv2

    ok, buf = cv2.imencode(".jpg", imagem)
    r = client.post("/predict", files={"file": (nome + ".jpg", buf.tobytes(), "image/jpeg")})
    assert r.status_code == 200
    assert r.json()["status"] != "aprovadas", f"entrada '{nome}' foi aprovada"


def png_com_dimensoes_absurdas(largura=20000, altura=20000):
    """PNG minusculo cujo cabecalho declara uma imagem gigante (pixels sem dados)."""
    def bloco(tipo, dados):
        return struct.pack(">I", len(dados)) + tipo + dados + struct.pack(">I", zlib.crc32(tipo + dados) & 0xFFFFFFFF)
    ihdr = struct.pack(">IIBBBBB", largura, altura, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + bloco(b"IHDR", ihdr) + bloco(b"IDAT", zlib.compress(b"")) + bloco(b"IEND", b"")


def test_imagem_com_dimensoes_absurdas_nao_gera_500(client):
    r = client.post("/predict", files={"file": ("bomba.png", png_com_dimensoes_absurdas(), "image/png")})
    assert r.status_code < 500


@pytest.mark.known_gap
@pytest.mark.xfail(strict=True, reason="SEC-13: API sem autenticacao, /docs publico")
def test_exige_autenticacao(client):
    r = client.post("/predict", files={"file": ("a.jpg", imagem_sintetica(), "image/jpeg")})
    assert r.status_code in (401, 403)
