import api from '../api/client';
import type { ApiResponse, Promocion } from '../types';

export interface PromocionPayload {
  nombre: string;
  descripcion?: string;
  precio?: number;
  fecha_validez?: string | null;
}

export const promocionesService = {
  // Lista las promociones activas de un negocio. El admin pasa incluirVencidas
  // para ver también las ya vencidas (marcadas con `vencida`).
  async listByNegocio(negocioId: string, incluirVencidas = false): Promise<Promocion[]> {
    const res = await api.get<ApiResponse<Promocion[]>>(`/promociones/negocios/${negocioId}`, {
      params: incluirVencidas ? { incluirVencidas: 1 } : {},
    });
    return res.data.data ?? [];
  },

  // Crea una promoción para un negocio (admin o dueño).
  async create(negocioId: string, payload: PromocionPayload): Promise<Promocion> {
    const res = await api.post<ApiResponse<Promocion>>(`/promociones/negocios/${negocioId}`, payload);
    return res.data.data!;
  },

  // Desactiva (soft delete) una promoción.
  async deactivate(promoId: string): Promise<void> {
    await api.delete(`/promociones/${promoId}`);
  },
};
