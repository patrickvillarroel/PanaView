const { Usuario } = require('../models');
const { success } = require('../utils/responseHelper');

// Listar propietarios (usuarios con rol negocio, rol_id = 2).
// Usado por el panel admin para asignar el dueño de un negocio.
async function getPropietarios(req, res, next) {
  try {
    const propietarios = await Usuario.findAll({
      where: { rol_id: 2, activo: true },
      attributes: ['id', 'nombre', 'email'],
      order: [['nombre', 'ASC']],
    });
    return success(res, propietarios);
  } catch (err) {
    next(err);
  }
}

module.exports = { getPropietarios };
