import api from '../../src/services/api';
import * as auth from '../../src/services/auth';
import { adicionarOuvinteSessaoExpirada } from '../../src/services/authEvents';

const SecureStore = require('expo-secure-store');

// Executa a cadeia de interceptors do axios sem fazer chamadas de rede.
function executarRequisicao(config) {
  const adaptador = jest.fn(async (cfg) => ({ data: {}, status: 200, statusText: 'OK', headers: {}, config: cfg }));
  const original = api.defaults.adapter;
  api.defaults.adapter = adaptador;
  return api.request(config).finally(() => {
    api.defaults.adapter = original;
  });
}

beforeEach(() => {
  SecureStore.__memoria.clear();
  jest.clearAllMocks();
});

test('usa a URL da API definida em EXPO_PUBLIC_API_URL e timeout de 15 s', () => {
  // baseURL e lido na criacao do modulo: recarrega o modulo com a variavel definida
  jest.isolateModules(() => {
    process.env.EXPO_PUBLIC_API_URL = 'https://exemplo.test/api';
    const apiRecarregada = require('../../src/services/api').default;
    expect(apiRecarregada.defaults.baseURL).toBe('https://exemplo.test/api');
    expect(apiRecarregada.defaults.timeout).toBe(15000);
    delete process.env.EXPO_PUBLIC_API_URL;
  });
});

test('adiciona Bearer token quando existe sessao salva', async () => {
  await auth.salvarSessao('token-abc', { id: 1, nome: 'Ana', perfil: 'OPERADOR' });
  const resposta = await executarRequisicao({ url: '/inspecao/status', method: 'get' });
  expect(resposta.config.headers.Authorization).toBe('Bearer token-abc');
});

test('nao envia Authorization quando nao ha sessao', async () => {
  const resposta = await executarRequisicao({ url: '/inspecao/status', method: 'get' });
  expect(resposta.config.headers.Authorization).toBeUndefined();
});

test('401 fora do login encerra a sessao e notifica os ouvintes', async () => {
  await auth.salvarSessao('token-expirado', { id: 1 });
  const ouvinte = jest.fn();
  const remover = adicionarOuvinteSessaoExpirada(ouvinte);

  api.defaults.adapter = async (cfg) => Promise.reject(Object.assign(new Error('401'), {
    config: cfg, response: { status: 401, data: {}, config: cfg },
  }));
  await expect(api.get('/inspecao/status')).rejects.toThrow('401');
  api.defaults.adapter = undefined;
  remover();

  expect(await auth.obterToken()).toBeNull();
  expect(ouvinte).toHaveBeenCalledTimes(1);
});

test('401 no login nao encerra a sessao nem notifica', async () => {
  await auth.salvarSessao('token-antigo', { id: 1 });
  const ouvinte = jest.fn();
  const remover = adicionarOuvinteSessaoExpirada(ouvinte);

  api.defaults.adapter = async (cfg) => Promise.reject(Object.assign(new Error('401'), {
    config: cfg, response: { status: 401, data: {}, config: cfg },
  }));
  await expect(api.post('/auth/login', {})).rejects.toThrow('401');
  api.defaults.adapter = undefined;
  remover();

  expect(ouvinte).not.toHaveBeenCalled();
});

test('erro 500 nao encerra a sessao', async () => {
  await auth.salvarSessao('token-ok', { id: 1 });
  api.defaults.adapter = async (cfg) => Promise.reject(Object.assign(new Error('500'), {
    config: cfg, response: { status: 500, data: {}, config: cfg },
  }));
  await expect(api.get('/inspecao/status')).rejects.toThrow('500');
  api.defaults.adapter = undefined;
  expect(await auth.obterToken()).toBe('token-ok');
});
