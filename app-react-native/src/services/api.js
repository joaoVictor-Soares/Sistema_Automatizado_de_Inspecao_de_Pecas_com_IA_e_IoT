
import { create } from 'axios';

import {
  obterToken,
  encerrarSessao,
} from './auth';

import {
  notificarSessaoExpirada,
} from './authEvents';

const api = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Adiciona automaticamente o token nas requisições protegidas.
api.interceptors.request.use(
  async (config) => {
    const token = await obterToken();

    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Trata sessões expiradas ou inválidas.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      const urlRequisicao = error.config?.url || '';

      // Não dispara o evento durante uma tentativa de login.
      if (!urlRequisicao.includes('/auth/login')) {
        await encerrarSessao();
        notificarSessaoExpirada();
      }
    }

    return Promise.reject(error);
  }
);

export default api;
