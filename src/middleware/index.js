// src/middleware/index.js
const { auth, isCliente, isProfesional } = require('./auth');
const errorHandler = require('./errorHandler');
const validateObjectId = require('./validateObjectId');

module.exports = {
  auth,
  isCliente, 
  isProfesional,
  errorHandler,
  validateObjectId
};