// src/controllers/resenaController.js
const db = require('../config/database');
// 🔔 Helper de notificaciones
const { crearNotificacion } = require('./notificacionesController');

exports.crearResena = async (req, res) => {
  try {
    const { id_servicio, id_profesional, calificacion, comentario } = req.body;
    const id_cliente = req.user.id_usuario;

    // Validar calificación
    const cal = Number(calificacion);
    if (!cal || cal < 1 || cal > 5) {
      return res.status(400).json({
        success: false,
        message: 'La calificación debe estar entre 1 y 5.'
      });
    }

    // Verificar que el servicio esté completado y pertenezca a ese cliente
    const servicio = await db.executeQuery(
      `
      SELECT * 
      FROM servicios 
      WHERE id_servicio = ? 
        AND id_cliente = ? 
        AND estado = "completado"
      `,
      [id_servicio, id_cliente]
    );

    if (servicio.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Solo puedes reseñar servicios completados.'
      });
    }

    // Verificar que no haya reseñado antes ese servicio
    const existing = await db.executeQuery(
      'SELECT * FROM resenas WHERE id_servicio = ? AND id_cliente = ?',
      [id_servicio, id_cliente]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Ya has reseñado este servicio.'
      });
    }

    // Crear reseña
    const result = await db.executeQuery(
      `
      INSERT INTO resenas 
        (id_servicio, id_cliente, id_profesional, calificacion, comentario)
      VALUES (?, ?, ?, ?, ?)
      `,
      [
        id_servicio,
        id_cliente,
        id_profesional,
        cal,
        comentario || null
      ]
    );

    const id_resena = result.insertId;

    // Actualizar calificación promedio del profesional
    await db.executeQuery(
      `
      UPDATE profesionales 
      SET calificacion_promedio = (
        SELECT AVG(calificacion) 
        FROM resenas 
        WHERE id_profesional = ?
      )
      WHERE id_profesional = ?
      `,
      [id_profesional, id_profesional]
    );

    // 🔔 Notificación al PROFESIONAL por nueva reseña
    try {
      const rowsProf = await db.executeQuery(
        'SELECT id_usuario FROM profesionales WHERE id_profesional = ?',
        [id_profesional]
      );

      if (rowsProf.length > 0) {
        const idUsuarioProfesional = rowsProf[0].id_usuario;

        await crearNotificacion(
          idUsuarioProfesional,
          'RESENA_RECIBIDA',
          'Has recibido una nueva reseña',
          `Un cliente te ha calificado con ${cal} estrellas.`,
          {
            id_resena,
            id_servicio,
            calificacion: cal
          }
        );
      }
    } catch (e) {
      console.error('Error creando notificación RESENA_RECIBIDA:', e);
      // No rompemos la respuesta
    }

    res.status(201).json({
      success: true,
      message: 'Reseña creada exitosamente.',
      data: { id_resena }
    });
  } catch (error) {
    console.error('Error en crearResena:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear reseña.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

exports.getResenasProfesional = async (req, res) => {
  try {
    const { id_profesional } = req.params;

    const resenas = await db.executeQuery(
      `
      SELECT 
        r.*,
        u.nombre as nombre_cliente,
        u.foto_perfil as foto_cliente
      FROM resenas r
      INNER JOIN usuarios u ON r.id_cliente = u.id_usuario
      WHERE r.id_profesional = ?
      ORDER BY r.fecha_resena DESC
      `,
      [id_profesional]
    );

    res.json({
      success: true,
      data: resenas
    });
  } catch (error) {
    console.error('Error en getResenasProfesional:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener reseñas.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// ✅ NUEVO: obtener reseña de un servicio concreto para el cliente logueado
exports.getResenaPorServicio = async (req, res) => {
  try {
    const { id_servicio } = req.params;
    const id_cliente = req.user.id_usuario;

    const rows = await db.executeQuery(
      `
      SELECT 
        r.*,
        u.nombre as nombre_cliente,
        u.foto_perfil as foto_cliente
      FROM resenas r
      INNER JOIN usuarios u ON r.id_cliente = u.id_usuario
      WHERE r.id_servicio = ? AND r.id_cliente = ?
      `,
      [id_servicio, id_cliente]
    );

    if (rows.length === 0) {
      // success true pero sin reseña → data = null
      return res.json({
        success: true,
        data: null
      });
    }

    res.json({
      success: true,
      data: rows[0]
    });
  } catch (error) {
    console.error('Error en getResenaPorServicio:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener reseña del servicio.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
