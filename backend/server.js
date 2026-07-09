require('dotenv').config();

const https = require('https');
const fs = require('fs');
const path = require('path');
const app = require('./app');
const sequelize = require('./src/config/db');

const PORT = process.env.PORT || 3000;
const sslKeyPath = process.env.SSL_KEY_PATH;
const sslCertPath = process.env.SSL_CERT_PATH;

// Sincronizar la base de datos y iniciar el servidor
async function startServer() {
  try {
    // Verificar conexión con la BD
    await sequelize.authenticate();
    console.log('✓ Conexión a la base de datos exitosa');
    
    // Sincronizar modelos (crear tablas si no existen)
    // En producción usar el script: scripts/migrate_facturacion.sql
    // await sequelize.sync({ alter: true });
    console.log('✓ Modelos sincronizados');
    
    // Iniciar servidor
    // Exponer instancia de sequelize para controladores que necesiten consultas directas
    app.set('sequelize', sequelize);

    // HTTP (para desarrollo móvil)
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Servidor HTTP en puerto ${PORT}`);
    });

    // HTTPS (solo si hay certificados)
    if (sslKeyPath && sslCertPath) {
      const HTTPS_PORT = process.env.HTTPS_PORT || 3443;
      const sslOptions = {
        key: fs.readFileSync(path.resolve(sslKeyPath)),
        cert: fs.readFileSync(path.resolve(sslCertPath)),
      };
      https.createServer(sslOptions, app).listen(HTTPS_PORT, '0.0.0.0', () => {
        console.log(`🔒 Servidor HTTPS en puerto ${HTTPS_PORT}`);
      });
    }
  } catch (error) {
    console.error('❌ Error al iniciar el servidor:', error.message);
    process.exit(1);
  }
}

startServer();
