const { CicloFacturacion, Negocio, Promocion, CompraPromocion, Usuario } = require('../models');
const { Op } = require('sequelize');
const { success, error } = require('../utils/responseHelper');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// ─── Helper interno ───────────────────────────────────────────────────────────

// Marca un ciclo como pagado y reactiva las promociones del negocio si no
// quedan otros ciclos pendientes. La usan tanto el endpoint manual de admin
// como el webhook de Stripe.
async function marcarCicloComoPagado(cicloId) {
  const ciclo = await CicloFacturacion.findByPk(cicloId);
  if (!ciclo) throw new Error('Ciclo no encontrado');
  if (ciclo.estado === 'pagado') return ciclo;

  await ciclo.update({ estado: 'pagado', pagado_en: new Date() });

  const otrasPendientes = await CicloFacturacion.count({
    where: {
      negocio_id: ciclo.negocio_id,
      estado: { [Op.in]: ['pendiente_pago', 'vencido'] },
      id: { [Op.ne]: cicloId },
    },
  });

  if (otrasPendientes === 0) {
    await Promocion.update({ activo: true }, { where: { negocio_id: ciclo.negocio_id } });
  }

  return ciclo;
}

async function aplicarVencimientos(negocioId = null) {
  const hoy = new Date();
  const whereBase = negocioId ? { negocio_id: negocioId } : {};

  await CicloFacturacion.update(
    { estado: 'pendiente_pago' },
    { where: { ...whereBase, estado: 'activo', fecha_fin: { [Op.lt]: hoy } } }
  );

  const vencidos = await CicloFacturacion.findAll({
    where: { ...whereBase, estado: 'pendiente_pago', fecha_vencimiento: { [Op.lt]: hoy } },
  });

  for (const ciclo of vencidos) {
    await ciclo.update({ estado: 'vencido' });
    await Promocion.update(
      { activo: false },
      { where: { negocio_id: ciclo.negocio_id, activo: true } }
    );
  }

  return vencidos.length;
}

// ─── GET /api/facturacion/negocio/:negocioId ──────────────────────────────────
// Resumen completo para el dashboard del negocio

exports.resumenNegocio = async (req, res, next) => {
  try {
    const { negocioId } = req.params;
    await aplicarVencimientos(negocioId);

    const negocio = await Negocio.findByPk(negocioId, {
      attributes: ['id', 'renovacion_automatica'],
    });

    const ciclos = await CicloFacturacion.findAll({
      where: { negocio_id: negocioId },
      order: [['creado_en', 'DESC']],
      limit: 12,
    });

    const cicloActual = ciclos.find((c) => c.estado === 'activo') ?? null;
    const pendientes = ciclos.filter((c) => c.estado === 'pendiente_pago' || c.estado === 'vencido');

    const totalGenerado = ciclos
      .filter((c) => c.estado === 'pagado')
      .reduce((s, c) => s + parseFloat(c.total_comisiones), 0);

    const totalAdeudado = pendientes.reduce((s, c) => s + parseFloat(c.total_comisiones), 0);

    // Contar canjeos sin ciclo (registros anteriores al sistema de facturación)
    const promosDelNegocio = await Promocion.findAll({
      where: { negocio_id: negocioId },
      attributes: ['id'],
    });
    const promoIds = promosDelNegocio.map((p) => p.id);
    const canjeosSinCiclo = promoIds.length > 0
      ? await CompraPromocion.count({ where: { promocion_id: { [Op.in]: promoIds }, ciclo_id: null } })
      : 0;

    return success(res, {
      cicloActual,
      historial: ciclos,
      renovacionAutomatica: negocio?.renovacion_automatica ?? false,
      estadisticas: {
        totalGenerado: +totalGenerado.toFixed(2),
        totalAdeudado: +totalAdeudado.toFixed(2),
        ciclosPendientes: pendientes.length,
        canjeosSinCiclo,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/facturacion/negocio/:negocioId/canjeos ─────────────────────────
// Historial de canjeos (filtrable por ciclo)

exports.historialCanjeos = async (req, res, next) => {
  try {
    const { negocioId } = req.params;
    const { cicloId, page = 1, limit = 30 } = req.query;

    // Obtener IDs de promociones del negocio para filtrar
    const promosDelNegocio = await Promocion.findAll({
      where: { negocio_id: negocioId },
      attributes: ['id'],
    });
    const promoIds = promosDelNegocio.map((p) => p.id);

    if (promoIds.length === 0) return success(res, []);

    const where = { promocion_id: { [Op.in]: promoIds } };
    if (cicloId) where.ciclo_id = cicloId;

    const canjeos = await CompraPromocion.findAll({
      where,
      include: [
        { model: Promocion, as: 'promocion', attributes: ['id', 'nombre', 'precio'] },
        { model: Usuario, as: 'usuario', attributes: ['id', 'nombre'], required: false },
      ],
      order: [['canjeado_en', 'DESC']],
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit),
    });

    return success(res, canjeos);
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/facturacion/:cicloId/pagar ─────────────────────────────────────
// Admin: marcar ciclo como pagado (reactivar promos si aplica)

exports.marcarPagado = async (req, res, next) => {
  try {
    const { cicloId } = req.params;
    const ciclo = await CicloFacturacion.findByPk(cicloId);
    if (!ciclo) return error(res, 'Ciclo no encontrado', 404);
    if (ciclo.estado === 'pagado') return error(res, 'Este ciclo ya fue pagado', 400);

    const actualizado = await marcarCicloComoPagado(cicloId);
    return success(res, { message: 'Ciclo marcado como pagado', ciclo: actualizado });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/facturacion/:cicloId/crear-pago ────────────────────────────────
// Negocio: crea una sesión de Stripe Checkout (modo prueba) para pagar el ciclo

exports.crearPago = async (req, res, next) => {
  try {
    const { cicloId } = req.params;
    const ciclo = await CicloFacturacion.findByPk(cicloId, {
      include: [{ model: Negocio, as: 'negocio', attributes: ['id', 'nombre'] }],
    });
    if (!ciclo) return error(res, 'Ciclo no encontrado', 404);
    if (ciclo.estado === 'pagado') return error(res, 'Este ciclo ya fue pagado', 400);
    if (ciclo.estado === 'activo') return error(res, 'Este ciclo todavía está en curso', 400);

    const monto = parseFloat(ciclo.total_comisiones);
    if (!monto || monto <= 0) return error(res, 'No hay un monto pendiente para este ciclo', 400);

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `Comisión PanaView — ${ciclo.negocio?.nombre ?? 'Negocio'}`,
              description: `Ciclo del ${ciclo.fecha_inicio} al ${ciclo.fecha_fin}`,
            },
            unit_amount: Math.round(monto * 100),
          },
          quantity: 1,
        },
      ],
      metadata: { ciclo_id: ciclo.id },
      success_url: process.env.STRIPE_SUCCESS_URL,
      cancel_url: process.env.STRIPE_CANCEL_URL,
    });

    return success(res, { url: session.url });
  } catch (err) {
    next(err);
  }
};

// ─── Métodos de pago guardados (Stripe Customer) ──────────────────────────────

// Verifica que quien llama sea el dueño del negocio o un admin. Se usa en los
// endpoints de métodos de pago porque manejan datos financieros sensibles
// (a diferencia del resto de este archivo, que hoy solo exige estar logueado).
async function verificarPropietarioNegocio(req, negocioId) {
  const negocio = await Negocio.findByPk(negocioId);
  if (!negocio) return { negocio: null, autorizado: false };

  const esAdmin = req.user?.rol === 'admin';
  const esDueño = req.user?.rol === 'negocio' && negocio.propietario_id === req.user?.id;

  return { negocio, autorizado: esAdmin || esDueño };
}

async function getOrCreateStripeCustomer(negocio) {
  if (negocio.stripe_customer_id) return negocio.stripe_customer_id;

  const customer = await stripe.customers.create({
    name: negocio.nombre,
    metadata: { negocio_id: negocio.id },
  });

  negocio.stripe_customer_id = customer.id;
  await negocio.save();
  return customer.id;
}

// ─── GET /api/facturacion/negocio/:negocioId/metodos-pago ─────────────────────
// Lista las tarjetas guardadas del negocio (solo datos seguros de mostrar).

exports.listarMetodosPago = async (req, res, next) => {
  try {
    const { negocioId } = req.params;
    const { negocio, autorizado } = await verificarPropietarioNegocio(req, negocioId);
    if (!negocio) return error(res, 'Negocio no encontrado', 404);
    if (!autorizado) return error(res, 'No tienes permisos para esta acción', 403);

    if (!negocio.stripe_customer_id) {
      return success(res, { metodos: [] });
    }

    const [metodos, customer] = await Promise.all([
      stripe.paymentMethods.list({ customer: negocio.stripe_customer_id, type: 'card' }),
      stripe.customers.retrieve(negocio.stripe_customer_id),
    ]);

    const defaultPm = customer.invoice_settings?.default_payment_method;
    const predeterminadoId = typeof defaultPm === 'string' ? defaultPm : defaultPm?.id ?? null;

    return success(res, {
      metodos: metodos.data.map((m) => ({
        id: m.id,
        marca: m.card.brand,
        ultimos4: m.card.last4,
        expMes: m.card.exp_month,
        expAnio: m.card.exp_year,
        predeterminado: m.id === predeterminadoId,
      })),
    });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/facturacion/negocio/:negocioId/metodos-pago ────────────────────
// Crea una sesión de Stripe Checkout en modo "setup": guarda la tarjeta sin
// cobrar nada. El negocio debe abrir la URL devuelta para completarla.

exports.crearSesionMetodoPago = async (req, res, next) => {
  try {
    const { negocioId } = req.params;
    const { negocio, autorizado } = await verificarPropietarioNegocio(req, negocioId);
    if (!negocio) return error(res, 'Negocio no encontrado', 404);
    if (!autorizado) return error(res, 'No tienes permisos para esta acción', 403);

    const customerId = await getOrCreateStripeCustomer(negocio);

    const session = await stripe.checkout.sessions.create({
      mode: 'setup',
      customer: customerId,
      payment_method_types: ['card'],
      success_url: process.env.STRIPE_SETUP_SUCCESS_URL || process.env.STRIPE_SUCCESS_URL,
      cancel_url: process.env.STRIPE_SETUP_CANCEL_URL || process.env.STRIPE_CANCEL_URL,
    });

    return success(res, { url: session.url });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/facturacion/negocio/:negocioId/metodos-pago/:metodoId ────────

exports.eliminarMetodoPago = async (req, res, next) => {
  try {
    const { negocioId, metodoId } = req.params;
    const { negocio, autorizado } = await verificarPropietarioNegocio(req, negocioId);
    if (!negocio) return error(res, 'Negocio no encontrado', 404);
    if (!autorizado) return error(res, 'No tienes permisos para esta acción', 403);
    if (!negocio.stripe_customer_id) return error(res, 'Método de pago no encontrado', 404);

    // Confirmar que la tarjeta realmente pertenece a este negocio antes de
    // desasociarla — evita que un negocio borre la tarjeta de otro adivinando el id.
    const metodo = await stripe.paymentMethods.retrieve(metodoId);
    if (metodo.customer !== negocio.stripe_customer_id) {
      return error(res, 'Método de pago no encontrado', 404);
    }

    await stripe.paymentMethods.detach(metodoId);
    return success(res, { mensaje: 'Método de pago eliminado' });
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /api/facturacion/negocio/:negocioId/metodos-pago/:metodoId/predeterminado

exports.marcarMetodoPredeterminado = async (req, res, next) => {
  try {
    const { negocioId, metodoId } = req.params;
    const { negocio, autorizado } = await verificarPropietarioNegocio(req, negocioId);
    if (!negocio) return error(res, 'Negocio no encontrado', 404);
    if (!autorizado) return error(res, 'No tienes permisos para esta acción', 403);
    if (!negocio.stripe_customer_id) return error(res, 'Método de pago no encontrado', 404);

    const metodo = await stripe.paymentMethods.retrieve(metodoId);
    if (metodo.customer !== negocio.stripe_customer_id) {
      return error(res, 'Método de pago no encontrado', 404);
    }

    await stripe.customers.update(negocio.stripe_customer_id, {
      invoice_settings: { default_payment_method: metodoId },
    });

    return success(res, { mensaje: 'Método de pago predeterminado actualizado' });
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /api/facturacion/negocio/:negocioId/renovacion-automatica ──────────
// Activa/desactiva el cobro automático. Exige al menos un método de pago guardado.

exports.actualizarRenovacionAutomatica = async (req, res, next) => {
  try {
    const { negocioId } = req.params;
    const { activo } = req.body;
    const { negocio, autorizado } = await verificarPropietarioNegocio(req, negocioId);
    if (!negocio) return error(res, 'Negocio no encontrado', 404);
    if (!autorizado) return error(res, 'No tienes permisos para esta acción', 403);

    if (activo) {
      const metodos = negocio.stripe_customer_id
        ? await stripe.paymentMethods.list({ customer: negocio.stripe_customer_id, type: 'card' })
        : { data: [] };
      if (metodos.data.length === 0) {
        return error(res, 'Agrega un método de pago antes de activar la renovación automática', 400);
      }
    }

    negocio.renovacion_automatica = !!activo;
    await negocio.save();
    return success(res, { renovacion_automatica: negocio.renovacion_automatica });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/facturacion/webhook/stripe ──────────────────────────────────────
// Stripe: confirma el pago y marca el ciclo como pagado automáticamente.
// Requiere el body crudo (configurado en app.js antes de express.json()).

exports.stripeWebhook = async (req, res) => {
  const firma = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, firma, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook de Stripe — firma inválida:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const cicloId = session.metadata?.ciclo_id;
    if (cicloId) {
      try {
        await marcarCicloComoPagado(cicloId);
      } catch (err) {
        console.error('Error al marcar ciclo pagado desde webhook de Stripe:', err.message);
      }
    }
  } else if (event.type === 'payment_intent.payment_failed') {
    // Los cobros off_session de renovación automática (ejecutarProcesoVencimientos)
    // ya manejan el rechazo síncrono en el mismo momento del cobro — el ciclo
    // nunca se marca "pagado" hasta que el PaymentIntent confirma éxito, así que
    // no hay nada que revertir aquí. Este evento cubre el caso, más raro, de un
    // fallo que llega de forma asíncrona (p. ej. el banco tardó en resolver la
    // autorización) y sirve sobre todo como registro para soporte.
    const intent = event.data.object;
    if (intent.metadata?.tipo === 'renovacion_automatica' && intent.metadata?.ciclo_id) {
      console.error(
        `[webhook-stripe] Cobro automático falló (async) para ciclo ${intent.metadata.ciclo_id}: ` +
        (intent.last_payment_error?.message ?? 'motivo desconocido')
      );
    }
  }

  return res.json({ received: true });
};

// ─── Vencimientos + renovación automática (compartido entre el endpoint manual
// y el cron diario) ────────────────────────────────────────────────────────

// Intenta cobrar un ciclo "pendiente_pago" con la tarjeta guardada del negocio,
// si tiene renovación automática activada. No lanza si el cobro falla: eso es
// un resultado esperado (tarjeta rechazada, etc.), el ciclo simplemente sigue
// su curso normal (pago manual o, si se pasa el plazo, vencido).
async function intentarCobroAutomatico(ciclo, negocio) {
  const monto = parseFloat(ciclo.total_comisiones);
  if (!negocio.stripe_customer_id || !(monto > 0)) return 'sin_configurar';

  const customer = await stripe.customers.retrieve(negocio.stripe_customer_id);
  const defaultPm = customer.invoice_settings?.default_payment_method;
  const metodoId = typeof defaultPm === 'string' ? defaultPm : defaultPm?.id;
  if (!metodoId) return 'sin_configurar';

  try {
    await stripe.paymentIntents.create({
      amount: Math.round(monto * 100),
      currency: 'usd',
      customer: negocio.stripe_customer_id,
      payment_method: metodoId,
      off_session: true,
      confirm: true,
      metadata: { ciclo_id: ciclo.id, tipo: 'renovacion_automatica' },
    });
    await marcarCicloComoPagado(ciclo.id);
    return 'cobrado';
  } catch (err) {
    console.error(`Cobro automático falló para ciclo ${ciclo.id} (negocio ${negocio.id}):`, err.message);
    return 'fallido';
  }
}

async function ejecutarProcesoVencimientos() {
  const hoy = new Date();

  // 1) Ciclos activos cuyo período ya terminó → pendiente_pago
  const [activosActualizados] = await CicloFacturacion.update(
    { estado: 'pendiente_pago' },
    { where: { estado: 'activo', fecha_fin: { [Op.lt]: hoy } } }
  );

  // 2) Para los pendientes de pago de negocios con renovación automática,
  //    intentar cobrar antes de que lleguen a vencer.
  const renovaciones = { cobrados: 0, fallidos: 0, sinConfigurar: 0 };
  const ciclosParaRenovar = await CicloFacturacion.findAll({
    where: { estado: 'pendiente_pago' },
    include: [{
      model: Negocio,
      as: 'negocio',
      where: { renovacion_automatica: true },
      attributes: ['id', 'stripe_customer_id'],
    }],
  });

  for (const ciclo of ciclosParaRenovar) {
    const resultado = await intentarCobroAutomatico(ciclo, ciclo.negocio);
    if (resultado === 'cobrado') renovaciones.cobrados++;
    else if (resultado === 'fallido') renovaciones.fallidos++;
    else renovaciones.sinConfigurar++;
  }

  // 3) Pendientes que superaron el plazo de gracia sin pagarse → vencido
  //    (se evalúa al final para no penalizar ciclos que sí se acaban de cobrar arriba)
  const pendientesVencidos = await CicloFacturacion.findAll({
    where: { estado: 'pendiente_pago', fecha_vencimiento: { [Op.lt]: hoy } },
  });

  for (const ciclo of pendientesVencidos) {
    await ciclo.update({ estado: 'vencido' });
    await Promocion.update(
      { activo: false },
      { where: { negocio_id: ciclo.negocio_id, activo: true } }
    );
  }

  return {
    activosTransicionados: activosActualizados,
    renovacionesAutomaticas: renovaciones,
    vencidosDesactivados: pendientesVencidos.length,
    ejecutadoEn: hoy,
  };
}

// ─── POST /api/facturacion/check-vencimientos ─────────────────────────────────
// Admin / cron: revisar vencimientos y renovaciones automáticas globalmente

exports.checkVencimientos = async (req, res, next) => {
  try {
    const resultado = await ejecutarProcesoVencimientos();
    return success(res, resultado);
  } catch (err) {
    next(err);
  }
};

// Usado directamente por el cron diario (sin pasar por HTTP).
exports.ejecutarProcesoVencimientos = ejecutarProcesoVencimientos;

// ─── GET /api/facturacion/crm ─────────────────────────────────────────────────
// Admin CRM: resumen global de todos los negocios

exports.crmResumen = async (req, res, next) => {
  try {
    await aplicarVencimientos();

    const ciclosPendientes = await CicloFacturacion.findAll({
      where: { estado: { [Op.in]: ['pendiente_pago', 'vencido'] } },
      include: [
        {
          model: Negocio,
          as: 'negocio',
          attributes: ['id', 'nombre', 'comision_porcentaje', 'tipo_ciclo'],
          include: [{ model: Usuario, as: 'propietario', attributes: ['id', 'nombre', 'email'] }],
        },
      ],
      order: [
        ['estado', 'DESC'],
        ['fecha_vencimiento', 'ASC'],
      ],
    });

    const totalPendiente = ciclosPendientes
      .filter((c) => c.estado === 'pendiente_pago')
      .reduce((s, c) => s + parseFloat(c.total_comisiones), 0);

    const totalVencido = ciclosPendientes
      .filter((c) => c.estado === 'vencido')
      .reduce((s, c) => s + parseFloat(c.total_comisiones), 0);

    // Resumen de los últimos 6 meses (ingresos cobrados)
    const sequelize = CicloFacturacion.sequelize;
    const [resumenMensual] = await sequelize.query(`
      SELECT
        DATE_FORMAT(fecha_inicio, '%Y-%m') AS mes,
        SUM(total_comisiones)              AS comisiones,
        SUM(total_canjeos)                 AS canjeos,
        COUNT(*)                           AS ciclos,
        SUM(CASE WHEN estado = 'pagado' THEN total_comisiones ELSE 0 END) AS cobrado
      FROM ciclos_facturacion
      WHERE fecha_inicio >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
      GROUP BY mes
      ORDER BY mes DESC
    `);

    return success(res, {
      ciclosPendientes,
      estadisticas: {
        totalPendiente: +totalPendiente.toFixed(2),
        totalVencido: +totalVencido.toFixed(2),
        totalDeudas: ciclosPendientes.length,
      },
      resumenMensual,
    });
  } catch (err) {
    next(err);
  }
};

// ─── PUT /api/facturacion/negocio/:negocioId/config ───────────────────────────
// Admin: configurar comisión y tipo de ciclo del negocio

exports.configurarNegocio = async (req, res, next) => {
  try {
    const { negocioId } = req.params;
    const { comision_porcentaje, tipo_ciclo } = req.body;

    const negocio = await Negocio.findByPk(negocioId);
    if (!negocio) return error(res, 'Negocio no encontrado', 404);

    const updates = {};
    if (comision_porcentaje !== undefined) updates.comision_porcentaje = comision_porcentaje;
    if (tipo_ciclo !== undefined) updates.tipo_ciclo = tipo_ciclo;

    await negocio.update(updates);
    return success(res, negocio);
  } catch (err) {
    next(err);
  }
};
