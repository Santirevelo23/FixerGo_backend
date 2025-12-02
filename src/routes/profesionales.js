const express = require('express');
const router = express.Router();
const profesionalController = require('../controllers/profesionalController');
const { auth, isProfesional, validateObjectId } = require('../middleware');

// ✅ AGREGAR CONSOLE.LOG PARA DEBUG
router.get('/mi-perfil', auth, isProfesional, (req, res, next) => {
  console.log('🎯 RUTA /mi-perfil EJECUTADA');
  next();
}, profesionalController.getMiPerfilProfesional);

// Rutas públicas
router.get('/', profesionalController.getAllProfesionales);
router.get('/categoria/:id_categoria', validateObjectId('id_categoria'), profesionalController.getProfesionalesPorCategoria);
router.get('/:id', validateObjectId(), profesionalController.getProfesionalById);

// Otras rutas para profesionales autenticados
router.post('/crear', auth, profesionalController.crearProfesional);
router.put('/disponibilidad', auth, isProfesional, profesionalController.actualizarDisponibilidad);

module.exports = router;