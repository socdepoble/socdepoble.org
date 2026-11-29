/**
 * IDEA-448 (v1.2.29) · TargetaDelMercat pinta les geoetiquetes unificades
 * en text clicable davall de les píndoles (.sp-card-territori) i elimina la
 * píndola crema redundant del poble.
 */
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ towns: [] }));
vi.mock('../../app/contexts/RouterContext', () => ({
  useNavigate: () => () => {},
  Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children)
}));
vi.mock('../../components/universal/NotificationContext.jsx', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../app/contexts/UIContext', () => ({
  useUIActions: () => ({ t: (_, alternativa) => alternativa }),
  useUIState: () => ({ externalConfig: {} })
}));
vi.mock('../../app/contexts/CoreContentContext', () => ({ useCoreContent: () => ({ status: 'ready', towns: mocks.towns }) }));

import { TargetaDelMercat } from './TargetaDelMercat.jsx';

const OLI = {
  id: 'oli-sintetic', type: 'product', title: 'Oli sintètic', category_slug: 'alimentacio', tag: 'oli-verge-extra',
  author_name: 'Venedora sintètica', poble_id: 'la-torre-de-les-macanes'
};

afterEach(cleanup);
beforeEach(() => { mocks.towns = []; });

test('pinta les píndoles sense poble i el bloc territorial Comarca · Poble davall', () => {
  mocks.towns = [{ id: 'la-torre-de-les-macanes', title: 'La Torre de les Maçanes', comarca: "L'Alacantí" }];
  const { container } = render(<TargetaDelMercat item={OLI} />);
  const etiquetes = [...container.querySelectorAll('li.sp-card-label')];
  expect(etiquetes.map((li) => li.textContent)).toEqual(['Mur', 'Mercat', 'Alimentació', 'Oli Verge Extra']);
  const enllacosTerritori = [...container.querySelectorAll('.sp-card-territori a')];
  expect(enllacosTerritori.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
    ["L'Alacantí", '/comarca/l-alacanti'],
    ['La Torre de les Maçanes', '/pobles/la-torre-de-les-macanes'],
  ]);
});
