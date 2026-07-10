const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const roleMiddleware = require('../middlewares/roleMiddleware');
const { getPropietarios } = require('../controllers/usuariosController');

// Listar propietarios (solo admin) — para asignar dueños de negocios.
router.get('/propietarios', authMiddleware, roleMiddleware('admin'), getPropietarios);

module.exports = router;
