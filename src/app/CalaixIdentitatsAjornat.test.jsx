import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
const comptador = vi.hoisted(() => ({ imports: 0 }));
vi.mock('../components/universal/identitat/CalaixIdentitats.jsx', async (original) => {
  comptador.imports += 1;
  return original();
});
vi.mock('../hooks/useResolvedAsset.js', () => ({ useResolvedAsset: () => '' }));
vi.mock('../css/diferit-calaix-identitats.css?inline', async () => {
  const { readFileSync } = await import('node:fs');
  return { default: readFileSync('src/css/diferit-calaix-identitats.css', 'utf8') };
});
import CalaixIdentitatsAjornat from './CalaixIdentitatsAjornat.jsx';
afterEach(() => { cleanup(); document.querySelectorAll('soc-de-poble').forEach(node => node.remove()); });
const IDENTITATS = [{ tipus: 'persona', id: 'p-1', nom: 'Pepa', activa: true }, { tipus: 'entitat', id: 'o-1', nom: 'Forn', rol: 'owner' }];
function Arnes({ onTria = () => {}, onTanca = () => {} }) {
  const [obert,setObert] = useState(false);
  return <><button onClick={() => setObert(true)}>Tria identitat</button>
    <CalaixIdentitatsAjornat obert={obert} identitats={IDENTITATS} onTria={(...args)=>{onTria(...args);setObert(false);}}
      onTanca={motiu=>{onTanca(motiu);setObert(false);}} />
  </>;
}
test('la closca tancada no importa el calaix; primer gest carrega i adopta el full abans d’exposar el dialog', async () => {
  render(<Arnes />);expect(comptador.imports).toBe(0);
  const boto=screen.getByRole('button',{name:'Tria identitat'});boto.focus();fireEvent.click(boto);
  const dialeg=await screen.findByRole('dialog',{name:'Amb qui actues?'},{timeout:10000});
  expect(comptador.imports).toBe(1);
  const style=document.head.querySelector('style[data-sdp-full-diferit="calaix-identitats"]');
  expect(style?.textContent).toContain('.sdp-calaix-identitats__item');
  // jsdom no executa el focus inicial de showModal(); la prova encastada de baix sí que exercix el gestor real.
  expect(dialeg.open).toBe(true);
});
test('tancar retorna el focus i conserva la mateixa instància en reobrir', async () => {
  const onTanca=vi.fn();const {container}=render(<Arnes onTanca={onTanca} />);
  const boto=screen.getByRole('button',{name:'Tria identitat'});boto.focus();fireEvent.click(boto);
  const dialeg=await screen.findByRole('dialog',{name:'Amb qui actues?'},{timeout:10000});
  fireEvent.click(within(dialeg).getByRole('button',{name:'Tancar'}));
  expect(onTanca).toHaveBeenCalledWith('boto');expect(document.activeElement).toBe(boto);
  expect(container.querySelector('dialog')).toBe(dialeg);
  fireEvent.click(boto);expect(await screen.findByRole('dialog',{name:'Amb qui actues?'},{timeout:10000})).toBe(dialeg);
});
test('cancel natiu conserva el motiu Escape i restaura el focus', async () => {
  const onTanca=vi.fn();render(<Arnes onTanca={onTanca} />);const boto=screen.getByRole('button',{name:'Tria identitat'});
  boto.focus();fireEvent.click(boto);const dialeg=await screen.findByRole('dialog',{}, {timeout:10000});
  const event=new Event('cancel',{cancelable:true});fireEvent(dialeg,event);
  expect(event.defaultPrevented).toBe(true);expect(onTanca).toHaveBeenCalledExactlyOnceWith('esc');expect(document.activeElement).toBe(boto);
});
test('el canvi d’actor conserva tipus i id i tanca amb el focus al disparador', async () => {
  const onTria=vi.fn();render(<Arnes onTria={onTria} />);const boto=screen.getByRole('button',{name:'Tria identitat'});
  boto.focus();fireEvent.click(boto);const dialeg=await screen.findByRole('dialog',{}, {timeout:10000});
  fireEvent.click(within(dialeg).getByRole('button',{name:/Forn/}));expect(onTria).toHaveBeenCalledExactlyOnceWith('entitat','o-1');
  expect(screen.queryByRole('dialog')).toBeNull();expect(document.activeElement).toBe(boto);
});

test('encastat ajornat: primer focus, Escape, retorn, reobertura i vel mantenen el circuit real', async () => {
  const onTanca=vi.fn(),host=document.createElement('soc-de-poble');document.body.append(host);
  const shadow=host.attachShadow({mode:'closed'}),root=document.createElement('div');root.className='sdp-root';shadow.append(root);
  const mount=document.createElement('div');root.append(mount);render(<Arnes onTanca={onTanca} />,{container:mount,baseElement:root});
  const boto=within(mount).getByRole('button',{name:'Tria identitat'});boto.focus();fireEvent.click(boto);
  const dialeg=await within(root).findByRole('dialog',{name:'Amb qui actues?'},{timeout:10000});
  expect(shadow.activeElement).toBe(within(dialeg).getByRole('button',{name:'Tancar'}));
  const style=shadow.querySelector('style[data-sdp-full-diferit="calaix-identitats"]');expect(style?.textContent).toContain('.sdp-calaix-identitats__item');
  const esc=new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true,composed:true});fireEvent(shadow.activeElement,esc);
  expect(esc.defaultPrevented).toBe(true);expect(onTanca).toHaveBeenLastCalledWith('esc');expect(shadow.activeElement).toBe(boto);
  fireEvent.click(boto);const reobert=await within(root).findByRole('dialog',{name:'Amb qui actues?'},{timeout:10000});expect(reobert).toBe(dialeg);
  fireEvent.click(dialeg.closest('.sdp-capa-modal'));expect(onTanca).toHaveBeenLastCalledWith('vel');expect(shadow.activeElement).toBe(boto);
});
