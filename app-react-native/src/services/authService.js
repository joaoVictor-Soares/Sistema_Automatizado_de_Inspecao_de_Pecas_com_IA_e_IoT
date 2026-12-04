
import api from './api';
import { salvarSessao, encerrarSessao } from './auth';

export async function realizarLogin(email, senha) {
  const emailNormalizado = email.trim().toLowerCase();

  if (!emailNormalizado || !senha) {
    throw new Error('Informe o e-mail e a senha.');
  }

  try {
    const resposta = await api.post('/auth/login', {
      email: emailNormalizado,
      senha,
    });

    const dados = resposta.data;

    if (!dados?.token || !dados?.usuario) {
      throw new Error('O servidor retornou uma resposta de login inválida.');
    }

    await salvarSessao(dados.token, dados.usuario);

    return {
      token: dados.token,
      tipo: dados.tipo,
      expiraEm: dados.expiraEm,
      usuario: dados.usuario,
    };
  } catch (error) {
    await encerrarSessao();

    if (error.response?.status === 401) {
      throw new Error('E-mail ou senha inválidos.');
    }

    if (error.response?.status === 403) {
      throw new Error('Acesso não autorizado.');
    }

    if (error.response?.status === 429) {
      throw new Error('Muitas tentativas. Aguarde alguns minutos.');
    }

    if (error.response) {
      throw new Error(
        error.response.data?.detail ||
        error.response.data?.message ||
        'Não foi possível realizar o login.'
      );
    }

    if (error.request) {
      throw new Error(
        'Não foi possível conectar ao servidor. Verifique o endereço e a rede.'
      );
    }

    throw error;
  }
}

// Consulta o usuário autenticado no backend.
export async function buscarUsuarioAtual() {
  const resposta = await api.get('/auth/eu');
  return resposta.data;
}
