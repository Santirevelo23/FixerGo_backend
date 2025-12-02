//src/controllers/profesionalController
const db = require('../config/database');

// Obtener todos los profesionales
exports.getAllProfesionales = async (req, res) => {
  try {
    const profesionales = await db.executeQuery(`
      SELECT 
        p.*,
        u.nombre,
        u.email,
        u.telefono,
        u.foto_perfil,
        c.nombre as nombre_categoria
      FROM profesionales p
      INNER JOIN usuarios u ON p.id_usuario = u.id_usuario
      INNER JOIN categorias c ON p.id_categoria = c.id_categoria
      WHERE p.disponible = TRUE AND u.activo = TRUE
      ORDER BY p.calificacion_promedio DESC
    `);

    res.json({
      success: true,
      data: profesionales
    });

  } catch (error) {
    console.error('Error en getAllProfesionales:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error al obtener profesionales.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Obtener profesionales por categoría
exports.getProfesionalesPorCategoria = async (req, res) => {
  try {
    const { id_categoria } = req.params;

    const profesionales = await db.executeQuery(`
      SELECT 
        p.*,
        u.nombre,
        u.email,
        u.telefono,
        u.foto_perfil,
        c.nombre as nombre_categoria
      FROM profesionales p
      INNER JOIN usuarios u ON p.id_usuario = u.id_usuario
      INNER JOIN categorias c ON p.id_categoria = c.id_categoria
      WHERE p.id_categoria = ? AND p.disponible = TRUE AND u.activo = TRUE
      ORDER BY p.calificacion_promedio DESC
    `, [id_categoria]);

    res.json({
      success: true,
      data: profesionales
    });

  } catch (error) {
    console.error('Error en getProfesionalesPorCategoria:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error al obtener profesionales por categoría.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Obtener profesional por ID
exports.getProfesionalById = async (req, res) => {
  try {
    const { id } = req.params;

    const profesionales = await db.executeQuery(`
      SELECT 
        p.*,
        u.nombre,
        u.email,
        u.telefono,
        u.foto_perfil,
        c.nombre as nombre_categoria
      FROM profesionales p
      INNER JOIN usuarios u ON p.id_usuario = u.id_usuario
      INNER JOIN categorias c ON p.id_categoria = c.id_categoria
      WHERE p.id_profesional = ?
    `, [id]);

    if (profesionales.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Profesional no encontrado.' 
      });
    }

    // Obtener reseñas del profesional
    const resenas = await db.executeQuery(`
      SELECT 
        r.*,
        u.nombre as nombre_cliente,
        u.foto_perfil as foto_cliente
      FROM resenas r
      INNER JOIN usuarios u ON r.id_cliente = u.id_usuario
      WHERE r.id_profesional = ?
      ORDER BY r.fecha_resena DESC
      LIMIT 10
    `, [id]);

    res.json({
      success: true,
      data: {
        ...profesionales[0],
        resenas
      }
    });

  } catch (error) {
    console.error('Error en getProfesionalById:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error al obtener profesional.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// ✅ NUEVO MÉTODO: Obtener perfil del profesional actual
exports.getMiPerfilProfesional = async (req, res) => {
  try {
    console.log('🎯 EJECUTANDO getMiPerfilProfesional');
    console.log('🔍 User data:', req.user);
    console.log('🔍 User ID:', req.user.id_usuario);

    const id_usuario = req.user.id_usuario;
    console.log('🔄 Buscando perfil profesional para usuario:', id_usuario);

    // Buscar directamente sin joins complejos
    const profesional = await db.executeQuery(
      'SELECT * FROM profesionales WHERE id_usuario = ?',
      [id_usuario]
    );

    console.log('📊 Resultado búsqueda profesional:', profesional);

    if (profesional.length === 0) {
      console.log('❌ No se encontró perfil profesional');
      return res.status(404).json({ 
        success: false, 
        message: 'Perfil de profesional no encontrado.' 
      });
    }

    // Si encontramos el profesional, obtener la categoría
    const categoria = await db.executeQuery(
      'SELECT nombre FROM categorias WHERE id_categoria = ?',
      [profesional[0].id_categoria]
    );

    const perfilCompleto = {
      ...profesional[0],
      nombre_categoria: categoria[0]?.nombre || 'Sin categoría'
    };

    console.log('✅ Perfil encontrado:', perfilCompleto);

    res.json({
      success: true,
      data: perfilCompleto
    });

  } catch (error) {
    console.error('💥 Error CRÍTICO en getMiPerfilProfesional:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error interno del servidor.',
      error: error.message
    });
  }
};

// Crear perfil de profesional
exports.crearProfesional = async (req, res) => {
  try {
    const { 
      id_categoria, 
      especialidad, 
      descripcion, 
      tarifa_por_hora, 
      anos_experiencia,
      ubicacion 
    } = req.body;

    const id_usuario = req.user.id_usuario;

    // Verificar si ya existe un perfil de profesional
    const existing = await db.executeQuery(
      'SELECT * FROM profesionales WHERE id_usuario = ?',
      [id_usuario]
    );

    if (existing.length > 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Ya existe un perfil de profesional para este usuario.' 
      });
    }

    // Verificar que la categoría existe
    const categoria = await db.executeQuery(
      'SELECT * FROM categorias WHERE id_categoria = ? AND activa = TRUE',
      [id_categoria]
    );

    if (categoria.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'La categoría especificada no existe.' 
      });
    }

    // Crear profesional
    const result = await db.executeQuery(`
      INSERT INTO profesionales 
      (id_usuario, id_categoria, especialidad, descripcion, tarifa_por_hora, anos_experiencia, ubicacion)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [id_usuario, id_categoria, especialidad, descripcion, tarifa_por_hora, anos_experiencia, ubicacion]);

    // Actualizar tipo de usuario
    await db.executeQuery(
      'UPDATE usuarios SET tipo_usuario = ? WHERE id_usuario = ?',
      ['profesional', id_usuario]
    );

    res.status(201).json({
      success: true,
      message: 'Perfil de profesional creado exitosamente.',
      data: { id_profesional: result.insertId }
    });

  } catch (error) {
    console.error('Error en crearProfesional:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error al crear perfil de profesional.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Actualizar disponibilidad
exports.actualizarDisponibilidad = async (req, res) => {
  try {
    const { disponible } = req.body;
    const id_usuario = req.user.id_usuario;

    await db.executeQuery(
      'UPDATE profesionales SET disponible = ? WHERE id_usuario = ?',
      [disponible, id_usuario]
    );

    res.json({
      success: true,
      message: 'Disponibilidad actualizada exitosamente.'
    });

  } catch (error) {
    console.error('Error en actualizarDisponibilidad:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error al actualizar disponibilidad.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};