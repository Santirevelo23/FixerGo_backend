// src/middleware/auth.js
const jwt = require('jsonwebtoken');
const { JWT } = require('../config/constants'); // ✅ Usamos las constantes centralizadas

// Middleware para verificar que el usuario está autenticado
const auth = (req, res, next) => {
  try {
    const authHeader = req.header('Authorization');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Acceso denegado. Token no proporcionado.',
      });
    }

    const token = authHeader.replace('Bearer ', '').trim();

    const decoded = jwt.verify(token, JWT.SECRET);
    // decoded debería traer info como: { id_usuario, tipo_usuario, ... }
    req.user = decoded;

    next();
  } catch (error) {
    console.error('Error en middleware auth:', error.message);

    return res.status(401).json({
      success: false,
      message: 'Token inválido o expirado.',
    });
  }
};

// Solo para clientes
const isCliente = (req, res, next) => {
  if (!req.user || req.user.tipo_usuario !== 'cliente') {
    return res.status(403).json({
      success: false,
      message: 'Acceso denegado. Solo para clientes.',
    });
  }
  next();
};

// Solo para profesionales
const isProfesional = (req, res, next) => {
  if (!req.user || req.user.tipo_usuario !== 'profesional') {
    return res.status(403).json({
      success: false,
      message: 'Acceso denegado. Solo para profesionales.',
    });
  }
  next();
};

module.exports = { auth, isCliente, isProfesional };
