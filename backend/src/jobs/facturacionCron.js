const cron = require('node-cron');
const { ejecutarProcesoVencimientos } = require('../controllers/facturacionController');

// Corre todos los días a las 3:00 AM (hora del servidor): transiciona ciclos
// vencidos e intenta el cobro automático de los negocios con renovación
// activada. Mismo proceso que dispara manualmente POST /api/facturacion/check-vencimientos,
// solo que aquí corre solo, sin que nadie tenga que llamarlo.
function iniciarCronFacturacion() {
  cron.schedule('*/10 * * * * *', async () => {
    console.log('[cron-facturacion] Procesando vencimientos y renovaciones automáticas…');
    try {
      const resultado = await ejecutarProcesoVencimientos();
      console.log('[cron-facturacion] Resultado:', JSON.stringify(resultado));
    } catch (err) {
      console.error('[cron-facturacion] Error:', err.message);
    }
  });
}

module.exports = { iniciarCronFacturacion };
