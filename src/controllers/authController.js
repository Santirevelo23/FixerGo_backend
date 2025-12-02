const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { JWT } = require('../config/constants'); // ✅ USAR CONSTANTES

// ================== REGISTRO ==================
exports.register = async (req, res) => {
  try {
    const { nombre, email, password, telefono, tipo_usuario } = req.body;

    // Validar campos requeridos
    if (!nombre || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Nombre, email y contraseña son requeridos.',
      });
    }

    // Verificar si el usuario ya existe
    const existingUser = await db.executeQuery(
      'SELECT * FROM usuarios WHERE email = ?',
      [email]
    );

    if (existingUser.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'El email ya está registrado.',
      });
    }

    // Hashear contraseña
    const hashedPassword = await bcrypt.hash(password, 10);

    // Definir tipo de usuario (por defecto cliente)
    const tipoUsuarioFinal = tipo_usuario || 'cliente';

    // Insertar usuario
    const result = await db.executeQuery(
      'INSERT INTO usuarios (nombre, email, password, telefono, tipo_usuario) VALUES (?, ?, ?, ?, ?)',
      [nombre, email, hashedPassword, telefono, tipoUsuarioFinal]
    );

    // Obtener usuario creado
    const newUser = await db.executeQuery(
      'SELECT id_usuario, nombre, email, telefono, tipo_usuario, fecha_registro FROM usuarios WHERE id_usuario = ?',
      [result.insertId]
    );

    // Generar token
    const token = jwt.sign(
      {
        id_usuario: newUser[0].id_usuario,
        tipo_usuario: newUser[0].tipo_usuario,
      },
      JWT.SECRET,
      { expiresIn: JWT.EXPIRES_IN || '7d' }
    );

    res.status(201).json({
      success: true,
      message: 'Usuario registrado exitosamente.',
      data: {
        token,
        user: newUser[0],
      },
    });
  } catch (error) {
    console.error('Error en register:', error);
    res.status(500).json({
      success: false,
      message: 'Error al registrar usuario.',
      error:
        process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// ================== LOGIN ==================
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validar campos
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email y contraseña son requeridos.',
      });
    }

    // Buscar usuario
    const users = await db.executeQuery(
      'SELECT * FROM usuarios WHERE email = ? AND activo = TRUE',
      [email]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas.',
      });
    }

    const user = users[0];

    // Verificar contraseña
    const isValidPassword = await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Credenciales inválidas.',
      });
    }

    // Generar token
    const token = jwt.sign(
      {
        id_usuario: user.id_usuario,
        tipo_usuario: user.tipo_usuario,
      },
      JWT.SECRET,
      { expiresIn: JWT.EXPIRES_IN || '7d' }
    );

    // Remover password del objeto
    // eslint-disable-next-line no-unused-vars
    const { password: _, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Login exitoso.',
      data: {
        token,
        user: userWithoutPassword,
      },
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({
      success: false,
      message: 'Error al iniciar sesión.',
      error:
        process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// ================== OBTENER PERFIL ==================
exports.getProfile = async (req, res) => {
  try {
    const users = await db.executeQuery(
      'SELECT id_usuario, nombre, email, telefono, foto_perfil, tipo_usuario, fecha_registro FROM usuarios WHERE id_usuario = ?',
      [req.user.id_usuario]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado.',
      });
    }

    res.json({
      success: true,
      data: users[0],
    });
  } catch (error) {
    console.error('Error en getProfile:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener perfil.',
      error:
        process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// ================== ACTUALIZAR PERFIL ==================
exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user.id_usuario;
    const { nombre, email, telefono } = req.body;

    // Validar
    if (!nombre || !email) {
      return res.status(400).json({
        success: false,
        message: 'Nombre y email son requeridos.',
      });
    }

    // Verificar si el email ya está en uso por otro usuario
    const existing = await db.executeQuery(
      'SELECT id_usuario FROM usuarios WHERE email = ? AND id_usuario <> ?',
      [email, userId]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'El correo ya está en uso por otro usuario.',
      });
    }

    // Actualizar datos
    await db.executeQuery(
      'UPDATE usuarios SET nombre = ?, email = ?, telefono = ? WHERE id_usuario = ?',
      [nombre, email, telefono || null, userId]
    );

    // Traer datos actualizados
    const users = await db.executeQuery(
      'SELECT id_usuario, nombre, email, telefono, foto_perfil, tipo_usuario, fecha_registro FROM usuarios WHERE id_usuario = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado.',
      });
    }

    res.json({
      success: true,
      message: 'Perfil actualizado correctamente.',
      data: users[0],
    });
  } catch (error) {
    console.error('Error en updateProfile:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar perfil.',
      error:
        process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};
