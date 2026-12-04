
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

import {
  encerrarSessao,
  obterUsuario,
  obterToken,
  existeSessao,
  salvarSessao,
} from '../services/auth';

import {
  realizarLogin,
  buscarUsuarioAtual,
} from '../services/authService';

import {
  adicionarOuvinteSessaoExpirada,
} from '../services/authEvents';

type Usuario = {
  id: number;
  nome: string;
  email: string;
  perfil: string;
};

type AuthContextData = {
  usuario: Usuario | null;
  carregando: boolean;
  autenticado: boolean;
  entrar: (email: string, senha: string) => Promise<void>;
  sair: () => Promise<void>;
};

const AuthContext = createContext<AuthContextData | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  // Escuta avisos de sessão expirada enviados pela API.
  useEffect(() => {
    const removerOuvinte = adicionarOuvinteSessaoExpirada(() => {
      setUsuario(null);
    });

    return removerOuvinte;
  }, []);

  // Recupera e valida a sessão ao iniciar o aplicativo.
  useEffect(() => {
    async function carregarSessao() {
      try {
        const sessaoExiste = await existeSessao();

        if (!sessaoExiste) {
          return;
        }

        const usuarioSalvo = await obterUsuario();
        const token = await obterToken();

        if (!usuarioSalvo || !token) {
          await encerrarSessao();
          return;
        }

        try {
          const usuarioAtual = await buscarUsuarioAtual();

          if (usuarioAtual?.id) {
            await salvarSessao(token, usuarioAtual);
            setUsuario(usuarioAtual);
          } else {
            await encerrarSessao();
          }
        } catch (error: any) {
          if (
            error.response?.status === 401 ||
            error.response?.status === 403
          ) {
            await encerrarSessao();
            return;
          }

          // Mantém a sessão local em caso de falha temporária de conexão.
          console.warn('Não foi possível validar a sessão:', error);
          setUsuario(usuarioSalvo);
        }
      } catch (error) {
        console.error('Erro ao recuperar sessão:', error);
        await encerrarSessao();
      } finally {
        setCarregando(false);
      }
    }

    carregarSessao();
  }, []);

  const entrar = useCallback(async (email: string, senha: string) => {
    const resposta = await realizarLogin(email, senha);
    setUsuario(resposta.usuario);
  }, []);

  const sair = useCallback(async () => {
    await encerrarSessao();
    setUsuario(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        usuario,
        carregando,
        autenticado: Boolean(usuario),
        entrar,
        sair,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const contexto = useContext(AuthContext);

  if (!contexto) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  }

  return contexto;
}
