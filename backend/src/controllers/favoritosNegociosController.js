const { FavoritoNegocio, Negocio, CategoriaNegocio, Usuario } = require('../models');
const { success, error } = require('../utils/responseHelper');

// Verificar si un negocio es favorito del usuario autenticado
async function checkFavorito(req, res, next) {
  try {
    const { negocioId } = req.params;
    const usuario_id = req.user.id;

    const favorito = await FavoritoNegocio.findOne({
      where: { usuario_id, negocio_id: negocioId },
    });

    return success(res, { es_favorito: !!favorito });
  } catch (err) {
    next(err);
  }
}

// Toggle favorito (agregar/quitar) para el usuario autenticado
async function toggleFavorito(req, res, next) {
  try {
    const { negocioId } = req.params;
    const usuario_id = req.user.id;

    const negocio = await Negocio.findByPk(negocioId);
    if (!negocio) {
      return error(res, 'Negocio no encontrado', 404);
    }

    const existente = await FavoritoNegocio.findOne({
      where: { usuario_id, negocio_id: negocioId },
    });

    if (existente) {
      await existente.destroy();
      return success(res, { es_favorito: false, mensaje: 'Eliminado de favoritos' });
    }

    await FavoritoNegocio.create({
      usuario_id,
      negocio_id: negocioId,
    });

    return success(res, { es_favorito: true, mensaje: 'Agregado a favoritos' }, 201);
  } catch (err) {
    next(err);
  }
}

// Obtener todos los favoritos del usuario autenticado
async function getFavoritos(req, res, next) {
  try {
    const user = await Usuario.findByPk(req.user.id, {
      include: [
        {
          model: Negocio,
          as: 'negociosFavoritos',
          include: [
            {
              model: CategoriaNegocio,
              as: 'categoria',
              attributes: ['id', 'nombre', 'icono'],
            },
          ],
        },
      ],
    });

    return success(res, user ? user.negociosFavoritos : []);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  checkFavorito,
  toggleFavorito,
  getFavoritos,
};
