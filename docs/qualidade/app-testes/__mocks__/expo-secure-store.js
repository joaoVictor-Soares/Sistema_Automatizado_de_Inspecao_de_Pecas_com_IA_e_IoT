// Stub do expo-secure-store (modulo nativo) com armazenamento em memoria, para testes em Node.
const memoria = new Map();

module.exports = {
  setItemAsync: async (chave, valor) => { memoria.set(chave, valor); },
  getItemAsync: async (chave) => (memoria.has(chave) ? memoria.get(chave) : null),
  deleteItemAsync: async (chave) => { memoria.delete(chave); },
  __memoria: memoria,
};
