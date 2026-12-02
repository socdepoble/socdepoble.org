import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertModelPermesNode0,
  filtraModelsPermesosNode0,
  filtraSorollHype,
  normalitzaDataCurtaYYYYMMDD,
  normalitzaDataISO,
  normalitzaDataYYMMDD,
  seleccionaTopAccionables
} from '../tooling/node0/normalitzador_observatori_node0.mjs';
import { informeAutorsNode0 } from '../tooling/brain/despertar.mjs';
import {
  NODE0_HERMES_WHATSAPP_CONFIG,
  processaMissatgeHermesWhatsapp
} from '../tooling/node0/hermes-whatsapp-iaia-bridge.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

test('KIT_G7 · normalitzaDataISO i YYYYMMDD converteixen RFC-2822 i rebutgen truncats tipus "Fri, 20 No"', () => {
  assert.equal(normalitzaDataISO('Fri, 20 Nov 2026 08:15:00 GMT'), '2026-11-20');
  assert.equal(normalitzaDataISO('Wed, 26 Jun 2026 10:00:00 +0200'), '2026-06-26');
  assert.equal(normalitzaDataISO('20261201'), '2026-12-01');
  assert.equal(normalitzaDataISO('2026-12-01T07:30:00Z'), '2026-12-01');
  assert.equal(normalitzaDataISO('Fri, 20 No'), '0000-00-00');
  assert.equal(normalitzaDataISO('Wed, 26 Ju'), '0000-00-00');
  assert.equal(normalitzaDataISO('sensedata'), '0000-00-00');
  assert.equal(normalitzaDataCurtaYYYYMMDD('Fri, 20 Nov 2026 08:15:00 GMT'), '20261120');
  assert.equal(normalitzaDataYYMMDD('Wed, 26 Jun 2026 10:00:00 +0200'), '260626');
});

test('KIT_G7 · filtraSorollHype descarta shorts i clickbait sense senyal tècnic i conserva peces tècniques reals', () => {
  const shortItem = {
    url: 'https://www.youtube.com/shorts/abc12345',
    titol: 'THIS NEW AI AGENT IS INSANE 100x!!',
    resumCurt: 'Mira este vídeo curt viral amb demos de 30 segons.',
    veredicte: 'APLICAR_JA',
    utilitat: 9
  };
  assert.equal(filtraSorollHype(shortItem).acceptat, false);

  const hypeNoTech = {
    url: 'https://exemple.com/post?utm_source=x',
    titol: 'Everyone is switching! Game over for old tools!',
    resumCurt: 'Publicació d’opinió viral sense cap prova ni repositori ni enllaç tècnic.',
    veredicte: 'APLICAR_JA',
    utilitat: 8
  };
  assert.equal(filtraSorollHype(hypeNoTech).acceptat, false);

  const realTech = {
    url: 'https://ayudawp.com/bfcache-pagehide-guia/',
    titol: 'Evitar beforeunload per a conservar bfcache i millorar INP',
    resumCurt: 'Substituir beforeunload per pagehide en rutes React/Vite recupera memòria cau enrere/avant en mòbil.',
    veredicte: 'APLICAR_JA',
    utilitat: 9
  };
  assert.equal(filtraSorollHype(realTech).acceptat, true);
});

test('KIT_G7 · seleccionaTopAccionables ordena cronològicament, deduplica Top 5 i exclou estat_novetats_implementades', () => {
  const estatImplementades = {
    items: {
      paut05: { codi: 'P-AUT-05', estat: 'IMPLEMENTAT', titol: 'bfcache pagehide nosnippet' },
      descartat: { codi: 'HYPE-01', estat: 'DESCARTAT', url: 'https://exemple.com/ja-descartat' }
    }
  };
  const llista = [
    // Short que abans colava 9/10
    { url: 'https://www.youtube.com/shorts/s1', titol: 'Short 9/10', resumCurt: 'Clip curt viral sense text tècnic.', veredicte: 'APLICAR_JA', utilitat: 9, dataPublicacio: '2026-12-01' },
    // P-AUT-05 ja implementat
    { url: 'https://web.dev/paut05', titol: 'P-AUT-05 millora pagehide bfcache', resumCurt: 'Substitueix beforeunload per pagehide i usa data-nosnippet.', veredicte: 'APLICAR_JA', utilitat: 9, dataPublicacio: '2026-12-01' },
    // Duplicat per UTM + mateix títol
    { url: 'https://ayudawp.com/seo-autors/?utm_source=rss', titol: 'Visibilitat JSON-LD en autors WordPress', resumCurt: 'Comprovar visibilitat en HTML renderitzat dels camps Schema.org Person.', veredicte: 'APLICAR_JA', utilitat: 8, dataPublicacio: 'Wed, 25 Nov 2026 09:00:00 GMT' },
    { url: 'https://ayudawp.com/seo-autors/', titol: 'Visibilitat JSON-LD en autors WordPress', resumCurt: 'Comprovar visibilitat en HTML renderitzat dels camps Schema.org Person.', veredicte: 'APLICAR_JA', utilitat: 8, dataPublicacio: '2026-11-25' },
    // 5 articles vàlids diferents
    { url: 'https://ex.org/1', titol: '1 CSS container queries en targetes', resumCurt: 'Refactor CSS amb contenidors i tokens de mida.', veredicte: 'APLICAR_JA', utilitat: 8, dataPublicacio: 'Fri, 20 Nov 2026 10:00:00 GMT' },
    { url: 'https://ex.org/2', titol: '2 RLS Postgres amb index parcials', resumCurt: 'Optimització SQL de consultes RLS en taules grans.', veredicte: 'APLICAR_JA', utilitat: 9, dataPublicacio: '2026-11-29' },
    { url: 'https://ex.org/3', titol: '3 Vite rollup chunks manuals', resumCurt: 'Reducció del paquet Vite per davall del pressupost.', veredicte: 'APLICAR_JA', utilitat: 7, dataPublicacio: '2026-11-28' },
    { url: 'https://ex.org/4', titol: '4 WCAG focus-visible i 44px en React', resumCurt: 'Garantir dianes tàctils mínimes en mòbil.', veredicte: 'APLICAR_JA', utilitat: 8, dataPublicacio: '2026-11-27' },
    { url: 'https://ex.org/5', titol: '5 Cache-Control immutable en assets', resumCurt: 'Capçaleres nginx/caddy per a assets amb hash.', veredicte: 'APLICAR_JA', utilitat: 8, dataPublicacio: '2026-11-26' }
  ];

  const { items, estadistiques } = seleccionaTopAccionables(llista, { limit: 5, estatImplementades });
  assert.equal(items.length, 5);
  assert.deepEqual(items.map((i) => i.dataISO), ['2026-11-29', '2026-11-28', '2026-11-27', '2026-11-26', '2026-11-25']);
  assert.equal(estadistiques.descartatsSorollHype, 1);
  assert.equal(estadistiques.descartatsJaImplementats, 1);
  assert.equal(estadistiques.descartatsDuplicats, 1);
});

test('KIT_G7 · barrera fail-closed contra qwen3 / iaia-maria / iaia:latest i 0 referències actives als scripts Node 0', () => {
  for (const proh of ['qwen3:8b', 'qwen3:32b', 'iaia-maria:latest', 'iaia:latest']) {
    assert.throws(() => assertModelPermesNode0(proh), /MODEL_PROHIBIT_NODE0/);
  }
  assert.deepEqual(
    filtraModelsPermesosNode0(['qwen3:8b', 'phi4:14b', 'iaia-maria:latest', 'gemma3:12b']),
    ['phi4:14b', 'gemma3:12b']
  );

  // Zero active usages of banned models in updated scripts (comments/regex exclusions allowed only when checking prohibition)
  const inspectorPy = fs.readFileSync(path.join(REPO_ROOT, 'tooling/node0/inspector_frescor_editorial_node0.py'), 'utf8');
  assert.equal(/\("qwen2\.5-coder:14b",\s*"iaia-maria:latest"\)/.test(inspectorPy), false);
  assert.match(inspectorPy, /"gemma3:12b"/);
  assert.match(inspectorPy, /FORBIDDEN_MODELS_RE/);

  const hermesJs = fs.readFileSync(path.join(REPO_ROOT, 'tooling/node0/hermes-whatsapp-iaia-bridge.mjs'), 'utf8');
  assert.equal(/'iaia:latest'/.test(hermesJs), false);
  assert.equal(NODE0_HERMES_WHATSAPP_CONFIG.primaryModel, 'gemma3:12b');
});

test('KIT_G7 · hermes-whatsapp-iaia-bridge rebutja intents de fer servir qwen3 o iaia:latest fins i tot per config explícita', async () => {
  const tmpCorpus = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-hermes-corpus-'));
  try {
    fs.mkdirSync(path.join(tmpCorpus, 'pou-de-neu'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpCorpus, 'pou-de-neu/00_BIBLIOTECA_POU_DE_NEU_CULTURA_RURAL_NODE0.md'),
      'El pou de neu del Rentonar és un bé patrimonial.'
    );
    await assert.rejects(
      () => processaMissatgeHermesWhatsapp({
        fromPhone: '+34600111222',
        text: 'Què saps del pou de neu?',
        fetchImpl: async () => ({ ok: true, json: async () => ({ response: 'No hauria d arribar' }) }),
        config: {
          ...NODE0_HERMES_WHATSAPP_CONFIG,
          corpusRoot: tmpCorpus,
          primaryModel: 'qwen3:8b'
        }
      }),
      /MODEL_PROHIBIT_NODE0/
    );
  } finally {
    fs.rmSync(tmpCorpus, { recursive: true, force: true });
  }
});

test('KIT_G7 · despertar.mjs informeAutorsNode0 normalitza dates RFC-2822 i filtra shorts damunt un workspace fixture', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'sdp-desp-g7-'));
  try {
    const repo = path.join(base, 'socdepoble.org');
    const obs = path.join(base, '_investigacio_ia_de_poble/00_CULTURA_TECNICA_DESTIL_LADA_MARIA_NODE0/observatori_rss_node0');
    fs.mkdirSync(repo, { recursive: true });
    fs.mkdirSync(obs, { recursive: true });
    fs.writeFileSync(
      path.join(obs, 'estat_lectura.json'),
      JSON.stringify({
        actualitzat: new Date().toISOString(),
        articlesProcessats: {
          a1: {
            url: 'https://www.youtube.com/shorts/bad',
            autor: 'Canal Hype',
            titol: '100x insane demo',
            dataPublicacio: 'Fri, 20 Nov 2026 08:00:00 GMT',
            veredicte: 'APLICAR_JA',
            utilitat: 9,
            fitxaNom: 'short.md',
            resumCurt: 'Vídeo curt viral.'
          },
          a2: {
            url: 'https://ayudawp.com/schema-autor',
            autor: 'Fernando Tellado',
            titol: 'Schema Person visible en CSS i HTML',
            dataPublicacio: 'Fri, 20 Nov 2026 08:00:00 GMT',
            veredicte: 'APLICAR_JA',
            utilitat: 8,
            fitxaNom: '261120_tellado.md',
            resumCurt: 'Verificar camps JSON-LD visibles al DOM renderitzat.'
          }
        }
      })
    );
    const out = informeAutorsNode0(repo);
    assert.match(out, /\(2026-11-20\)/);
    assert.doesNotMatch(out, /Fri, 20 No/);
    assert.doesNotMatch(out, /100x insane demo/);
    assert.match(out, /filtrats 1 soroll\/shorts/);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});
