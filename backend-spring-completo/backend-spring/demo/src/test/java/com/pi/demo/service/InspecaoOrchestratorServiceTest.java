package com.pi.demo.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.pi.demo.TestSupport;
import com.pi.demo.client.PythonMlClient;
import com.pi.demo.dto.IaPredictResponse;
import com.pi.demo.dto.ResultadoInspecaoDto;
import com.pi.demo.exception.IaException;
import com.pi.demo.model.Esteira;
import com.pi.demo.model.PecasRecusadas;

/**
 * Testa o fluxo de decisao do InspecaoOrchestratorService: IA -> banco -> cilindro.
 * Dependencias externas (camera, IA, ESP, banco) sao substituidas por mocks.
 */
class InspecaoOrchestratorServiceTest {

    private static final byte[] IMAGEM = {1, 2, 3};
    private static final Duration ATRASO = Duration.ofMillis(200);

    private final CameraService camera = mock(CameraService.class);
    private final PythonMlClient ia = mock(PythonMlClient.class);
    private final AtuadorService atuador = mock(AtuadorService.class);
    private final EsteiraService esteiras = mock(EsteiraService.class);
    private final ProducaoService producao = mock(ProducaoService.class);
    private final PecasRecusadasService pecas = mock(PecasRecusadasService.class);
    private final EventoService eventos = new EventoService();
    private final Esteira esteira = mock(Esteira.class);
    private final ExecutorService inspecaoExecutor = Executors.newSingleThreadExecutor();
    private final ScheduledExecutorService atuacaoExecutor = Executors.newSingleThreadScheduledExecutor();

    private static final IaPredictResponse APROVADA =
            new IaPredictResponse("aprovadas", 95.0, Map.of("aprovadas", 0.95, "reprovadas", 0.05), "seguir");
    private static final IaPredictResponse REPROVADA =
            new IaPredictResponse("reprovadas", 91.5, Map.of("aprovadas", 0.085, "reprovadas", 0.915), "desviar");

    @BeforeEach
    void preparar() {
        when(esteiras.obterOuCriarPadrao()).thenReturn(esteira);
    }

    @AfterEach
    void encerrar() {
        inspecaoExecutor.shutdownNow();
        atuacaoExecutor.shutdownNow();
    }

    private InspecaoOrchestratorService orquestrador(boolean falhaReprova) {
        return new InspecaoOrchestratorService(camera, ia, atuador, esteiras, producao, pecas, eventos,
                TestSupport.inspecao(ATRASO, falhaReprova), inspecaoExecutor, atuacaoExecutor);
    }

    private PecasRecusadas pecaComId(int id) {
        PecasRecusadas p = mock(PecasRecusadas.class);
        when(p.getId()).thenReturn(id);
        return p;
    }

    @Test
    void pecaAprovadaNaoGravaNemAciona() {
        when(ia.prever(IMAGEM)).thenReturn(APROVADA);

        ResultadoInspecaoDto r = orquestrador(true).inspecionarImagem(IMAGEM, true, 1);

        assertEquals("aprovadas", r.status());
        assertNull(r.pecaRecusadaId());
        verify(producao).contabilizar(esteira, true);
        verify(pecas, never()).registrar(any(), any(), any(), any());
        verify(atuador, after(400).never()).acionarManual();
    }

    @Test
    void pecaReprovadaGravaNoBancoEAgendaOCilindro() {
        when(ia.prever(IMAGEM)).thenReturn(REPROVADA);
        when(pecas.registrar(eq(esteira), any(), eq(IMAGEM), eq(1))).thenReturn(pecaComId(42));

        ResultadoInspecaoDto r = orquestrador(true).inspecionarImagem(IMAGEM, true, 1);

        assertEquals("reprovadas", r.status());
        assertEquals(42, r.pecaRecusadaId());
        verify(producao).contabilizar(esteira, false);
        verify(atuador, timeout(2000)).acionarManual();
    }

    @Test
    void comAtuarFalseClassificaSemGravarNemAcionar() {
        when(ia.prever(IMAGEM)).thenReturn(REPROVADA);

        ResultadoInspecaoDto r = orquestrador(true).inspecionarImagem(IMAGEM, false, 1);

        assertEquals("reprovadas", r.status());
        assertNull(r.pecaRecusadaId());
        verify(pecas, never()).registrar(any(), any(), any(), any());
        verify(atuador, after(400).never()).acionarManual();
    }

    @Test
    void falhaDaIaComFailSafeDesviaComoRecusada() {
        when(ia.prever(IMAGEM)).thenThrow(new IaException("API de IA fora do ar"));
        when(pecas.registrarFalha(eq(esteira), contains("Falha na verificacao"), eq(IMAGEM), eq(1)))
                .thenReturn(pecaComId(7));

        ResultadoInspecaoDto r = orquestrador(true).inspecionarImagem(IMAGEM, true, 1);

        assertEquals("erro", r.status());
        assertEquals(7, r.pecaRecusadaId());
        verify(pecas).registrarFalha(eq(esteira), anyString(), eq(IMAGEM), eq(1));
        verify(atuador, timeout(2000)).acionarManual();
    }

    @Test
    void falhaDaIaSemFailSafeNaoDesvia() {
        when(ia.prever(IMAGEM)).thenThrow(new IaException("API de IA fora do ar"));

        ResultadoInspecaoDto r = orquestrador(false).inspecionarImagem(IMAGEM, true, 1);

        assertEquals("erro", r.status());
        verify(pecas, never()).registrarFalha(any(), anyString(), any(), any());
        verify(atuador, after(400).never()).acionarManual();
    }

    @Test
    void falhaNoBancoNaoImpedeODesvioFisico() {
        when(ia.prever(IMAGEM)).thenReturn(REPROVADA);
        when(pecas.registrar(any(), any(), any(), any())).thenThrow(new RuntimeException("banco fora"));

        ResultadoInspecaoDto r = orquestrador(true).inspecionarImagem(IMAGEM, true, 1);

        assertNotNull(r.erro());
        assertTrue(r.erro().contains("Falha ao registrar no banco"), r.erro());
        verify(atuador, timeout(2000)).acionarManual();
    }

    @Test
    void inspecaoManualCapturaDaCamera() {
        when(camera.capturar()).thenReturn(IMAGEM);
        when(ia.prever(IMAGEM)).thenReturn(APROVADA);

        orquestrador(true).inspecionarAgora(false, 1);

        verify(camera).capturar();
    }

    @Test
    void ultimoResultadoGuardaAUltimaInspecao() {
        when(ia.prever(IMAGEM)).thenReturn(APROVADA);
        InspecaoOrchestratorService orq = orquestrador(true);

        orq.inspecionarImagem(IMAGEM, false, 1);

        assertEquals("aprovadas", orq.ultimoResultado().status());
    }
}
