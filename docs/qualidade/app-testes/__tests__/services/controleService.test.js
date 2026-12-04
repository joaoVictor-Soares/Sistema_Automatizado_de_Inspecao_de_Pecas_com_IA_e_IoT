import api from '../../src/services/api';
import {
  verificarEquipamentos, iniciarColeta, pararColeta, buscarEstadoColeta,
  acionarCilindro, mensagemDeErro,
} from '../../src/services/controleService';

beforeEach(() => jest.restoreAllMocks());

test('verificarEquipamentos consulta /inspecao/verificacao e devolve os dados', async () => {
  const get = jest.spyOn(api, 'get').mockResolvedValue({ data: { camera: true, esp: true, ia: true } });
  expect(await verificarEquipamentos()).toEqual({ camera: true, esp: true, ia: true });
  expect(get).toHaveBeenCalledWith('/inspecao/verificacao');
});

test('iniciarColeta envia confirmar=true como parametro (confirmacao explicita)', async () => {
  const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { estado: 'MONITORANDO' } });
  expect(await iniciarColeta()).toEqual({ estado: 'MONITORANDO' });
  expect(post).toHaveBeenCalledWith('/inspecao/iniciar', null, { params: { confirmar: true } });
});

test('pararColeta chama /inspecao/parar', async () => {
  const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { estado: 'PARADO' } });
  expect(await pararColeta()).toEqual({ estado: 'PARADO' });
  expect(post).toHaveBeenCalledWith('/inspecao/parar');
});

test('buscarEstadoColeta consulta /inspecao/coleta', async () => {
  const get = jest.spyOn(api, 'get').mockResolvedValue({ data: { estado: 'PARADO', pecasDetectadas: 3 } });
  expect(await buscarEstadoColeta()).toEqual({ estado: 'PARADO', pecasDetectadas: 3 });
  expect(get).toHaveBeenCalledWith('/inspecao/coleta');
});

test('acionarCilindro chama /atuador/acionar (rota restrita a ADMIN no backend)', async () => {
  const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { ok: true } });
  expect(await acionarCilindro()).toEqual({ ok: true });
  expect(post).toHaveBeenCalledWith('/atuador/acionar');
});

test('mensagemDeErro usa o detail do ProblemDetail quando existe', () => {
  expect(mensagemDeErro({ response: { data: { detail: 'Câmera indisponível' } } })).toBe('Câmera indisponível');
});

test('mensagemDeErro usa message quando nao ha detail', () => {
  expect(mensagemDeErro(new Error('timeout'))).toBe('timeout');
});

test('mensagemDeErro devolve texto padrao sem informacao', () => {
  expect(mensagemDeErro({})).toBe('Não foi possível concluir a operação.');
  expect(mensagemDeErro(undefined)).toBe('Não foi possível concluir a operação.');
});
