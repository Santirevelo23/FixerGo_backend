const db = require('../config/database');

exports.getAllCategorias = async (req, res) => {
  try {
    const categorias = await db.executeQuery(
      'SELECT * FROM categorias WHERE activa = TRUE ORDER BY nombre ASC'
    );

    res.json({
      success: true,
      data: categorias
    });

  } catch (error) {
    console.error('Error en getAllCategorias:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error al obtener categorías.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

exports.getCategoriaById = async (req, res) => {
  try {
    const { id } = req.params;

    const categorias = await db.executeQuery(
      'SELECT * FROM categorias WHERE id_categoria = ?',
      [id]
    );

    if (categorias.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Categoría no encontrada.' 
      });
    }

    // Contar profesionales en esta categoría
    const count = await db.executeQuery(
      'SELECT COUNT(*) as total FROM profesionales WHERE id_categoria = ? AND disponible = TRUE',
      [id]
    );

    res.json({
      success: true,
      data: {
        ...categorias[0],
        total_profesionales: count[0].total
      }
    });

  } catch (error) {
    console.error('Error en getCategoriaById:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error al obtener categoría.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};