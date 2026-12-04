import api from '../../src/services/api';
import {
  buscarUltimaInspecao, dispararInspecao, buscarEventos, buscarStatusInspecao,
} from '../../src/services/monitoramentoService';

beforeEach(() => jest.restoreAllMocks());

test('buscarUltimaInspecao devolve null quando o servidor responde 204', async () => {
  jest.spyOn(api, 'get').mockResolvedValue({ status: 204, data: '' });
  expect(await buscarUltimaInspecao()).toBeNull();
});

test('buscarUltimaInspecao devolve o resultado quando ha inspecao', async () => {
  jest.spyOn(api, 'get').mockResolvedValue({ status: 200, data: { aprovada: false } });
  expect(await buscarUltimaInspecao()).toEqual({ aprovada: false });
});

test('dispararInspecao envia o parametro atuar', async () => {
  const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { status: 'REPROVADA' } });
  await dispararInspecao(true);
  expect(post).toHaveBeenCalledWith('/inspecao/disparar', null, { params: { atuar: true } });
});

test('buscarStatusInspecao consulta /inspecao/status', async () => {
  const get = jest.spyOn(api, 'get').mockResolvedValue({ data: { iaDisponivel: true } });
  expect(await buscarStatusInspecao()).toEqual({ iaDisponivel: true });
  expect(get).toHaveBeenCalledWith('/inspecao/status');
});

test('buscarEventos usa valores padrao depois=0 e limite=50', async () => {
  const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [] });
  await buscarEventos();
  expect(get).toHaveBeenCalledWith('/eventos', { params: { depois: 0, limite: 50 } });
});
