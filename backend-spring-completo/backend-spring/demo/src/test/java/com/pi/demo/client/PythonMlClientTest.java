package com.pi.demo.client;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.pi.demo.dto.IaPredictResponse;
import com.pi.demo.exception.IaException;

/** Testa o cliente HTTP da API de IA contra um servidor simulado (sem FastAPI real). */
class PythonMlClientTest {

    private static final String BASE = "http://ia.teste:8000";

    private final RestClient.Builder builder = RestClient.builder().baseUrl(BASE);
    private final MockRestServiceServer servidor = MockRestServiceServer.bindTo(builder).build();
    private final PythonMlClient cliente = new PythonMlClient(builder.build());

    @Test
    void enviaPeloPredictEDevolveAClassificacao() {
        servidor.expect(requestTo(BASE + "/predict"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(
                        "{\"status\":\"reprovadas\",\"confianca\":91.5,"
                                + "\"probabilidades\":{\"aprovadas\":0.085,\"reprovadas\":0.915},"
                                + "\"acao\":\"desviar\"}",
                        MediaType.APPLICATION_JSON));

        IaPredictResponse r = cliente.prever(new byte[]{1, 2, 3});

        assertEquals("reprovadas", r.status());
        assertFalse(r.aprovada());
        assertEquals(91.5, r.confianca(), 0.01);
        servidor.verify();
    }

    @Test
    void erroHttpDaIaViraIaException() {
        servidor.expect(requestTo(BASE + "/predict")).andRespond(withServerError());

        assertThrows(IaException.class, () -> cliente.prever(new byte[]{1}));
    }

    @Test
    void respostaSemStatusViraIaException() {
        servidor.expect(requestTo(BASE + "/predict"))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));

        assertThrows(IaException.class, () -> cliente.prever(new byte[]{1}));
    }

    @Test
    void saudavelQuandoOModeloEstaCarregado() {
        servidor.expect(requestTo(BASE + "/health"))
                .andRespond(withSuccess("{\"status\":\"ok\",\"model_loaded\":true}", MediaType.APPLICATION_JSON));

        assertTrue(cliente.saudavel());
    }

    @Test
    void naoSaudavelQuandoOModeloNaoCarregou() {
        servidor.expect(requestTo(BASE + "/health"))
                .andRespond(withSuccess("{\"status\":\"ok\",\"model_loaded\":false}", MediaType.APPLICATION_JSON));

        assertFalse(cliente.saudavel());
    }

    @Test
    void naoSaudavelQuandoAApiEstaForaDoAr() {
        servidor.expect(requestTo(BASE + "/health")).andRespond(withServerError());

        assertFalse(cliente.saudavel());
    }
}
