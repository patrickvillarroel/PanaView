import { useEffect, useState } from 'react';
import { Tag, Plus, Trash2, Calendar, ImageOff } from 'lucide-react';
import Modal from '../components/Modal';
import { useToast } from '../components/ToastContext';
import { promocionesService, type PromocionPayload } from '../services/promocionesService';
import { getApiError } from '../api/client';
import type { Negocio, Promocion } from '../types';
import { portadaUrl } from '../utils/format';

interface Props {
  open: boolean;
  negocio: Negocio | null;
  onClose: () => void;
}

interface CreateForm {
  nombre: string;
  descripcion: string;
  precio: string;
  fecha_validez: string;
}

const EMPTY: CreateForm = { nombre: '', descripcion: '', precio: '', fecha_validez: '' };

function formatPrecio(precio: number | string): string {
  const n = typeof precio === 'string' ? parseFloat(precio) : precio;
  if (!Number.isFinite(n) || n <= 0) return 'Gratis';
  return `$${n.toFixed(2)}`;
}

function hoyYMD(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatFecha(fecha?: string | null): string | null {
  if (!fecha) return null;
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('es-PA', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function PromocionesModal({ open, negocio, onClose }: Props) {
  const toast = useToast();
  const [promos, setPromos] = useState<Promocion[]>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<CreateForm>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open || !negocio) return;
    setForm(EMPTY);
    setErrors({});
    setCreating(false);
    void load(negocio.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, negocio]);

  async function load(negocioId: string) {
    setLoading(true);
    try {
      // Admin: incluir vencidas para poder verlas y desactivarlas.
      setPromos(await promocionesService.listByNegocio(negocioId, true));
    } catch (err) {
      toast.error(getApiError(err, 'No se pudieron cargar las promociones'));
    } finally {
      setLoading(false);
    }
  }

  function setField<K extends keyof CreateForm>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    const nombre = form.nombre.trim();
    if (!nombre) e.nombre = 'El nombre es obligatorio';
    else if (nombre.length > 150) e.nombre = 'Máximo 150 caracteres';

    if (form.precio) {
      const p = parseFloat(form.precio);
      if (Number.isNaN(p) || p < 0) e.precio = 'Precio inválido';
    }
    if (form.fecha_validez) {
      if (Number.isNaN(new Date(form.fecha_validez).getTime())) {
        e.fecha_validez = 'Fecha inválida';
      } else if (form.fecha_validez.slice(0, 10) < hoyYMD()) {
        e.fecha_validez = 'La fecha no puede ser anterior a hoy';
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleCreate() {
    if (!negocio || !validate()) return;
    setSaving(true);
    const payload: PromocionPayload = {
      nombre: form.nombre.trim(),
      descripcion: form.descripcion.trim() || undefined,
      precio: form.precio ? parseFloat(form.precio) : 0,
      fecha_validez: form.fecha_validez || null,
    };
    try {
      await promocionesService.create(negocio.id, payload);
      toast.success('Promoción creada');
      setForm(EMPTY);
      setCreating(false);
      await load(negocio.id);
    } catch (err) {
      toast.error(getApiError(err, 'No se pudo crear la promoción'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(promo: Promocion) {
    if (!negocio) return;
    try {
      await promocionesService.deactivate(promo.id);
      setPromos((prev) => prev.filter((p) => p.id !== promo.id));
      toast.success(`"${promo.nombre}" desactivada`);
    } catch (err) {
      toast.error(getApiError(err, 'No se pudo desactivar la promoción'));
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Promociones"
      subtitle={negocio?.nombre}
      icon={<Tag size={20} />}
      width={640}
      footer={
        <button className="btn btn-ghost" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      {/* Barra superior: crear */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <span className="muted" style={{ fontSize: 13 }}>
          {loading ? 'Cargando…' : `${promos.length} promoción${promos.length === 1 ? '' : 'es'}`}
        </span>
        {!creating && (
          <button className="btn btn-primary btn-sm" onClick={() => setCreating(true)}>
            <Plus size={15} /> Nueva promoción
          </button>
        )}
      </div>

      {/* Formulario de creación */}
      {creating && (
        <div
          style={{
            border: '1px solid var(--border)',
            borderRadius: 12,
            padding: 16,
            marginBottom: 18,
            background: 'var(--surface-2)',
          }}
        >
          <div style={{ marginBottom: 12 }}>
            <label className="label">Nombre *</label>
            <input
              className={`input ${errors.nombre ? 'invalid' : ''}`}
              value={form.nombre}
              onChange={(e) => setField('nombre', e.target.value)}
              placeholder="Ej. 2x1 en cervezas"
              maxLength={150}
            />
            {errors.nombre && <div className="field-error">{errors.nombre}</div>}
          </div>

          <div style={{ marginBottom: 12 }}>
            <label className="label">Descripción</label>
            <textarea
              className="textarea"
              value={form.descripcion}
              onChange={(e) => setField('descripcion', e.target.value)}
              placeholder="Detalles de la promoción"
            />
          </div>

          <div className="grid-2">
            <div>
              <label className="label">Precio</label>
              <input
                className={`input ${errors.precio ? 'invalid' : ''}`}
                value={form.precio}
                onChange={(e) => setField('precio', e.target.value)}
                placeholder="0.00"
                inputMode="decimal"
              />
              {errors.precio && <div className="field-error">{errors.precio}</div>}
            </div>
            <div>
              <label className="label">Válida hasta</label>
              <input
                type="date"
                className={`input ${errors.fecha_validez ? 'invalid' : ''}`}
                value={form.fecha_validez}
                min={hoyYMD()}
                onChange={(e) => setField('fecha_validez', e.target.value)}
              />
              {errors.fecha_validez && <div className="field-error">{errors.fecha_validez}</div>}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setCreating(false)} disabled={saving}>
              Cancelar
            </button>
            <button className="btn btn-primary btn-sm" onClick={handleCreate} disabled={saving}>
              {saving ? <span className="spinner" style={{ borderTopColor: '#fff' }} /> : 'Crear promoción'}
            </button>
          </div>
        </div>
      )}

      {/* Lista de promociones */}
      {loading ? null : promos.length === 0 ? (
        <div className="empty" style={{ padding: '28px 0' }}>
          <Tag size={30} style={{ opacity: 0.4, marginBottom: 8 }} />
          <p style={{ margin: 0, fontWeight: 600 }}>Sin promociones activas</p>
          <p style={{ margin: '4px 0 0', fontSize: 13 }}>Crea la primera con “Nueva promoción”.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {promos.map((p) => {
            const img = portadaUrl(p.imagenes);
            const fecha = formatFecha(p.fecha_validez);
            return (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: 12,
                  opacity: p.vencida ? 0.6 : 1,
                }}
              >
                {img ? (
                  <img
                    src={img}
                    alt=""
                    className="thumb"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <span className="thumb-fallback">
                    <ImageOff size={18} />
                  </span>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="cell-title">{p.nombre}</div>
                  <div className="cell-sub" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="badge badge-neutral">{formatPrecio(p.precio)}</span>
                    {fecha && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Calendar size={12} /> {fecha}
                      </span>
                    )}
                    {p.vencida && <span className="badge badge-danger">Vencida</span>}
                  </div>
                </div>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleDeactivate(p)}
                  title="Desactivar promoción"
                >
                  <Trash2 size={15} /> Desactivar
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
