import api from '../../src/services/api';
import * as mon from '../../src/services/monitoramentoService';

beforeEach(() => jest.restoreAllMocks());

test('listarEsteiras consulta /esteiras', async () => {
  const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [{ id: 1 }] });
  expect(await mon.listarEsteiras()).toEqual([{ id: 1 }]);
  expect(get).toHaveBeenCalledWith('/esteiras');
});

test('buscarEsteira consulta /esteiras/{id}', async () => {
  const get = jest.spyOn(api, 'get').mockResolvedValue({ data: { id: 3 } });
  expect(await mon.buscarEsteira(3)).toEqual({ id: 3 });
  expect(get).toHaveBeenCalledWith('/esteiras/3');
});

test('buscarProducaoAtual e buscarHistoricoProducao usam a esteira informada', async () => {
  const get = jest.spyOn(api, 'get').mockResolvedValue({ data: {} });
  await mon.buscarProducaoAtual(2);
  await mon.buscarHistoricoProducao(2);
  expect(get).toHaveBeenNthCalledWith(1, '/producao/esteira/2/atual');
  expect(get).toHaveBeenNthCalledWith(2, '/producao/esteira/2');
});

test('listarPecasRecusadas envia a esteira como parametro', async () => {
  const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [] });
  await mon.listarPecasRecusadas(5);
  expect(get).toHaveBeenCalledWith('/pecas-recusadas', expect.objectContaining({ params: expect.anything() }));
});

test('buscarStatusAtuador e buscarConfiguracaoAtuador consultam /atuador', async () => {
  const get = jest.spyOn(api, 'get').mockResolvedValue({ data: {} });
  await mon.buscarStatusAtuador();
  await mon.buscarConfiguracaoAtuador();
  expect(get).toHaveBeenNthCalledWith(1, '/atuador/status');
  expect(get).toHaveBeenNthCalledWith(2, '/atuador/configuracao');
});

test('analisarImagem monta multipart com o arquivo e o parametro atuar', async () => {
  const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { status: 'APROVADA' } });
  global.FormData = class { constructor() { this.itens = []; } append(k, v) { this.itens.push([k, v]); } };
  const resultado = await mon.analisarImagem({ uri: 'file:///x.jpg', fileName: 'x.jpg', mimeType: 'image/jpeg' }, true);
  expect(resultado).toEqual({ status: 'APROVADA' });
  const [url, corpo, config] = post.mock.calls[0];
  expect(url).toBe('/inspecao/analisar');
  expect(corpo.itens[0][0]).toBe('file');
  expect(corpo.itens[0][1]).toEqual({ uri: 'file:///x.jpg', name: 'x.jpg', type: 'image/jpeg' });
  expect(config.params).toEqual({ atuar: true });
});
