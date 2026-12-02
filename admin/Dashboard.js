
const view = document.getElementById('view');

(() => {
  const notice = document.getElementById('notice');
  const title = document.getElementById('page-title');
  const navButtons = [...document.querySelectorAll('[data-view]')];

  const allowedViews = ['overview', 'enquiries', 'services', 'projects'];

  let current = localStorage.getItem('phoonex_admin_view') || 'overview';
  if (!allowedViews.includes(current)) current = 'overview';

  let sb = null;
  let editingItemId = null;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[ch]);

  function showError(message) {
    notice.textContent = message;
    notice.classList.add('error');
  }

  function showMessage(message) {
    notice.textContent = message;
    notice.classList.remove('error');
  }

  function updateNavigation() {
    navButtons.forEach(button => {
      button.classList.toggle('active', button.dataset.view === current);
    });

    title.textContent = current[0].toUpperCase() + current.slice(1);
  }

  navButtons.forEach(button => {
    button.addEventListener('click', () => {
      current = button.dataset.view;
      editingItemId = null;
      localStorage.setItem('phoonex_admin_view', current);
      updateNavigation();
      render();
    });
  });

  document.getElementById('logout').addEventListener('click', async () => {
    localStorage.removeItem('phoonex_admin_view');

    if (sb) await sb.auth.signOut();

    location.href = 'Login.html';
  });

  async function init() {
    updateNavigation();

    if (!window.supabase?.createClient) {
      showError('Supabase library load nahi hui. Internet check karein.');
      return;
    }

    if (!window.PHOONEX_CONFIG?.supabaseUrl ||
        !window.PHOONEX_CONFIG?.supabasePublishableKey) {
      showError('Supabase configuration missing hai. config.js check karein.');
      return;
    }

    try {
      sb = window.supabase.createClient(
        window.PHOONEX_CONFIG.supabaseUrl,
        window.PHOONEX_CONFIG.supabasePublishableKey
      );

      const { data: { session }, error } = await sb.auth.getSession();

      if (error) throw error;

      if (!session) {
        location.href = 'Login.html';
        return;
      }

      const { data: profile, error: profileError } = await sb
        .from('profiles')
        .select('role')
        .eq('id', session.user.id)
        .single();

      if (profileError) throw profileError;

      if (profile?.role !== 'admin') {
        await sb.auth.signOut();
        location.href = 'Login.html';
        return;
      }

      await render();

    } catch (error) {
      showError(error.message || 'Dashboard initialize nahi ho paya.');
    }
  }

  async function count(table) {
    const { count, error } = await sb
      .from(table)
      .select('*', { count: 'exact', head: true });

    if (error) throw error;

    return count || 0;
  }

  async function uploadProjectImage(file) {
    if (!file || !file.size) return null;

    if (!file.type.startsWith('image/')) {
      throw new Error('Please sirf image file select karein.');
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Image 5 MB se chhoti honi chahiye.');
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
    const filePath = `${Date.now()}-${safeName}`;

    const { error: uploadError } = await sb.storage
      .from('Project-images')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) throw uploadError;

    const { data } = sb.storage
      .from('Project-images')
      .getPublicUrl(filePath);

    return data.publicUrl;
  }

  async function render() {
    updateNavigation();

    if (!sb) return;

    showMessage('Loading...');

    try {
      if (current === 'overview') {

        const [enquiries, services, projects] = await Promise.all([
          count('enquiries'),
          count('services'),
          count('projects')
        ]);

        view.innerHTML = `
          <div class="cards">
            <div class="stat">
              <span>Total enquiries</span>
              <strong>${enquiries}</strong>
            </div>
            <div class="stat">
              <span>Services</span>
              <strong>${services}</strong>
            </div>
            <div class="stat">
              <span>Projects</span>
              <strong>${projects}</strong>
            </div>
          </div>
          <div class="content-panel">
            <h2>Welcome to PHOONEX</h2>
            <p class="muted-small">
              Use navigation to manage enquiries, services and projects.
            </p>
          </div>
        `;

      } else if (current === 'enquiries') {

        const { data, error } = await sb
          .from('enquiries')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100);

        if (error) throw error;

        view.innerHTML = `
          <div class="content-panel">
            <h2>Customer enquiries</h2>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Customer</th>
                    <th>Message</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${(data || []).map(item => `
                    <tr>
                      <td>${esc(item.created_at ? new Date(item.created_at).toLocaleDateString() : '')}</td>
                      <td>${esc(item.name)}<br>${esc(item.email)}<br>${esc(item.phone)}</td>
                      <td>${esc(item.subject)}<br>${esc(item.message)}</td>
                      <td>${esc(item.status)}</td>
                      <td>
                        <select data-status="${esc(item.id)}">
                          <option ${item.status === 'new' ? 'selected' : ''}>new</option>
                          <option ${item.status === 'contacted' ? 'selected' : ''}>contacted</option>
                          <option ${item.status === 'completed' ? 'selected' : ''}>completed</option>
                        </select>
                        <button class="secondary" data-save-status="${esc(item.id)}">Save</button>
                      </td>
                    </tr>
                  `).join('') || '<tr><td colspan="5">No enquiries yet.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        `;

        view.querySelectorAll('[data-save-status]').forEach(button => {
          button.addEventListener('click', async () => {
            try {
              const id = button.dataset.saveStatus;
              const status = view.querySelector(
                `[data-status="${CSS.escape(id)}"]`
              ).value;

              const { error } = await sb
                .from('enquiries')
                .update({ status })
                .eq('id', id);

              if (error) throw error;

              showMessage('Enquiry status updated.');

            } catch (error) {
              showError(error.message);
            }
          });
        });

      } else {

        const table = current;
        const isServices = current === 'services';

        const { data, error } = await sb
          .from(table)
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100);

        if (error) throw error;

        view.innerHTML = `
          <div class="content-panel">
            <h2>Manage ${current}</h2>

            <form id="item-form" class="form-grid">
              <input name="title" required maxlength="150" placeholder="Title">

              ${!isServices ? `
                <input name="project_url" placeholder="Project URL">

                <label>
                  Project Image (Maximum 5 MB)
                  <input type="file" name="image" accept="image/*">
                </label>
              ` : ''}

              <textarea name="description" rows="2" placeholder="Description"></textarea>

              <label>
                <input type="checkbox" name="is_published">
                Publish publicly
              </label>

              <button class="primary" type="submit">
                Add ${isServices ? 'service' : 'project'}
              </button>

              <button class="secondary" type="button" id="cancel-edit" hidden>
                Cancel Edit
              </button>
            </form>

            <hr style="border-color:#24415e;margin:22px 0">

            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    ${!isServices ? '<th>Image</th>' : ''}
                    <th>Title</th>
                    <th>Description</th>
                    <th>Published</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${(data || []).map(item => `
                    <tr>
                      ${!isServices ? `
                        <td>
                          ${item.image_url ? `
                            <img
                              src="${esc(item.image_url)}"
                              alt="${esc(item.title)}"
                              style="width:75px;height:55px;object-fit:cover;border-radius:6px"
                            >
                          ` : 'No image'}
                        </td>
                      ` : ''}

                      <td>${esc(item.title)}</td>
                      <td>${esc(item.description || item.project_url)}</td>
                      <td>${item.is_published ? 'Yes' : 'No'}</td>
                      <td>
                        <button class="secondary" data-edit="${esc(item.id)}">
                          Edit
                        </button>

                        <button class="danger" data-delete="${esc(item.id)}">
                          Delete
                        </button>
                      </td>
                    </tr>
                  `).join('') ||
                    `<tr><td colspan="${isServices ? '4' : '5'}">No items yet.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        `;

        const form = document.getElementById('item-form');
        const submitButton = form.querySelector('[type="submit"]');
        const cancelButton = document.getElementById('cancel-edit');

        // ADD OR UPDATE
        form.addEventListener('submit', async event => {
          event.preventDefault();

          submitButton.disabled = true;

          try {
            const formData = new FormData(form);

            const row = {
              title: formData.get('title').trim(),
              description: formData.get('description')?.trim() || null,
              is_published: formData.has('is_published')
            };

            if (!isServices) {
              row.project_url = formData.get('project_url')?.trim() || null;

              const imageFile = formData.get('image');

              if (imageFile && imageFile.size > 0) {
                showMessage('Image uploading...');
                row.image_url = await uploadProjectImage(imageFile);
              }
            }

            let result;

            if (editingItemId !== null) {
              result = await sb
                .from(table)
                .update(row)
                .eq('id', editingItemId);
            } else {
              result = await sb
                .from(table)
                .insert(row);
            }

            if (result.error) throw result.error;

            editingItemId = null;

            showMessage(isServices
              ? 'Service saved successfully.'
              : 'Project saved successfully.'
            );

            await render();

          } catch (error) {
            showError(error.message || 'Item save nahi ho paya.');
            submitButton.disabled = false;
          }
        });

        // EDIT
        view.querySelectorAll('[data-edit]').forEach(button => {
          button.addEventListener('click', () => {
            const id = button.dataset.edit;

            const item = data.find(
              entry => String(entry.id) === String(id)
            );

            if (!item) return;

            editingItemId = item.id;

            form.elements.namedItem('title').value = item.title || '';
            form.elements.namedItem('description').value = item.description || '';
            form.elements.namedItem('is_published').checked = !!item.is_published;

            if (!isServices) {
              form.elements.namedItem('project_url').value =
                item.project_url || '';
            }

            submitButton.textContent = isServices
              ? 'Update Service'
              : 'Update Project';

            cancelButton.hidden = false;

            form.scrollIntoView({
              behavior: 'smooth',
              block: 'center'
            });

            showMessage('Editing: ' + item.title);
          });
        });

        // CANCEL EDIT
        cancelButton.addEventListener('click', () => {
          editingItemId = null;
          form.reset();

          submitButton.textContent = isServices
            ? 'Add service'
            : 'Add project';

          cancelButton.hidden = true;
          showMessage('Edit cancelled.');
        });

        // DELETE
        view.querySelectorAll('[data-delete]').forEach(button => {
          button.addEventListener('click', async () => {
            if (!confirm('Delete this item?')) return;

            try {
              const { error } = await sb
                .from(table)
                .delete()
                .eq('id', button.dataset.delete);

              if (error) throw error;

              if (String(editingItemId) === String(button.dataset.delete)) {
                editingItemId = null;
              }

              showMessage('Item deleted.');
              await render();

            } catch (error) {
              showError(error.message);
            }
          });
        });
      }

      if (notice.textContent === 'Loading...') {
        showMessage('');
      }

    } catch (error) {
      showError(error.message || 'Data load nahi ho paya.');

      view.innerHTML = `
        <div class="content-panel">
          <h2>Data load nahi hua</h2>
          <p>Database permissions ya table columns check karein.</p>
        </div>
      `;
    }
  }

  init();

})();
