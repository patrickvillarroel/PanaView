import React from 'react';
import { render, act } from '@testing-library/react-native';
import MapaScreen from '../mapa';
import { useRouter } from 'expo-router';
import MapaWebView from '../../../components/MapaWebView';

jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('../../../components/MapaWebView', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: jest.fn(() => React.createElement(View, { testID: 'mapa-webview' })),
  };
});

const useRouterMock = useRouter as unknown as any;
const MapaWebViewMock = MapaWebView as unknown as any;

describe('MapaScreen', () => {
  beforeEach(() => {
    useRouterMock.mockReset();
    MapaWebViewMock.mockClear();
  });

  it('ruta al detalle cuando se toca un lugar', () => {
    const push = jest.fn();
    useRouterMock.mockReturnValue({ push });

    render(<MapaScreen />);

    expect(MapaWebViewMock).toHaveBeenCalledTimes(1);
    const props: any = MapaWebViewMock.mock.calls[0][0];

    act(() => {
      props.onLugarPress('casco-001');
    });

    expect(push).toHaveBeenCalledWith('/lugar/casco-001');
  });

  it('ruta al detalle cuando se toca un negocio', () => {
    const push = jest.fn();
    useRouterMock.mockReturnValue({ push });

    render(<MapaScreen />);

    const props: any = MapaWebViewMock.mock.calls[0][0];

    act(() => {
      props.onNegocioPress?.('neg-123');
    });

    expect(push).toHaveBeenCalledWith('/negocio/detalleNegocio?id=neg-123');
  });
});
