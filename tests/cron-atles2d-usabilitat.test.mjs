import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ESCOLES_AUTORITZADES_NODE0,
  PERFILS_VIEWPORT_ATLES2D,
  PERSONES_RURALS_ATLES2D,
  RUTES_ESTUDI_ATLES2D,
  comparaAmbBaseline,
  executaCronAtles2d,
  formataInformeMarkdown,
  main,
  validaModelNode0,
  validaUrlObjectiu,
} from '../tooling/node0/cron-atles2d-usabilitat.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('IDEA-451: cobreix les 12 rutes × 4 perfils (48 sondes) i bloqueja models prohibits al Node 0', () => {
  assert.equal(RUTES_ESTUDI_ATLES2D.length, 12);
  assert.equal(PERFILS_VIEWPORT_ATLES2D.length, 4);
  assert.equal(RUTES_ESTUDI_ATLES2D.length * PERFILS_VIEWPORT_ATLES2D.length, 48);

  for (const escola of ESCOLES_AUTORITZADES_NODE0) {
    assert.equal(validaModelNode0(escola), escola);
  }
  for (const persona of PERSONES_RURALS_ATLES2D) {
    assert.equal(validaModelNode0(persona.model), persona.model);
  }
  assert.throws(() => validaModelNode0('qwen3:8b'), /model_node0_prohibit/);
  assert.throws(() => validaModelNode0('iaia-maria:latest'), /model_node0_prohibit/);
  assert.throws(() => validaModelNode0('iaia:latest'), /model_node0_prohibit/);
  assert.throws(() => validaModelNode0('model-desconegut:7b'), /model_node0_no_autoritzat/);
});

test('IDEA-451: allowlist anti-SSRF i confinament O_NOFOLLOW d’outDir fora del repositori', async (t) => {
  assert.equal(validaUrlObjectiu('http://localhost:3340'), 'http://localhost:3340');
  assert.equal(validaUrlObjectiu('http://192.168.0.20:11434', { permetNode0: true }), 'http://192.168.0.20:11434');
  assert.throws(() => validaUrlObjectiu('http://169.254.169.254/latest/meta-data/'), /host_no_autoritzat/);
  assert.throws(() => validaUrlObjectiu('https://evil.example.com'), /host_no_autoritzat/);
  assert.throws(() => validaUrlObjectiu('http://user:pass@localhost:3340'), /credencials_url_prohibides/);

  // Rebutja escriptura dins l'arrel del repositori i a través de symlinks
  await assert.rejects(
    () => executaCronAtles2d({ skipNode0: true, rutes: ['/mur'], outDir: path.join(REPO_ROOT, 'src/prohibit') }),
    /escriptura_dins_repositori_prohibida/
  );

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-cron-symlink-'));
  t.after(() => fs.rmSync(tmpRoot, { recursive: true, force: true }));
  const linkCapARepo = path.join(tmpRoot, 'pont');
  fs.symlinkSync(REPO_ROOT, linkCapARepo);
  await assert.rejects(
    () => executaCronAtles2d({ skipNode0: true, rutes: ['/mur'], outDir: path.join(linkCapARepo, 'sortida') }),
    /escriptura_dins_repositori_prohibida|symlink_prohibit/
  );

  await assert.rejects(() => main(['--url', '--skip-node0']), /valor_absent:--url/);
});

test('IDEA-451: execució HTTP simulada, comparativa amb baseline (inclosa nota mitjana) i Markdown sanejat', async (t) => {
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-cron-ok-'));
  t.after(() => fs.rmSync(tmpOut, { recursive: true, force: true }));

  const baselineFile = path.join(tmpOut, 'prev.json');
  fs.writeFileSync(
    baselineFile,
    JSON.stringify({
      resum: {
        desbordamentsArrel: 2,
        retallsInterns: 3,
        totalIconesAlarma: 4,
        errorsConsola: 1,
        notaMitjanaNode0: 7.5,
      },
    })
  );

  const mockFetch = async (url) => {
    if (String(url).includes('/api/generate')) {
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            response: JSON.stringify({
              millores_positives: ['Botons clars sense quadres grocs\n# Injecció neutralitzada'],
              reptes_oberts: [' cap '],
              nota_sobre_10: 9.0,
              resum_curt: 'Molt còmode a 200% zoom.',
            }),
          }),
      };
    }
    return {
      ok: true,
      status: 200,
      text: async () => '<!doctype html><title>Mur | Sóc de Poble</title><body>Net i seré</body>',
    };
  };

  const outSub = path.join(tmpOut, 'run1');
  const informe = await executaCronAtles2d({
    baseUrl: 'http://localhost:3340',
    probeMode: 'http',
    skipNode0: false,
    rutes: ['/mur', '/xat'],
    persones: [PERSONES_RURALS_ATLES2D[0]],
    baselinePath: baselineFile,
    outDir: outSub,
    fetchImpl: mockFetch,
  });

  assert.equal(informe.resum.totalMostres, 2);
  assert.equal(informe.resum.mostresSanes, 2);
  assert.equal(informe.resum.totalIconesAlarma, 0);
  assert.equal(informe.comparativa.teBaseline, true);
  assert.ok(informe.comparativa.milloresConfirmades.length >= 4);
  assert.deepEqual(informe.comparativa.regressionsDetectades, []);

  const md = formataInformeMarkdown(informe);
  assert.ok(!md.includes('\n# Injecció'), 'El sanejador d’Ollama ha d’aplanar salts de línia i eliminar #');
  assert.ok(fs.existsSync(path.join(outSub, 'informe_usabilitat_atles2d.json')));
  assert.ok(fs.existsSync(path.join(outSub, 'INFORME_CRON_ATLES2D_USABILITAT.md')));

  const caiguda = comparaAmbBaseline({ ...informe.resum, notaMitjanaNode0: 6.2 }, { notaMitjanaNode0: 8.5 });
  assert.ok(caiguda.regressionsDetectades.some((r) => r.includes('Caiguda de valoració mitjana')));
});
