import { describe, expect, test } from 'vitest';
import {
  ambExifDeLoriginal, extreuTiff, incrustaEnDataUrl, incrustaEnJpeg, portaUnAltreExif, preparaTiff,
} from './exifIncrustat.js';
import { llegixExif, teExif } from './exif.js';
import {
  APP0_JFIF, IMATGE, SOI, TIPUS, concatena, dataOriginal, gpsTorre, jpegAmbExif, jpegDeCanvasWebKit,
} from '../../../../tests/helpers/jpegProva.js';

/* K21-CL-R5.1-01 · El JPEG del canvas de WebKit (Safari 16+ i l'app iOS) ja porta un APP1 «Exif» propi d'ImageIO
   (ColorSpace, PixelXDimension i PixelYDimension) i un APP13 «Photoshop 3.0». incrustaEnJpeg no hi posa cap bloc
   (el JPEG ja té EXIF: el seu contracte), i ambExifDeLoriginal tornava el canvas tal qual: l'EXIF que la persona
   havia triat conservar no entrava mai a les capçaleres ni al cos de les Notes, i al cos del Perfil tota foto amb
   data o lloc fallava. Ara incrustaEnDataUrl lleva primer les metadades del codificador (netejaMetadades, com
   blobCanonic al xat) i incrusta damunt dels bytes nets; si el netejador no els entén, no els toca. */

const CANVAS = jpegDeCanvasWebKit();
const aBase64 = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
const deBase64 = (url) => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0));
const URL_CANVAS = `data:image/jpeg;base64,${aBase64(CANVAS)}`;
const ORIGINAL = jpegAmbExif({
  ifd0: [{ tag: 0x010f, tipus: TIPUS.ASCII, valors: 'SONY' }],
  exif: dataOriginal('2017:05:14 10:22:33', '+02:00'),
  gps: gpsTorre(),
});
const BLOC = preparaTiff(extreuTiff(ORIGINAL));
const TIFF_IMAGEIO = extreuTiff(CANVAS);
const original = () => new File([ORIGINAL], 'font.jpg', { type: 'image/jpeg' });

function posicio(bytes, cerca) {
  for (let i = 0; i + cerca.length <= bytes.length; i += 1) {
    let iguals = true;
    for (let k = 0; k < cerca.length && iguals; k += 1) iguals = bytes[i + k] === cerca[k];
    if (iguals) return i;
  }
  return -1;
}
const ascii = (text) => Uint8Array.from(text, (c) => c.charCodeAt(0));
/* Els APP1 «Exif» de la capçalera (abans de SOS). */
function app1Exif(bytes) {
  const trobats = [];
  let pos = 2;
  while (pos + 4 <= bytes.length && bytes[pos] === 0xff && bytes[pos + 1] !== 0xda) {
    const fi = pos + 2 + ((bytes[pos + 2] << 8) | bytes[pos + 3]);
    if (bytes[pos + 1] === 0xe1 && posicio(bytes.subarray(pos + 4, pos + 10), ascii('Exif\0\0')) === 0) trobats.push(pos);
    pos = fi;
  }
  return trobats;
}
/** El JPEG porta el bloc triat (GPS i data), un sol APP1, cap rastre d'ImageIO i la mateixa imatge. */
function esperaAmbElBlocTriat(bytes) {
  expect([...extreuTiff(bytes)]).toEqual([...BLOC]);
  expect(llegixExif(bytes)).toMatchObject({ gps: { lat: 38.5919, lng: -0.4184 }, dataCaptura: '2017-05-14T10:22:33+02:00' });
  expect(app1Exif(bytes)).toHaveLength(1);
  expect(posicio(bytes, TIFF_IMAGEIO)).toBe(-1);
  expect(posicio(bytes, ascii('Photoshop 3.0'))).toBe(-1);
  expect([...bytes.subarray(bytes.length - IMATGE.length)]).toEqual([...IMATGE]);
}

describe('K21-CL-R5.1-01 · el JPEG del canvas de WebKit, que ja porta l’APP1 d’ImageIO', () => {
  test('la prova parteix de la capçalera real: un APP1 Exif d’ImageIO, sense GPS ni data, i l’APP13', () => {
    expect(teExif(CANVAS)).toBe(true);
    expect(app1Exif(CANVAS)).toHaveLength(1);
    expect(llegixExif(CANVAS)).toMatchObject({ gps: null, dataCaptura: null });
    expect(posicio(CANVAS, ascii('Photoshop 3.0'))).toBeGreaterThan(0);
    // El contracte d'incrustaEnJpeg no canvia: un JPEG que ja porta EXIF, null.
    expect(incrustaEnJpeg(CANVAS, BLOC)).toBeNull();
  });

  test('incrustaEnDataUrl: el bloc triat damunt dels bytes nets, sense duplicar l’APP1 d’ImageIO', () => {
    const amb = incrustaEnDataUrl(URL_CANVAS, BLOC);
    expect(amb).not.toBeNull();
    expect(amb.startsWith('data:image/jpeg;base64,')).toBe(true);
    esperaAmbElBlocTriat(deBase64(amb));
  });

  test('ambExifDeLoriginal (capçaleres i cos de les Notes): el GPS i la data triats hi són, no la foto neta en silenci', async () => {
    const amb = await ambExifDeLoriginal(URL_CANVAS, original());
    expect(amb).not.toBe(URL_CANVAS);
    esperaAmbElBlocTriat(deBase64(amb));
    // P1-64 · Amb la precisió del poble, el punt va arrodonit.
    const poble = deBase64(await ambExifDeLoriginal(URL_CANVAS, original(), { precisio: 'poble' }));
    expect(llegixExif(poble).gps).toEqual({ lat: 38.59, lng: -0.42, altitud: 500 });
    expect(app1Exif(poble)).toHaveLength(1);
  });

  test('uns bytes que el netejador no entén no es toquen; portaUnAltreExif ho delata', async () => {
    const truncat = `data:image/jpeg;base64,${aBase64(CANVAS.subarray(0, CANVAS.length - 2))}`;
    expect(incrustaEnDataUrl(truncat, BLOC)).toBeNull();
    expect(await ambExifDeLoriginal(truncat, original())).toBe(truncat);
    expect(portaUnAltreExif(truncat, BLOC)).toBe(true);
    expect(portaUnAltreExif(URL_CANVAS, BLOC)).toBe(true);
    // Amb el bloc triat, o sense cap EXIF, no hi ha cap altre EXIF.
    expect(portaUnAltreExif(incrustaEnDataUrl(URL_CANVAS, BLOC), BLOC)).toBe(false);
    expect(portaUnAltreExif(`data:image/jpeg;base64,${aBase64(concatena(SOI, APP0_JFIF, IMATGE))}`, BLOC)).toBe(false);
    expect(portaUnAltreExif(URL_CANVAS, null)).toBe(false);
    expect(portaUnAltreExif(null, BLOC)).toBe(false);
  });
});
