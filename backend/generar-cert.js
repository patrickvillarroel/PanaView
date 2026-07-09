const mkcert = require('mkcert');
const fs = require('fs');
const path = require('path');

async function main() {

  const ca = await mkcert.createCA({
    organization: 'PanaView Dev',
    countryCode: 'PA',
    state: 'Panama',
    locality: 'Panama City',
    validity: 365
  });

 
  const cert = await mkcert.createCert({
    ca: { key: ca.key, cert: ca.cert },
    domains: ['localhost', '127.0.0.1'],
    validity: 365
  });

  const certsDir = path.join(__dirname, 'certs');
  if (!fs.existsSync(certsDir)) fs.mkdirSync(certsDir);

  fs.writeFileSync(path.join(certsDir, 'cert.pem'), cert.cert);
  fs.writeFileSync(path.join(certsDir, 'privkey.pem'), cert.key);
  fs.writeFileSync(path.join(certsDir, 'ca.pem'), ca.cert);

  console.log('✓ Certificados creados en backend/certs/');
}

main().catch(console.error);