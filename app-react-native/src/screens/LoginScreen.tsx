
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { useAuth } from '../contexts/AuthContext';

export default function LoginScreen() {
  const { entrar } = useAuth();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');

  async function handleLogin() {
    setErro('');

    if (!email.trim() || !senha) {
      setErro('Informe seu e-mail e sua senha.');
      return;
    }

    try {
      setCarregando(true);
      await entrar(email, senha);
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : 'Não foi possível realizar o login.'
      );
    } finally {
      setCarregando(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <Text style={styles.logo}>PI 4.0</Text>

        <Text style={styles.title}>
          SISTEMA DE INSPEÇÃO
        </Text>

        <Text style={styles.subtitle}>
          MONITORAMENTO INDUSTRIAL
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>ACESSO AO SISTEMA</Text>

          <Text style={styles.label}>E-MAIL</Text>

          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="Digite seu e-mail"
            placeholderTextColor="#668066"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!carregando}
          />

          <Text style={styles.label}>SENHA</Text>

          <TextInput
            style={styles.input}
            value={senha}
            onChangeText={setSenha}
            placeholder="Digite sua senha"
            placeholderTextColor="#668066"
            secureTextEntry
            autoCapitalize="none"
            editable={!carregando}
            onSubmitEditing={handleLogin}
            returnKeyType="go"
          />

          {!!erro && (
            <Text style={styles.error}>
              {erro}
            </Text>
          )}

          <TouchableOpacity
            style={[
              styles.button,
              carregando && styles.buttonDisabled,
            ]}
            onPress={handleLogin}
            disabled={carregando}
          >
            {carregando ? (
              <ActivityIndicator color="#001500" />
            ) : (
              <Text style={styles.buttonText}>ENTRAR NO SISTEMA</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>
          SISTEMA AUTOMATIZADO DE INSPEÇÃO DE PEÇAS
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050805',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 25,
  },
  logo: {
    color: '#00ff66',
    fontSize: 46,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: 5,
  },
  title: {
    color: '#00ff66',
    fontSize: 19,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 12,
    letterSpacing: 2,
  },
  subtitle: {
    color: '#55aa66',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 35,
    letterSpacing: 2,
  },
  card: {
    backgroundColor: '#0b120b',
    borderWidth: 1,
    borderColor: '#00aa44',
    borderRadius: 10,
    padding: 22,
  },
  cardTitle: {
    color: '#00ff66',
    fontSize: 17,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 28,
    letterSpacing: 1,
  },
  label: {
    color: '#77dd88',
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 8,
    marginTop: 15,
  },
  input: {
    backgroundColor: '#050805',
    borderWidth: 1,
    borderColor: '#245c32',
    borderRadius: 6,
    padding: 14,
    color: '#ffffff',
    fontSize: 15,
  },
  button: {
    backgroundColor: '#00ff66',
    borderRadius: 6,
    padding: 16,
    alignItems: 'center',
    marginTop: 28,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#001500',
    fontWeight: 'bold',
    fontSize: 14,
    letterSpacing: 1,
  },
  error: {
    color: '#ff5555',
    fontSize: 13,
    marginTop: 15,
    textAlign: 'center',
  },
  footer: {
    color: '#47704e',
    fontSize: 9,
    textAlign: 'center',
    marginTop: 28,
    letterSpacing: 1,
  },
});
