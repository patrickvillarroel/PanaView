const { Promocion, Negocio, Usuario, ImagenPromocion, CompraPromocion, CicloFacturacion } = require('../models');
const { Op } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const { success, error } = require('../utils/responseHelper');

// ─── Helpers: validez por fecha (solo día, sin hora) ─────────────────────────

// Normaliza un valor de fecha (string 'YYYY-MM-DD'/ISO o Date de la BD) a
// 'YYYY-MM-DD'. Para strings toma los primeros 10 chars (exacto para el input
// del formulario); para objetos Date usa las partes locales.
function fechaAYMD(fecha) {
  if (!fecha) return null;
  if (typeof fecha === 'string') return fecha.slice(0, 10);
  const d = new Date(fecha);
  if (isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hoyYMD() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Una promoción está vencida si su día de validez ya pasó (sigue válida durante
// todo ese día). Sin fecha_validez => nunca vence.
function promocionVencida(fechaValidez) {
  const ymd = fechaAYMD(fechaValidez);
  if (!ymd) return false;
  return ymd < hoyYMD();
}

// ─── Helper: obtener o crear ciclo activo ────────────────────────────────────

async function getOrCreateCicloActivo(negocioId, tipoCiclo) {
  const hoy = new Date();

  // Activo cuyo período terminó → pendiente_pago
  await CicloFacturacion.update(
    { estado: 'pendiente_pago' },
    { where: { negocio_id: negocioId, estado: 'activo', fecha_fin: { [Op.lt]: hoy } } }
  );

  // Pendiente cuyo grace period terminó → vencido + desactivar promos
  const vencidos = await CicloFacturacion.findAll({
    where: { negocio_id: negocioId, estado: 'pendiente_pago', fecha_vencimiento: { [Op.lt]: hoy } },
  });
  for (const c of vencidos) {
    await c.update({ estado: 'vencido' });
    await Promocion.update({ activo: false }, { where: { negocio_id: negocioId, activo: true } });
  }

  let ciclo = await CicloFacturacion.findOne({
    where: { negocio_id: negocioId, estado: 'activo' },
  });

  if (!ciclo) {
    const dias = tipoCiclo === 'quincenal' ? 15 : 30;
    const fechaFin = new Date(hoy);
    fechaFin.setDate(hoy.getDate() + dias);
    const fechaVencimiento = new Date(fechaFin);
    fechaVencimiento.setDate(fechaFin.getDate() + 7); // 7 días de gracia para pagar

    ciclo = await CicloFacturacion.create({
      id: uuidv4(),
      negocio_id: negocioId,
      fecha_inicio: hoy,
      fecha_fin: fechaFin,
      tipo: tipoCiclo || 'mensual',
      fecha_vencimiento: fechaVencimiento,
    });
  }

  return ciclo;
}

exports.getOrCreateCicloActivo = getOrCreateCicloActivo;

// ─── Listar promociones de un negocio ────────────────────────────────────────

exports.listarPromociones = async (req, res, next) => {
  try {
    const { negocioId } = req.params;
    // Por defecto se ocultan las promociones vencidas (para la app). El panel
    // admin pasa ?incluirVencidas=1 para verlas y marcarlas.
    const incluirVencidas = req.query.incluirVencidas === '1' || req.query.incluirVencidas === 'true';

    const where = { negocio_id: negocioId, activo: true };
    if (!incluirVencidas) {
      const inicioHoy = new Date();
      inicioHoy.setHours(0, 0, 0, 0);
      where[Op.or] = [
        { fecha_validez: null },
        { fecha_validez: { [Op.gte]: inicioHoy } },
      ];
    }

    const promociones = await Promocion.findAll({
      where,
      include: [
        {
          model: ImagenPromocion,
          as: 'imagenes',
          attributes: ['id', 'url', 'es_portada', 'orden'],
        },
      ],
    });

    // Adjunta `vencida` para que el admin pueda marcarlas.
    const data = promociones.map((p) => ({
      ...p.toJSON(),
      vencida: promocionVencida(p.fecha_validez),
    }));

    return success(res, data);
  } catch (err) {
    next(err);
  }
};

// ─── Crear promoción ──────────────────────────────────────────────────────────

exports.crearPromocion = async (req, res, next) => {
  try {
    const { negocioId } = req.params;
    const negocio = await Negocio.findByPk(negocioId);
    if (!negocio) return error(res, 'Negocio no encontrado', 404);
    if (req.user.rol !== 'admin' && negocio.propietario_id !== req.user.id) {
      return error(res, 'No tienes permisos para crear promociones en este negocio', 403);
    }

    const { nombre, descripcion, precio, fecha_validez } = req.body;

    if (fecha_validez && promocionVencida(fecha_validez)) {
      return error(res, 'La fecha de validez no puede ser anterior a hoy', 400);
    }

    const nueva = await Promocion.create({
      negocio_id: negocioId,
      nombre,
      descripcion,
      precio,
      fecha_validez: fecha_validez || null,
      qr_codigo: uuidv4(),
    });
    return success(res, nueva, 201);
  } catch (err) {
    next(err);
  }
};

// ─── Detalle de una promoción ─────────────────────────────────────────────────

exports.obtenerPromocion = async (req, res, next) => {
  try {
    const { promoId } = req.params;
    const promocion = await Promocion.findByPk(promoId, {
      include: [
        {
          model: ImagenPromocion,
          as: 'imagenes',
          attributes: ['id', 'url', 'es_portada', 'orden'],
        },
      ],
    });
    if (!promocion) return error(res, 'Promoción no encontrada', 404);
    return success(res, promocion);
  } catch (err) {
    next(err);
  }
};

// Actualizar promocion
exports.actualizarPromocion = async (req, res, next) => {
  try {
    const { promoId } = req.params;
    const promocion = await Promocion.findByPk(promoId, {
      include: [{ model: Negocio, as: 'negocio', attributes: ['id', 'propietario_id'] }],
    });
    if (!promocion) return error(res, 'Promoción no encontrada', 404);
    if (req.user.rol !== 'admin' && promocion.negocio?.propietario_id !== req.user.id) {
      return error(res, 'No tienes permisos para modificar esta promoción', 403);
    }

    const { nombre, descripcion, precio, fecha_validez } = req.body;

    if (fecha_validez && promocionVencida(fecha_validez)) {
      return error(res, 'La fecha de validez no puede ser anterior a hoy', 400);
    }

    await promocion.update({
      nombre: nombre ?? promocion.nombre,
      descripcion: descripcion ?? promocion.descripcion,
      precio: precio ?? promocion.precio,
      fecha_validez: fecha_validez !== undefined ? (fecha_validez || null) : promocion.fecha_validez,
    });
    return success(res, promocion);
  } catch (err) {
    next(err);
  }
};

// Eliminar promocion (soft delete - desactivar)
exports.eliminarPromocion = async (req, res, next) => {
  try {
    const { promoId } = req.params;
    const promocion = await Promocion.findByPk(promoId, {
      include: [{ model: Negocio, as: 'negocio', attributes: ['id', 'propietario_id'] }],
    });
    if (!promocion) return error(res, 'Promoción no encontrada', 404);
    if (req.user.rol !== 'admin' && promocion.negocio?.propietario_id !== req.user.id) {
      return error(res, 'No tienes permisos para eliminar esta promoción', 403);
    }
    await promocion.update({ activo: false });
    return success(res, { mensaje: 'Promoción eliminada' });
  } catch (err) {
    next(err);
  }
};

// Redeem by promo id (requires auth)
exports.redeemById = async (req, res, next) => {
  try {
    const { promoId } = req.params;
    const usuarioId = req.user?.id || null;

    const promo = await Promocion.findByPk(promoId, {
      include: [{ model: Negocio, as: 'negocio', attributes: ['id', 'comision_porcentaje', 'tipo_ciclo'] }],
    });
    if (!promo || !promo.activo) return error(res, 'Promoción no disponible', 404);
    if (promocionVencida(promo.fecha_validez)) return error(res, 'Promoción vencida', 410);

    const negocio = promo.negocio;
    const comisionPct = parseFloat(negocio?.comision_porcentaje) || 10;
    const montoComision = parseFloat(promo.precio) * (comisionPct / 100);
    const ciclo = await getOrCreateCicloActivo(negocio.id, negocio.tipo_ciclo || 'mensual');

    await CompraPromocion.create({
      id: uuidv4(),
      promocion_id: promo.id,
      usuario_id: usuarioId,
      ciclo_id: ciclo.id,
      qr_codigo: promo.qr_codigo,
      metodo: 'app',
      monto_comision: montoComision,
    });

    await ciclo.increment({ total_canjeos: 1, total_comisiones: montoComision });

    return success(res, { message: 'Promoción registrada', comision: montoComision });
  } catch (err) {
    next(err);
  }
};

// ─── Redimir por QR — formato: PANAVIEW:{promo_id}:{usuario_id} ──────────────

exports.redeemByQR = async (req, res, next) => {
  try {
    const { qr_value } = req.body;
    if (!qr_value) return error(res, 'Código QR requerido', 400);

    const partes = String(qr_value).split(':');
    if (partes.length !== 3 || partes[0] !== 'PANAVIEW') {
      return error(res, 'Código QR no válido', 400);
    }
    const [, promoId, usuarioId] = partes;

    const promo = await Promocion.findByPk(promoId, {
      include: [{ model: Negocio, as: 'negocio', attributes: ['id', 'comision_porcentaje', 'tipo_ciclo'] }],
    });
    if (!promo || !promo.activo) return error(res, 'Promoción no disponible', 404);
    if (promocionVencida(promo.fecha_validez)) return error(res, 'Promoción vencida', 410);

    const existente = await CompraPromocion.findOne({
      where: { promocion_id: promoId, usuario_id: usuarioId },
    });
    if (existente) return error(res, 'Esta promoción ya fue canjeada por este cliente', 409);

    const negocio = promo.negocio;
    const comisionPct = parseFloat(negocio?.comision_porcentaje) || 10;
    const montoComision = parseFloat(promo.precio) * (comisionPct / 100);
    const ciclo = await getOrCreateCicloActivo(negocio.id, negocio.tipo_ciclo || 'mensual');

    await CompraPromocion.create({
      id: uuidv4(),
      promocion_id: promoId,
      usuario_id: usuarioId,
      ciclo_id: ciclo.id,
      qr_codigo: promo.qr_codigo,
      metodo: 'qr_scan',
      monto_comision: montoComision,
    });

    await ciclo.increment({ total_canjeos: 1, total_comisiones: montoComision });

    return success(res, {
      message: 'Promoción canjeada exitosamente',
      promo: { id: promo.id, nombre: promo.nombre },
      comision: montoComision,
    });
  } catch (err) {
    next(err);
  }
};
