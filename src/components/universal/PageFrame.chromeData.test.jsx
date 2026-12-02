/* T22 · G10: la capa comuna exclou feed amb dada semàntica; la classe del
   full diferit continua sent exclusiva del seu consumidor. */
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { MemoryRouter } from '../../app/contexts/RouterContext';
vi.mock('../../config/assetResolver', () => ({ resolveAsset: (uri) => uri }));
vi.mock('../PedraSeca/hooks/useAccions.js', () => ({ useAccions: () => ({}) }));
import { PageFrame } from './PageFrame.jsx';
afterEach(cleanup);
for (const chrome of ['page', 'full', 'context', 'system', 'feed', 'none', null, undefined, 'desconegut', false]) {
  test(`data-page-chrome reflectix el mode resolt: ${String(chrome)}`, () => {
    const { container } = render(<MemoryRouter><PageFrame title="Document" chrome={chrome}><p>Cos</p></PageFrame></MemoryRouter>);
    const arrel = container.querySelector('.sdp-universal-page-container');
    const resolt = ['page','full','context','system','feed','none'].includes(chrome) ? chrome : 'page';
    expect(arrel.getAttribute('data-page-chrome')).toBe(resolt);
    expect(arrel.classList.contains('sdp-universal-page-container--feed')).toBe(resolt === 'feed');
    expect(arrel.matches('.sdp-universal-page-container:not([data-page-chrome="feed"])')).toBe(resolt !== 'feed');
  });
}
