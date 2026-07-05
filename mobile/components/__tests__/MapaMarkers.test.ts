jest.mock('react-native-webview', () => ({
  WebView: 'WebView',
}));

import { combinarPuntosCercanos } from '../MapaWebView';

describe('MapaWebView - renderizado de marcadores', () => {
  it('convierte lugares y negocios en 3 puntos visibles', () => {
    const lugares = [
      {
        id: 'l-1',
        nombre: 'Casco Antiguo',
        descripcion: 'Lugar de prueba',
        latitud: 8.9524,
        longitud: -79.5354,
        distancia_metros: 120,
        categoria: { id: 1, nombre: 'Historia y Cultura', icono: 'history' },
        imagenes: [],
      },
      {
        id: 'l-2',
        nombre: 'Miraflores',
        descripcion: 'Lugar de prueba',
        latitud: 8.9966,
        longitud: -79.5833,
        distancia_metros: 340,
        categoria: { id: 5, nombre: 'Mirador', icono: 'eye' },
        imagenes: [],
      },
    ] as any;

    const negocios = [
      {
        id: 'n-1',
        nombre: 'Cafeteria UTP',
        descripcion: 'Negocio de prueba',
        latitud: 8.953,
        longitud: -79.532,
        distancia_metros: 210,
        categoria: { id: 8, nombre: 'Cafeteria', icono: 'coffee' },
        imagenes: [],
      },
    ] as any;

    const puntos = combinarPuntosCercanos(lugares, negocios);

    expect(puntos).toHaveLength(3);
    expect(puntos.map((p) => p.nombre)).toEqual([
      'Casco Antiguo',
      'Cafeteria UTP',
      'Miraflores',
    ]);
  });
});
