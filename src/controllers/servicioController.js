// src/controllers/servicioController.js
const db = require('../config/database');
// 🔔 Helper de notificaciones
const { crearNotificacion } = require('./notificacionesController');

// ========== MÉTODOS EXISTENTES (SERVICIOS SOLICITADOS) ==========

// Solicitar servicio
exports.solicitarServicio = async (req, res) => {
  try {
    const {
      id_profesional,
      id_categoria,
      titulo,
      descripcion,
      direccion,
      costo_estimado,
      fecha_solicitada,
      latitud,
      longitud,
    } = req.body;

    const id_cliente = req.user.id_usuario;

    const result = await db.executeQuery(
      `
      INSERT INTO servicios 
      (id_cliente, id_profesional, id_categoria, titulo, descripcion, direccion, 
       latitud, longitud, costo_estimado, fecha_solicitada, estado)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente')
    `,
      [
        id_cliente,
        id_profesional,
        id_categoria,
        titulo,
        descripcion,
        direccion,
        latitud ?? null,
        longitud ?? null,
        costo_estimado,
        fecha_solicitada,
      ]
    );

    const id_servicio = result.insertId;

    // 🔔 Notificación al PROFESIONAL: nueva solicitud recibida
    try {
      const rowsProf = await db.executeQuery(
        'SELECT id_usuario FROM profesionales WHERE id_profesional = ?',
        [id_profesional]
      );

      if (rowsProf.length > 0) {
        const idUsuarioProfesional = rowsProf[0].id_usuario;

        await crearNotificacion(
          idUsuarioProfesional,
          'SOLICITUD_NUEVA',
          'Nueva solicitud de servicio',
          `Has recibido una nueva solicitud: "${titulo}".`,
          {
            id_servicio,
            id_profesional,
            id_cliente,
          }
        );
      }
    } catch (e) {
      console.error('Error creando notificación SOLICITUD_NUEVA:', e);
      // No rompemos la respuesta al cliente
    }

    res.status(201).json({
      success: true,
      message: 'Servicio solicitado exitosamente.',
      data: { id_servicio },
    });
  } catch (error) {
    console.error('Error en solicitarServicio:', error);
    res.status(500).json({
      success: false,
      message: 'Error al solicitar servicio.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Obtener servicios del cliente
exports.getServiciosCliente = async (req, res) => {
  try {
    const id_cliente = req.user.id_usuario;

    const servicios = await db.executeQuery(
      `
      SELECT 
        s.*,
        u.nombre as nombre_profesional,
        u.foto_perfil as foto_perfil_profesional,
        c.nombre as nombre_categoria
      FROM servicios s
      INNER JOIN profesionales p ON s.id_profesional = p.id_profesional
      INNER JOIN usuarios u ON p.id_usuario = u.id_usuario
      INNER JOIN categorias c ON s.id_categoria = c.id_categoria
      WHERE s.id_cliente = ?
      ORDER BY s.fecha_solicitud DESC
    `,
      [id_cliente]
    );

    res.json({
      success: true,
      data: servicios,
    });
  } catch (error) {
    console.error('Error en getServiciosCliente:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener servicios.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Obtener servicios del profesional
exports.getServiciosProfesional = async (req, res) => {
  try {
    const id_usuario = req.user.id_usuario;

    const prof = await db.executeQuery(
      'SELECT id_profesional FROM profesionales WHERE id_usuario = ?',
      [id_usuario]
    );

    if (prof.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Perfil de profesional no encontrado.',
      });
    }

    const servicios = await db.executeQuery(
      `
      SELECT 
        s.*,
        u.nombre as nombre_cliente,
        u.foto_perfil as foto_perfil_cliente,
        c.nombre as nombre_categoria
      FROM servicios s
      INNER JOIN usuarios u ON s.id_cliente = u.id_usuario
      INNER JOIN categorias c ON s.id_categoria = c.id_categoria
      WHERE s.id_profesional = ?
      ORDER BY s.fecha_solicitud DESC
    `,
      [prof[0].id_profesional]
    );

    res.json({
      success: true,
      data: servicios,
    });
  } catch (error) {
    console.error('Error en getServiciosProfesional:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener servicios.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Actualizar estado del servicio
// Actualizar estado del servicio
exports.actualizarEstadoServicio = async (req, res) => {
  try {
    const { id_servicio } = req.params;
    const { estado, costo_final, notas } = req.body;

    // 🔒 Validar estado permitido
    const ESTADOS_PERMITIDOS = ['aceptado', 'rechazado', 'en_proceso', 'completado', 'cancelado'];
    if (!estado || !ESTADOS_PERMITIDOS.includes(estado)) {
      return res.status(400).json({
        success: false,
        message: 'Estado inválido. Estados permitidos: ' + ESTADOS_PERMITIDOS.join(', ')
      });
    }

    // 🔒 Verificar que el servicio pertenece al profesional autenticado
    const servicio = await db.executeQuery(
      `
      SELECT s.* 
      FROM servicios s
      INNER JOIN profesionales p ON s.id_profesional = p.id_profesional
      WHERE s.id_servicio = ? AND p.id_usuario = ?
    `,
      [id_servicio, req.user.id_usuario]
    );

    if (servicio.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permisos para actualizar este servicio.'
      });
    }

    const servicioData = servicio[0]; // contiene id_cliente, id_profesional, titulo, etc.

    let query = 'UPDATE servicios SET estado = ?';
    const params = [estado];

    if (estado === 'aceptado') {
      query += ', fecha_inicio = NOW()';
    }

    if (estado === 'completado') {
      query += ', fecha_finalizacion = NOW()';
      if (costo_final != null) {
        query += ', costo_final = ?';
        params.push(costo_final);
      }
    }

    if (notas) {
      query += ', notas = ?';
      params.push(notas);
    }

    query += ' WHERE id_servicio = ?';
    params.push(id_servicio);

    await db.executeQuery(query, params);

    // 🔔 Notificaciones según el nuevo estado
    try {
      const idCliente = servicioData.id_cliente;
      const idProfesionalUsuario = req.user.id_usuario;
      const tituloServicio = servicioData.titulo;

      // Para el CLIENTE
      let tipoCliente = null;
      let tituloCli = '';
      let mensajeCli = '';

      if (estado === 'aceptado') {
        tipoCliente = 'SERVICIO_ACEPTADO';
        tituloCli = 'Tu servicio fue aceptado';
        mensajeCli = `El profesional ha aceptado tu solicitud "${tituloServicio}".`;
      } else if (estado === 'rechazado') {
        tipoCliente = 'SERVICIO_RECHAZADO';
        tituloCli = 'Tu servicio fue rechazado';
        mensajeCli = `El profesional ha rechazado tu solicitud "${tituloServicio}".`;
      } else if (estado === 'completado') {
        tipoCliente = 'SERVICIO_COMPLETADO';
        tituloCli = 'Servicio completado';
        mensajeCli = `El servicio "${tituloServicio}" se ha marcado como completado.`;
      }

      if (tipoCliente && idCliente) {
        await crearNotificacion(
          idCliente,
          tipoCliente,
          tituloCli,
          mensajeCli,
          {
            id_servicio,
            estado
          }
        );
      }

      // Para el PROFESIONAL (registro de sus acciones)
      if (estado === 'aceptado') {
        await crearNotificacion(
          idProfesionalUsuario,
          'SERVICIO_INICIADO',
          'Has iniciado un servicio',
          `Has iniciado el servicio "${tituloServicio}".`,
          {
            id_servicio,
            estado
          }
        );
      } else if (estado === 'completado') {
        await crearNotificacion(
          idProfesionalUsuario,
          'SERVICIO_FINALIZADO',
          'Has finalizado un servicio',
          `Has finalizado el servicio "${tituloServicio}".`,
          {
            id_servicio,
            estado
          }
        );
      }
    } catch (e) {
      console.error('Error creando notificaciones en actualizarEstadoServicio:', e);
      // No rompemos la respuesta
    }

    res.json({
      success: true,
      message: 'Estado del servicio actualizado exitosamente.'
    });
  } catch (error) {
    console.error('Error en actualizarEstadoServicio:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar estado del servicio.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};


// Obtener detalle de servicio (solo cliente o profesional pueden verlo)
exports.getServicioById = async (req, res) => {
  try {
    const { id } = req.params;
    const idUsuario = req.user.id_usuario;

    const servicios = await db.executeQuery(
      `
      SELECT 
        s.*,
        uc.nombre AS nombre_cliente,
        uc.foto_perfil AS foto_perfil_cliente,
        uc.telefono AS telefono_cliente,
        up.nombre AS nombre_profesional,
        up.foto_perfil AS foto_perfil_profesional,
        up.telefono AS telefono_profesional,
        c.nombre AS nombre_categoria,
        p.id_profesional,
        p.id_usuario AS id_profesional_usuario
      FROM servicios s
      INNER JOIN usuarios uc ON s.id_cliente = uc.id_usuario
      INNER JOIN profesionales p ON s.id_profesional = p.id_profesional
      INNER JOIN usuarios up ON p.id_usuario = up.id_usuario
      INNER JOIN categorias c ON s.id_categoria = c.id_categoria
      WHERE s.id_servicio = ?
        AND (s.id_cliente = ? OR p.id_usuario = ?)
    `,
      [id, idUsuario, idUsuario]
    );

    if (servicios.length === 0) {
      // No existe o no tiene permisos -> no damos detalle
      return res.status(404).json({
        success: false,
        message: 'Servicio no encontrado o no tienes permisos para verlo.'
      });
    }

    res.json({
      success: true,
      data: servicios[0]
    });
  } catch (error) {
    console.error('Error en getServicioById:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener servicio.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};


// ========== MÉTODOS NUEVOS (CATÁLOGO DE SERVICIOS PROFESIONALES) ==========

// Crear servicio en el catálogo del profesional
exports.crearServicioProfesional = async (req, res) => {
  try {
    const {
      titulo,
      descripcion,
      id_categoria,
      precio_por_hora,
      tiempo_estimado,
      ubicacion,
    } = req.body;

    const prof = await db.executeQuery(
      'SELECT id_profesional FROM profesionales WHERE id_usuario = ?',
      [req.user.id_usuario]
    );

    if (prof.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Perfil de profesional no encontrado.',
      });
    }

    const result = await db.executeQuery(
      `
      INSERT INTO servicios_profesionales 
      (id_profesional, titulo, descripcion, id_categoria, precio_por_hora, tiempo_estimado, ubicacion)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
      [
        prof[0].id_profesional,
        titulo,
        descripcion,
        id_categoria,
        precio_por_hora,
        tiempo_estimado,
        ubicacion,
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Servicio agregado al catálogo exitosamente.',
      data: { id_servicio_profesional: result.insertId },
    });
  } catch (error) {
    console.error('Error en crearServicioProfesional:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear servicio profesional.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Obtener servicios del catálogo del profesional (mis servicios)
exports.getServiciosCatalogoProfesional = async (req, res) => {
  try {
    const id_usuario = req.user.id_usuario;

    const prof = await db.executeQuery(
      'SELECT id_profesional FROM profesionales WHERE id_usuario = ?',
      [id_usuario]
    );

    if (prof.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Perfil de profesional no encontrado.',
      });
    }

    const servicios = await db.executeQuery(
      `
      SELECT 
        sp.*,
        c.nombre as nombre_categoria
      FROM servicios_profesionales sp
      INNER JOIN categorias c ON sp.id_categoria = c.id_categoria
      WHERE sp.id_profesional = ?
      ORDER BY sp.fecha_creacion DESC
    `,
      [prof[0].id_profesional]
    );

    res.json({
      success: true,
      data: servicios,
    });
  } catch (error) {
    console.error('Error en getServiciosCatalogoProfesional:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener servicios del catálogo.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Obtener un servicio específico del catálogo
exports.getServicioCatalogoById = async (req, res) => {
  try {
    const { id_servicio } = req.params;

    const servicio = await db.executeQuery(
      `
      SELECT 
        sp.*,
        c.nombre as nombre_categoria,
        p.id_profesional,
        u.nombre as nombre_profesional
      FROM servicios_profesionales sp
      INNER JOIN profesionales p ON sp.id_profesional = p.id_profesional
      INNER JOIN usuarios u ON p.id_usuario = u.id_usuario
      INNER JOIN categorias c ON sp.id_categoria = c.id_categoria
      WHERE sp.id_servicio_profesional = ? AND p.id_usuario = ?
    `,
      [id_servicio, req.user.id_usuario]
    );

    if (servicio.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Servicio no encontrado.',
      });
    }

    res.json({
      success: true,
      data: servicio[0],
    });
  } catch (error) {
    console.error('Error en getServicioCatalogoById:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener servicio.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Obtener servicios del catálogo para clientes (HOME)
exports.getServiciosCatalogo = async (req, res) => {
  try {
    console.log(
      '🎯 getServiciosCatalogo EJECUTADO - Usuario:',
      req.user ? req.user.tipo_usuario : 'No autenticado'
    );

    const servicios = await db.executeQuery(
      `
      SELECT 
        sp.*,
        p.id_profesional,
        u.nombre AS nombre_profesional,
        u.foto_perfil AS foto_perfil_profesional,
        c.nombre AS nombre_categoria,
        COALESCE(p.calificacion_promedio, 0) AS calificacion_promedio,
        (
          SELECT COUNT(*) 
          FROM resenas r 
          WHERE r.id_profesional = p.id_profesional
        ) AS total_resenas,
        COALESCE(
          (
            SELECT AVG(r.calificacion)
            FROM resenas r
            INNER JOIN servicios s2 ON r.id_servicio = s2.id_servicio
            WHERE s2.id_profesional = p.id_profesional
              AND s2.titulo = sp.titulo
          ),
          0
        ) AS calificacion_servicio_promedio,
        (
          SELECT COUNT(*)
          FROM resenas r
          INNER JOIN servicios s2 ON r.id_servicio = s2.id_servicio
          WHERE s2.id_profesional = p.id_profesional
            AND s2.titulo = sp.titulo
        ) AS total_resenas_servicio
      FROM servicios_profesionales sp
      INNER JOIN profesionales p ON sp.id_profesional = p.id_profesional
      INNER JOIN usuarios u ON p.id_usuario = u.id_usuario
      INNER JOIN categorias c ON sp.id_categoria = c.id_categoria
      WHERE sp.estado = 'activo' AND p.disponible = TRUE AND u.activo = TRUE
      ORDER BY sp.fecha_creacion DESC
    `
    );

    console.log(`📊 Servicios encontrados en BD: ${servicios.length}`);

    res.json({
      success: true,
      data: servicios,
    });
  } catch (error) {
    console.error('💥 Error en getServiciosCatalogo:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener servicios del catálogo.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Obtener servicios del catálogo por categoría
exports.getServiciosCatalogoPorCategoria = async (req, res) => {
  try {
    const { id_categoria } = req.params;

    const servicios = await db.executeQuery(
      `
      SELECT 
        sp.*,
        p.id_profesional,
        u.nombre AS nombre_profesional,
        u.foto_perfil AS foto_perfil_profesional,
        c.nombre AS nombre_categoria,
        COALESCE(p.calificacion_promedio, 0) AS calificacion_promedio,
        (
          SELECT COUNT(*) 
          FROM resenas r 
          WHERE r.id_profesional = p.id_profesional
        ) AS total_resenas,
        COALESCE(
          (
            SELECT AVG(r.calificacion)
            FROM resenas r
            INNER JOIN servicios s2 ON r.id_servicio = s2.id_servicio
            WHERE s2.id_profesional = p.id_profesional
              AND s2.titulo = sp.titulo
          ),
          0
        ) AS calificacion_servicio_promedio,
        (
          SELECT COUNT(*)
          FROM resenas r
          INNER JOIN servicios s2 ON r.id_servicio = s2.id_servicio
          WHERE s2.id_profesional = p.id_profesional
            AND s2.titulo = sp.titulo
        ) AS total_resenas_servicio
      FROM servicios_profesionales sp
      INNER JOIN profesionales p ON sp.id_profesional = p.id_profesional
      INNER JOIN usuarios u ON p.id_usuario = u.id_usuario
      INNER JOIN categorias c ON sp.id_categoria = c.id_categoria
      WHERE sp.id_categoria = ? 
        AND sp.estado = 'activo' 
        AND p.disponible = TRUE 
        AND u.activo = TRUE
      ORDER BY sp.fecha_creacion DESC
    `,
      [id_categoria]
    );

    res.json({
      success: true,
      data: servicios,
    });
  } catch (error) {
    console.error('Error en getServiciosCatalogoPorCategoria:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener servicios del catálogo por categoría.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Obtener servicios del catálogo de un profesional específico
exports.getServiciosCatalogoProfesionalById = async (req, res) => {
  try {
    const { id_profesional } = req.params;

    const servicios = await db.executeQuery(
      `
      SELECT 
        sp.*,
        p.id_profesional,
        u.nombre AS nombre_profesional,
        u.foto_perfil AS foto_perfil_profesional,
        c.nombre AS nombre_categoria,
        COALESCE(p.calificacion_promedio, 0) AS calificacion_promedio,
        (
          SELECT COUNT(*) 
          FROM resenas r 
          WHERE r.id_profesional = p.id_profesional
        ) AS total_resenas,
        COALESCE(
          (
            SELECT AVG(r.calificacion)
            FROM resenas r
            INNER JOIN servicios s2 ON r.id_servicio = s2.id_servicio
            WHERE s2.id_profesional = p.id_profesional
              AND s2.titulo = sp.titulo
          ),
          0
        ) AS calificacion_servicio_promedio,
        (
          SELECT COUNT(*)
          FROM resenas r
          INNER JOIN servicios s2 ON r.id_servicio = s2.id_servicio
          WHERE s2.id_profesional = p.id_profesional
            AND s2.titulo = sp.titulo
        ) AS total_resenas_servicio
      FROM servicios_profesionales sp
      INNER JOIN profesionales p ON sp.id_profesional = p.id_profesional
      INNER JOIN usuarios u ON p.id_usuario = u.id_usuario
      INNER JOIN categorias c ON sp.id_categoria = c.id_categoria
      WHERE sp.id_profesional = ? 
        AND sp.estado = 'activo' 
        AND p.disponible = TRUE 
        AND u.activo = TRUE
      ORDER BY sp.fecha_creacion DESC
    `,
      [id_profesional]
    );

    res.json({
      success: true,
      data: servicios,
    });
  } catch (error) {
    console.error('Error en getServiciosCatalogoProfesionalById:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener servicios del catálogo del profesional.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Actualizar servicio del catálogo
exports.actualizarServicioProfesional = async (req, res) => {
  try {
    const { id_servicio } = req.params;
    const {
      titulo,
      descripcion,
      id_categoria,
      precio_por_hora,
      tiempo_estimado,
      ubicacion,
      estado,
    } = req.body;

    const servicio = await db.executeQuery(
      `
      SELECT sp.* FROM servicios_profesionales sp
      INNER JOIN profesionales p ON sp.id_profesional = p.id_profesional
      WHERE sp.id_servicio_profesional = ? AND p.id_usuario = ?
    `,
      [id_servicio, req.user.id_usuario]
    );

    if (servicio.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permisos para actualizar este servicio.',
      });
    }

    await db.executeQuery(
      `
      UPDATE servicios_profesionales 
      SET titulo = ?, descripcion = ?, id_categoria = ?, precio_por_hora = ?, 
          tiempo_estimado = ?, ubicacion = ?, estado = ?
      WHERE id_servicio_profesional = ?
    `,
      [
        titulo,
        descripcion,
        id_categoria,
        precio_por_hora,
        tiempo_estimado,
        ubicacion,
        estado,
        id_servicio,
      ]
    );

    res.json({
      success: true,
      message: 'Servicio actualizado exitosamente.',
    });
  } catch (error) {
    console.error('Error en actualizarServicioProfesional:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar servicio.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Eliminar servicio del catálogo
exports.eliminarServicioProfesional = async (req, res) => {
  try {
    const { id_servicio } = req.params;

    const servicio = await db.executeQuery(
      `
      SELECT sp.* FROM servicios_profesionales sp
      INNER JOIN profesionales p ON sp.id_profesional = p.id_profesional
      WHERE sp.id_servicio_profesional = ? AND p.id_usuario = ?
    `,
      [id_servicio, req.user.id_usuario]
    );

    if (servicio.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permisos para eliminar este servicio.',
      });
    }

    await db.executeQuery(
      'DELETE FROM servicios_profesionales WHERE id_servicio_profesional = ?',
      [id_servicio]
    );

    res.json({
      success: true,
      message: 'Servicio eliminado exitosamente.',
    });
  } catch (error) {
    console.error('Error en eliminarServicioProfesional:', error);
    res.status(500).json({
      success: false,
      message: 'Error al eliminar servicio.',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};
