const express = require('express');
const router = express.Router();
const mensajeController = require('../controllers/mensajeController');
const { auth, validateObjectId } = require('../middleware');

// Obtener mensajes de un servicio
router.get(
  '/servicio/:id_servicio', 
  auth, 
  validateObjectId('id_servicio'), 
  mensajeController.getMensajesPorServicio
);

// Enviar mensaje (HTTP - respaldo)
router.post('/enviar', auth, mensajeController.enviarMensaje);

// Marcar mensajes como leídos
router.put(
  '/servicio/:id_servicio/leido', 
  auth, 
  validateObjectId('id_servicio'), 
  mensajeController.marcarComoLeido
);

// Obtener mensajes no leídos del usuario
router.get('/no-leidos', auth, mensajeController.getMensajesNoLeidos);

module.exports = router;