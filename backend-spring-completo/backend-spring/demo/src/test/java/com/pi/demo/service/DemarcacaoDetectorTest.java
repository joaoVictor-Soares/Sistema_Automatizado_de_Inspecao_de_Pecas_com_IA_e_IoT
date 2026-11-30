package com.pi.demo.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Duration;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.Test;

import com.pi.demo.config.DemarcacaoProperties;
import com.pi.demo.exception.CameraException;

/**
 * Testa a deteccao de tampa verde (demarcacao). Imagens sinteticas em PNG (sem perda),
 * para que a fracao de pixels verdes seja exata.
 */
class DemarcacaoDetectorTest {

    /** ROI cobrindo a imagem inteira, com os limiares padrao de application.properties. */
    private static final DemarcacaoProperties ROI_INTEIRA = roi(0.0, 0.0, 1.0, 1.0, 70, 180, 0.2, 0.15);

    private static DemarcacaoProperties roi(double x, double y, double l, double a,
                                            double matizMin, double matizMax, double sat, double valor) {
        return new DemarcacaoProperties(x, y, l, a, 0.08, Duration.ofMillis(300), Duration.ofSeconds(2),
                matizMin, matizMax, sat, valor);
    }

    private static byte[] png(BufferedImage img) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }

    private static BufferedImage pintada(int w, int h, int rgb) {
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                img.setRGB(x, y, rgb);
            }
        }
        return img;
    }

    // ---- classificacao de um pixel -------------------------------------------------

    @Test
    void verdeVivoEhVerde() {
        assertTrue(DemarcacaoDetector.ehVerde(0, 200, 0, ROI_INTEIRA));
    }

    @Test
    void verdeEscuroAindaEhVerdeParaAPresencaDaTampa() {
        assertTrue(DemarcacaoDetector.ehVerde(0, 60, 0, ROI_INTEIRA));
    }

    @Test
    void vermelhoAzulEPretoNaoSaoVerdes() {
        assertFalse(DemarcacaoDetector.ehVerde(200, 0, 0, ROI_INTEIRA), "vermelho");
        assertFalse(DemarcacaoDetector.ehVerde(0, 0, 200, ROI_INTEIRA), "azul");
        assertFalse(DemarcacaoDetector.ehVerde(0, 0, 0, ROI_INTEIRA), "preto");
    }

    @Test
    void cinzaNaoEhVerde() {
        assertFalse(DemarcacaoDetector.ehVerde(128, 128, 128, ROI_INTEIRA), "sem saturacao");
    }

    @Test
    void faixaDeMatizEhConfiguravel() {
        // verde puro tem matiz 120: fora de uma faixa 70..100
        DemarcacaoProperties estreita = roi(0, 0, 1, 1, 70, 100, 0.2, 0.15);
        assertFalse(DemarcacaoDetector.ehVerde(0, 200, 0, estreita));
    }

    // ---- fracao verde da imagem --------------------------------------------------

    @Test
    void imagemTotalmenteVerdeDaFracaoUm() throws IOException {
        byte[] jpeg = png(pintada(10, 10, 0x00C800));
        assertEquals(1.0, DemarcacaoDetector.fracaoVerde(jpeg, ROI_INTEIRA), 1e-9);
    }

    @Test
    void esteiraVaziaDaFracaoZero() throws IOException {
        byte[] branca = png(pintada(10, 10, 0xFFFFFF));
        assertEquals(0.0, DemarcacaoDetector.fracaoVerde(branca, ROI_INTEIRA), 1e-9);
    }

    @Test
    void roiSomenteNaMetadeVerdeMedeSoAMetadeEsquerda() throws IOException {
        BufferedImage img = pintada(10, 10, 0xFFFFFF);
        for (int y = 0; y < 10; y++) {
            for (int x = 0; x < 5; x++) {
                img.setRGB(x, y, 0x00C800);
            }
        }
        byte[] png = png(img);
        assertEquals(1.0, DemarcacaoDetector.fracaoVerde(png, roi(0.0, 0.0, 0.5, 1.0, 70, 180, 0.2, 0.15)), 1e-9);
        assertEquals(0.0, DemarcacaoDetector.fracaoVerde(png, roi(0.5, 0.0, 0.5, 1.0, 70, 180, 0.2, 0.15)), 1e-9);
    }

    @Test
    void roiForaDaImagemNaoQuebraERetornaValorValido() throws IOException {
        byte[] png = png(pintada(10, 10, 0x00C800));
        double fracao = DemarcacaoDetector.fracaoVerde(png, roi(0.99, 0.99, 0.5, 0.5, 70, 180, 0.2, 0.15));
        assertTrue(fracao >= 0.0 && fracao <= 1.0, "fracao fora de [0,1]: " + fracao);
    }

    @Test
    void frameInvalidoLancaCameraException() {
        byte[] lixo = {1, 2, 3, 4};
        assertThrows(CameraException.class, () -> DemarcacaoDetector.fracaoVerde(lixo, ROI_INTEIRA));
    }
}
