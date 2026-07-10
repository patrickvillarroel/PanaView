import api from '../api/client';
import type { ApiResponse, PropietarioResumen } from '../types';

export const usuariosService = {
  async propietarios(): Promise<PropietarioResumen[]> {
    const res = await api.get<ApiResponse<PropietarioResumen[]>>('/usuarios/propietarios');
    return res.data.data ?? [];
  },
};
