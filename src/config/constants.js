// src/config/constants.js
require('dotenv').config();

module.exports = {
  SERVER: {
    PORT: process.env.PORT || 3000,
    NODE_ENV: process.env.NODE_ENV || 'development'
  },
  
  DATABASE: {
    HOST: process.env.DB_HOST || 'localhost',
    USER: process.env.DB_USER || 'root',
    PASSWORD: process.env.DB_PASSWORD,
    NAME: process.env.DB_NAME || 'fixergo_db',
    PORT: process.env.DB_PORT || 3306
  },
  
  JWT: {
    SECRET: process.env.JWT_SECRET,
    EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d'
  },
  
  CORS: {
    ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:*'
  }
};