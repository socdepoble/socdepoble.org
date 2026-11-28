/* v1.2.28 · C1 (MOD-UGC-02) · L'adaptador Supabase de la Safata de moderació: filtre validat abans del transport,
   absència elegant (local o sense la migració), permís de segon factor, DTO exacte i sessió canviada fallen tancats. */
import { beforeEach, expect, test, vi } from 'vitest';
const m = vi.hoisted(() => ({ rpc: vi.fn(), epoch: 0, mode: 'remote' }));
vi.mock('./runtime.js', () => ({
  rpc: m.rpc,
  getResolvedConfig: () => ({ runtimeDataMode: m.mode }),
  esRpcAbsent: (e) => e?.status === 404 && e?.postgrestCode === 'PGRST202'
}));
vi.mock('../identitat.js', () => ({ capturaSessio: () => { const e = m.epoch; return () => { if (e !== m.epoch) throw new DOMException('session changed', 'AbortError'); }; } }));
import { llistaDenunciesModeracio } from './denunciesModeracio.js';
import { filaDenunciaModeracio } from '../moderacio/denunciesModeracio.js';

const ID = '7a000000-0000-4000-8000-000000000001';
const FIL = '7b000000-0000-4000-8000-000000000001';
const fila = (extra = {}) => ({
  id: ID, tenantId: null, objecteTipus: 'missatge', objecteId: '7c000000-0000-4000-8000-000000000001', autorTipus: 'persona',
  autorId: 'pep', filId: FIL, motiu: 'ofensiu', detall: ' Insults\u0007 al grup ', estat: 'pendent', creatAl: '2026-11-27T10:00:00+00:00', revisadaAl: null, ...extra
});
beforeEach(() => { m.rpc.mockReset(); m.epoch = 0; m.mode = 'remote'; });

test('envia el filtre tipat i torna files congelades, sense controls al detall', async () => {
  m.rpc.mockResolvedValue([fila()]);
  const [f] = await llistaDenunciesModeracio({ estat: 'pendent', limit: 10 });
  expect(m.rpc.mock.calls[0][0]).toBe('llista_denuncies_moderacio');
  expect(m.rpc.mock.calls[0][1]).toEqual({ p_estat: 'pendent', p_limit: 10 });
  expect(f).toMatchObject({ id: ID, objecteTipus: 'missatge', filId: FIL, detall: 'Insults al grup' });
  expect(Object.isFrozen(f)).toBe(true);
});

test('un filtre invàlid rebutja amb TypeError abans de cap transport', async () => {
  for (const filtre of [{ estat: 'rebuda' }, { limit: 0 }, { limit: 101 }, { limit: 1.5 }, { estat: null }]) {
    await expect(llistaDenunciesModeracio(filtre)).rejects.toBeInstanceOf(TypeError);
  }
  expect(m.rpc).not.toHaveBeenCalled();
});

test('absència elegant: fora de remot o sense la migració, NO_DISPONIBLE; sense AAL2, SENSE_PERMIS', async () => {
  m.mode = 'seed';
  await expect(llistaDenunciesModeracio()).rejects.toMatchObject({ code: 'MODERACIO_DENUNCIES_NO_DISPONIBLE' });
  expect(m.rpc).not.toHaveBeenCalled();
  m.mode = 'remote';
  m.rpc.mockRejectedValueOnce(Object.assign(new Error('Supabase 404'), { status: 404, postgrestCode: 'PGRST202' }));
  await expect(llistaDenunciesModeracio()).rejects.toMatchObject({ code: 'MODERACIO_DENUNCIES_NO_DISPONIBLE' });
  m.rpc.mockRejectedValueOnce(Object.assign(new Error('Supabase 403: SDP-MODQ-403'), { status: 403, sqlstate: '42501' }));
  await expect(llistaDenunciesModeracio()).rejects.toMatchObject({ code: 'MODERACIO_DENUNCIES_SENSE_PERMIS' });
  const xarxa = new TypeError('Failed to fetch');
  m.rpc.mockRejectedValueOnce(xarxa);
  await expect(llistaDenunciesModeracio()).rejects.toBe(xarxa);
});

test('DTO estricte: un camp de més (qui denuncia, la IP), un estat aliè, duplicats o massa files fallen tancats', async () => {
  for (const extra of [{ denunciant: ID }, { ipHash: 'x' }, { objecteTipus: 'grup' }, { motiu: 'tot' }, { autorTipus: 'ia' }, { id: 'no-uuid' }, { creatAl: 'ahir' }]) {
    expect(() => filaDenunciaModeracio(fila(extra)), JSON.stringify(extra)).toThrow();
  }
  m.rpc.mockResolvedValueOnce([fila({ estat: 'revisada' })]);
  await expect(llistaDenunciesModeracio({ estat: 'pendent' })).rejects.toThrow('incongruent');
  m.rpc.mockResolvedValueOnce([fila(), fila()]);
  await expect(llistaDenunciesModeracio()).rejects.toThrow('incongruent');
  m.rpc.mockResolvedValueOnce([fila(), fila({ id: '7a000000-0000-4000-8000-000000000002' })]);
  await expect(llistaDenunciesModeracio({ limit: 1 })).rejects.toThrow('invàlida');
  m.rpc.mockResolvedValueOnce({ files: [] });
  await expect(llistaDenunciesModeracio()).rejects.toThrow('invàlida');
});

test('si la sessió canvia mentre llig, la resposta es descarta', async () => {
  m.rpc.mockImplementation(async () => { m.epoch += 1; return [fila()]; });
  await expect(llistaDenunciesModeracio()).rejects.toMatchObject({ name: 'AbortError' });
});


test('AUDIT-C1: DTO data properties only, without executing accessors or inheriting identity', () => {
  for(const key of ['id','objecteTipus','detall']){
    let calls=0; const row=fila(); const value=row[key];
    Object.defineProperty(row,key,{enumerable:true,get(){calls++;return value;}});
    expect(()=>filaDenunciaModeracio(row)).toThrow();
    expect(calls).toBe(0);
  }
  const inherited=fila(); const id=inherited.id; delete inherited.id;
  Object.setPrototypeOf(inherited,{id});
  expect(()=>filaDenunciaModeracio(inherited)).toThrow();
  const privateHidden=fila();Object.defineProperty(privateHidden,'denunciant',{value:'private',enumerable:false});
  expect(()=>filaDenunciaModeracio(privateHidden)).toThrow();
  const symbolic=fila();symbolic[Symbol('hidden')]='private';
  expect(()=>filaDenunciaModeracio(symbolic)).toThrow();
  expect(filaDenunciaModeracio(Object.assign(Object.create(null),fila())).id).toBe(ID);
});
