
import React, { useCallback, useEffect, useRef, useState } from 'react';

import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';

import { listarPecasRecusadas } from '../../services/monitoramentoService';
import { obterToken } from '../../services/auth';
import api from '../../services/api';

type PecaRecusada = {
  id: number;
  esteiraId: number;
  operadorId?: number | null;
  dataHora?: string;
  imagemUrl?: string | null;
  erroIdentificado?: string;
  nivelAcuracia?: number | null;
};

type ImagemAutenticada = {
  uri: string;
  headers: {
    Authorization: string;
  };
};

function extrairLista(resposta: unknown): PecaRecusada[] {
  if (Array.isArray(resposta)) {
    return resposta as PecaRecusada[];
  }

  if (
    resposta &&
    typeof resposta === 'object' &&
    'content' in resposta &&
    Array.isArray(resposta.content)
  ) {
    return resposta.content as PecaRecusada[];
  }

  if (
    resposta &&
    typeof resposta === 'object' &&
    'data' in resposta &&
    Array.isArray(resposta.data)
  ) {
    return resposta.data as PecaRecusada[];
  }

  return [];
}

function formatarData(data?: string) {
  if (!data) {
    return 'Não informada';
  }

  const convertida = new Date(data);

  if (Number.isNaN(convertida.getTime())) {
    return String(data);
  }

  return convertida.toLocaleString('pt-BR');
}

function formatarAcuracia(valor?: number | null) {
  if (valor === null || valor === undefined) {
    return 'Não disponível';
  }

  return `${(valor * 100).toFixed(2)}%`;
}

function obterMensagemErro(error: unknown) {
  if (
    error &&
    typeof error === 'object' &&
    'response' in error
  ) {
    const resposta = error.response as {
      data?: { message?: string; detail?: string };
    };

    return (
      resposta.data?.detail ||
      resposta.data?.message ||
      'Não foi possível consultar as peças recusadas.'
    );
  }

  return 'Não foi possível conectar ao servidor.';
}

function CartaoPeca({
  peca,
  imagem,
}: {
  peca: PecaRecusada;
  imagem?: ImagemAutenticada;
}) {
  const [erroImagem, setErroImagem] = useState(false);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>
          PEÇA RECUSADA #{peca.id}
        </Text>

        <View style={styles.badge}>
          <Text style={styles.badgeText}>REPROVADA</Text>
        </View>
      </View>

      {imagem && !erroImagem ? (
        <Image
          source={imagem}
          style={styles.image}
          resizeMode="contain"
          onError={() => setErroImagem(true)}
        />
      ) : (
        <View style={styles.noImage}>
          <Text style={styles.noImageText}>
            {peca.imagemUrl
              ? 'Não foi possível carregar a imagem.'
              : 'Imagem não disponível para esta peça.'}
          </Text>
        </View>
      )}

      <View style={styles.divider} />

      <Text style={styles.label}>MOTIVO DA RECUSA</Text>

      <Text style={styles.reason}>
        {peca.erroIdentificado || 'Motivo não informado'}
      </Text>

      <View style={styles.divider} />

      <Text style={styles.label}>DATA E HORA</Text>

      <Text style={styles.value}>
        {formatarData(peca.dataHora)}
      </Text>

      <Text style={styles.label}>ESTEIRA</Text>

      <Text style={styles.value}>
        {peca.esteiraId}
      </Text>

      <Text style={styles.label}>OPERADOR</Text>

      <Text style={styles.value}>
        {peca.operadorId ?? 'Não identificado'}
      </Text>

      <Text style={styles.label}>ACURÁCIA DA INSPEÇÃO</Text>

      <Text style={styles.accuracy}>
        {formatarAcuracia(peca.nivelAcuracia)}
      </Text>
    </View>
  );
}

export default function PecasRecusadasScreen() {
  const [pecas, setPecas] = useState<PecaRecusada[]>([]);
  const [imagens, setImagens] = useState<Record<number, ImagemAutenticada>>({});
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState('');

  const montadoRef = useRef(false);
  const carregandoRef = useRef(false);

  const carregarPecas = useCallback(async (manual = false) => {
    if (carregandoRef.current) {
      return;
    }

    carregandoRef.current = true;

    if (manual && montadoRef.current) {
      setAtualizando(true);
    }

    try {
      const [resposta, token] = await Promise.all([
        listarPecasRecusadas(),
        obterToken(),
      ]);

      if (!montadoRef.current) {
        return;
      }

      const lista = extrairLista(resposta);
      setPecas(lista);

      const baseURL = api.defaults.baseURL || '';
      const origemAPI = baseURL.replace(/\/api\/?$/, '');

      if (token) {
        const novasImagens: Record<number, ImagemAutenticada> = {};

        lista.forEach((peca) => {
          if (peca.imagemUrl) {
            novasImagens[peca.id] = {
              uri: `${origemAPI}${peca.imagemUrl}`,
              headers: {
                Authorization: `Bearer ${token}`,
              },
            };
          }
        });

        setImagens(novasImagens);
      } else {
        setImagens({});
      }

      setErro('');
    } catch (error) {
      console.error('Erro ao carregar peças recusadas:', error);

      if (montadoRef.current) {
        setErro(obterMensagemErro(error));
      }
    } finally {
      carregandoRef.current = false;

      if (montadoRef.current) {
        setCarregando(false);
        setAtualizando(false);
      }
    }
  }, []);

  useEffect(() => {
    montadoRef.current = true;

    const iniciar = async () => {
      await carregarPecas();
    };

    iniciar();

    return () => {
      montadoRef.current = false;
    };
  }, [carregarPecas]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={atualizando}
          onRefresh={() => carregarPecas(true)}
          tintColor="#00ff88"
          colors={['#00ff88']}
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>
          PEÇAS RECUSADAS
        </Text>

        <Text style={styles.subtitle}>
          REGISTROS DE INSPEÇÃO E NÃO CONFORMIDADES
        </Text>
      </View>

      <View style={styles.summary}>
        <Text style={styles.summaryLabel}>
          TOTAL DE PEÇAS RECUSADAS
        </Text>

        <Text style={styles.summaryValue}>
          {pecas.length}
        </Text>
      </View>

      {carregando ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#00ff88" />

          <Text style={styles.loadingText}>
            CONSULTANDO REGISTROS...
          </Text>
        </View>
      ) : erro ? (
        <View style={styles.warning}>
          <Text style={styles.warningText}>
            {erro}
          </Text>
        </View>
      ) : pecas.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            NENHUMA PEÇA RECUSADA
          </Text>

          <Text style={styles.emptyText}>
            Não existem registros de peças recusadas no sistema.
          </Text>
        </View>
      ) : (
        pecas.map((peca) => (
          <CartaoPeca
            key={peca.id}
            peca={peca}
            imagem={imagens[peca.id]}
          />
        ))
      )}

      <Text style={styles.footer}>
        PUXE A TELA PARA BAIXO PARA ATUALIZAR
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050807',
  },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  header: {
    marginTop: 35,
    marginBottom: 22,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#00ff88',
  },
  title: {
    color: '#00ff88',
    fontSize: 23,
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
  subtitle: {
    color: '#65b98c',
    fontSize: 10,
    marginTop: 8,
    fontFamily: 'monospace',
  },
  summary: {
    backgroundColor: '#0b1510',
    borderWidth: 1,
    borderColor: '#17663e',
    borderRadius: 6,
    padding: 17,
    marginBottom: 18,
  },
  summaryLabel: {
    color: '#78a88a',
    fontSize: 10,
    fontFamily: 'monospace',
  },
  summaryValue: {
    color: '#ff5570',
    fontSize: 30,
    fontWeight: 'bold',
    marginTop: 7,
  },
  card: {
    backgroundColor: '#0b1510',
    borderWidth: 1,
    borderColor: '#17663e',
    borderRadius: 6,
    padding: 16,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  cardTitle: {
    color: '#00ff88',
    fontSize: 13,
    fontWeight: 'bold',
    fontFamily: 'monospace',
    flex: 1,
  },
  badge: {
    backgroundColor: '#35121a',
    borderWidth: 1,
    borderColor: '#ff5570',
    borderRadius: 4,
    padding: 6,
  },
  badgeText: {
    color: '#ff5570',
    fontSize: 9,
    fontWeight: 'bold',
  },
  image: {
    width: '100%',
    height: 210,
    backgroundColor: '#050807',
    borderRadius: 5,
  },
  noImage: {
    height: 120,
    backgroundColor: '#101b14',
    borderWidth: 1,
    borderColor: '#26382c',
    borderRadius: 5,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 15,
  },
  noImageText: {
    color: '#78a88a',
    fontSize: 11,
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: '#26382c',
    marginVertical: 14,
  },
  label: {
    color: '#78a88a',
    fontSize: 10,
    fontFamily: 'monospace',
    marginTop: 10,
    marginBottom: 5,
  },
  reason: {
    color: '#ff8295',
    fontSize: 14,
    fontWeight: 'bold',
  },
  value: {
    color: '#e0eee5',
    fontSize: 13,
  },
  accuracy: {
    color: '#00ff88',
    fontSize: 19,
    fontWeight: 'bold',
  },
  loading: {
    alignItems: 'center',
    padding: 35,
  },
  loadingText: {
    color: '#00ff88',
    fontSize: 11,
    marginTop: 15,
    fontFamily: 'monospace',
  },
  warning: {
    backgroundColor: '#291d08',
    borderWidth: 1,
    borderColor: '#a87922',
    padding: 15,
    borderRadius: 6,
  },
  warningText: {
    color: '#ffd477',
    fontSize: 12,
  },
  empty: {
    backgroundColor: '#0b1510',
    borderWidth: 1,
    borderColor: '#17663e',
    padding: 20,
    borderRadius: 6,
  },
  emptyTitle: {
    color: '#00ff88',
    fontWeight: 'bold',
    fontSize: 13,
    marginBottom: 10,
  },
  emptyText: {
    color: '#a8c2b0',
    fontSize: 12,
  },
  footer: {
    color: '#47765a',
    fontSize: 9,
    textAlign: 'center',
    marginTop: 20,
    fontFamily: 'monospace',
  },
});
