import * as auth from '../../src/services/auth';

const SecureStore = require('expo-secure-store');

beforeEach(() => SecureStore.__memoria.clear());

test('salvarSessao guarda token e usuario; obterToken e obterUsuario devolvem os valores', async () => {
  await auth.salvarSessao('jwt-1', { id: 1, nome: 'Ana' });
  expect(await auth.obterToken()).toBe('jwt-1');
  expect(await auth.obterUsuario()).toEqual({ id: 1, nome: 'Ana' });
  expect(await auth.existeSessao()).toBe(true);
});

test('salvarSessao recusa token vazio', async () => {
  await expect(auth.salvarSessao('', { id: 1 })).rejects.toThrow('Token de autenticação não informado.');
  expect(await auth.existeSessao()).toBe(false);
});

test('obterUsuario devolve null quando nao ha usuario salvo', async () => {
  expect(await auth.obterUsuario()).toBeNull();
});

test('obterUsuario devolve null quando o dado salvo esta corrompido', async () => {
  SecureStore.__memoria.set('pi_usuario', '{json invalido');
  expect(await auth.obterUsuario()).toBeNull();
});

test('encerrarSessao remove token e usuario', async () => {
  await auth.salvarSessao('jwt-2', { id: 2 });
  await auth.encerrarSessao();
  expect(await auth.obterToken()).toBeNull();
  expect(await auth.obterUsuario()).toBeNull();
  expect(await auth.existeSessao()).toBe(false);
});
