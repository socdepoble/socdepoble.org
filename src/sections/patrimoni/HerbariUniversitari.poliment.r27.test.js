import { describe, expect, test } from 'vitest';

const fitxers = import.meta.glob('../../data/patrimoni/herbariUniversitari/*.json', { import: 'default', eager: true });
const estudis = Object.values(fitxers).map((d) => d.estudi);
const estudi = (numero) => estudis.find((e) => e.numero === numero);
const seg = (numero) => estudi(numero).seguretat_i_toxicitat;
const etno = (numero) => estudi(numero).etnobotanica_i_usos_contrastats;

describe('INT-3 · 16 observacions R3-B02..B17 de l’Herbari', () => {
  test('117 fitxes i B02/B03: ni olor com a prova única ni recepta oftàlmica domèstica', () => {
    expect(estudis).toHaveLength(117);
    expect(seg(66).contrindicacions_i_primers_auxilis).toMatch(/diversos caràcters/);
    expect(seg(66).contrindicacions_i_primers_auxilis).not.toMatch(/aroma inconfusible.*descartar/);
    expect(etno(101).usos_tradicionals_documentats.join(' ')).not.toMatch(/ulls irritats/);
  });
  test.each([55, 58, 60])('B04 #%s: Ordre SCO/190/2004 només com a antecedent no vigent', (n) => {
    const notes = estudi(n).contradiccions_i_dubtes_oberts.filter((s) => s.includes('SCO/190/2004'));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/no és vigent/);
    expect(notes[0]).toMatch(/anul·lada judicialment el 2005/);
    expect(estudi(n).bibliografia_universitaria.some((r) => r.url_oficial?.includes('guia-notificacion-control-alimentos-especiales.pdf'))).toBe(true);
    expect(seg(n).alerta_destacada_val.length).toBeGreaterThan(20);
  });
  test('B05/B06/B07/B08: variabilitat, flors documentades, cautela sense clínica fabricada i GBIF públic', () => {
    expect(etno(61).evidencia_farmacologica_o_alimentaria).toMatch(/variabilitat|quimiotip/);
    expect(etno(61).evidencia_farmacologica_o_alimentaria).toMatch(/linalol/);
    expect(estudi(61).bibliografia_universitaria.some((r) => r.url_oficial === 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8840530/')).toBe(true);
    expect(etno(62).nota_de_prudencia).toMatch(/NCSU.*flors comestibles/);
    expect(etno(62).nota_de_prudencia).not.toMatch(/exclusivament/);
    expect(seg(68).contrindicacions_i_primers_auxilis).not.toMatch(/paràlisi respiratòria|interactuar lleument/);
    expect(JSON.stringify(estudi(69).bibliografia_universitaria)).not.toContain('api.gbif.org');
    expect(JSON.stringify(estudi(69).bibliografia_universitaria)).toContain('https://www.gbif.org/species/12382241');
  });
  test('B09/B10/B11: preparats/vies delimitats, prudència de murta i contraindicació medicinal de nabiu', () => {
    const menta = seg(73).contrindicacions_i_primers_auxilis;
    expect(menta).toMatch(/càpsules gastrorresistents/);
    expect(menta).toMatch(/cutània.*cefalea/);
    expect(menta).toMatch(/límits d’edat diferents/);
    expect(estudi(73).bibliografia_universitaria.some((r) => r.url_oficial?.endsWith('/menthae-piperitae-aetheroleum'))).toBe(true);
    expect(seg(76).contrindicacions_i_primers_auxilis).toMatch(/mesura de prudència/);
    expect(seg(76).contrindicacions_i_primers_auxilis).not.toMatch(/infants menors de 6 anys/);
    expect(seg(78).alerta_destacada_val).toMatch(/preparats medicinals.*contraindicats amb warfarina o tacrolimus/);
    expect(seg(78).alerta_destacada_val).toMatch(/consum alimentari/);
  });
  test.each([79, 80])('B12 #%s: consulta davant sospita, sense esperar abundància', (n) => {
    const text = seg(n).contrindicacions_i_primers_auxilis;
    expect(text).toMatch(/Davant sospita d’ingestió/);
    expect(text).not.toMatch(/En cas d’ingestió (massiva|abundant)/);
  });
  test('B13/B14: cautela separada de contraindicació clínica i retirada de garanties universals', () => {
    expect(seg(81).contrindicacions_i_primers_auxilis).toMatch(/prudència preventiva/);
    expect(seg(81).contrindicacions_i_primers_auxilis).not.toMatch(/Contraindicat absolutament/);
    expect(etno(85).nota_de_prudencia).not.toMatch(/seguretat plena/);
    expect(seg(88).alerta_destacada_val).not.toMatch(/plenament segur/);
    expect(seg(88).contrindicacions_i_primers_auxilis).not.toMatch(/^Cap contraindicació/);
    // La correcció ocular de CL27-2 no es perd durant el nou poliment.
    expect(seg(85).contrindicacions_i_primers_auxilis).toMatch(/ulls.*només amb aigua.*mai amb oli/);
  });
  test('B15/B16/B17: estat documental datat, química analògica i cultivar sense atribució inventada', () => {
    expect(etno(86).evidencia_farmacologica_o_alimentaria).toMatch(/acta HMPC de juliol de 2026.*adopció/);
    expect(etno(86).evidencia_farmacologica_o_alimentaria).toContain('26-11-2026');
    expect(etno(86).evidencia_farmacologica_o_alimentaria).not.toMatch(/encara no adoptat/);
    expect(seg(90).principis_actius[0]).toMatch(/analogia.*no acreditats/);
    expect(seg(90).alerta_destacada_val).toMatch(/no s’ha verificat.*anàlisi específica/);
    expect(estudi(97).taxonomia_verificada.nom_cientific_acceptat).toBe('Malus');
    expect(estudi(97).taxonomia_verificada.sinonims_relevants).toEqual([]);
    expect(estudi(97).cartell_original.nom_cientific_transcrit).toBe('Malus Perpetu');
    expect(etno(97).nota_de_prudencia).toMatch(/provisional.*gènere/);
  });
});
