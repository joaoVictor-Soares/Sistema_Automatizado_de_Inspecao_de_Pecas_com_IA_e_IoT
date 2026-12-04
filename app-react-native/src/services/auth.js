
import * as SecureStore from 'expo-secure-store';

const CHAVE_TOKEN = 'pi_token';
const CHAVE_USUARIO = 'pi_usuario';

export async function salvarSessao(token, usuario) {
  if (!token) {
    throw new Error('Token de autenticação não informado.');
  }

  await SecureStore.setItemAsync(CHAVE_TOKEN, token);
  await SecureStore.setItemAsync(CHAVE_USUARIO, JSON.stringify(usuario));
}

export async function obterToken() {
  return SecureStore.getItemAsync(CHAVE_TOKEN);
}

export async function obterUsuario() {
  const usuario = await SecureStore.getItemAsync(CHAVE_USUARIO);

  if (!usuario) {
    return null;
  }

  try {
    return JSON.parse(usuario);
  } catch {
    return null;
  }
}

export async function encerrarSessao() {
  await SecureStore.deleteItemAsync(CHAVE_TOKEN);
  await SecureStore.deleteItemAsync(CHAVE_USUARIO);
}

export async function existeSessao() {
  const token = await obterToken();
  return Boolean(token);
}
