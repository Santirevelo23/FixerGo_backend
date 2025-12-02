// ========== categorias.js ==========
const express = require('express');
const router = express.Router();
const categoriaController = require('../controllers/categoriaController');
const { validateObjectId } = require('../middleware'); // ← Nuevo

router.get('/', categoriaController.getAllCategorias);
router.get('/:id', validateObjectId(), categoriaController.getCategoriaById); // ← Con validación

module.exports = router;