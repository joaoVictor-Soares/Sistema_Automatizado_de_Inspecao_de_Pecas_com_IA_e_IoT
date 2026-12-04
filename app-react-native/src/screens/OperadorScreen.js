
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';

import { useAuth } from '../contexts/AuthContext';

import {
  listarEsteiras,
  buscarProducaoAtual,
  buscarStatusInspecao,
  buscarUltimaInspecao,
  listarPecasRecusadas,
  buscarStatusAtuador,
} from '../services/monitoramentoService';

import ControleColeta from '../components/ControleColeta';
import { buscarEstadoColeta } from '../services/controleService';

function extrairLista(resposta) {
  if (Array.isArray(resposta)) {
    return resposta;
  }

  if (Array.isArray(resposta?.content)) {
    return resposta.content;
  }

  if (Array.isArray(resposta?.data)) {
    return resposta.data;
  }

  return [];
}

function exibirValor(valor, unidade = '') {
  if (valor === null || valor === undefined || valor === '') {
    return 'Não disponível';
  }

  return `${valor}${unidade}`;
}

function formatarData(data) {
  if (!data) {
    return 'Não disponível';
  }

  const dataConvertida = new Date(data);

  if (Number.isNaN(dataConvertida.getTime())) {
    return String(data);
  }

  return dataConvertida.toLocaleString('pt-BR');
}

function Cartao({ titulo, children }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{titulo}</Text>
      {children}
    </View>
  );
}

function Informacao({ titulo, valor, destaque }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{titulo}</Text>

      <Text
        style={[
          styles.infoValue,
          destaque ? styles.highlight : null,
        ]}
      >
        {valor}
      </Text>
    </View>
  );
}

export default function OperadorScreen() {
  const { usuario, sair } = useAuth();

  const [esteira, setEsteira] = useState(null);
  const [producao, setProducao] = useState(null);
  const [statusInspecao, setStatusInspecao] = useState(null);
  const [ultimaInspecao, setUltimaInspecao] = useState(null);
  const [pecasRecusadas, setPecasRecusadas] = useState([]);
  const [statusAtuador, setStatusAtuador] = useState(null);
  const [coletaAtiva, setColetaAtiva] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erroConexao, setErroConexao] = useState(false);
  const [saindo, setSaindo] = useState(false);

  const montadoRef = useRef(false);
  const carregamentoRef = useRef(false);

  const carregarDados = useCallback(async (manual = false) => {
    if (carregamentoRef.current) {
      return;
    }

    carregamentoRef.current = true;

    if (manual && montadoRef.current) {
      setAtualizando(true);
    }

    let ocorreuErro = false;

    try {
      const resultados = await Promise.allSettled([
        listarEsteiras(),
        buscarStatusInspecao(),
        buscarUltimaInspecao(),
        buscarStatusAtuador(),
      ]);

      const resultadoEsteiras = resultados[0];
      const resultadoInspecao = resultados[1];
      const resultadoUltimaInspecao = resultados[2];
      const resultadoAtuador = resultados[3];

      let esteiraAtual = null;

      if (resultadoEsteiras.status === 'fulfilled') {
        const lista = extrairLista(resultadoEsteiras.value);

        esteiraAtual = lista[0] || null;

        if (montadoRef.current) {
          setEsteira(esteiraAtual);
        }
      } else {
        ocorreuErro = true;
      }

      if (resultadoInspecao.status === 'fulfilled') {
        if (montadoRef.current) {
          setStatusInspecao(resultadoInspecao.value);
        }
      } else {
        ocorreuErro = true;
      }

      if (resultadoUltimaInspecao.status === 'fulfilled') {
        if (montadoRef.current) {
          setUltimaInspecao(resultadoUltimaInspecao.value);
        }
      } else {
        ocorreuErro = true;
      }

      if (resultadoAtuador.status === 'fulfilled') {
        if (montadoRef.current) {
          setStatusAtuador(resultadoAtuador.value);
        }
      } else {
        ocorreuErro = true;
      }

      if (esteiraAtual?.id) {
        const resultadosDetalhes = await Promise.allSettled([
          buscarProducaoAtual(esteiraAtual.id),
          listarPecasRecusadas(esteiraAtual.id),
        ]);

        if (resultadosDetalhes[0].status === 'fulfilled') {
          const dados = resultadosDetalhes[0].value;

          if (montadoRef.current) {
            setProducao(
              Array.isArray(dados) ? dados[0] || null : dados
            );
          }
        } else {
          ocorreuErro = true;
        }

        if (resultadosDetalhes[1].status === 'fulfilled') {
          if (montadoRef.current) {
            setPecasRecusadas(
              extrairLista(resultadosDetalhes[1].value)
            );
          }
        } else {
          ocorreuErro = true;
        }
      } else {
        if (montadoRef.current) {
          setProducao(null);
          setPecasRecusadas([]);
        }
      }
      const estadoColeta = await buscarEstadoColeta().catch(() => null);
      if (montadoRef.current && estadoColeta) {
        setColetaAtiva(estadoColeta.estado === 'MONITORANDO');
      }

      if (montadoRef.current) {
        setErroConexao(ocorreuErro);
      }
    } catch (error) {
      console.error('Erro ao carregar monitoramento:', error);

      if (montadoRef.current) {
        setErroConexao(true);
      }
    } finally {
      carregamentoRef.current = false;

      if (montadoRef.current) {
        setCarregando(false);
        setAtualizando(false);
      }
    }
  }, []);

  useEffect(() => {
    montadoRef.current = true;

    const iniciarMonitoramento = async () => {
      await carregarDados();
    };

    iniciarMonitoramento();

    const intervalo = setInterval(() => {
      carregarDados();
    }, 5000);

    return () => {
      montadoRef.current = false;
      clearInterval(intervalo);
    };
  }, [carregarDados]);

  async function handleSair() {
    try {
      setSaindo(true);
      await sair();
    } catch (error) {
      console.error('Erro ao encerrar sessão:', error);

      Alert.alert(
        'Erro',
        'Não foi possível encerrar a sessão. Tente novamente.'
      );
    } finally {
      setSaindo(false);
    }
  }

  const statusEsteira = esteira?.status;
  const statusEsteiraAtivo =
    String(statusEsteira || '').toUpperCase() === 'ATIVA';

  const totalProcessadas = producao?.totalProcessadas;
  const totalAprovadas = producao?.totalAprovadas;
  const totalRecusadas = producao?.totalRecusadas;

  const statusResultado =
    ultimaInspecao?.status || 'Sem inspeção registrada';

  const iaDisponivel = statusInspecao?.iaDisponivel;
  const espConectado = statusAtuador?.conectado;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={atualizando}
          onRefresh={() => carregarDados(true)}
          tintColor="#00ff88"
          colors={['#00ff88']}
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>
          SISTEMA DE INSPEÇÃO
        </Text>

        <Text style={styles.subtitle}>
          MONITORAMENTO INDUSTRIAL | LINHA 01
        </Text>
      </View>

      <View style={styles.userContainer}>
        <View style={styles.userInfo}>
          <Text style={styles.userLabel}>
            USUÁRIO CONECTADO
          </Text>

          <Text style={styles.userName}>
            {usuario?.nome || 'Operador'}
          </Text>

          <Text style={styles.userProfile}>
            PERFIL: {usuario?.perfil || 'NÃO IDENTIFICADO'}
          </Text>
        </View>

        <ControleColeta
          perfil={usuario?.perfil}
          coletaAtiva={coletaAtiva}
          onMudou={() => carregarDados(true)}
        />

        <TouchableOpacity
          style={[
            styles.logoutButton,
            saindo && styles.buttonDisabled,
          ]}
          onPress={handleSair}
          disabled={saindo}
        >
          <Text style={styles.logoutButtonText}>
            {saindo ? 'SAINDO...' : 'SAIR'}
          </Text>
        </TouchableOpacity>
      </View>

      {erroConexao && (
        <View style={styles.warningBox}>
          <Text style={styles.warningText}>
            ATENÇÃO: Não foi possível atualizar todos os dados do servidor.
          </Text>
        </View>
      )}

      {carregando ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#00ff88" />

          <Text style={styles.loadingText}>
            CARREGANDO DADOS DO SISTEMA...
          </Text>
        </View>
      ) : (
        <>
          <Cartao titulo="STATUS DA ESTEIRA">
            <Informacao
              titulo="Identificação"
              valor={exibirValor(esteira?.nomeIdentificador)}
            />

            <Informacao
              titulo="Estado"
              valor={exibirValor(statusEsteira)}
              destaque={statusEsteiraAtivo}
            />

            <Informacao
              titulo="Última alteração"
              valor={formatarData(esteira?.dataAlteracao)}
            />
          </Cartao>

          <Cartao titulo="PRODUÇÃO ATUAL">
            <Informacao
              titulo="Peças processadas"
              valor={exibirValor(totalProcessadas)}
            />

            <Informacao
              titulo="Peças aprovadas"
              valor={exibirValor(totalAprovadas)}
              destaque
            />

            <Informacao
              titulo="Peças recusadas"
              valor={exibirValor(totalRecusadas)}
            />

            <Informacao
              titulo="Taxa de recusa"
              valor={exibirValor(producao?.taxaRecusa, '%')}
            />

            <Informacao
              titulo="Início da produção"
              valor={formatarData(producao?.dataHoraInicio)}
            />
          </Cartao>

          <Cartao titulo="SISTEMA DE INSPEÇÃO">
            <Informacao
              titulo="Inteligência artificial"
              valor={
                iaDisponivel === true
                  ? 'DISPONÍVEL'
                  : iaDisponivel === false
                    ? 'INDISPONÍVEL'
                    : 'NÃO INFORMADO'
              }
              destaque={iaDisponivel === true}
            />

            <Informacao
              titulo="Monitoramento"
              valor={
                statusInspecao?.pollingHabilitado === true
                  ? 'HABILITADO'
                  : statusInspecao?.pollingHabilitado === false
                    ? 'DESABILITADO'
                    : 'NÃO INFORMADO'
              }
            />

            <Informacao
              titulo="Inspeções pendentes"
              valor={exibirValor(statusInspecao?.pendentes)}
            />

            <Informacao
              titulo="Total inspecionado"
              valor={exibirValor(statusInspecao?.totalInspecionadas)}
            />
          </Cartao>

          <Cartao titulo="ÚLTIMA INSPEÇÃO">
            <Informacao
              titulo="Resultado"
              valor={statusResultado}
              destaque={
                String(statusResultado).toLowerCase() === 'aprovadas'
              }
            />

            <Informacao
              titulo="Origem"
              valor={exibirValor(ultimaInspecao?.origem)}
            />

            <Informacao
              titulo="Data e hora"
              valor={formatarData(ultimaInspecao?.dataHora)}
            />

            <Informacao
              titulo="Confiança"
              valor={exibirValor(ultimaInspecao?.confianca)}
            />

            <Informacao
              titulo="Ação da IA"
              valor={exibirValor(ultimaInspecao?.acaoIa)}
            />

            {ultimaInspecao?.erro ? (
              <Text style={styles.errorText}>
                {ultimaInspecao.erro}
              </Text>
            ) : null}
          </Cartao>

          <Cartao titulo="ESP E ATUADOR">
            <Informacao
              titulo="Conexão"
              valor={
                espConectado === true
                  ? 'CONECTADO'
                  : espConectado === false
                    ? 'DESCONECTADO'
                    : 'NÃO INFORMADO'
              }
              destaque={espConectado === true}
            />

            <Informacao
              titulo="Modo simulado"
              valor={
                statusAtuador?.simulado === true
                  ? 'SIM'
                  : statusAtuador?.simulado === false
                    ? 'NÃO'
                    : 'NÃO INFORMADO'
              }
            />

            <Informacao
              titulo="Sensor"
              valor={
                statusAtuador?.sensorAtivo === true
                  ? 'ATIVO'
                  : statusAtuador?.sensorAtivo === false
                    ? 'INATIVO'
                    : 'NÃO INFORMADO'
              }
            />

            <Informacao
              titulo="Atuador"
              valor={
                statusAtuador?.atuadorAcionado === true
                  ? 'ACIONADO'
                  : statusAtuador?.atuadorAcionado === false
                    ? 'DESLIGADO'
                    : 'NÃO INFORMADO'
              }
            />

            <Informacao
              titulo="Tempo de acionamento"
              valor={exibirValor(
                statusAtuador?.tempoAcionamentoMs,
                ' ms'
              )}
            />
          </Cartao>

          <Cartao titulo="PEÇAS RECUSADAS">
            <Informacao
              titulo="Total listado"
              valor={String(pecasRecusadas.length)}
            />

            {pecasRecusadas.length === 0 ? (
              <Text style={styles.emptyText}>
                Nenhuma peça recusada encontrada para esta esteira.
              </Text>
            ) : (
              pecasRecusadas.slice(0, 5).map((peca, indice) => (
                <View
                  key={peca.id ?? indice}
                  style={styles.rejectedItem}
                >
                  <Text style={styles.rejectedTitle}>
                    PEÇA #{peca.id ?? '—'}
                  </Text>

                  <Text style={styles.rejectedText}>
                    Motivo: {peca.erroIdentificado || 'Não informado'}
                  </Text>

                  <Text style={styles.rejectedText}>
                    Data: {formatarData(peca.dataHora)}
                  </Text>
                </View>
              ))
            )}
          </Cartao>
        </>
      )}

      <Text style={styles.footer}>
        ATUALIZAÇÃO AUTOMÁTICA A CADA 5 SEGUNDOS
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
    paddingBottom: 35,
  },
  header: {
    marginTop: 35,
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#00ff88',
    paddingBottom: 14,
  },
  title: {
    color: '#00ff88',
    fontSize: 25,
    fontWeight: 'bold',
    fontFamily: 'monospace',
    letterSpacing: 1,
  },
  subtitle: {
    color: '#65b98c',
    fontSize: 11,
    fontFamily: 'monospace',
    marginTop: 8,
  },
  userContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0b1510',
    borderWidth: 1,
    borderColor: '#17663e',
    padding: 15,
    marginBottom: 18,
    borderRadius: 6,
  },
  userInfo: {
    flex: 1,
  },
  userLabel: {
    color: '#65b98c',
    fontSize: 10,
    fontFamily: 'monospace',
    marginBottom: 5,
  },
  userName: {
    color: '#00ff88',
    fontSize: 16,
    fontWeight: 'bold',
  },
  userProfile: {
    color: '#65b98c',
    fontSize: 10,
    marginTop: 5,
  },
  logoutButton: {
    backgroundColor: '#260b10',
    borderWidth: 1,
    borderColor: '#ff3355',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 4,
    marginLeft: 10,
  },
  logoutButtonText: {
    color: '#ff5570',
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  warningBox: {
    backgroundColor: '#291d08',
    borderWidth: 1,
    borderColor: '#a87922',
    padding: 12,
    borderRadius: 5,
    marginBottom: 16,
  },
  warningText: {
    color: '#ffd477',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  loadingContainer: {
    alignItems: 'center',
    padding: 35,
  },
  loadingText: {
    color: '#00ff88',
    fontSize: 12,
    fontFamily: 'monospace',
    marginTop: 15,
  },
  card: {
    backgroundColor: '#0b1510',
    borderWidth: 1,
    borderColor: '#17663e',
    borderRadius: 6,
    padding: 17,
    marginBottom: 16,
  },
  cardTitle: {
    color: '#00ff88',
    fontSize: 14,
    fontWeight: 'bold',
    fontFamily: 'monospace',
    marginBottom: 14,
    letterSpacing: 1,
  },
  infoRow: {
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#14271c',
  },
  infoLabel: {
    color: '#78a88a',
    fontSize: 11,
    fontFamily: 'monospace',
    marginBottom: 5,
  },
  infoValue: {
    color: '#e0eee5',
    fontSize: 15,
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
  highlight: {
    color: '#00ff88',
  },
  errorText: {
    color: '#ff5570',
    fontSize: 12,
    marginTop: 12,
  },
  emptyText: {
    color: '#78a88a',
    fontSize: 12,
    fontFamily: 'monospace',
    marginTop: 5,
  },
  rejectedItem: {
    borderTopWidth: 1,
    borderTopColor: '#26382c',
    paddingVertical: 12,
  },
  rejectedTitle: {
    color: '#ff5570',
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  rejectedText: {
    color: '#c2d3c8',
    fontSize: 11,
    marginTop: 3,
  },
  footer: {
    color: '#47765a',
    fontSize: 10,
    textAlign: 'center',
    fontFamily: 'monospace',
    marginTop: 5,
  },
});
