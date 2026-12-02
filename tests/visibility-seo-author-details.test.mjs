import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditaDocumentHtml,
  auditaRepositori,
  esUrlCanonicaValida,
  extreuTextVisibleHtml
} from '../tooling/gates/visibility-seo-author-details.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

test('Tellado schema-autor (P-AUT-03): aprova un Person visible en pantalla amb name, url canònica i description', () => {
  const html = `<!doctype html><html><head>
    <script type="application/ld+json">
      {"@context":"https://schema.org","@type":"Person","name":"Javi Llinares","url":"https://socdepoble.org/javillinares","description":"Activista rural i dissenyador a La Torre de les Maçanes"}
    </script>
  </head><body><main><h1>Javi Llinares</h1><p>Activista rural i dissenyador a La Torre de les Maçanes</p></main></body></html>`;
  const r = auditaDocumentHtml(html, 'perfil-ok.html');
  assert.equal(r.infraccions.length, 0);
});

test('Tellado schema-autor (P-AUT-03): caça camps d’autoritat inflats o sensibles (jobTitle, hasCredential, email) i dades ocultes amb display:none', () => {
  const html = `<!doctype html><html><head>
    <script type="application/ld+json">
      {
        "@context":"https://schema.org",
        "@type":"Article",
        "headline":"Crònica de prova",
        "author":{
          "@type":"Person",
          "name":"Autor Fantasma",
          "url":"https://socdepoble.org/autor?utm_source=spam",
          "jobTitle":"Doctor Honoris Causa",
          "hasCredential":"PhD Inventat",
          "email":"privat@example.com"
        }
      }
    </script>
  </head><body>
    <main><h1>Crònica de prova</h1><div style="display:none">Autor Fantasma</div></main>
  </body></html>`;
  const r = auditaDocumentHtml(html, 'article-roig.html');
  const codis = r.infraccions.map((x) => x.codi);
  assert.ok(codis.includes('SCHEMA_AUTOR_CAMP_PROHIBIT'));
  assert.ok(codis.includes('SCHEMA_AUTOR_URL_NO_CANONICA'));
  assert.ok(codis.includes('SCHEMA_AUTOR_INVISIBLE_NOM'));
});

test('Tellado schema-autor (P-AUT-03): extreuTextVisibleHtml descarta aria-hidden="true" i hidden', () => {
  const txt = extreuTextVisibleHtml('<body><p>Visible</p><span hidden>Ocult1</span><div aria-hidden="true">Ocult2</div></body>');
  assert.equal(txt, 'Visible');
  assert.equal(esUrlCanonicaValida('https://socdepoble.org/socdepoble'), true);
  assert.equal(esUrlCanonicaValida('http://socdepoble.org/socdepoble'), false);
  assert.equal(esUrlCanonicaValida('https://socdepoble.org/socdepoble#frag'), false);
});

test('Tellado schema-autor (P-AUT-03): el repositori real Sóc de Poble (inclòs wordpress-plugin/includes/seo.php) passa amb 0 infraccions', async () => {
  const res = await auditaRepositori(REPO_ROOT);
  assert.equal(res.ok, true, JSON.stringify(res.infraccions));
  assert.ok(res.fitxersAuditats >= 6);
});
