import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Plus, Star, Trash2 } from 'lucide-react';
import { assetUrl } from '../utils/format';
import type { Imagen } from '../types';

export interface GaleriaImagenesHandle {
  /** true si hay imágenes seleccionadas que todavía no se subieron. */
  tienePendientes: () => boolean;
  /** Sube las imágenes pendientes contra la entidad ya creada/guardada. Llamar después de crear/actualizar. */
  subirPendientes: (entidadId: string) => Promise<void>;
}

interface ServicioImagenes {
  upload: (
    entidadId: string,
    file: File,
    opts: { esPortada: boolean; orden: number },
  ) => Promise<unknown>;
  eliminar: (entidadId: string, imagenId: number) => Promise<void>;
  marcarPortada: (entidadId: string, imagenId: number) => Promise<void>;
}

interface Props {
  /** null mientras la entidad todavía no existe (modo creación). */
  entidadId: string | null;
  imagenesIniciales: Imagen[];
  servicio: ServicioImagenes;
  onError?: (mensaje: string) => void;
}

interface Existente {
  id: number;
  url: string;
  esPortada: boolean;
}

interface Pendiente {
  key: string;
  file: File;
  preview: string;
  esPortada: boolean;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_SIZE = 5 * 1024 * 1024;

const GaleriaImagenes = forwardRef<GaleriaImagenesHandle, Props>(function GaleriaImagenes(
  { entidadId, imagenesIniciales, servicio, onError },
  ref,
) {
  const [existentes, setExistentes] = useState<Existente[]>([]);
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const [ocupadoId, setOcupadoId] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const blobUrls = useRef<string[]>([]);

  // Al abrir el modal (o cambiar de entidad) se reinicia todo desde las
  // imágenes ya guardadas; cualquier selección pendiente sin subir se pierde.
  useEffect(() => {
    setExistentes(
      imagenesIniciales
        .filter((i): i is Imagen & { id: number } => i.id != null)
        .map((i) => ({ id: i.id, url: i.url, esPortada: i.es_portada })),
    );
    blobUrls.current.forEach((u) => URL.revokeObjectURL(u));
    blobUrls.current = [];
    setPendientes([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entidadId, imagenesIniciales]);

  useEffect(() => {
    return () => {
      blobUrls.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const nuevas: Pendiente[] = [];
    Array.from(files).forEach((file) => {
      if (!ALLOWED_TYPES.includes(file.type)) {
        onError?.(`"${file.name}" no es un formato válido (usa JPEG, PNG o WebP)`);
        return;
      }
      if (file.size > MAX_SIZE) {
        onError?.(`"${file.name}" supera los 5 MB`);
        return;
      }
      const preview = URL.createObjectURL(file);
      blobUrls.current.push(preview);
      nuevas.push({
        key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        preview,
        esPortada: false,
      });
    });
    if (nuevas.length === 0) return;

    setPendientes((prev) => {
      const yaHayPortada = existentes.some((e) => e.esPortada) || prev.some((p) => p.esPortada);
      const combinado = [...prev, ...nuevas];
      if (!yaHayPortada) combinado[0].esPortada = true;
      return combinado;
    });
  }

  async function marcarPortadaExistente(item: Existente) {
    if (!entidadId) return;
    setOcupadoId(item.id);
    try {
      await servicio.marcarPortada(entidadId, item.id);
      setExistentes((prev) => prev.map((e) => ({ ...e, esPortada: e.id === item.id })));
      setPendientes((prev) => prev.map((p) => ({ ...p, esPortada: false })));
    } catch {
      onError?.('No se pudo marcar la imagen como portada');
    } finally {
      setOcupadoId(null);
    }
  }

  function marcarPortadaPendiente(item: Pendiente) {
    setPendientes((prev) => prev.map((p) => ({ ...p, esPortada: p.key === item.key })));
    setExistentes((prev) => prev.map((e) => ({ ...e, esPortada: false })));
  }

  async function eliminarExistente(item: Existente) {
    if (!entidadId) return;
    setOcupadoId(item.id);
    try {
      await servicio.eliminar(entidadId, item.id);
      setExistentes((prev) => prev.filter((e) => e.id !== item.id));
    } catch {
      onError?.('No se pudo eliminar la imagen');
    } finally {
      setOcupadoId(null);
    }
  }

  function eliminarPendiente(item: Pendiente) {
    URL.revokeObjectURL(item.preview);
    blobUrls.current = blobUrls.current.filter((u) => u !== item.preview);
    setPendientes((prev) => prev.filter((p) => p.key !== item.key));
  }

  useImperativeHandle(
    ref,
    () => ({
      tienePendientes: () => pendientes.length > 0,
      subirPendientes: async (idEntidad: string) => {
        let orden = existentes.length;
        for (const p of pendientes) {
          await servicio.upload(idEntidad, p.file, { esPortada: p.esPortada, orden });
          orden += 1;
        }
      },
    }),
    [pendientes, existentes.length, servicio],
  );

  const items = [
    ...existentes.map((e) => ({
      key: `e-${e.id}`,
      url: assetUrl(e.url) ?? e.url,
      esPortada: e.esPortada,
      ocupado: ocupadoId === e.id,
      onPortada: () => marcarPortadaExistente(e),
      onEliminar: () => eliminarExistente(e),
    })),
    ...pendientes.map((p) => ({
      key: `p-${p.key}`,
      url: p.preview,
      esPortada: p.esPortada,
      ocupado: false,
      onPortada: () => marcarPortadaPendiente(p),
      onEliminar: () => eliminarPendiente(p),
    })),
  ];

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="galeria-grid">
        {items.map((it) => (
          <div key={it.key} className={`galeria-item ${it.ocupado ? 'galeria-item--ocupado' : ''}`}>
            <img src={it.url} alt="" className="galeria-item-img" />

            {it.esPortada && (
              <span className="galeria-item-badge">
                <Star size={11} fill="currentColor" /> Portada
              </span>
            )}

            <div className="galeria-item-overlay">
              {!it.esPortada && (
                <button
                  type="button"
                  className="galeria-item-btn"
                  onClick={it.onPortada}
                  title="Marcar como portada"
                  disabled={it.ocupado}
                >
                  <Star size={14} />
                </button>
              )}
              <button
                type="button"
                className="galeria-item-btn galeria-item-btn--danger"
                onClick={it.onEliminar}
                title="Eliminar"
                disabled={it.ocupado}
              >
                <Trash2 size={14} />
              </button>
            </div>

            {it.ocupado && (
              <span
                className="spinner"
                style={{ position: 'absolute', inset: 0, margin: 'auto', width: 18, height: 18 }}
              />
            )}
          </div>
        ))}

        <button type="button" className="galeria-add-tile" onClick={() => fileRef.current?.click()}>
          <Plus size={20} />
          <span>Agregar</span>
        </button>
      </div>

      <div className="img-picker-hint" style={{ marginTop: 8 }}>
        JPEG, PNG o WebP · máx. 5 MB cada una · puedes seleccionar varias a la vez
      </div>
    </div>
  );
});

export default GaleriaImagenes;
