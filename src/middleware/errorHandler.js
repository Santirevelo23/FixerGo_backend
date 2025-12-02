// src/middleware/errorHandler.js
const { constants } = require('../config/constants');

const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log del error para debugging
  console.error('🔴 Error Handler:', {
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    body: req.body,
    params: req.params
  });

  // MySQL Errors
  if (err.code) {
    switch (err.code) {
      case 'ER_DUP_ENTRY':
        error.message = 'El registro ya existe en la base de datos';
        error.statusCode = 409;
        break;
      case 'ER_NO_REFERENCED_ROW':
      case 'ER_ROW_IS_REFERENCED':
        error.message = 'Error de referencia en la base de datos';
        error.statusCode = 400;
        break;
      case 'ER_BAD_FIELD_ERROR':
        error.message = 'Campo no válido en la consulta';
        error.statusCode = 400;
        break;
      case 'ER_ACCESS_DENIED_ERROR':
        error.message = 'Error de acceso a la base de datos';
        error.statusCode = 500;
        break;
      case 'ER_NO_SUCH_TABLE':
        error.message = 'Tabla no encontrada en la base de datos';
        error.statusCode = 500;
        break;
      default:
        error.message = 'Error en la base de datos';
        error.statusCode = 500;
    }
  }

  // JWT Errors
  if (err.name === 'JsonWebTokenError') {
    error.message = 'Token JWT inválido';
    error.statusCode = 401;
  }

  if (err.name === 'TokenExpiredError') {
    error.message = 'Token JWT expirado';
    error.statusCode = 401;
  }

  // Validation Errors
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(val => val.message);
    error.message = messages.join(', ');
    error.statusCode = 400;
  }

  // Cast Errors (MongoDB-like, por si acaso)
  if (err.name === 'CastError') {
    error.message = 'ID o formato no válido';
    error.statusCode = 400;
  }

  // Multer Errors (upload de archivos)
  if (err.code === 'LIMIT_FILE_SIZE') {
    error.message = 'El archivo es demasiado grande';
    error.statusCode = 413;
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    error.message = 'Campo de archivo inesperado';
    error.statusCode = 400;
  }

  // Default to 500 server error
  const statusCode = error.statusCode || err.statusCode || 500;
  const message = error.message || 'Error interno del servidor';

  res.status(statusCode).json({
    success: false,
    error: message,
    ...(process.env.NODE_ENV === 'development' && {
      stack: err.stack,
      details: {
        code: err.code,
        name: err.name
      }
    })
  });
};

module.exports = errorHandler;