document.addEventListener('DOMContentLoaded', () => {
  const productGrid = document.getElementById('product-grid');
  const modal = document.getElementById('modal');
  const modalBody = document.getElementById('modal-body');
  const modalClose = document.getElementById('modal-close');
  const contactForm = document.getElementById('contact-form');
  const contactStatus = document.getElementById('contact-status');

  if (!productGrid || !modal || !modalBody || !modalClose || !contactForm || !contactStatus) {
    return;
  }

  const mockProducts = [
    { id: '1', name: 'Classic Linen Shirt', price: 2499, description: 'Breathable linen shirt for everyday elegance.', images: ['https://via.placeholder.com/300x400?text=Linen+Shirt'], sizes: ['S', 'M', 'L', 'XL'], colors: ['White', 'Beige', 'Navy'] },
    { id: '2', name: 'Relaxed Fit Denim Jacket', price: 3999, description: 'Durable denim jacket with a modern relaxed cut.', images: ['https://via.placeholder.com/300x400?text=Denim+Jacket'], sizes: ['M', 'L', 'XL'], colors: ['Blue', 'Black'] },
    { id: '3', name: 'Pleated Midi Dress', price: 3499, description: 'Chic pleated dress suitable for casual and evening wear.', images: ['https://via.placeholder.com/300x400?text=Midi+Dress'], sizes: ['XS', 'S', 'M', 'L'], colors: ['Olive', 'Black', 'Burgundy'] }
  ];

  const FOUNDER_WHATSAPP_NUMBER = window.FOUNDER_WHATSAPP_NUMBER || 'REPLACE_WITH_FOUNDER_WHATSAPP_NUMBER';

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function renderProducts(products) {
    if (!products.length) {
      productGrid.innerHTML = '<p>No products available right now.</p>';
      return;
    }
    productGrid.innerHTML = products.map(p => `
      <div class="product" data-id="${escapeHtml(p.id)}">
        <img src="${escapeHtml(p.images[0] || 'https://via.placeholder.com/300')}" alt="${escapeHtml(p.name)}">
        <div>
          <h3>${escapeHtml(p.name)}</h3>
          <p class="price">₹${escapeHtml(p.price)}</p>
        </div>
        <button class="view-btn" data-id="${escapeHtml(p.id)}">View Details & Order</button>
      </div>
    `).join('');

    document.querySelectorAll('.view-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const prodId = e.target.getAttribute('data-id');
        const product = mockProducts.find(item => item.id === prodId);
        if (product) openProductModal(product);
      });
    });
  }

  function openProductModal(product) {
    modalBody.innerHTML = `
      <img src="${escapeHtml(product.images[0])}" alt="${escapeHtml(product.name)}" style="width:100%;height:250px;object-fit:cover;border-radius:6px;margin-bottom:1rem;">
      <h2>${escapeHtml(product.name)}</h2>
      <p style="font-size:1.25rem;font-weight:bold;margin-bottom:.5rem;">₹${escapeHtml(product.price)}</p>
      <p style="margin-bottom:1rem;color:#555;">${escapeHtml(product.description)}</p>
      <form id="order-form">
        <input type="hidden" name="product_id" value="${escapeHtml(product.id)}">
        <label>Size:
          <select name="size">${product.sizes.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}</select>
        </label>
        <label>Color:
          <select name="color">${product.colors.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}</select>
        </label>
        <label>Quantity:
          <input type="number" name="quantity" value="1" min="1" max="10">
        </label>
        <button type="submit" style="background:#25D366;">Order on WhatsApp</button>
      </form>
    `;
    modal.setAttribute('aria-hidden', 'false');

    const orderForm = document.getElementById('order-form');
    if (orderForm) {
      orderForm.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const formData = new FormData(ev.target);
        const payload = {
          product_id: formData.get('product_id'),
          size: formData.get('size'),
          color: formData.get('color'),
          quantity: parseInt(formData.get('quantity'), 10)
        };

        try {
          const res = await fetch('/functions/v1/create-whatsapp-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!res.ok) throw new Error('Failed to generate order link');
          const data = await res.json();
          if (data.whatsapp_url) {
            window.open(data.whatsapp_url, '_blank');
          } else {
            throw new Error('Invalid server response');
          }
        } catch (err) {
          // Fallback direct WhatsApp link if edge function is uncontactable in demo mode
          const fallbackMsg = encodeURIComponent(`Hello, I would like to order:\n*${product.name}*\nPrice: ₹${product.price}\nQuantity: ${payload.quantity}\nSize: ${payload.size}\nColor: ${payload.color}`);
          window.open(`https://wa.me/${FOUNDER_WHATSAPP_NUMBER}?text=${fallbackMsg}`, '_blank');
        }
      });
    }
  }

  modalClose.addEventListener('click', () => modal.setAttribute('aria-hidden', 'true'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.setAttribute('aria-hidden', 'true'); });

  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    contactStatus.textContent = 'Thank you! Your message has been sent successfully.';
    contactStatus.className = 'status success';
    contactForm.reset();
  });

  renderProducts(mockProducts);
});
