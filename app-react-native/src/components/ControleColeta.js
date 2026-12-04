import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';

import {
  verificarEquipamentos,
  iniciarColeta,
  pararColeta,
  acionarCilindro,
  mensagemDeErro,
} from '../services/controleService';

function Item({ nome, ok }) {
  return (
    <Text style={[styles.item, ok ? styles.ok : styles.falha]}>
      {ok ? '✔' : '✖'} {nome}
    </Text>
  );
}

// Controles do operador: verificar equipamentos, iniciar e parar a coleta.
// O cilindro manual aparece só para ADMIN.
export default function ControleColeta({ perfil, coletaAtiva, onMudou }) {
  const [verificacao, setVerificacao] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const isAdmin = String(perfil || '').toUpperCase() === 'ADMIN';
  const podeIniciar = verificacao?.tudoOk === true && !coletaAtiva;

  async function executar(acao, titulo) {
    try {
      setOcupado(true);
      const resultado = await acao();
      if (onMudou) onMudou();
      return resultado;
    } catch (erro) {
      Alert.alert(titulo, mensagemDeErro(erro));
      return null;
    } finally {
      setOcupado(false);
    }
  }

  async function handleVerificar() {
    const resultado = await executar(verificarEquipamentos, 'Verificação');
    if (resultado) setVerificacao(resultado);
  }

  async function handleIniciar() {
    await executar(iniciarColeta, 'Iniciar coleta');
    setVerificacao(null);
  }

  async function handleParar() {
    await executar(pararColeta, 'Parar coleta');
  }

  function handleAcionarCilindro() {
    Alert.alert(
      'Acionar cilindro',
      'Confirma o acionamento manual do cilindro, fora do processo automático?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Acionar',
          style: 'destructive',
          onPress: () => executar(acionarCilindro, 'Acionar cilindro'),
        },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>{'>'} CONTROLE DA COLETA</Text>

      {verificacao && (
        <View style={styles.verificacao}>
          <Item nome="Câmera" ok={verificacao.camera?.ok} />
          <Item nome="ESP" ok={verificacao.esp?.ok} />
          <Item nome="IA" ok={verificacao.ia?.ok} />
        </View>
      )}

      {ocupado && <ActivityIndicator color="#00ff88" style={{ marginBottom: 8 }} />}

      <View style={styles.linha}>
        <Botao texto="VERIFICAR" onPress={handleVerificar} disabled={ocupado} />
        <Botao
          texto="INICIAR"
          onPress={handleIniciar}
          disabled={ocupado || !podeIniciar}
        />
        <Botao texto="PARAR" onPress={handleParar} disabled={ocupado || !coletaAtiva} />
      </View>

      {isAdmin && (
        <View style={styles.linha}>
          <Botao texto="ACIONAR CILINDRO" onPress={handleAcionarCilindro} disabled={ocupado} />
        </View>
      )}
    </View>
  );
}

function Botao({ texto, onPress, disabled }) {
  return (
    <TouchableOpacity
      style={[styles.botao, disabled && styles.botaoDesativado]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={styles.botaoTexto}>{texto}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#0a0a0a', borderWidth: 1, borderColor: '#00ff88', borderRadius: 4, padding: 16, marginBottom: 20 },
  titulo: { color: '#55ff55', fontFamily: 'monospace', marginBottom: 10 },
  verificacao: { marginBottom: 10 },
  item: { fontFamily: 'monospace', fontSize: 14, marginBottom: 2 },
  ok: { color: '#00ff88' },
  falha: { color: '#ff003c' },
  linha: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  botao: { flex: 0.31, backgroundColor: '#002200', borderWidth: 1, borderColor: '#00ff88', paddingVertical: 10, alignItems: 'center', borderRadius: 2 },
  botaoDesativado: { opacity: 0.35 },
  botaoTexto: { color: '#00ff88', fontFamily: 'monospace', fontWeight: 'bold', fontSize: 12 },
});
