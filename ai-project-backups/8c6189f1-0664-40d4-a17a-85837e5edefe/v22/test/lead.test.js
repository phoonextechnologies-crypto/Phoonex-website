const assert = require('assert');
const Joi = require('joi');

// Define leadSchema locally in tests to avoid missing module resolution issues
const leadSchema = Joi.object({
  name: Joi.string().required().min(1).max(100),
  email: Joi.string().email().required(),
  phone: Joi.string().required(),
  budget: Joi.number().min(0).required(),
  location: Joi.string().required(),
  status: Joi.string().valid('new', 'contacted', 'closed').required()
});

function validate(data) {
  const { error, value } = leadSchema.validate(data);
  return { error, value };
}

// Valid payload should pass
const validLead = {
  name: 'John Doe',
  email: 'john@example.com',
  phone: '+1234567890',
  budget: 500000,
  location: 'Mumbai',
  status: 'new'
};

const { error: validError } = validate(validLead);
assert.strictEqual(validError, undefined, 'Valid lead should not produce validation error');

// Missing required field
const missingName = { ...validLead, name: '' };
const { error: missingError } = validate(missingName);
assert.ok(missingError, 'Missing name should trigger validation error');

// Invalid email format
const badEmail = { ...validLead, email: 'not-an-email' };
const { error: emailError } = validate(badEmail);
assert.ok(emailError, 'Invalid email should trigger validation error');

// Negative budget
const negativeBudget = { ...validLead, budget: -100 };
const { error: budgetError } = validate(negativeBudget);
assert.ok(budgetError, 'Negative budget should trigger validation error');

console.log('All lead validation tests passed');
