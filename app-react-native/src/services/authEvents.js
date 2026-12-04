
const ouvintes = new Set();

export function adicionarOuvinteSessaoExpirada(callback) {
  ouvintes.add(callback);

  return () => {
    ouvintes.delete(callback);
  };
}

export function notificarSessaoExpirada() {
  ouvintes.forEach((callback) => {
    callback();
  });
}
