// ========== auth.js ==========
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { auth } = require('../middleware'); // usa index.js de middleware

// Registro
router.post('/register', authController.register);

// Login
router.post('/login', authController.login);

// Obtener perfil del usuario autenticado
router.get('/profile', auth, authController.getProfile);

// ✅ Actualizar perfil del usuario autenticado
router.put('/profile', auth, authController.updateProfile);

module.exports = router;
