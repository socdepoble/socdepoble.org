import './helpers/diccionaris.js';
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { assertNoLikeAffordances } from './helpers/zeroLikeAffordances.js';
import { inspectPublicJsx } from '../tooling/gates/zero-vanitat.mjs';
import { PageFrame } from '../src/components/universal/PageFrame.jsx';
import { MemoryRouter } from '../src/app/contexts/RouterContext.jsx';
import Bombolla from '../src/sections/xat/components/Bombolla.jsx';
import { createTranslator } from '../src/config/i18n.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
afterEach(cleanup);

for (const name of ["M'agrada", 'M’agrada', 'likes-count', '1.2k']) test(`PageFrame real preserva la categoria ${name}`, () => {
  const { container } = render(<MemoryRouter><PageFrame title="Pàgina pública sintètica" labels={[{ text: name, className: 'sdp-badge-tag' }]} /></MemoryRouter>);
  const link = [...container.querySelectorAll('a.sp-card-label')].find(a => a.textContent === name);
  expect(link).toBeTruthy(); expect(link.getAttribute('href')).toMatch(/^\/etiqueta\//);
  expect(() => assertNoLikeAffordances(container)).not.toThrow();
});
test('PageFrame real amb gest/comptador injectat es rebutja, sense censurar prosa', () => {
  const { container } = render(<MemoryRouter><PageFrame title="Pàgina pública sintètica"><p>M’agrada la vida rural</p><button aria-label="M’agrada"><span>❤️</span><output>42</output></button></PageFrame></MemoryRouter>);
  expect(screen.getByText('M’agrada la vida rural')).toBeTruthy();
  expect(() => assertNoLikeAffordances(container)).toThrow(/ZERO_LIKES/);
});
test('Bombolla real manté emoji i callback de conversa; cap canvi de runtime ni judici de vanitat', () => {
  const onReacciona = vi.fn(), message = { id: 'm-m4a', sender: 'other', text: 'M’agrada compartir idees', creatAl: '2026-12-01T00:00:00Z' };
  render(<MemoryRouter><ul><Bombolla missatge={message} t={createTranslator('ca')} locale="ca-ES" reaccions={[{ emoji: '❤️', quants: 3, meua: false }]} onReacciona={onReacciona} /></ul></MemoryRouter>);
  const reaction = screen.getByRole('button', { name: /❤️.*3/ });
  expect(reaction.querySelector('.sdp-xat-reaccio-pindola__emoji').textContent).toBe('❤️');
  fireEvent.click(reaction); expect(onReacciona).toHaveBeenLastCalledWith(message, '❤️');
  const filename = 'src/sections/xat/components/Bombolla.jsx';
  const result = inspectPublicJsx(fs.readFileSync(path.join(root, filename), 'utf8'), { filename });
  expect(result.findings).toEqual([]); expect(result.deferred[0].reason).toBe('CHAT_MESSAGE_EMOJI_OUTSIDE_PUBLIC_VANITY_SCOPE');
});
