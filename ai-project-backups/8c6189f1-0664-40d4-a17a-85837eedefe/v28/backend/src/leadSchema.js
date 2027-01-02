// Shared lead validation schemas for V28 staff CRM routes.
const Joi = require('joi');

const leadSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().trim().email().max(254).required(),
  phone: Joi.string().pattern(/^\+?[0-9]{7,15}$/).required(),
  budget: Joi.number().positive().required(),
  location: Joi.string().trim().min(2).max(100).required(),
  status: Joi.string().valid('new', 'contacted', 'qualified', 'lost').default('new'),
  assigned_agent: Joi.string().uuid().allow(null)
}).unknown(false);

const leadUpdateSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100),
  email: Joi.string().trim().email().max(254),
  phone: Joi.string().pattern(/^\+?[0-9]{7,15}$/),
  budget: Joi.number().positive(),
  location: Joi.string().trim().min(2).max(100),
  status: Joi.string().valid('new', 'contacted', 'qualified', 'lost'),
  assigned_agent: Joi.string().uuid().allow(null)
}).min(1).unknown(false);

module.exports = { leadSchema, leadUpdateSchema };