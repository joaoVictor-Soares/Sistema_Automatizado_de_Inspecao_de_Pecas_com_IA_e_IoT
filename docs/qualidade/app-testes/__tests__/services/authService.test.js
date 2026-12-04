import api from '../../src/services/api';
import { realizarLogin, buscarUsuarioAtual } from '../../src/services/authService';
import * as auth from '../../src/services/auth';

const SecureStore = require('expo-secure-store');

const respostaLogin = {
  token: 'jwt-123', tipo: 'Bearer', expiraEm: '2026-12-05T00:00:00Z',
  usuario: { id: 7, nome: 'Operador', email: 'op@exemplo.com', perfil: 'OPERADOR' },
};

beforeEach(() => {
  SecureStore.__memoria.clear();
  jest.restoreAllMocks();
});

test('normaliza o e-mail (espacos e maiusculas) antes de enviar', async () => {
  const post = jest.spyOn(api, 'post').mockResolvedValue({ data: respostaLogin });
  await realizarLogin('  OP@Exemplo.COM ', 'segredo');
  expect(post).toHaveBeenCalledWith('/auth/login', { email: 'op@exemplo.com', senha: 'segredo' });
});

test('rejeita e-mail ou senha vazios sem chamar o servidor', async () => {
  const post = jest.spyOn(api, 'post');
  await expect(realizarLogin('   ', 'x')).rejects.toThrow('Informe o e-mail e a senha.');
  await expect(realizarLogin('a@b.com', '')).rejects.toThrow('Informe o e-mail e a senha.');
  expect(post).not.toHaveBeenCalled();
});

test('login bem-sucedido salva a sessao e devolve os dados', async () => {
  jest.spyOn(api, 'post').mockResolvedValue({ data: respostaLogin });
  const resultado = await realizarLogin('op@exemplo.com', 'segredo');
  expect(resultado).toEqual({
    token: 'jwt-123', tipo: 'Bearer', expiraEm: respostaLogin.expiraEm, usuario: respostaLogin.usuario,
  });
  expect(await auth.obterToken()).toBe('jwt-123');
});

test('resposta sem token e tratada como login invalido e limpa a sessao', async () => {
  await auth.salvarSessao('antigo', { id: 1 });
  jest.spyOn(api, 'post').mockResolvedValue({ data: { usuario: {} } });
  await expect(realizarLogin('a@b.com', 'x')).rejects.toThrow('resposta de login inválida');
  expect(await auth.obterToken()).toBeNull();
});

test.each([
  [401, 'E-mail ou senha inválidos.'],
  [403, 'Acesso não autorizado.'],
  [429, 'Muitas tentativas. Aguarde alguns minutos.'],
])('erro HTTP %i vira mensagem amigavel', async (status, mensagem) => {
  jest.spyOn(api, 'post').mockRejectedValue(Object.assign(new Error('x'), { response: { status, data: {} } }));
  await expect(realizarLogin('a@b.com', 'x')).rejects.toThrow(mensagem);
});

test('erro do servidor com detalhe repassa o detalhe', async () => {
  jest.spyOn(api, 'post').mockRejectedValue(Object.assign(new Error('x'), {
    response: { status: 500, data: { detail: 'Falha interna controlada' } },
  }));
  await expect(realizarLogin('a@b.com', 'x')).rejects.toThrow('Falha interna controlada');
});

test('sem resposta do servidor informa problema de rede', async () => {
  jest.spyOn(api, 'post').mockRejectedValue(Object.assign(new Error('Network Error'), { request: {} }));
  await expect(realizarLogin('a@b.com', 'x')).rejects.toThrow('Não foi possível conectar ao servidor');
});

test('erro sem resposta nem requisicao e relancado sem alteracao', async () => {
  const erro = new Error('algo inesperado');
  jest.spyOn(api, 'post').mockRejectedValue(erro);
  await expect(realizarLogin('a@b.com', 'x')).rejects.toBe(erro);
});

test('buscarUsuarioAtual consulta /auth/eu', async () => {
  const get = jest.spyOn(api, 'get').mockResolvedValue({ data: { id: 7 } });
  expect(await buscarUsuarioAtual()).toEqual({ id: 7 });
  expect(get).toHaveBeenCalledWith('/auth/eu');
});
