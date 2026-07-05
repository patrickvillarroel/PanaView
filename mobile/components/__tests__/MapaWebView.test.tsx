import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import MapaWebView from '../MapaWebView';
import lugaresService from '../../services/lugaresService';
import negociosService from '../../services/negociosService';
import * as Location from 'expo-location';

const mockInjectJavaScript = jest.fn();

jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');

  const MockWebView = React.forwardRef(({ onMessage }: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({
      injectJavaScript: mockInjectJavaScript,
    }));

    React.useEffect(() => {
      onMessage?.({
        nativeEvent: {
          data: JSON.stringify({ type: 'MAP_READY' }),
        },
      });
    }, [onMessage]);

    return React.createElement(View, { testID: 'mock-webview' });
  });

  return {
    WebView: MockWebView,
  };
});

jest.mock('expo-location', () => ({
  PermissionStatus: { GRANTED: 'granted' },
  Accuracy: { High: 'high' },
  requestForegroundPermissionsAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));

jest.mock('../../services/lugaresService', () => ({
  __esModule: true,
  default: {
    getLugaresCercanos: jest.fn(),
  },
}));

jest.mock('../../services/negociosService', () => ({
  __esModule: true,
  default: {
    getNegociosCercanos: jest.fn(),
  },
}));

const getLugaresCercanosMock =
  lugaresService.getLugaresCercanos as unknown as jest.MockedFunction<
    typeof lugaresService.getLugaresCercanos
  >;
const getNegociosCercanosMock =
  negociosService.getNegociosCercanos as unknown as jest.MockedFunction<
    typeof negociosService.getNegociosCercanos
  >;
const requestForegroundPermissionsAsyncMock =
  Location.requestForegroundPermissionsAsync as unknown as jest.MockedFunction<
    typeof Location.requestForegroundPermissionsAsync
  >;
const watchPositionAsyncMock = Location.watchPositionAsync as unknown as jest.MockedFunction<
  typeof Location.watchPositionAsync
>;

describe('MapaWebView', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockInjectJavaScript.mockClear();
    requestForegroundPermissionsAsyncMock.mockResolvedValue({ status: 'granted' } as any);
    watchPositionAsyncMock.mockImplementation(async (_options: any, callback: any) => {
      callback({
        coords: {
          latitude: 8.9524,
          longitude: -79.5354,
          accuracy: 12,
        },
      });
      return { remove: jest.fn() };
    });
  });

  it('muestra el modal vacio cuando no hay resultados', async () => {
    getLugaresCercanosMock.mockResolvedValue([]);
    getNegociosCercanosMock.mockResolvedValue([]);

    const { getByText } = render(<MapaWebView onLugarPress={jest.fn()} />);

    await waitFor(() => {
      expect(getByText('No hay sitios cercanos')).toBeTruthy();
    });
  });
});
