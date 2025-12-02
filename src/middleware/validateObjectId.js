// src/middleware/validateObjectId.js (Middleware adicional)
const validateObjectId = (paramName = 'id') => {
  return (req, res, next) => {
    const id = req.params[paramName];
    
    // Validar que sea un número entero positivo
    if (!id || !/^\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: `El ${paramName} debe ser un número válido`
      });
    }

    // Convertir a número
    req.params[paramName] = parseInt(id, 10);
    
    // Verificar que sea positivo
    if (req.params[paramName] <= 0) {
      return res.status(400).json({
        success: false,
        message: `El ${paramName} debe ser un número positivo`
      });
    }

    next();
  };
};

module.exports = validateObjectId;