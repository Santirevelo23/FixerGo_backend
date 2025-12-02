// src/routes/notificaciones.js
const express = require('express');
const router = express.Router();
const { auth } = require('../middleware');
const notificacionesController = require('../controllers/notificacionesController');

// GET /api/notificaciones
router.get('/', auth, notificacionesController.getNotificaciones);

// PUT /api/notificaciones/:id_notificacion/leida
router.put('/:id_notificacion/leida', auth, notificacionesController.marcarComoLeida);

// PUT /api/notificaciones/marcar-todas
router.put('/marcar-todas', auth, notificacionesController.marcarTodasComoLeidas);

module.exports = router;
