
import api from './api';

// Lista todas as esteiras cadastradas.
export async function listarEsteiras() {
  const resposta = await api.get('/esteiras');
  return resposta.data;
}

// Consulta uma esteira específica.
export async function buscarEsteira(id) {
  const resposta = await api.get(`/esteiras/${id}`);
  return resposta.data;
}

// Consulta os contadores da produção atual.
export async function buscarProducaoAtual(esteiraId) {
  const resposta = await api.get(
    `/producao/esteira/${esteiraId}/atual`
  );

  return resposta.data;
}

// Consulta o histórico de produção.
export async function buscarHistoricoProducao(esteiraId) {
  const resposta = await api.get(
    `/producao/esteira/${esteiraId}`
  );

  return resposta.data;
}

// Consulta o estado do sistema de inspeção.
export async function buscarStatusInspecao() {
  const resposta = await api.get('/inspecao/status');
  return resposta.data;
}

// Consulta o último resultado da inspeção.
export async function buscarUltimaInspecao() {
  const resposta = await api.get('/inspecao/ultimo');

  if (resposta.status === 204) {
    return null;
  }

  return resposta.data;
}

// Dispara uma inspeção usando a câmera do sistema.
export async function dispararInspecao(atuar) {
  const resposta = await api.post(
    '/inspecao/disparar',
    null,
    {
      params: { atuar },
    }
  );

  return resposta.data;
}

// Envia uma imagem para análise.
export async function analisarImagem(
  imagem,
  atuar = false
) {
  const formulario = new FormData();

  formulario.append('file', {
    uri: imagem.uri,
    name: imagem.fileName || 'imagem-inspecao.jpg',
    type: imagem.mimeType || 'image/jpeg',
  });

  const resposta = await api.post(
    '/inspecao/analisar',
    formulario,
    {
      params: { atuar },
      headers: {
        'Content-Type': undefined,
      },
    }
  );

  return resposta.data;
}

// Lista peças recusadas.
export async function listarPecasRecusadas(esteiraId) {
  const resposta = await api.get('/pecas-recusadas', {
    params: esteiraId ? { esteiraId } : {},
  });

  return resposta.data;
}

// Consulta o estado do ESP e do atuador.
export async function buscarStatusAtuador() {
  const resposta = await api.get('/atuador/status');
  return resposta.data;
}

// Consulta a configuração do atuador.
export async function buscarConfiguracaoAtuador() {
  const resposta = await api.get('/atuador/configuracao');
  return resposta.data;
}

// Consulta eventos recentes.
export async function buscarEventos(depois = 0, limite = 50) {
  const resposta = await api.get('/eventos', {
    params: { depois, limite },
  });

  return resposta.data;
}
