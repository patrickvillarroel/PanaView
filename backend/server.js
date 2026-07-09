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
    if (sslKeyPath && sslCertPath) {
      const sslOptions = {
        key: fs.readFileSync(path.resolve(sslKeyPath)),
        cert: fs.readFileSync(path.resolve(sslCertPath)),
      };
      https.createServer(sslOptions, app).listen(PORT, '0.0.0.0', () => {
        console.log(`🔒 Servidor HTTPS en puerto ${PORT}`);
      });
    } else {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`🚀 Servidor HTTP en puerto ${PORT}`);
        console.log('⚠️  Para HTTPS, define SSL_KEY_PATH y SSL_CERT_PATH en .env');
      });
    }   w
  } catch (error) {
    console.error('❌ Error al iniciar el servidor:', error.message);
    process.exit(1);
  }
}

startServer();
