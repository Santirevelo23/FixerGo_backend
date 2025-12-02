// src/routes/servicios.js - VERSIÓN CORREGIDA
const express = require('express');
const router = express.Router();
const servicioController = require('../controllers/servicioController');
const { auth, isCliente, isProfesional, validateObjectId } = require('../middleware');

// ========== CATÁLOGO DE SERVICIOS PROFESIONALES ==========

// ✅ RUTAS PÚBLICAS para clientes (SIN AUTENTICACIÓN) - DEBEN IR PRIMERO
router.get('/catalogo/todos', servicioController.getServiciosCatalogo);
router.get('/catalogo/categoria/:id_categoria', validateObjectId('id_categoria'), servicioController.getServiciosCatalogoPorCategoria);
router.get('/catalogo/profesional/:id_profesional', validateObjectId('id_profesional'), servicioController.getServiciosCatalogoProfesionalById);

// Profesionales (autenticados)
router.post('/catalogo', auth, isProfesional, servicioController.crearServicioProfesional);
router.get('/catalogo/profesional', auth, isProfesional, servicioController.getServiciosCatalogoProfesional);
router.get('/catalogo/:id_servicio', auth, isProfesional, validateObjectId('id_servicio'), servicioController.getServicioCatalogoById);
router.put('/catalogo/:id_servicio', auth, isProfesional, validateObjectId('id_servicio'), servicioController.actualizarServicioProfesional);
router.delete('/catalogo/:id_servicio', auth, isProfesional, validateObjectId('id_servicio'), servicioController.eliminarServicioProfesional);

// ========== SERVICIOS SOLICITADOS ==========

// Clientes
router.post('/solicitar', auth, isCliente, servicioController.solicitarServicio);
router.get('/cliente', auth, isCliente, servicioController.getServiciosCliente);

// Profesionales
router.get('/profesional', auth, isProfesional, servicioController.getServiciosProfesional);
router.put('/:id_servicio/estado', auth, isProfesional, validateObjectId('id_servicio'), servicioController.actualizarEstadoServicio);

// Público (con autenticación opcional para ver detalles) - DEBE IR AL FINAL
router.get('/:id', auth, validateObjectId(), servicioController.getServicioById);

module.exports = router;