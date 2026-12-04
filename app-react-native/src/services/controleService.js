import api from './api';

// Testa câmera, ESP e IA sem iniciar a coleta.
export async function verificarEquipamentos() {
  const resposta = await api.get('/inspecao/verificacao');
  return resposta.data;
}

// Inicia a coleta automática. Exige confirmação explícita.
export async function iniciarColeta() {
  const resposta = await api.post('/inspecao/iniciar', null, {
    params: { confirmar: true },
  });
  return resposta.data;
}

// Para a coleta automática.
export async function pararColeta() {
  const resposta = await api.post('/inspecao/parar');
  return resposta.data;
}

// Estado atual da coleta (estado e peças detectadas).
export async function buscarEstadoColeta() {
  const resposta = await api.get('/inspecao/coleta');
  return resposta.data;
}

// Aciona o cilindro manualmente. Só ADMIN deve chamar esta função.
export async function acionarCilindro() {
  const resposta = await api.post('/atuador/acionar');
  return resposta.data;
}

// Mensagem de erro legível, a partir do ProblemDetail do backend.
export function mensagemDeErro(erro) {
  return (
    erro?.response?.data?.detail ||
    erro?.message ||
    'Não foi possível concluir a operação.'
  );
}
