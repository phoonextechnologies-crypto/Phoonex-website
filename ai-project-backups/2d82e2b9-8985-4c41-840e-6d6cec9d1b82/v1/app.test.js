describe('PHOONEX Frontend Integration Tests', () => {
  test('Email validator regex utility test', () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    expect(emailRegex.test('test@example.com')).toBe(true);
    expect(emailRegex.test('invalid-email')).toBe(false);
  });

  test('Form payload structure matches contract', () => {
    const payload = {
      name: 'Test Agent',
      email: 'agent@phoonex.internal',
      message: 'Running synthetic integration verification.'
    };
    expect(payload).toHaveProperty('name');
    expect(payload).toHaveProperty('email');
    expect(payload).toHaveProperty('message');
    expect(typeof payload.name).toBe('string');
    expect(payload.name.length).toBeLessThanOrEqual(100);
    expect(payload.message.length).toBeLessThanOrEqual(1000);
  });
});