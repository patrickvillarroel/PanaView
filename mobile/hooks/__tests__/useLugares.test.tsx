import { renderHook, waitFor, act } from '@testing-library/react-native';
import { useLugares } from '../useLugares';
import lugaresService from '../../services/lugaresService';

jest.mock('../../services/lugaresService', () => ({
  __esModule: true,
  default: {
    getLugaresCercanos: jest.fn(),
  },
}));

const getLugaresCercanosMock =
  lugaresService.getLugaresCercanos as unknown as jest.MockedFunction<
    typeof lugaresService.getLugaresCercanos
  >;

describe('useLugares', () => {
  beforeEach(() => {
    getLugaresCercanosMock.mockReset();
  });

  it('fetchLugaresCercanos actualiza lugares al recibir coordenadas', async () => {
    const coordenadas = { latitude: 8.9524, longitude: -79.5354 };
    getLugaresCercanosMock.mockResolvedValue([
      { id: '1', nombre: 'Casco Antiguo', latitud: 8.9524, longitud: -79.5354, descripcion: '', categoria: null, imagenes: [] } as any,
      { id: '2', nombre: 'Miraflores', latitud: 8.9966, longitud: -79.5833, descripcion: '', categoria: null, imagenes: [] } as any,
      { id: '3', nombre: 'Panama Viejo', latitud: 8.9929, longitud: -79.4851, descripcion: '', categoria: null, imagenes: [] } as any,
    ]);

    const { result } = renderHook(() =>
      useLugares(coordenadas)
    );

    await waitFor(() => {
      expect(getLugaresCercanosMock).toHaveBeenCalledWith(8.9524, -79.5354, expect.any(Number));
    });

    await waitFor(() => {
      expect(result.current.lugares).toHaveLength(3);
      expect(result.current.error).toBeNull();
      expect(result.current.cargando).toBe(false);
    });
  });

  it('retorna lista vacia si no hay coordenadas', async () => {
    const { result } = renderHook(() => useLugares(null));

    expect(result.current.lugares).toEqual([]);
    expect(getLugaresCercanosMock).not.toHaveBeenCalled();
  });

  it('recargar vuelve a consultar y maneja errores', async () => {
    const coordenadas = { latitude: 8.9524, longitude: -79.5354 };
    getLugaresCercanosMock.mockRejectedValue(new Error('Error al conectar'));

    const { result } = renderHook(() =>
      useLugares(coordenadas, 800)
    );

    await waitFor(() => {
      expect(result.current.error).toBe('Error al conectar');
      expect(result.current.lugares).toHaveLength(0);
    });

    getLugaresCercanosMock.mockResolvedValue([
      { id: '1', nombre: 'Casco Antiguo', latitud: 8.9524, longitud: -79.5354, descripcion: '', categoria: null, imagenes: [] } as any,
    ]);

    await act(async () => {
      await result.current.recargar();
    });

    await waitFor(() => {
      expect(result.current.lugares).toHaveLength(1);
      expect(result.current.error).toBeNull();
    });
  });
});
