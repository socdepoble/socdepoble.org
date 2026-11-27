/**
 * CL27-1 (v1.2.27) · Troballa 4 de l'auditoria 261126_1959: la píndola de versió de la card de /versions
 * al Mur («v1.2.26 · WP v1.1.32», sdp-badge-system) portava a /categoria/v1-2-26-wp-v1-1-32, una pàgina
 * automàtica de categoria amb una sola card. Una píndola de versió porta a /versions, l'única pàgina on
 * eixa xifra té sentit; la resta de píndoles no canvien de destí.
 */
import { describe, expect, it } from 'vitest';
import { rutaDePindola } from './rutaDePindola.js';

describe('rutaDePindola · píndoles de versió (CL27-1)', () => {
  it('la píndola de versió del Mur porta a /versions, no a una categoria automàtica', () => {
    expect(rutaDePindola({ text: 'v1.2.26 · WP v1.1.32', className: 'sdp-badge-system' })).toBe('/versions');
    expect(rutaDePindola({ text: 'v1.2.27', className: 'sdp-badge-system' })).toBe('/versions');
    expect(rutaDePindola({ text: 'V1.2.26 · build 29', className: 'sdp-badge-tag' })).toBe('/versions');
  });

  it('respecta href explícit i inerta també en una píndola de versió', () => {
    expect(rutaDePindola({ text: 'v1.2.26', className: 'sdp-badge-system', href: '/disseny' })).toBe('/disseny');
    expect(rutaDePindola({ text: 'v1.2.26', className: 'sdp-badge-system', inerta: true })).toBeNull();
  });

  it('no confon amb una versió el text que només comença per v', () => {
    expect(rutaDePindola({ text: 'Vehicle', className: 'sdp-badge-system' })).toBe('/vehicle');
    expect(rutaDePindola({ text: 'Vídeo', className: 'sdp-badge-system' })).toBe('/categoria/video');
    expect(rutaDePindola({ text: 'v8 de la Vall', className: 'sdp-badge-tag' })).toBe('/etiqueta/v8-de-la-vall');
    expect(rutaDePindola({ text: 'Versions', className: 'sdp-badge-category' })).toBe('/categoria/versions');
  });
});
