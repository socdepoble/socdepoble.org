// @vitest-environment node
/**
 * LlavorsUniversitari.esmenesClr3.g27_8.test.js — Onada v1.2.27 · VER-8 (Kit CAS G27-8).
 *
 * Verifica sobre els 11 fitxers esmenats (10 del Banc de Llavors 34 + Herbari fitxa 083)
 * el compliment de les 11 P1 de seguretat/salut (§4.1) i les 2 P1 de citació (§4.5)
 * del dictamen forense CL-R3 (Claude Opus 5.5 · El Rentonar), conservant intactes
 * les fotos, la cobertura 34/128 i els invariants de revisió pendent.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const ARREL = process.cwd();
const lligLlavors = (codi) => JSON.parse(fs.readFileSync(path.join(ARREL, 'public/data/llavorsUniversitari', `${codi}.json`), 'utf8'));
const lligHerbari = (nom) => JSON.parse(fs.readFileSync(path.join(ARREL, 'src/data/patrimoni/herbariUniversitari', `${nom}.json`), 'utf8'));

describe('VER-8 (CL-R3) · 11 P1 de seguretat/salut (§4.1) i 2 P1 de citació (§4.5)', () => {
  test('L017 (P1 #1, #2, #3): RISC GREU + subjecte faves, finestra hores/dies, L-DOPA llavor i IMAO/levodopa', () => {
    const { estudi } = lligLlavors('L017');
    const seg = estudi.seguretat_i_toxicitat;
    expect(seg.alerta_destacada_val).toMatch(/^RISC GREU DE FAVISME.*les faves \(crues o cuinades\) contenen vicina/);
    expect(seg.alerta_destacada_val).not.toMatch(/RISC GRAU/);
    expect(seg.principis_actius.join(' ')).toMatch(/L-DOPA.*llavors/);
    expect(seg.contrindicacions_i_primers_auxilis).toMatch(/hores o els dies després d’ingerir faves/);
    expect(seg.contrindicacions_i_primers_auxilis).not.toMatch(/entre 24 i 72 hores/);
    expect(seg.contrindicacions_i_primers_auxilis).toMatch(/IMAO/);
    expect(seg.contrindicacions_i_primers_auxilis).toMatch(/levodopa/i);
    expect(estudi.bibliografia_universitaria.some((r) => r.url_oficial.includes('dailymed.nlm.nih.gov'))).toBe(true);
  });

  test('L031 (P1 #4, #5): β-ODAP a tota la planta + llindars AECOSAN-2018-003 (<=25 g/dia, <=1 %) i Revista n.º 27 pp. 61–78', () => {
    const { estudi } = lligLlavors('L031');
    const seg = estudi.seguretat_i_toxicitat;
    expect(seg.organs_toxics.join(' ')).toMatch(/resta de la planta|fulles.*tiges/i);
    expect(seg.alerta_destacada_val).toMatch(/25 g\/dia/);
    expect(seg.alerta_destacada_val).toMatch(/1 %/);
    expect(seg.alerta_destacada_val).toMatch(/n\.º 27, pp\. 61–78/);
    const bib = JSON.stringify(estudi.bibliografia_universitaria);
    expect(bib).toContain('n.º 27, pp. 61–78');
    expect(bib).not.toContain('n.º 28');
  });

  test('L020 (P1 #6): sense garantia absoluta 100 %/seguríssima + al·lèrgia creuada api-pastanaga-artemísia (Reg. UE 1169/2011)', () => {
    const { estudi } = lligLlavors('L020');
    const seg = estudi.seguretat_i_toxicitat;
    expect(seg.alerta_destacada_val).not.toMatch(/100\s*%|seguríssima/i);
    expect(seg.alerta_destacada_val).toMatch(/api-pastanaga-artemísia/i);
    expect(seg.contrindicacions_i_primers_auxilis).toMatch(/1169\/2011/);
    expect(estudi.bibliografia_universitaria.some((r) => r.url_oficial.includes('eur-lex.europa.eu/eli/reg/2011/1169'))).toBe(true);
  });

  test('L021 (P1 #7): avís microbiològic AESAN/EFSA sobre germinats crus (STEC i Salmonella)', () => {
    const { estudi } = lligLlavors('L021');
    const seg = estudi.seguretat_i_toxicitat;
    expect(seg.alerta_destacada_val).toMatch(/STEC/);
    expect(seg.alerta_destacada_val).toMatch(/Salmonella/);
    expect(seg.contrindicacions_i_primers_auxilis).toMatch(/germinats crus|brots germinats/i);
    expect(estudi.bibliografia_universitaria.some((r) => r.url_oficial.includes('brotes_germinados'))).toBe(true);
  });

  test('L015 (P1 #8): avís de botulisme infantil (mel prohibida en < 12 mesos) i retirada de menció orfa Pellicer', () => {
    const { estudi } = lligLlavors('L015');
    expect(estudi.seguretat_i_toxicitat.contrindicacions_i_primers_auxilis).toMatch(/menors de 12 mesos.*botulisme infantil/i);
    expect(estudi.etnobotanica_i_usos_contrastats.usos_tradicionals_documentats.join(' ')).toMatch(/menors de 12 mesos/);
    expect(estudi.etnobotanica_i_usos_contrastats.usos_tradicionals_documentats.join(' ')).not.toMatch(/\(Pellicer\)/);
    expect(estudi.bibliografia_universitaria.some((r) => r.url_oficial.includes('botulismo.htm'))).toBe(true);
  });

  test('L027 (P1 #9): pauta sencera AESAN 2022 (25 g, 35 g, 45 g) i exclusió en infeccions bacterianes gastrointestinals', () => {
    const { estudi } = lligLlavors('L027');
    const text = `${estudi.seguretat_i_toxicitat.alerta_destacada_val} ${estudi.seguretat_i_toxicitat.contrindicacions_i_primers_auxilis}`;
    expect(text).toMatch(/25 g\/dia/);
    expect(text).toMatch(/35 g\/dia/);
    expect(text).toMatch(/45 g\/dia/);
    expect(text).toMatch(/infeccions bacterianes gastrointestinals/i);
  });

  test('L001 i L003 (P1 #10): bibliografia EMA/EFSA en L001 i precaucions EMA/HMPC/509424/2023 en L003 alineades amb Herbari fitxa 086', () => {
    const l001 = lligLlavors('L001').estudi;
    expect(l001.bibliografia_universitaria.some((r) => r.url_oficial.includes('estragole-revision-1'))).toBe(true);
    expect(l001.bibliografia_universitaria.some((r) => r.url_oficial.includes('compendium-botanicals'))).toBe(true);

    const l003 = lligLlavors('L003').estudi;
    expect(l003.seguretat_i_toxicitat.contrindicacions_i_primers_auxilis).toMatch(/EMA\/HMPC\/509424\/2023/);
    expect(l003.seguretat_i_toxicitat.contrindicacions_i_primers_auxilis).toMatch(/menors de 12 anys/);
    expect(l003.bibliografia_universitaria.some((r) => r.url_oficial.includes('maydis-stigma'))).toBe(true);
  });

  test('Herbari fitxa 083 (P1 #11): nivell baixa i contraindicació oficial EMA/HMPC/359238/2016 §4.3 coherent amb L034', () => {
    const h083 = lligHerbari('herbari-083-olivera').estudi;
    expect(h083.seguretat_i_toxicitat.nivell).toBe('baixa');
    expect(h083.seguretat_i_toxicitat.contrindicacions_i_primers_auxilis).toMatch(/EMA\/HMPC\/359238\/2016/);
    expect(h083.seguretat_i_toxicitat.contrindicacions_i_primers_auxilis).toMatch(/restricció de líquids/i);
    expect(h083.seguretat_i_toxicitat.contrindicacions_i_primers_auxilis).not.toMatch(/^Cap contraindicació tòxica alimentària/);
  });

  test('L004 i L008 (2 P1 citació §4.5): P. Galán Cela a Flora iberica i coherència de llavor amb cv-22 (marró amb taca negra)', () => {
    const l004 = lligLlavors('L004').estudi;
    const bib004 = JSON.stringify(l004.bibliografia_universitaria);
    expect(bib004).toContain('Galán Cela, P.');
    expect(bib004).toContain('03_069_03_Citrullus.pdf');
    expect(bib004).not.toContain('Castellanos, A.');

    const l008 = lligLlavors('L008').estudi;
    expect(l008.descripcio_botanica_rigorosa.fruit_i_llavor).toMatch(/marró amb taca negra/);
    expect(l008.descripcio_botanica_rigorosa.identificacio_diferencial).not.toMatch(/llavors blanques amb «careta» fosca la separen inequívocament/);
  });
});
