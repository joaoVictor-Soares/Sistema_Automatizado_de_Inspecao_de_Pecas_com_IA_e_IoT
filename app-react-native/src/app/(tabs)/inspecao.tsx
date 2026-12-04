
import React, { useCallback, useEffect, useRef, useState } from 'react';

import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  CameraView,
  useCameraPermissions,
} from 'expo-camera';

import {
  analisarImagem,
  buscarStatusInspecao,
  buscarUltimaInspecao,
} from '../../services/monitoramentoService';

type FotoInspecao = {
  uri: string;
  fileName: string;
  mimeType: string;
};

type ResultadoInspecao = {
  origem?: string;
  dataHora?: string;
  status?: string;
  confianca?: number;
  probabilidades?: Record<string, number>;
  acaoIa?: string;
  atuacaoAgendada?: boolean;
  pecaRecusadaId?: number | null;
  erro?: string | null;
};

type StatusInspecao = {
  pollingHabilitado?: boolean;
  iaDisponivel?: boolean;
  pendentes?: number;
  totalInspecionadas?: number;
  ultimoResultado?: ResultadoInspecao | null;
};

export default function InspecaoScreen() {
  const [permissao, solicitarPermissao] = useCameraPermissions();

  const cameraRef = useRef<CameraView>(null);

  const [cameraPronta, setCameraPronta] = useState(false);
  const [foto, setFoto] = useState<FotoInspecao | null>(null);

  const [status, setStatus] = useState<StatusInspecao | null>(null);
  const [resultado, setResultado] =
    useState<ResultadoInspecao | null>(null);

  const [carregandoStatus, setCarregandoStatus] = useState(true);
  const [capturando, setCapturando] = useState(false);
  const [analisando, setAnalisando] = useState(false);

  const [erro, setErro] = useState('');

  const carregarStatus = useCallback(async () => {
    setCarregandoStatus(true);
    setErro('');

    try {
      const [respostaStatus, ultimaInspecao] = await Promise.all([
        buscarStatusInspecao(),
        buscarUltimaInspecao(),
      ]);

      setStatus(respostaStatus);

      setResultado(
        ultimaInspecao || respostaStatus?.ultimoResultado || null
      );
    } catch (error: any) {
      setErro(
        error.response?.data?.detail ||
        error.response?.data?.message ||
        error.message ||
        'Não foi possível consultar o status da inspeção.'
      );
    } finally {
      setCarregandoStatus(false);
    }
  }, []);

  useEffect(() => {
    let ativo = true;

    Promise.resolve().then(() => {
      if (ativo) {
        carregarStatus();
      }
    });

    return () => {
      ativo = false;
    };
  }, [carregarStatus]);

  async function tirarFoto() {
    if (!cameraRef.current || !cameraPronta || capturando) {
      return;
    }

    setCapturando(true);
    setErro('');

    try {
      const imagem = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        skipProcessing: false,
      });

      if (!imagem?.uri) {
        throw new Error('Não foi possível capturar a imagem.');
      }

      setFoto({
        uri: imagem.uri,
        fileName: `inspecao-${Date.now()}.jpg`,
        mimeType: 'image/jpeg',
      });
    } catch (error: any) {
      setErro(error.message || 'Erro ao tirar a foto.');
    } finally {
      setCapturando(false);
    }
  }

  async function enviarParaAnalise() {
    if (!foto || analisando) {
      return;
    }

    setAnalisando(true);
    setErro('');
    setResultado(null);

    try {
      // A análise é feita sem solicitar o acionamento do atuador.
      const resposta = await analisarImagem(foto, false);

      setResultado(resposta);

      try {
        const novoStatus = await buscarStatusInspecao();
        setStatus(novoStatus);
      } catch {
        // Mantém o resultado da análise mesmo se a atualização falhar.
      }
    } catch (error: any) {
      setErro(
        error.response?.data?.detail ||
        error.response?.data?.message ||
        error.message ||
        'Não foi possível enviar a imagem para análise.'
      );
    } finally {
      setAnalisando(false);
    }
  }

  function novaFoto() {
    setFoto(null);
    setResultado(null);
    setErro('');
    setCameraPronta(false);
  }

  function formatarStatus(valor?: string) {
    if (!valor) {
      return 'Não informado';
    }

    const statusNormalizado = valor.toLowerCase();

    if (statusNormalizado === 'aprovadas') {
      return 'Peça aprovada';
    }

    if (statusNormalizado === 'reprovadas') {
      return 'Peça reprovada';
    }

    if (statusNormalizado === 'erro') {
      return 'Erro na inspeção';
    }

    return valor;
  }

  function formatarPercentual(valor?: number) {
    if (valor === undefined || valor === null) {
      return 'Não informado';
    }

    const percentual = valor <= 1 ? valor * 100 : valor;

    return `${percentual.toFixed(1)}%`;
  }

  function formatarData(data?: string) {
    if (!data) {
      return 'Não informada';
    }

    const dataConvertida = new Date(data);

    if (Number.isNaN(dataConvertida.getTime())) {
      return data.replace('T', ' ');
    }

    return dataConvertida.toLocaleString('pt-BR');
  }

  function obterCorResultado(valor?: string) {
    if (valor === 'aprovadas') {
      return '#00D978';
    }

    if (valor === 'reprovadas') {
      return '#FF5555';
    }

    return '#FFB547';
  }

  if (!permissao) {
    return (
      <View style={styles.centralizado}>
        <ActivityIndicator size="large" color="#00E676" />
        <Text style={styles.textoSecundario}>
          Verificando permissão da câmera...
        </Text>
      </View>
    );
  }

  if (!permissao.granted) {
    return (
      <View style={styles.centralizado}>
        <Text style={styles.iconeCamera}>📷</Text>

        <Text style={styles.tituloPermissao}>
          Acesso à câmera
        </Text>

        <Text style={styles.textoSecundario}>
          Para fotografar e inspecionar as peças, precisamos da
          permissão de acesso à câmera do dispositivo.
        </Text>

        <TouchableOpacity
          style={styles.botaoPrincipal}
          onPress={solicitarPermissao}
        >
          <Text style={styles.textoBotao}>
            Permitir acesso à câmera
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.conteudo}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cabecalho}>
          <Text style={styles.titulo}>
            Inspeção de peças
          </Text>

          <Text style={styles.subtitulo}>
            Captura de imagem e análise de qualidade por IA
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.linhaTitulo}>
            <Text style={styles.tituloCard}>
              Status do sistema
            </Text>

            <TouchableOpacity
              onPress={carregarStatus}
              disabled={carregandoStatus}
            >
              <Text style={styles.botaoAtualizar}>
                Atualizar
              </Text>
            </TouchableOpacity>
          </View>

          {carregandoStatus ? (
            <ActivityIndicator
              color="#00E676"
              style={styles.carregando}
            />
          ) : (
            <>
              <View style={styles.itemStatus}>
                <Text style={styles.rotulo}>
                  Inteligência artificial
                </Text>

                <Text
                  style={[
                    styles.valorStatus,
                    {
                      color: status?.iaDisponivel
                        ? '#00D978'
                        : '#FF5555',
                    },
                  ]}
                >
                  {status?.iaDisponivel
                    ? 'Disponível'
                    : 'Indisponível'}
                </Text>
              </View>

              <View style={styles.itemStatus}>
                <Text style={styles.rotulo}>
                  Monitoramento automático
                </Text>

                <Text style={styles.valorStatus}>
                  {status?.pollingHabilitado
                    ? 'Ativo'
                    : 'Inativo'}
                </Text>
              </View>

              <View style={styles.itemStatus}>
                <Text style={styles.rotulo}>
                  Inspeções pendentes
                </Text>

                <Text style={styles.valorStatus}>
                  {status?.pendentes ?? 0}
                </Text>
              </View>

              <View style={styles.itemStatus}>
                <Text style={styles.rotulo}>
                  Total de inspeções
                </Text>

                <Text style={styles.valorStatus}>
                  {status?.totalInspecionadas ?? 0}
                </Text>
              </View>
            </>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.tituloCard}>
            Capturar peça
          </Text>

          <Text style={styles.descricao}>
            Posicione a peça diante da câmera e tire uma foto
            para realizar a análise.
          </Text>

          {foto ? (
            <Image
              source={{ uri: foto.uri }}
              style={styles.imagem}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.cameraContainer}>
              <CameraView
                ref={cameraRef}
                style={styles.camera}
                facing="back"
                mode="picture"
                onCameraReady={() => setCameraPronta(true)}
              />

              {!cameraPronta && (
                <View style={styles.cameraCarregando}>
                  <ActivityIndicator
                    size="large"
                    color="#00E676"
                  />

                  <Text style={styles.textoSecundario}>
                    Preparando câmera...
                  </Text>
                </View>
              )}
            </View>
          )}

          {foto ? (
            <View style={styles.grupoBotoes}>
              <TouchableOpacity
                style={styles.botaoSecundario}
                onPress={novaFoto}
                disabled={analisando}
              >
                <Text style={styles.textoBotao}>
                  Tirar outra foto
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.botaoPrincipal,
                  analisando && styles.botaoDesabilitado,
                ]}
                onPress={enviarParaAnalise}
                disabled={analisando}
              >
                {analisando ? (
                  <ActivityIndicator color="#06100A" />
                ) : (
                  <Text style={styles.textoBotaoPrincipal}>
                    Analisar peça
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[
                styles.botaoPrincipal,
                (!cameraPronta || capturando) &&
                  styles.botaoDesabilitado,
              ]}
              onPress={tirarFoto}
              disabled={!cameraPronta || capturando}
            >
              {capturando ? (
                <ActivityIndicator color="#06100A" />
              ) : (
                <Text style={styles.textoBotaoPrincipal}>
                  Tirar foto
                </Text>
              )}
            </TouchableOpacity>
          )}

          <Text style={styles.aviso}>
            A análise desta tela não aciona o atuador da esteira.
          </Text>
        </View>

        {erro !== '' && (
          <View style={styles.cardErro}>
            <Text style={styles.tituloErro}>
              Não foi possível concluir
            </Text>

            <Text style={styles.textoErro}>
              {erro}
            </Text>
          </View>
        )}

        {resultado && (
          <View style={styles.card}>
            <Text style={styles.tituloCard}>
              Resultado da inspeção
            </Text>

            <View
              style={[
                styles.resultadoDestaque,
                {
                  borderColor: obterCorResultado(resultado.status),
                },
              ]}
            >
              <Text style={styles.rotulo}>
                Classificação
              </Text>

              <Text
                style={[
                  styles.resultadoTexto,
                  {
                    color: obterCorResultado(resultado.status),
                  },
                ]}
              >
                {formatarStatus(resultado.status)}
              </Text>
            </View>

            <View style={styles.itemStatus}>
              <Text style={styles.rotulo}>
                Confiança da IA
              </Text>

              <Text style={styles.valorStatus}>
                {formatarPercentual(resultado.confianca)}
              </Text>
            </View>

            <View style={styles.itemStatus}>
              <Text style={styles.rotulo}>
                Data da inspeção
              </Text>

              <Text style={styles.valorStatus}>
                {formatarData(resultado.dataHora)}
              </Text>
            </View>

            <View style={styles.itemStatus}>
              <Text style={styles.rotulo}>
                Origem
              </Text>

              <Text style={styles.valorStatus}>
                {resultado.origem || 'Não informada'}
              </Text>
            </View>

            {resultado.acaoIa ? (
              <View style={styles.itemVertical}>
                <Text style={styles.rotulo}>
                  Ação da IA
                </Text>

                <Text style={styles.valorStatus}>
                  {resultado.acaoIa}
                </Text>
              </View>
            ) : null}

            {resultado.probabilidades &&
              Object.keys(resultado.probabilidades).length > 0 && (
                <View style={styles.probabilidades}>
                  <Text style={styles.tituloProbabilidades}>
                    Probabilidades
                  </Text>

                  {Object.entries(resultado.probabilidades).map(
                    ([nome, valor]) => (
                      <View
                        key={nome}
                        style={styles.itemStatus}
                      >
                        <Text style={styles.rotulo}>
                          {nome}
                        </Text>

                        <Text style={styles.valorStatus}>
                          {formatarPercentual(valor)}
                        </Text>
                      </View>
                    )
                  )}
                </View>
              )}

            {resultado.pecaRecusadaId ? (
              <View style={styles.itemStatus}>
                <Text style={styles.rotulo}>
                  Identificação da peça recusada
                </Text>

                <Text style={styles.valorStatus}>
                  #{resultado.pecaRecusadaId}
                </Text>
              </View>
            ) : null}

            <View style={styles.itemStatus}>
              <Text style={styles.rotulo}>
                Atuador acionado por esta análise
              </Text>

              <Text style={styles.valorStatus}>
                Não
              </Text>
            </View>

            {resultado.erro ? (
              <Text style={styles.textoErro}>
                {resultado.erro}
              </Text>
            ) : null}
          </View>
        )}

        <View style={styles.rodape}>
          <Text style={styles.textoRodape}>
            Sistema de monitoramento industrial
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050805',
  },

  conteudo: {
    padding: 18,
    paddingTop: 24,
    paddingBottom: 40,
  },

  centralizado: {
    flex: 1,
    backgroundColor: '#050805',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },

  cabecalho: {
    marginBottom: 22,
  },

  titulo: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: 'bold',
  },

  subtitulo: {
    color: '#9AA69D',
    fontSize: 13,
    marginTop: 7,
  },

  card: {
    backgroundColor: '#101810',
    borderWidth: 1,
    borderColor: '#263629',
    borderRadius: 16,
    padding: 17,
    marginBottom: 17,
  },

  linhaTitulo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  tituloCard: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },

  botaoAtualizar: {
    color: '#00E676',
    fontSize: 13,
    fontWeight: 'bold',
  },

  carregando: {
    marginVertical: 18,
  },

  itemStatus: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#263629',
    gap: 12,
  },

  itemVertical: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#263629',
  },

  rotulo: {
    color: '#9AA69D',
    fontSize: 13,
    flex: 1,
  },

  valorStatus: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'right',
    flexShrink: 1,
  },

  descricao: {
    color: '#AAB5AD',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 15,
  },

  cameraContainer: {
    width: '100%',
    height: 310,
    backgroundColor: '#000000',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    position: 'relative',
  },

  camera: {
    flex: 1,
  },

  cameraCarregando: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#101810',
    gap: 12,
  },

  imagem: {
    width: '100%',
    height: 310,
    backgroundColor: '#000000',
    borderRadius: 12,
    marginBottom: 16,
  },

  botaoPrincipal: {
    backgroundColor: '#00E676',
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },

  botaoSecundario: {
    backgroundColor: '#263629',
    paddingVertical: 15,
    paddingHorizontal: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    flex: 1,
  },

  grupoBotoes: {
    gap: 10,
  },

  textoBotao: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
    textAlign: 'center',
  },

  textoBotaoPrincipal: {
    color: '#06100A',
    fontSize: 14,
    fontWeight: 'bold',
  },

  botaoDesabilitado: {
    opacity: 0.45,
  },

  aviso: {
    color: '#9AA69D',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 13,
    lineHeight: 17,
  },

  cardErro: {
    backgroundColor: '#291414',
    borderWidth: 1,
    borderColor: '#793333',
    borderRadius: 12,
    padding: 16,
    marginBottom: 17,
  },

  tituloErro: {
    color: '#FF7777',
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 7,
  },

  textoErro: {
    color: '#FFCACA',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 8,
  },

  resultadoDestaque: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 15,
    marginBottom: 8,
    backgroundColor: '#0A100B',
  },

  resultadoTexto: {
    fontSize: 21,
    fontWeight: 'bold',
    marginTop: 7,
  },

  probabilidades: {
    marginTop: 16,
  },

  tituloProbabilidades: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 5,
  },

  iconeCamera: {
    fontSize: 48,
    marginBottom: 18,
  },

  tituloPermissao: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 12,
  },

  textoSecundario: {
    color: '#AAB5AD',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 22,
  },

  rodape: {
    alignItems: 'center',
    marginTop: 5,
  },

  textoRodape: {
    color: '#647168',
    fontSize: 11,
  },
});
