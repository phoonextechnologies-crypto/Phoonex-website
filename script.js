
(() => {
  // MOBILE NAVIGATION
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.nav-links');

  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute(
        'aria-label',
        open ? 'Close navigation' : 'Open navigation'
      );
    });

    nav.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // FOOTER YEAR
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  // SUPABASE CLIENT
  let client = null;

  function getClient() {
    if (client) return client;

    if (
      !window.supabase?.createClient ||
      !window.PHOONEX_CONFIG?.supabaseUrl ||
      !window.PHOONEX_CONFIG?.supabasePublishableKey
    ) {
      return null;
    }

    client = window.supabase.createClient(
      window.PHOONEX_CONFIG.supabaseUrl,
      window.PHOONEX_CONFIG.supabasePublishableKey
    );

    return client;
  }

  // HTML SECURITY
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[ch]);

  // SAFE PROJECT URL
  function safeUrl(value) {
    if (!value) return '';

    try {
      const url = new URL(value, window.location.href);

      if (url.protocol === 'http:' || url.protocol === 'https:') {
        return url.href;
      }
    } catch (error) {
      return '';
    }

    return '';
  }

  // LOAD PUBLISHED PROJECTS
  async function loadPublishedProjects() {
    const grid = document.querySelector('.project-grid');
    if (!grid) return;

    const sb = getClient();
    if (!sb) {
      console.warn('PHOONEX Supabase configuration not available.');
      return;
    }

    try {
      const { data, error } = await sb
        .from('projects')
        .select('id, title, description, project_url, image_url')
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Remove previous database-loaded cards only.
      grid.querySelectorAll('[data-supabase-project]')
        .forEach(card => card.remove());

      (data || []).forEach(project => {
        const image = project.image_url
          ? `<img
               src="${esc(project.image_url)}"
               alt="${esc(project.title)}"
               loading="lazy"
               style="width:100%;height:100%;object-fit:cover;"
             >`
          : '<span>Project Image</span>';

        const url = safeUrl(project.project_url);

        const card = document.createElement('article');
        card.className = 'project-card project-live';
        card.setAttribute('data-supabase-project', 'true');

        card.innerHTML = `
          <div class="project-visual">
            ${image}
          </div>

          <div class="project-meta">
            <span>PHOONEX PROJECT</span>
            <h3>${esc(project.title)}</h3>
            <p>${esc(project.description || '')}</p>

            ${url
              ? `<a href="${esc(url)}"
                   target="_blank"
                   rel="noopener noreferrer">
                   View Project
                 </a>`
              : ''}
          </div>
        `;

        grid.appendChild(card);
      });

    } catch (error) {
      console.error('PHOONEX projects load error:', error);
    }
  }
    // LOAD PUBLISHED SERVICES
  async function loadPublishedServices() {
    const grid = document.querySelector('.service-grid');
    if (!grid) return;

    const sb = getClient();
    if (!sb) {
      console.warn('PHOONEX Supabase configuration not available.');
      return;
    }

    try {
      const { data, error } = await sb
        .from('services')
        .select('id, title, description')
        .eq('is_published', true)
        .order('created_at', { ascending: true });

      if (error) throw error;

      grid.querySelectorAll('[data-supabase-service]')
        .forEach(card => card.remove());

      const existingTitles = new Set(
        [...grid.querySelectorAll('h3')]
          .map(item => item.textContent.trim().toLowerCase())
      );

      (data || []).forEach(service => {
        const title = String(service.title || '').trim();

        if (!title || existingTitles.has(title.toLowerCase())) return;

        const card = document.createElement('article');
        card.className = 'service-card';
        card.setAttribute('data-supabase-service', 'true');

        card.innerHTML = `
          <div class="card-top">
            <span class="service-icon">✦</span>
            <span>PHOONEX SERVICE</span>
          </div>
          <h3>${esc(title)}</h3>
          <p>${esc(service.description || '')}</p>
          <a href="#contact">Enquire Now</a>
        `;

        grid.appendChild(card);
        existingTitles.add(title.toLowerCase());
      });

    } catch (error) {
      console.error('PHOONEX services load error:', error);
    }
  }

  // CUSTOMER BUDGET CURRENCY CONVERSION (indicative only; official quote is separate)
  const budgetForm = document.getElementById('contact-form');
  if (budgetForm) {
    const amountInput = budgetForm.querySelector('[name="budget_amount"]');
    const currencyInput = budgetForm.querySelector('[name="budget_currency"]');
    const conversionLabel = document.getElementById('budget-conversion');
    const countryInput = budgetForm.querySelector('[name="country"]');
    const countryCurrency = [
      [/india/i, 'INR'], [/united states|usa|america/i, 'USD'],
      [/united kingdom|uk|britain|england|scotland|wales/i, 'GBP'],
      [/united arab emirates|uae|dubai|abu dhabi/i, 'AED'],
      [/canada/i, 'CAD'], [/australia/i, 'AUD'], [/singapore/i, 'SGD'],
      [/japan/i, 'JPY'], [/germany|france|italy|spain|netherlands|ireland|euro/i, 'EUR']
    ];
    function suggestCountryCurrency() {
      const country = countryInput?.value || '';
      const match = countryCurrency.find(([pattern]) => pattern.test(country));
      if (match) {
        currencyInput.value = match[1];
        updateBudgetConversion();
      }
    }
    countryInput?.addEventListener('change', suggestCountryCurrency);
    countryInput?.addEventListener('blur', suggestCountryCurrency);
    let budgetRateRequest = 0;
    async function updateBudgetConversion() {
      const amount = Number(amountInput?.value || 0);
      const code = currencyInput?.value || 'INR';
      window.PHOONEX_BUDGET_CONVERSION = null;
      if (!amount || amount <= 0 || !Number.isFinite(amount)) {
        conversionLabel.textContent = 'Enter an optional budget to see an approximate INR equivalent.';
        return;
      }
      if (code === 'INR') {
        window.PHOONEX_BUDGET_CONVERSION = {inrAmount: amount, rate: 1, asOf: new Date().toISOString()};
        conversionLabel.textContent = 'Approximate INR equivalent: ₹' + new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(amount);
        return;
      }
      const requestId = ++budgetRateRequest;
      conversionLabel.textContent = 'Getting the latest indicative exchange rate…';
      try {
        const response = await fetch('https://open.er-api.com/v6/latest/' + encodeURIComponent(code), {cache:'no-store'});
        if (!response.ok) throw new Error('Rate unavailable');
        const data = await response.json();
        const rate = Number(data?.rates?.INR);
        if (!Number.isFinite(rate) || rate <= 0) throw new Error('Rate unavailable');
        if (requestId !== budgetRateRequest) return;
        const inrAmount = amount * rate;
        window.PHOONEX_BUDGET_CONVERSION = {inrAmount, rate, asOf: data.time_last_update_utc ? new Date(data.time_last_update_utc).toISOString() : new Date().toISOString()};
        conversionLabel.textContent = 'Approx. INR equivalent: ₹' + new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(inrAmount) + ' (1 ' + code + ' = ₹' + rate.toFixed(4) + '; indicative rate)';
      } catch (error) {
        if (requestId === budgetRateRequest) conversionLabel.textContent = 'Live conversion is temporarily unavailable. You can still submit your budget in the selected currency.';
      }
    }
    amountInput?.addEventListener('input', updateBudgetConversion);
    currencyInput?.addEventListener('change', updateBudgetConversion);
  }

  // CONTACT FORM
  const form = document.getElementById('contact-form');

  if (form) {
    form.addEventListener('submit', async event => {
      event.preventDefault();

      const status = document.getElementById('contact-status');
      const button = form.querySelector('button[type="submit"]');

      const data = Object.fromEntries(
        new FormData(form).entries()
      );

      const sb = getClient();

      if (!sb) {
        if (status) {
          status.textContent =
            'The enquiry service is not configured yet. Please email phoonex.technologies@gmail.com.';
        }
        return;
      }

      if (button) button.disabled = true;
      if (status) status.textContent = 'Sending your enquiry…';

      try {
        const { data: result, error } = await sb.functions.invoke(
  'phoonex-submit-enquiry',
  {
    body: {
      name: data.name.trim(),
      email: data.email.trim(),
      phone: data.phone.trim() || '',
      country: data.country.trim(),
      subject: data.subject.trim() || 'Website Enquiry',
      message: data.message.trim(),
      budget_amount: data.budget_amount ? Number(data.budget_amount) : null,
      budget_currency: data.budget_currency || 'INR',
      budget_inr_estimate: window.PHOONEX_BUDGET_CONVERSION?.inrAmount ?? null,
      budget_exchange_rate: window.PHOONEX_BUDGET_CONVERSION?.rate ?? null,
      budget_exchange_rate_as_of: window.PHOONEX_BUDGET_CONVERSION?.asOf ?? null
    }
  }
);

if (error) throw error;

if (!result?.success) {
  throw new Error(result?.error || 'Enquiry submission failed.');
}

        form.reset();

        if (status) {
          status.textContent =
            'Thank you! Your enquiry has been submitted successfully.';
        }

      } catch (error) {
        console.error(error);

        if (status) {
          status.textContent =
            'We could not submit your enquiry. Please email phoonex.technologies@gmail.com or contact us on WhatsApp.';
        }

      } finally {
        if (button) button.disabled = false;
      }
    });
  }

  // START PROJECT AND SERVICES LOADING
  loadPublishedProjects();
  loadPublishedServices();

})();
