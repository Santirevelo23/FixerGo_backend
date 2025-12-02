// ========== resenas.js ==========
const express = require('express');
const router = express.Router();
const resenaController = require('../controllers/resenaController');
const { auth, isCliente, validateObjectId } = require('../middleware');

// 📝 Crear reseña (cliente califica un servicio completado)
router.post(
  '/crear',
  auth,
  isCliente,
  resenaController.crearResena
);

// ⭐ Listar reseñas de un profesional (para ver comentarios y promedio)
router.get(
  '/profesional/:id_profesional',
  validateObjectId('id_profesional'),
  resenaController.getResenasProfesional
);

// ✅ NUEVO: obtener la reseña de un servicio concreto
// Esto lo usaremos en Flutter para saber si ya se calificó ese servicio
router.get(
  '/servicio/:id_servicio',
  auth,
  validateObjectId('id_servicio'),
  resenaController.getResenaPorServicio
);

module.exports = router;
