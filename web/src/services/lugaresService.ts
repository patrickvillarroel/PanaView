import api from '../api/client';
import type { ApiResponse, Imagen, Lugar } from '../types';

export interface LugarPayload {
  nombre: string;
  descripcion: string;
  historia?: string;
  latitud: number;
  longitud: number;
  direccion?: string;
  provincia?: string;
  audio_url?: string;
  categoria_id: number;
}

export const lugaresService = {
  async listAll(): Promise<Lugar[]> {
    const res = await api.get<ApiResponse<Lugar[]>>('/lugares/admin/todos');
    return res.data.data ?? [];
  },

  async create(payload: LugarPayload): Promise<Lugar> {
    const res = await api.post<ApiResponse<Lugar>>('/lugares', payload);
    return res.data.data!;
  },

  async update(id: string, payload: Partial<LugarPayload>): Promise<Lugar> {
    const res = await api.put<ApiResponse<Lugar>>(`/lugares/${id}`, payload);
    return res.data.data!;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/lugares/${id}`);
  },

  async uploadImage(
    lugarId: string,
    file: File,
    opts: { esPortada?: boolean; orden?: number } = {},
  ): Promise<Imagen> {
    const body = new FormData();
    body.append('imagen', file);
    body.append('es_portada', opts.esPortada ? 'true' : 'false');
    if (opts.orden != null) body.append('orden', String(opts.orden));
    const res = await api.post<ApiResponse<Imagen>>(`/imagenes-lugar/${lugarId}`, body, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data!;
  },

  async deleteImage(lugarId: string, imagenId: number): Promise<void> {
    await api.delete(`/imagenes-lugar/${lugarId}/${imagenId}`);
  },

  async setPortada(lugarId: string, imagenId: number): Promise<void> {
    await api.patch(`/imagenes-lugar/${lugarId}/${imagenId}`);
  },
};
