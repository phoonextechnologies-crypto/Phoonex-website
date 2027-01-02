const view = document.getElementById('view');

(() => {
  const notice = document.getElementById('notice');
  const title = document.getElementById('page-title');
  const navButtons = [...document.querySelectorAll('[data-view]')];

  const allowedViews = [
    'overview',
    'enquiries',
    'reviews',
    'customer-draft-reviews',
    'pipeline',
    'onhold',
    'services',
    'projects',
    'ai-drafts',
    'ai-agent'
  ];

  const pipelineStatuses = [
    'approved',
    'building',
    'testing',
    'ready_for_review',
    'delivered',
    'on_hold'
  ];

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

    const titles = {
      overview: 'Overview',
      enquiries: 'Enquiries',
      reviews: 'Project Reviews',
      'customer-draft-reviews': 'Customer Draft Reviews',
      pipeline: 'Project Pipeline',
      onhold: 'On Hold Projects',
      services: 'Services',
      projects: 'Projects',
      'ai-drafts': 'AI Project Drafts',
      'ai-agent': 'PHOONEX AI Workforce'
    };

    title.textContent = titles[current] || 'Dashboard';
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

    location.href = 'login.html';
  });

  async function init() {
    updateNavigation();

    if (!window.supabase?.createClient) {
      showError('Supabase library load nahi hui. Internet check karein.');
      return;
    }

    if (
      !window.PHOONEX_CONFIG?.supabaseUrl ||
      !window.PHOONEX_CONFIG?.supabasePublishableKey
    ) {
      showError('Supabase configuration missing hai. config.js check karein.');
      return;
    }

    try {
      sb = window.supabase.createClient(
        window.PHOONEX_CONFIG.supabaseUrl,
        window.PHOONEX_CONFIG.supabasePublishableKey
      );

      const {
        data: { session },
        error
      } = await sb.auth.getSession();

      if (error) throw error;

      if (!session) {
        location.href = 'login.html';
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
        location.href = 'login.html';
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

  // =====================================
  // PROJECT REVIEWS
  // =====================================

  async function renderReviews() {
    const { data, error } = await sb
      .from('agent_workflows')
      .select('*')
      .eq('status', 'awaiting_admin_approval')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const reviews = data || [];

    view.innerHTML = `
      <div class="content-panel">
        <h2>Pending Project Reviews</h2>

        <p class="muted-small">
          Customer-confirmed AI project requirements admin approval ka wait kar rahi hain.
        </p>

        <p><strong>Pending Reviews: ${reviews.length}</strong></p>

        <button class="secondary" id="refresh-reviews">
          Refresh Reviews
        </button>
        

        <div style="margin-top:20px">
          ${reviews.map(item => {
            const requirements =
              item.requirements &&
              typeof item.requirements === 'object' &&
              !Array.isArray(item.requirements)
                ? item.requirements
                : {};

            const summary =
              item.agent_summary ||
              requirements.confirmed_summary ||
              'Confirmed project summary available nahi hai.';
            const budget =
              requirements.budget ||
              requirements.estimated_budget ||
              'Customer ne specify nahi kiya';

            const timeline =
              requirements.timeline ||
              requirements.deadline ||
              requirements.estimated_timeline ||
              'Customer ne specify nahi ki';

            const projectDetails = Object.entries(requirements)
              .filter(([key, value]) =>
                ![
                  'confirmed_summary',
                  'customer_confirmation',
                  'customer_confirmed_at'
                ].includes(key) &&
                value !== null &&
                value !== undefined &&
                value !== ''
              )
              .map(([key, value]) => ({
                key: key.replaceAll('_', ' '),
                value: typeof value === 'object'
                  ? JSON.stringify(value, null, 2)
                  : String(value)
             }));

            return `
              <div
                class="content-panel"
                data-review-card="${esc(item.id)}"
                style="margin-bottom:20px;border:1px solid #24415e"
              >
                <h3>${esc(item.project_title || 'Untitled Project')}</h3>

                <p><strong>Customer:</strong>
                  ${esc(item.customer_name || 'Not provided')}
                </p>

                <p><strong>Email:</strong>
                  ${esc(item.customer_email || 'Not provided')}
                </p>

                <p><strong>Phone:</strong>
                  ${esc(item.customer_phone || 'Not provided')}
                </p>

                <p><strong>Country / Region:</strong>
                  ${esc(item.requirements?.country || 'Not provided')}
                </p>

                <p><strong>Service:</strong>
                  ${esc(item.service_type || 'Not specified')}
                </p>

                <p><strong>Submitted:</strong>
                  ${esc(item.created_at
                    ? new Date(item.created_at).toLocaleString()
                    : 'Not available')}
                </p>

                <hr style="border-color:#24415e;margin:15px 0">
                <div style="
                  display:grid;
                  grid-template-columns:repeat(auto-fit,minmax(180px,1fr));
                  gap:12px;
                  margin:18px 0;
                ">
                  <div style="
                    padding:14px;
                    background:#0b1b30;
                    border:1px solid #24415e;
                    border-radius:8px;
                  ">
                    <strong>Budget</strong>
                    <p style="margin:8px 0 0">
                      ${esc(budget)}
                    </p>
                  </div>

            <div style="
              padding:14px;
              background:#0b1b30;
              border:1px solid #24415e;
              border-radius:8px;
           ">
             <strong>Timeline</strong>
             <p style="margin:8px 0 0">
               ${esc(timeline)}
             </p>
           </div>
         </div>

         ${projectDetails.length ? `
           <h4>Additional Project Details</h4>

           <div style="
             padding:12px;
             background:#0b1b30;
             border-radius:8px;
             margin:10px 0 18px;
           ">
             ${projectDetails.map(detail => `
               <p style="margin:8px 0;overflow-wrap:anywhere">
                 <strong>${esc(detail.key)}:</strong>
                 ${esc(detail.value)}
               </p>
             `).join('')}
           </div>
         ` : ''}

                <h4>Confirmed Project Requirements</h4>

                <div style="
                  white-space:pre-wrap;
                  overflow-wrap:anywhere;
                  line-height:1.7;
                  padding:12px;
                  background:#0b1b30;
                  border-radius:8px;
                ">${esc(summary)}</div>

                <p style="margin-top:15px">
                  <strong>Customer Confirmation:</strong>
                  ${esc(requirements.customer_confirmation || 'Not available')}
                </p>

                <p>
                  <strong>Confirmation Date:</strong>
                  ${esc(requirements.customer_confirmed_at
                    ? new Date(requirements.customer_confirmed_at).toLocaleString()
                    : 'Not available')}
                </p>

                <hr style="border-color:#24415e;margin:18px 0">

                <label for="admin-note-${esc(item.id)}">
                  Admin Notes
                </label>

                <textarea
                  id="admin-note-${esc(item.id)}"
                  data-admin-note
                  rows="3"
                  maxlength="3000"
                  placeholder="Approval, rejection ya changes ke baare mein notes likhein..."
                  style="width:100%;box-sizing:border-box;margin:8px 0 14px"
                >${esc(item.admin_notes || '')}</textarea>

                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button
                    class="primary"
                    data-review-action="approve"
                    data-review-id="${esc(item.id)}"
                  >Approve</button>

                  <button
                    class="danger"
                    data-review-action="reject"
                    data-review-id="${esc(item.id)}"
                  >Reject</button>

                  <button
                    class="secondary"
                    data-review-action="changes"
                    data-review-id="${esc(item.id)}"
                  >Request Changes</button>
                </div>
              </div>
            `;
          }).join('') || `
            <div class="content-panel">
              <h3>No Pending Reviews</h3>
              <p class="muted-small">
                Abhi koi customer-confirmed project admin approval ka wait nahi kar raha.
              </p>
            </div>
          `}
        </div>
      </div>
    `;

    document.getElementById('refresh-reviews')
      .addEventListener('click', render);

    view.querySelectorAll('[data-review-action]').forEach(button => {
      button.addEventListener('click', async () => {
        const id = button.dataset.reviewId;
        const action = button.dataset.reviewAction;

        const card = button.closest('[data-review-card]');
        const note = card.querySelector('[data-admin-note]').value.trim();

        if ((action === 'reject' || action === 'changes') && !note) {
          showError('Reject ya Request Changes ke liye Admin Notes likhna zaroori hai.');
          return;
        }

        let updateData;

        if (action === 'approve') {
          updateData = {
            status: 'approved',
            admin_approved: true,
            admin_notes: note || null,
            updated_at: new Date().toISOString()
          };
        } else if (action === 'reject') {
          updateData = {
            status: 'cancelled',
            admin_approved: false,
            admin_notes: note,
            updated_at: new Date().toISOString()
          };
        } else if (action === 'changes') {
          updateData = {
            status: 'on_hold',
            admin_approved: false,
            admin_notes: note,
            updated_at: new Date().toISOString()
          };
        } else {
          return;
        }

        const actionNames = {
          approve: 'approve',
          reject: 'reject',
          changes: 'request changes for'
        };

        const confirmationMessages = {
          approve: 'Approve this project? It will move to Project Pipeline.',
          reject: 'Reject this project? It will be marked as cancelled.',
          changes: 'Request changes? This project will be placed on hold.'
        };

        if (!confirm(confirmationMessages[action])) {
          return;
        }

        button.disabled = true;
        showMessage('Updating project review...');

        try {
          const { data, error } = await sb
            .from('agent_workflows')
            .update(updateData)
            .eq('id', id)
            .eq('status', 'awaiting_admin_approval')
            .select('id');

          if (error) throw error;

          
if (!data || data.length === 0) {
  throw new Error(
    'Project update nahi hua. Status ya admin database permissions check karein.'
  );
}

// =====================================
// APPROVAL EMAIL NOTIFICATION
// =====================================

let notificationMessage = '';

if (action === 'approve') {
  try {
    const { data: notificationData, error: notificationError } =
      await sb.functions.invoke(
        'phoonex-approval-notification',
        {
          body: {
            workflow_id: id
          }
        }
      );

    if (notificationError) {
      console.error(
        'Approval email failed:',
        notificationError
      );

      notificationMessage =
        'Project approved, lekin email notification fail ho gayi.';
    } else if (notificationData?.success) {
      notificationMessage =
        'Project approved aur PHOONEX notification email sent successfully.';
    } else {
      notificationMessage =
        'Project approved, lekin email notification confirm nahi hui.';
    }

  } catch (emailError) {
    console.error('Email notification error:', emailError);

    notificationMessage =
      'Project approved, lekin email notification fail ho gayi.';
  }
}

// Refresh dashboard
await render();

// Final status
if (action === 'approve') {
  showMessage(notificationMessage);
} else {
  showMessage('Project review updated successfully.');
}


        } catch (error) {
          button.disabled = false;
          showError(error.message || 'Project review update nahi ho paya.');
        }
      });
    });
  }
  
  // =====================================
  // ON HOLD PROJECTS
  // =====================================

  
async function renderOnHold() {
  const { data, error } = await sb
    .from('agent_workflows')
    .select('*')
    .eq('status', 'on_hold')
    .order('updated_at', { ascending: false });

  if (error) throw error;

  const projects = data || [];

  view.innerHTML = `
    <div class="content-panel">
      <h2>On Hold Projects</h2>

      <p class="muted-small">
        Ye woh projects hain jinmein admin ne changes request kiye hain.
      </p>

      <p><strong>On Hold Projects: ${projects.length}</strong></p>

      <button class="secondary" id="refresh-onhold">
        Refresh Projects
      </button>

      <div style="margin-top:20px">
        ${projects.map(item => `
          <div
            class="content-panel"
            data-onhold-card
            style="margin-bottom:20px;border:1px solid #24415e"
          >
            <h3>${esc(item.project_title || 'Untitled Project')}</h3>

            <p><strong>Customer:</strong>
              ${esc(item.customer_name || 'Not provided')}
            </p>

            <p><strong>Email:</strong>
              ${esc(item.customer_email || 'Not provided')}
            </p>

            <p><strong>Phone:</strong>
              ${esc(item.customer_phone || 'Not provided')}
            </p>

            <p><strong>Service:</strong>
              ${esc(item.service_type || 'Not specified')}
            </p>

            <hr style="border-color:#24415e;margin:15px 0">

            <h4>Admin Change Request / Notes</h4>

            <div style="
              white-space:pre-wrap;
              overflow-wrap:anywhere;
              padding:12px;
              background:#0b1b30;
              border-radius:8px;
              line-height:1.7;
            ">${esc(item.admin_notes || 'No admin notes available.')}</div>

            <p style="margin-top:15px">
              <strong>Last Updated:</strong>
              ${esc(item.updated_at
                ? new Date(item.updated_at).toLocaleString()
                : 'Not available')}
            </p>

            <button
              class="primary"
              data-recover-workflow="${esc(item.id)}"
              style="margin-top:12px"
            >Recover Customer Chat</button>

            <div data-recovery-output style="margin-top:12px"></div>

            <p class="muted-small">
              Customer revised summary ko YES se confirm karega,
              tab project automatically Project Reviews mein wapas aayega.
            </p>
          </div>
        `).join('') || `
          <div class="content-panel">
            <h3>No On Hold Projects</h3>
            <p class="muted-small">
              Abhi koi project changes ke liye hold par nahi hai.
            </p>
          </div>
        `}
      </div>
    </div>
  `;

  document.getElementById('refresh-onhold')
    .addEventListener('click', render);

  view.querySelectorAll('[data-recover-workflow]').forEach(button => {
    button.addEventListener('click', async () => {
      const workflowId = button.dataset.recoverWorkflow;
      const card = button.closest('[data-onhold-card]');
      const output = card.querySelector('[data-recovery-output]');

      if (!confirm('Is On Hold conversation ka recovery link generate karein?')) {
        return;
      }

      button.disabled = true;
      showMessage('Secure recovery link generate ho raha hai...');

      try {
        const { data, error } = await sb.functions.invoke(
          'phoonex-recover-workflow',
          {
            body: {
              workflow_id: workflowId
            }
          }
        );

        if (error) throw error;

        if (!data?.success || !data?.access_token) {
          throw new Error(data?.error || 'Recovery link generate nahi hua.');
        }

        const siteBaseUrl = new URL('../', window.location.href).href;

        const recoveryLink =
          `${siteBaseUrl}#pho_workflow=${encodeURIComponent(workflowId)}` +
          `&pho_token=${encodeURIComponent(data.access_token)}`;

        output.innerHTML = `
          <label>Customer Recovery Link</label>
          <textarea
            data-recovery-link
            readonly
            rows="4"
            style="width:100%;box-sizing:border-box;margin:8px 0"
          ></textarea>
          <button class="secondary" data-copy-recovery>
            Copy Recovery Link
          </button>
        `;

        output.querySelector('[data-recovery-link]').value = recoveryLink;

        output.querySelector('[data-copy-recovery]')
          .addEventListener('click', async () => {
            const textarea = output.querySelector('[data-recovery-link]');
            textarea.select();

            try {
              await navigator.clipboard.writeText(recoveryLink);
              showMessage('Recovery link copied successfully.');
            } catch {
              showMessage('Link selected hai. Copy option use karein.');
            }
          });

        showMessage(
          'Recovery link generated. Ise customer ke saath securely share karein.'
        );

      } catch (error) {
        showError(error.message || 'Recovery failed.');
        button.disabled = false;
      }
    });
  });
}

  


  // =====================================
  // CUSTOMER DRAFT REVIEWS (ADMIN READ-ONLY)
  // =====================================

  async function renderCustomerDraftReviews() {
    const { data: reviews, error: reviewError } = await sb
      .from('ai_project_draft_reviews')
      .select('id, draft_id, workflow_id, review_status, customer_notes, created_at, updated_at')
      .order('updated_at', { ascending: false })
      .limit(100);

    if (reviewError) throw reviewError;

    const rows = reviews || [];
    const workflowIds = [...new Set(rows.map(row => row.workflow_id).filter(Boolean))];
    const draftIds = [...new Set(rows.map(row => row.draft_id).filter(Boolean))];

    let workflows = [];
    let drafts = [];

    if (workflowIds.length) {
      const result = await sb
        .from('agent_workflows')
        .select('id, project_title, customer_name, customer_email, service_type, status, admin_approved, progress_percentage')
        .in('id', workflowIds);
      if (result.error) throw result.error;
      workflows = result.data || [];
    }

    if (draftIds.length) {
      const result = await sb
        .from('ai_project_drafts')
        .select('id, project_title, version, file_count, status, created_at')
        .in('id', draftIds);
      if (result.error) throw result.error;
      drafts = result.data || [];
    }

    const workflowMap = new Map(workflows.map(item => [item.id, item]));
    const draftMap = new Map(drafts.map(item => [item.id, item]));

    view.innerHTML = `
      <div class="content-panel">
        <h2>Customer Draft Reviews</h2>
        <p class="muted-small">Customer ke draft approvals aur change requests. Is section mein records read-only hain; final decision Project Pipeline mein Founder/Admin controls se karein.</p>
        <p><strong>Total customer reviews: ${rows.length}</strong></p>
        <button class="secondary" id="refresh-customer-draft-reviews">Refresh Reviews</button>
        <div style="margin-top:20px">
          ${rows.map(review => {
            const workflow = workflowMap.get(review.workflow_id) || {};
            const draft = draftMap.get(review.draft_id) || {};
            const approved = review.review_status === 'approved';
            return `
              <article class="content-panel" style="margin-bottom:18px;border:1px solid #24415e">
                <h3>${esc(workflow.project_title || draft.project_title || 'Project')}</h3>
                <p><strong>Customer:</strong> ${esc(workflow.customer_name || 'Not available')}</p>
                <p><strong>Email:</strong> ${esc(workflow.customer_email || 'Not available')}</p>
                <p><strong>Service:</strong> ${esc(workflow.service_type || 'Not available')}</p>
                <p><strong>Customer decision:</strong>
                  <span style="color:${approved ? '#86efac' : '#fbbf24'};font-weight:700">
                    ${esc((review.review_status || 'unknown').replaceAll('_', ' ').toUpperCase())}
                  </span>
                </p>
                <p><strong>Draft:</strong> V${esc(draft.version ?? '—')} · ${esc(draft.file_count ?? '—')} files</p>
                <p><strong>Workflow status:</strong> ${esc(workflow.status || 'Not available')}</p>
                <p><strong>Admin approved:</strong> ${workflow.admin_approved ? 'Yes' : 'No'}</p>
                <p><strong>Customer feedback:</strong></p>
                <div style="white-space:pre-wrap;overflow-wrap:anywhere;padding:12px;background:#0b1b30;border-radius:8px">${esc(review.customer_notes || 'No additional feedback.')}</div>
                <p class="muted-small">Submitted: ${esc(review.created_at ? new Date(review.created_at).toLocaleString() : 'Not available')} · Updated: ${esc(review.updated_at ? new Date(review.updated_at).toLocaleString() : 'Not available')}</p>
                <button class="primary" type="button" data-open-review-pipeline="${esc(review.workflow_id)}">Open in Project Pipeline</button>
              </article>
            `;
          }).join('') || '<div class="content-panel"><h3>No Customer Draft Reviews Yet</h3><p class="muted-small">Customer approvals aur change requests yahan appear honge.</p></div>'}
        </div>
      </div>
    `;

    document.getElementById('refresh-customer-draft-reviews')
      .addEventListener('click', render);

    view.querySelectorAll('[data-open-review-pipeline]').forEach(button => {
      button.addEventListener('click', () => {
        current = 'pipeline';
        localStorage.setItem('phoonex_admin_view', current);
        updateNavigation();
        render();
      });
    });
  }

  // =====================================
  // PROJECT BUILDING PIPELINE
  // =====================================

  async function renderPipeline() {
    const { data, error } = await sb
      .from('agent_workflows')
      .select('*')
      .eq('admin_approved', true)
      .in('status', pipelineStatuses)
      .not('requirements', 'cs', '{"pho_internal_test":true}')
      .order('updated_at', { ascending: false });

    if (error) throw error;

    const projects = data || [];
    const workflowIds = projects.map(project => project.id);
    const [reviewResult, draftResult, qaResult, paymentResult, quoteResult] = workflowIds.length ? await Promise.all([
      sb.from('ai_project_draft_reviews').select('workflow_id, draft_id, review_status, updated_at').in('workflow_id', workflowIds).order('updated_at', { ascending: false }),
      sb.from('ai_project_drafts').select('id, workflow_id, version, status, updated_at').in('workflow_id', workflowIds).order('version', { ascending: false }),
      sb.from('phoonex_ai_agent_runs').select('workflow_id, status, evidence, created_at').eq('agent_key', 'qa_reviewer').eq('action', 'independent_isolated_qa').in('workflow_id', workflowIds).order('created_at', { ascending: false }),
      sb.from('phoonex_project_payments').select('id, workflow_id, milestone, amount_paise, payment_method, provider_reference, status, verified_at, created_at').in('workflow_id', workflowIds),
      sb.from('phoonex_project_quotes').select('id, workflow_id, quote_version, quote_number, base_amount_paise, currency, exchange_rate, quoted_amount_minor, status, valid_until, created_at').in('workflow_id', workflowIds).order('quote_version', { ascending: false })
    ]) : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];
    for (const result of [reviewResult, draftResult, qaResult, paymentResult, quoteResult]) { if (result.error) throw result.error; }
    const latestReviewByWorkflow = new Map();
    for (const row of reviewResult.data || []) if (!latestReviewByWorkflow.has(row.workflow_id)) latestReviewByWorkflow.set(row.workflow_id, row);
    const latestDraftByWorkflow = new Map();
    for (const row of draftResult.data || []) if (!latestDraftByWorkflow.has(row.workflow_id)) latestDraftByWorkflow.set(row.workflow_id, row);
    const latestQaByWorkflow = new Map();
    for (const row of qaResult.data || []) if (!latestQaByWorkflow.has(row.workflow_id)) latestQaByWorkflow.set(row.workflow_id, row);
    const paymentRowsByWorkflow = new Map();
    for (const row of paymentResult.data || []) {
      if (!paymentRowsByWorkflow.has(row.workflow_id)) paymentRowsByWorkflow.set(row.workflow_id, []);
      paymentRowsByWorkflow.get(row.workflow_id).push(row);
    }
    const quoteRowsByWorkflow = new Map();
    for (const row of quoteResult.data || []) {
      if (!quoteRowsByWorkflow.has(row.workflow_id)) quoteRowsByWorkflow.set(row.workflow_id, []);
      quoteRowsByWorkflow.get(row.workflow_id).push(row);
    }
    const verifiedMilestonesByWorkflow = new Map();
    for (const row of paymentResult.data || []) {
      if (row.status !== 'verified') continue;
      if (!verifiedMilestonesByWorkflow.has(row.workflow_id)) verifiedMilestonesByWorkflow.set(row.workflow_id, new Set());
      verifiedMilestonesByWorkflow.get(row.workflow_id).add(row.milestone);
    }

    view.innerHTML = `
      <div class="content-panel">
        <h2>Project Building Pipeline</h2>

        <p class="muted-small">
          Approved projects ka development stage, tracking aur progress yahan manage karein.
        </p>

        <p><strong>Active Projects: ${projects.length}</strong></p>

        <button class="secondary" id="refresh-pipeline">
          Refresh Pipeline
        </button>
        <div class="content-panel" style="margin-top:20px;border:1px solid #22c55e">
  <h3>PHOONEX AI Agent Control Center</h3>

  <p class="muted-small">
    Customer enquiries scan karein aur approved project ka development start karein.
  </p>

  <button class="secondary" id="pho-agent-scan">
    Scan Customer Leads
  </button>

  <button class="primary" id="pho-agent-build" style="margin-left:8px">
    Build Next Approved Project
  </button>

  <pre id="pho-agent-output"
    style="white-space:pre-wrap;overflow-wrap:anywhere;margin-top:15px"></pre>
</div>

        <div style="margin-top:20px">
          ${projects.map(item => {
            const customerReview = latestReviewByWorkflow.get(item.id);
            const latestDraft = latestDraftByWorkflow.get(item.id);
            const latestQa = latestQaByWorkflow.get(item.id);
            const verifiedPaymentCount = verifiedMilestonesByWorkflow.get(item.id)?.size || 0;
            const projectPayments = paymentRowsByWorkflow.get(item.id) || [];
            const projectQuotes = quoteRowsByWorkflow.get(item.id) || [];
            const reviewMatchesLatestDraft = Boolean(latestDraft?.id && customerReview?.draft_id === latestDraft.id);
            const qaMatchesLatestDraft = Boolean(latestDraft?.id && latestQa?.evidence?.final_draft_id === latestDraft.id);
            const customerApproved = customerReview?.review_status === 'approved' && reviewMatchesLatestDraft;
            const qaPassed = latestQa?.status === 'passed' && qaMatchesLatestDraft;
            const customerReviewLabel = !customerReview
              ? 'Not submitted'
              : customerReview.review_status === 'approved' && !reviewMatchesLatestDraft
                ? 'APPROVED · STALE DRAFT — new draft needs customer approval'
                : customerReview.review_status.replaceAll('_', ' ').toUpperCase();
            const qaLabel = !latestQa
              ? 'Not run'
              : latestQa.status === 'passed' && !qaMatchesLatestDraft
                ? 'STALE — latest draft needs a fresh QA run'
                : latestQa.status.toUpperCase();
            const finalDeliveryReady = customerApproved && qaPassed && verifiedPaymentCount >= 2;
            const progress = Math.max(              0,
              Math.min(100, Number(item.progress_percentage) || 0)
            );

            const startedDate = item.development_started_at
              ? String(item.development_started_at).slice(0, 10)
              : '';

            const completionDate = item.estimated_completion_date
              ? String(item.estimated_completion_date).slice(0, 10)
              : '';

            return `
              <div
                class="content-panel"
                data-project-card
                data-quote-customer="${esc(item.customer_name || 'Customer')}"
                data-quote-email="${esc(item.customer_email || '')}"
                data-quote-country="${esc(item.requirements?.country || '')}"
                data-quote-service="${esc(item.service_type || '')}"
                style="margin-bottom:22px;border:1px solid #24415e"
              >
                <h3>${esc(item.project_title || 'Untitled Project')}</h3>

                <p><strong>Customer:</strong>
                  ${esc(item.customer_name || 'Not provided')}
                </p>

                <p><strong>Email:</strong>
                  ${esc(item.customer_email || 'Not provided')}
                </p>

                <p><strong>Phone:</strong>
                  ${esc(item.customer_phone || 'Not provided')}
                </p>

                <p><strong>Service:</strong>
                  ${esc(item.service_type || 'Not specified')}
                </p>

                <p><strong>Current Status:</strong>
                  ${esc(item.status || 'Not available')}
                </p>
                <div style="margin:14px 0;padding:14px;border:1px solid #31506d;border-radius:10px;background:#0b1d33">
                  <h4 style="margin:0 0 10px">Founder Final Review</h4>
                  <p><strong>Customer draft decision:</strong> ${esc(customerReviewLabel)}</p>
                  <p><strong>Latest saved draft:</strong> ${latestDraft ? 'V' + Number(latestDraft.version) + ' · ' + esc(latestDraft.status) : 'Not available'}</p>
                  <p><strong>Latest isolated E2B QA:</strong> ${esc(qaLabel)}</p>
                  <p><strong>Verified payment milestones:</strong> ${verifiedPaymentCount} / 2</p>
                  <div style="margin-top:10px;padding-top:10px;border-top:1px solid #31506d">
                    <h5 style="margin:0 0 8px">Payment Records (Manual UPI)</h5>
                    ${projectPayments.length ? projectPayments.map(payment => `
                      <div style="padding:8px;margin:7px 0;background:#10243a;border-radius:7px">
                        <p style="margin:2px 0"><strong>${payment.milestone === 'advance_50' ? '50% Advance' : payment.milestone === 'final_50' ? '50% Final' : esc(payment.milestone)}</strong> · ₹${(Number(payment.amount_paise || 0) / 100).toFixed(2)}</p>
                        <p style="margin:2px 0">Reference: ${esc(payment.provider_reference || 'Not provided')} · Status: <strong>${esc(String(payment.status || '').replaceAll('_', ' ').toUpperCase())}</strong></p>
                        ${payment.status !== 'verified' ? `<button type="button" class="secondary" data-payment-verify="${esc(payment.id)}" style="margin-top:6px">Verify Received Payment</button>` : `<span class="muted-small">Verified${payment.verified_at ? ' · ' + esc(new Date(payment.verified_at).toLocaleString()) : ''}</span>`}
                      </div>
                    `).join('') : '<p class="muted-small">No payment records yet.</p>'}
                    <hr style="border-color:#31506d;margin:16px 0">
                    <h5>Multi-Currency Quotations</h5>
                    <p class="muted-small">Enter the quotation amount in the selected currency. The system saves the INR base equivalent using amount × rate (INR per 1 unit of selected currency). This does not send the quote or accept payment.</p>
                    ${projectQuotes.length ? projectQuotes.map(quote => `
                      <div style="padding:9px;margin:7px 0;background:#10243a;border-radius:7px">
                        <p style="margin:2px 0"><strong>${esc(quote.quote_number)}</strong> · V${esc(quote.quote_version)} · ${esc(quote.currency)} ${(Number(quote.quoted_amount_minor || 0) / 100).toFixed(2)}</p>
                        <p style="margin:2px 0">Base: INR ${(Number(quote.base_amount_paise || 0) / 100).toFixed(2)} · Rate: 1 ${esc(quote.currency)} = ₹${Number(quote.exchange_rate || 0).toFixed(4)} · Status: ${esc(String(quote.status || '').toUpperCase())}</p>
                        <p class="muted-small" style="margin:2px 0">Valid until: ${esc(quote.valid_until || 'Not set')}</p>
                        ${['draft','sent'].includes(quote.status) ? `<button type="button" class="secondary" data-quote-link="${esc(quote.id)}" style="margin-top:6px">Create / Regenerate Customer Review Link</button>` : quote.status === 'superseded' ? '<span class="muted-small">Superseded — previous customer link revoked.</span>' : '<span class="muted-small">Customer response recorded or quotation closed.</span>'}
                      </div>
                    `).join('') : '<p class="muted-small">No quotations created yet.</p>'}
                    <h5>Smart Project Pricing</h5>
                    <p class="muted-small">Indicative PHOONEX catalogue; final scope and price depend on the customer's requirements. Review before saving.</p>
                    <label>Project category</label>
                    <select data-pricing-type style="width:100%;margin:5px 0 9px">
                      <option value="landing">Landing / Starter Website</option>
                      <option value="business">Business Website</option>
                      <option value="ecommerce">E-commerce Website</option>
                      <option value="chatbot">AI Chatbot</option>
                      <option value="automation">AI Automation</option>
                      <option value="software">Custom Software / Web App</option>
                      <option value="dashboard">Dashboard / Data Analytics</option>
                    </select>
                    <label>Number of pages / screens</label>
                    <input type="number" data-pricing-pages min="1" max="200" value="5" inputmode="numeric" style="width:100%;box-sizing:border-box;margin:5px 0 9px">
                    <label>Additional custom features</label>
                    <input type="number" data-pricing-features min="0" max="100" value="0" inputmode="numeric" style="width:100%;box-sizing:border-box;margin:5px 0 9px">
                    <label>External integrations (payment, CRM, APIs, etc.)</label>
                    <input type="number" data-pricing-integrations min="0" max="50" value="0" inputmode="numeric" style="width:100%;box-sizing:border-box;margin:5px 0 9px">
                    <label>Complexity</label>
                    <select data-pricing-complexity style="width:100%;margin:5px 0 9px">
                      <option value="simple">Basic</option>
                      <option value="medium" selected>Medium</option>
                      <option value="complex">Advanced</option>
                    </select>
                    <label>Delivery priority</label>
                    <select data-pricing-urgency style="width:100%;margin:5px 0 9px">
                      <option value="standard" selected>Standard timeline</option>
                      <option value="priority">Urgent / priority delivery</option>
                    </select>
                    <label>Discount (%) — standard limit 10%</label>
                    <input type="number" data-pricing-discount min="0" max="30" step="0.5" value="0" inputmode="decimal" style="width:100%;box-sizing:border-box;margin:5px 0 9px">
                    <label style="display:flex;gap:8px;align-items:center;margin:7px 0">
                      <input type="checkbox" data-pricing-special-approval>
                      Special founder approval for discount above 10%
                    </label>
                    <label>Special approval reason (required above 10%)</label>
                    <input type="text" data-pricing-discount-reason maxlength="300" placeholder="Reason for exceptional discount" style="width:100%;box-sizing:border-box;margin:5px 0 9px">
                    <div data-pricing-summary class="muted-small" style="padding:10px;background:#10243a;border-radius:8px;margin:8px 0 12px">Pricing estimate will appear here.</div>
                    <label data-quote-amount-label>Calculated quotation amount (selected currency)</label>
                    <input type="number" data-quote-amount min="0.01" step="0.01" inputmode="decimal" readonly placeholder="Waiting for exchange rate..." style="width:100%;box-sizing:border-box;margin:5px 0 5px">
                    <p class="muted-small" data-quote-inr-preview style="margin:0 0 9px">Project pricing and INR equivalent will be calculated from the scope above.</p>
                    <label>Quote currency</label>
                    <select data-quote-currency style="width:100%;margin:5px 0 9px">
                      <option value="INR">INR — Indian Rupee</option>
                      <option value="USD">USD — US Dollar</option>
                      <option value="GBP">GBP — Pound Sterling</option>
                      <option value="EUR">EUR — Euro</option>
                      <option value="AED">AED — UAE Dirham</option>
                      <option value="CAD">CAD — Canadian Dollar</option>
                    </select>
                    <label>Exchange rate (INR for 1 unit of selected currency)</label>
                    <input type="number" data-quote-rate min="0.0000000001" step="0.0000000001" value="" inputmode="decimal" placeholder="Loading live exchange rate..." style="width:100%;box-sizing:border-box;margin:5px 0 5px">
                    <button type="button" class="secondary" data-quote-refresh-rate style="margin:4px 0 8px">Refresh Live Exchange Rate</button>
                    <p class="muted-small" data-quote-rate-status style="margin:0 0 9px">Rate will be fetched for the selected currency.</p>
                    <label>Exchange rate source / snapshot</label>
                    <input type="text" data-quote-source maxlength="120" value="" placeholder="Filled from exchange-rate provider" style="width:100%;box-sizing:border-box;margin:5px 0 9px">
                    <label>Quote valid until (optional)</label>
                    <input type="date" data-quote-validity style="width:100%;box-sizing:border-box;margin:5px 0 9px">
                    <label>Quote notes (optional)</label>
                    <textarea data-quote-notes rows="2" maxlength="2000" placeholder="Scope, taxes, delivery assumptions..." style="width:100%;box-sizing:border-box;margin:5px 0 9px"></textarea>
                    <button type="button" class="primary" data-quote-create="${esc(item.id)}">Create Draft Quotation</button>
                    <p class="muted-small">Example: select USD and enter 106.84. At 1 USD = ₹93.60, PHOONEX calculates an INR base of about ₹9,999.02. Always review the fetched rate and quote before creating it.</p>
                    <hr style="border-color:#31506d;margin:16px 0">
                    <label>Milestone</label>
                    <select data-payment-milestone style="width:100%;margin:5px 0 9px">
                      <option value="advance_50">50% Advance</option>
                      <option value="final_50">50% Final Payment</option>
                    </select>
                    <label>Received amount (₹)</label>
                    <input type="number" data-payment-amount min="0.01" step="0.01" inputmode="decimal" placeholder="Enter amount received" style="width:100%;box-sizing:border-box;margin:5px 0 9px">
                    <label>UPI UTR / transaction reference</label>
                    <input type="text" data-payment-reference maxlength="120" placeholder="Enter bank/UPI transaction reference" style="width:100%;box-sizing:border-box;margin:5px 0 9px">
                    <button type="button" class="secondary" data-payment-save="${esc(item.id)}">Save Payment as Awaiting Verification</button>
                    <p class="muted-small" style="margin-top:6px">Saving a record does not verify payment. Verify only after confirming the credit in the receiving bank account.</p>
                  </div>
                  <p style="color:${finalDeliveryReady ? '#86efac' : '#fbbf24'};font-weight:700">${finalDeliveryReady ? 'Founder can review final delivery.' : 'Delivery locked: customer approval, passed latest QA, and both verified payment milestones are required.'}</p>
                </div>
                 <div style="margin:15px 0">
                  <button
                    class="secondary"
                    data-generate-tracking="${esc(item.id)}"
                   >Generate Tracking Link</button>

                   <div data-tracking-output style="margin-top:12px"></div>

                    <hr style="border-color:#24415e;margin:16px 0">

                    <h4>PHOONEX AI Developer</h4>

                  <button
                    class="primary"
                    data-ai-develop="${esc(item.id)}"
                   >Generate Development Draft</button>

                  <div
                    data-ai-developer-output
                    style="margin-top:12px;overflow-wrap:anywhere"
               ></div>
                                 <button
                    class="secondary"
                    data-ai-repair="${esc(item.id)}"
                    style="margin-top:10px"
                  >Repair Latest Saved Draft</button>

                  <div
                    data-ai-repair-output
                    style="margin-top:12px;overflow-wrap:anywhere;white-space:pre-wrap"
                  ></div>
                  <button
                    class="secondary"
                    data-ai-test-draft="${esc(item.id)}"
                    style="margin-top:10px"
                   >
                    Test Latest Saved Draft (E2B)
                  </button>

                 <div
                  data-ai-test-output
                  style="margin-top:12px;overflow-wrap:anywhere;white-space:pre-wrap"
                ></div>
              </div>

                <hr style="border-color:#24415e;margin:16px 0">

                <h4>Project Stage</h4>

                <select
                  data-pipeline-status
                  style="width:100%;margin:8px 0"
                >
                  ${pipelineStatuses.map(status => `
                    <option
                      value="${status}"
                      ${item.status === status ? 'selected' : ''}
                    >${status.replaceAll('_', ' ').toUpperCase()}</option>
                  `).join('')}
                </select>

                <button
                  class="primary"
                  data-stage-save="${esc(item.id)}"
                >Save Project Stage</button>

                <hr style="border-color:#24415e;margin:18px 0">

                <h4>Development Tracking</h4>

                <label>Development Started Date</label>
                <input
                  type="date"
                  data-started-date
                  value="${esc(startedDate)}"
                  style="width:100%;box-sizing:border-box;margin:7px 0 12px"
                >

                <label>Estimated Completion Date</label>
                <input
                  type="date"
                  data-completion-date
                  value="${esc(completionDate)}"
                  style="width:100%;box-sizing:border-box;margin:7px 0 12px"
                >

                <label>Development Notes</label>
                <textarea
                  data-development-notes
                  rows="3"
                  maxlength="3000"
                  placeholder="Development progress ke notes..."
                  style="width:100%;box-sizing:border-box;margin:7px 0 12px"
                >${esc(item.development_notes || '')}</textarea>

                <label>Testing Notes</label>
                <textarea
                  data-testing-notes
                  rows="3"
                  maxlength="3000"
                  placeholder="Testing ke notes..."
                  style="width:100%;box-sizing:border-box;margin:7px 0 12px"
                >${esc(item.testing_notes || '')}</textarea>

                <button
                  class="secondary"
                  data-tracking-save="${esc(item.id)}"
                >Save Development Tracking</button>

                <hr style="border-color:#24415e;margin:18px 0">

                <h4>Project Progress</h4>

                <div style="
                  width:100%;
                  height:12px;
                  background:#172b43;
                  border-radius:20px;
                  overflow:hidden;
                  margin:12px 0;
                ">
                  <div
                    data-progress-bar
                    style="
                      width:${progress}%;
                      height:100%;
                      background:#22c55e;
                      border-radius:20px;
                      transition:width .3s ease;
                    "
                  ></div>
                </div>

                <p>
                  <strong>Progress:</strong>
                  <span data-progress-label>${progress}%</span>
                </p>

                <label>Update Progress (0–100)</label>

                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  data-progress-input
                  value="${progress}"
                  style="width:100%;box-sizing:border-box;margin:8px 0 12px"
                >

                <button
                  class="primary"
                  data-progress-save="${esc(item.id)}"
                >Save Project Progress</button>

                <p class="muted-small" style="margin-top:14px">
                  Last Updated:
                  ${esc(item.updated_at
                    ? new Date(item.updated_at).toLocaleString()
                    : 'Not available')}
                </p>
              </div>
            `;
          }).join('') || `
            <div class="content-panel">
              <h3>No Approved Projects</h3>
              <p class="muted-small">
                Abhi pipeline mein koi approved project nahi hai.
              </p>
            </div>
          `}
        </div>
      </div>
    `;

    document.getElementById('refresh-pipeline')
      .addEventListener('click', render)
    // =====================================
// PHOONEX AI AGENT CONTROLS
// =====================================

const agentOutput = view.querySelector('#pho-agent-output');
const scanButton = view.querySelector('#pho-agent-scan');
const buildButton = view.querySelector('#pho-agent-build');

async function runPhoonexAgent(action, button) {
  if (!agentOutput || !button) {
    showError('AI Agent controls page par nahi mile.');
    return;
  }

  button.disabled = true;
  agentOutput.textContent = 'PHOONEX AI Agent is working...';
  showMessage('PHOONEX AI Agent request started...');

  try {
    const { data, error } = await sb.functions.invoke(
      'phoonex-ai-agent',
      {
        body: { action }
      }
    );

    if (error) throw error;
    if (!data) throw new Error('AI Agent response nahi mila.');

    agentOutput.textContent = JSON.stringify(data, null, 2);
    showMessage('PHOONEX AI Agent response received.');

  } catch (error) {
    let message = error.message || 'AI Agent request failed.';

    if (error.context && typeof error.context.clone === 'function') {
      try {
        message = await error.context.clone().text() || message;
      } catch (_) {}
    }

    agentOutput.textContent = message;
    showError('AI Agent request failed. Details neeche hain.');

  } finally {
    button.disabled = false;
  }
}

scanButton?.addEventListener('click', () => {
  runPhoonexAgent('scan', scanButton);
});

buildButton?.addEventListener('click', () => {
  if (!confirm(
    'Approved project ka private development draft generate karna hai?'
  )) return;

  runPhoonexAgent('build_next', buildButton);
});
     // GENERATE SECURE PROJECT TRACKING LINK
view.querySelectorAll('[data-generate-tracking]').forEach(button => {
  button.addEventListener('click', async () => {
    const workflowId = button.dataset.generateTracking;
    const card = button.closest('[data-project-card]');
    const output = card.querySelector('[data-tracking-output]');

    if (!confirm('Is project ka secure customer tracking link generate karein?')) {
      return;
    }

    button.disabled = true;
    showMessage('Secure tracking link generate ho raha hai...');

    try {
      const { data, error } = await sb.functions.invoke(
        'phoonex-generate-tracking-link',
        {
          body: {
            workflow_id: workflowId
          }
        }
      );

      if (error) throw error;

      if (!data?.success || !data?.tracking_token) {
        throw new Error(
          data?.error || 'Tracking link generate nahi hua.'
        );
      }

      const siteBaseUrl = new URL('../', window.location.href).href;

      const trackingLink =
        `${siteBaseUrl}track-project.html#workflow_id=${encodeURIComponent(workflowId)}` +
        `&tracking_token=${encodeURIComponent(data.tracking_token)}`;

      output.innerHTML = `
        <label>Customer Project Tracking Link</label>

        <textarea
          data-tracking-link
          readonly
          rows="4"
          style="width:100%;box-sizing:border-box;margin:8px 0"
        ></textarea>

        <button class="secondary" data-copy-tracking>
          Copy Tracking Link
        </button>
      `;

      output.querySelector('[data-tracking-link]').value = trackingLink;

      output.querySelector('[data-copy-tracking]')
        .addEventListener('click', async () => {
          const textarea = output.querySelector('[data-tracking-link]');
          textarea.select();

          try {
            await navigator.clipboard.writeText(trackingLink);
            showMessage('Tracking link copied successfully.');
          } catch {
            showMessage('Link selected hai. Copy option use karein.');
          }
        });

      showMessage(
        'Secure tracking link generated. Customer ke saath share karein.'
      );

    } catch (error) {
      showError(error.message || 'Tracking link generate nahi hua.');
      button.disabled = false;
    }
  });
});
    // =====================================
// PHOONEX AI DEVELOPER
// =====================================

view.querySelectorAll('[data-ai-develop]').forEach(button => {
  button.addEventListener('click', async () => {
    const workflowId = button.dataset.aiDevelop;
    const card = button.closest('[data-project-card]');
    const output = card.querySelector('[data-ai-developer-output]');

    if (!confirm('PHOONEX AI Developer ko is approved project ka development draft generate karne dein?')) {
      return;
    }

    button.disabled = true;
    showMessage('PHOONEX AI Developer project analyse kar raha hai...');

    output.textContent = 'AI development draft generate ho raha hai.';

    try {
      const { data, error } = await sb.functions.invoke(
        'phoonex-ai-developer',
        {
          body: {
            workflow_id: workflowId,
            task: 'Analyse the approved project requirements. Create a development plan, project files, dependencies and testing checklist. Do not deploy anything.'
          }
        }
      );

      if (error) throw error;

      if (!data) {
        throw new Error('AI Developer se response nahi mila.');
      }

      output.textContent = JSON.stringify(data, null, 2);

      showMessage('AI Developer ka response receive ho gaya.');

   } catch (error) {
      let message = error.message || 'Development draft failed.';

      if (error.context && typeof error.context.clone === 'function') {
        try {
          const responseText = await error.context.clone().text();

          if (responseText) {
            try {
              const details = JSON.parse(responseText);
              message = JSON.stringify(details, null, 2);
            } catch {
              message = responseText;
            }
          }
        } catch (readError) {
          console.error('Could not read function error:', readError);
        }
      }

      output.textContent = message;
      showError('AI Developer request failed. Details are shown below.');
    } finally {
      button.disabled = false;
    }
  });
});
        // REPAIR THE LATEST EXISTING PRIVATE DRAFT
    view.querySelectorAll('[data-ai-repair]').forEach(button => {
      button.addEventListener('click', async () => {
        const workflowId = button.dataset.aiRepair;
        const card = button.closest('[data-project-card]');
        const output = card.querySelector('[data-ai-repair-output]');

        if (!confirm('Latest saved draft repair karein? Original draft safe rahega aur naya version banega.')) return;

        button.disabled = true;
        output.textContent = 'Saved draft check ho raha hai...';

        try {
          const { data: draft, error: draftError } = await sb
            .from('ai_project_drafts')
            .select('id, version, project_title')
            .eq('workflow_id', workflowId)
            .order('version', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (draftError) throw draftError;
          if (!draft?.id) throw new Error('Saved draft nahi mila.');

          output.textContent = `V${draft.version} mil gaya. Repair chal raha hai...`;

          const { data, error } = await sb.functions.invoke(
            'phoonex-ai-repair-draft',
            {
              body: {
                workflow_id: workflowId,
                draft_id: draft.id
              }
            }
          );

          if (error) throw error;
          if (!data?.success) throw new Error(data?.error || data?.message || 'Repair failed.');

          output.textContent = JSON.stringify(data, null, 2);
          showMessage('Repair response received. Founder review required.');
        } catch (error) {
          output.textContent = error.message || 'Repair failed.';
          showError('Draft repair failed. Details project card ke neeche hain.');
        } finally {
          button.disabled = false;
        }
      });
    });
    // RUN ISOLATED E2B TESTS FOR THE LATEST SAVED PRIVATE DRAFT
view.querySelectorAll('[data-ai-test-draft]').forEach(button => {
  button.addEventListener('click', async () => {
    const workflowId = button.dataset.aiTestDraft;
    const card = button.closest('[data-project-card]');
    const output = card?.querySelector('[data-ai-test-output]');

    if (!output) {
      showError('Test output area nahi mila.');
      return;
    }

    if (!confirm(
      'Latest saved draft ko disposable E2B sandbox mein test karein? Isse deployment ya customer delivery nahi hogi.'
    )) return;

    button.disabled = true;
    output.textContent = 'Latest saved draft check ho raha hai...';

    try {
      const { data: draft, error: draftError } = await sb
        .from('ai_project_drafts')
        .select('id, version, project_title')
        .eq('workflow_id', workflowId)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (draftError) throw draftError;
      if (!draft?.id) throw new Error('Saved draft nahi mila.');

      output.textContent =
        `V${draft.version} mil gaya. E2B sandbox testing shuru...`;

      const qaStartedAt = new Date().toISOString();
      const { data, error } = await sb.functions.invoke(
        'phoonex-ai-test-draft',
        {
          body: {
            workflow_id: workflowId,
            draft_id: draft.id
          }
        }
      );

      if (error) throw error;

      if (!data?.success) {
        const detail = data?.error || data?.message || data?.execution?.details || data?.details || 'E2B test did not pass; response details are shown below.';
        output.textContent = JSON.stringify(data, null, 2);
        showError('E2B test did not pass: ' + detail);
        return;
      }

      const qaCompletedAt = new Date().toISOString();
      const qaEvidence = {
        final_draft_id: draft.id,
        execution_status: data.execution?.status || 'passed',
        test_result: data
      };
      const { data: qaRun, error: qaSaveError } = await sb
        .from('phoonex_ai_agent_runs')
        .insert({
          agent_key: 'qa_reviewer',
          workflow_id: workflowId,
          action: 'independent_isolated_qa',
          status: 'passed',
          input_summary: `Direct E2B QA for saved draft ${draft.id} (V${draft.version}); engine ${data.engine_version || 'unknown'}.`,
          output_summary: `E2B QA passed. Node.js ${data.execution?.steps?.find(step => /Node .* runtime/.test(step.name))?.stdout?.split('\\n')?.[0] || data.requested_node_major || 'project'}; automated tests passed. Founder review remains required.`,
          evidence: qaEvidence,
          started_at: qaStartedAt,
          completed_at: qaCompletedAt
        })
        .select('id')
        .single();

      if (qaSaveError) {
        output.textContent = JSON.stringify({
          ...data,
          qa_record_persisted: false,
          qa_record_error: qaSaveError.message
        }, null, 2);
        showError('E2B QA passed, lekin QA history save nahi hui. Admin access check karein.');
        return;
      }

      output.textContent = JSON.stringify({
        ...data,
        qa_record_persisted: true,
        qa_run_id: qaRun.id
      }, null, 2);
      showMessage(`E2B QA passed and saved to QA history for V${draft.version}.`);

    } catch (error) {
      output.textContent = error.message || 'E2B test failed.';
      showError('E2B test request failed. Details project card ke neeche hain.');
    } finally {
      button.disabled = false;
    }
  });
});

    // PHOONEX indicative catalogue based on published Indian-market price bands.
    const pricingCatalogue = {
      landing: { label: 'Landing / Starter Website', base: 15000, includedPages: 1, days: 5 },
      business: { label: 'Business Website', base: 35000, includedPages: 5, days: 12 },
      ecommerce: { label: 'E-commerce Website', base: 60000, includedPages: 5, days: 20 },
      chatbot: { label: 'AI Chatbot', base: 30000, includedPages: 1, days: 10 },
      automation: { label: 'AI Automation', base: 60000, includedPages: 2, days: 18 },
      software: { label: 'Custom Software / Web App', base: 90000, includedPages: 5, days: 30 },
      dashboard: { label: 'Dashboard / Data Analytics', base: 40000, includedPages: 3, days: 15 }
    };
    function calculateProjectPrice(card) {
      const type = card.querySelector('[data-pricing-type]').value;
      const item = pricingCatalogue[type] || pricingCatalogue.business;
      const pages = Math.max(1, Math.min(200, Number(card.querySelector('[data-pricing-pages]').value) || 1));
      const features = Math.max(0, Math.min(100, Number(card.querySelector('[data-pricing-features]').value) || 0));
      const integrations = Math.max(0, Math.min(50, Number(card.querySelector('[data-pricing-integrations]').value) || 0));
      const complexity = card.querySelector('[data-pricing-complexity]').value;
      const urgency = card.querySelector('[data-pricing-urgency]').value;
      const discount = Math.max(0, Math.min(30, Number(card.querySelector('[data-pricing-discount]').value) || 0));
      const complexityFactor = complexity === 'complex' ? 1.6 : complexity === 'medium' ? 1.25 : 1;
      const urgencyFactor = urgency === 'priority' ? 1.25 : 1;
      const pageCost = Math.max(0, pages - item.includedPages) * 1500;
      const featureCost = features * 2500;
      const integrationCost = integrations * 5000;
      const subtotal = Math.round((item.base + pageCost + featureCost + integrationCost) * complexityFactor * urgencyFactor);
      const discountAmount = Math.round(subtotal * discount / 100);
      const finalINR = Math.max(0, subtotal - discountAmount);
      const dayEstimate = Math.max(1, Math.ceil((item.days + Math.max(0, pages-item.includedPages) + features * 0.75 + integrations * 1.5) * (complexity === 'complex' ? 1.6 : complexity === 'medium' ? 1.25 : 1) * (urgency === 'priority' ? 0.8 : 1)));
      card.dataset.finalPriceInr = String(finalINR);
      card.dataset.pricingSubtotalInr = String(subtotal);
      card.dataset.pricingDiscountInr = String(discountAmount);
      card.dataset.pricingDays = String(dayEstimate);
      card.dataset.pricingTypeLabel = item.label;
      const summary = card.querySelector('[data-pricing-summary]');
      if (summary) summary.textContent = item.label + ' · Base ₹' + item.base.toLocaleString('en-IN') +
        ' · Pages ₹' + pageCost.toLocaleString('en-IN') + ' · Features ₹' + featureCost.toLocaleString('en-IN') +
        ' · Integrations ₹' + integrationCost.toLocaleString('en-IN') + ' · Complexity / urgency adjusted subtotal ₹' +
        subtotal.toLocaleString('en-IN') + ' · Discount ₹' + discountAmount.toLocaleString('en-IN') +
        ' (' + discount + '%) · Final INR estimate ₹' + finalINR.toLocaleString('en-IN') +
        ' · Estimated development: ' + dayEstimate + ' days';
      return { type, pages, features, integrations, complexity, urgency, discount, subtotal, discountAmount, finalINR, dayEstimate, item };
    }

    // LIVE FX SNAPSHOT: INR value of one unit of selected currency.
    function updateQuoteAmountPresentation(card) {
      const currency = card.querySelector('[data-quote-currency]').value;
      const amountLabel = card.querySelector('[data-quote-amount-label]');
      const amountInput = card.querySelector('[data-quote-amount]');
      const preview = card.querySelector('[data-quote-inr-preview]');
      const pricing = calculateProjectPrice(card);
      const rate = Number(card.querySelector('[data-quote-rate]').value);
      amountLabel.textContent = 'Calculated quotation amount (' + currency + ')';
      if (!Number.isFinite(rate) || rate <= 0) {
        amountInput.value = '';
        preview.textContent = 'Waiting for a valid exchange rate. INR estimate: ₹' + pricing.finalINR.toLocaleString('en-IN') + '.';
        return;
      }
      const foreignAmount = currency === 'INR' ? pricing.finalINR : pricing.finalINR / rate;
      amountInput.value = (Math.round(foreignAmount * 100) / 100).toFixed(2);
      preview.textContent = 'Final PHOONEX price: ₹' + pricing.finalINR.toLocaleString('en-IN', {minimumFractionDigits:2,maximumFractionDigits:2}) +
        ' · Customer quotation: ' + currency + ' ' + amountInput.value +
        ' · Rate: 1 ' + currency + ' = ₹' + rate.toFixed(4);
    }

    let quoteFxSnapshotPromise = null;
    async function refreshQuoteFxRate(card) {
      const currencySelect = card.querySelector('[data-quote-currency]');
      const rateInput = card.querySelector('[data-quote-rate]');
      const sourceInput = card.querySelector('[data-quote-source]');
      const status = card.querySelector('[data-quote-rate-status]');
      const selectedCurrency = currencySelect.value;
      if (selectedCurrency === 'INR') {
        rateInput.value = '1';
        sourceInput.value = 'INR base currency';
        status.textContent = 'INR selected: 1 INR = ₹1.00.';
        return;
      }
      status.textContent = 'Fetching current exchange rate...';
      rateInput.value = '';
      sourceInput.value = '';
      try {
        if (!quoteFxSnapshotPromise) {
          quoteFxSnapshotPromise = fetch('https://open.er-api.com/v6/latest/INR')
            .then(response => {
              if (!response.ok) throw new Error('Exchange-rate service HTTP ' + response.status);
              return response.json();
            })
            .then(data => {
              if (data.result !== 'success' || !data.rates) throw new Error('Exchange-rate data unavailable.');
              return data;
            })
            .catch(error => {
              quoteFxSnapshotPromise = null;
              throw error;
            });
        }
        const snapshot = await quoteFxSnapshotPromise;
        const foreignUnitsPerINR = Number(snapshot.rates[selectedCurrency]);
        if (!Number.isFinite(foreignUnitsPerINR) || foreignUnitsPerINR <= 0) {
          throw new Error('Selected currency rate is not available.');
        }
        const inrPerForeignUnit = 1 / foreignUnitsPerINR;
        rateInput.value = inrPerForeignUnit.toFixed(8);
        const rateDate = snapshot.time_last_update_utc || snapshot.time_last_update_unix || 'latest available';
        sourceInput.value = 'open.er-api.com · ' + String(rateDate).slice(0, 70);
        status.textContent = 'Live snapshot: 1 ' + selectedCurrency + ' = ₹' + inrPerForeignUnit.toFixed(4) + '. Check provider/bank fees before sending.';
      } catch (error) {
        status.textContent = 'Live rate could not be fetched. Refresh or enter a verified INR-per-1-' + selectedCurrency + ' rate manually.';
        showError('Exchange rate unavailable: ' + error.message);
      }
    }

    view.querySelectorAll('[data-project-card]').forEach(card => {
      const serviceHint = ((card.dataset.quoteService || '') + ' ' + (card.querySelector('h3')?.textContent || '')).toLowerCase();
      const typeSelect = card.querySelector('[data-pricing-type]');
      if (typeSelect && typeSelect.value === 'landing') {
        if (/e.?commerce|online store|shopify|woocommerce/.test(serviceHint)) typeSelect.value = 'ecommerce';
        else if (/chatbot|conversational ai/.test(serviceHint)) typeSelect.value = 'chatbot';
        else if (/automation|workflow/.test(serviceHint)) typeSelect.value = 'automation';
        else if (/software|web app|application|saas|crm|erp/.test(serviceHint)) typeSelect.value = 'software';
        else if (/dashboard|analytics|reporting/.test(serviceHint)) typeSelect.value = 'dashboard';
        else if (/business website|website development|web development/.test(serviceHint)) typeSelect.value = 'business';
      }
      const currencySelect = card.querySelector('[data-quote-currency]');
      const refreshButton = card.querySelector('[data-quote-refresh-rate]');
      if (!currencySelect || !refreshButton) return;
      currencySelect.addEventListener('change', async () => {
        await refreshQuoteFxRate(card);
        updateQuoteAmountPresentation(card);
      });
      refreshButton.addEventListener('click', async () => {
        await refreshQuoteFxRate(card);
        updateQuoteAmountPresentation(card);
      });
      card.querySelectorAll('[data-pricing-type],[data-pricing-pages],[data-pricing-features],[data-pricing-integrations],[data-pricing-complexity],[data-pricing-urgency],[data-pricing-discount]').forEach(input => {
        input.addEventListener('input', () => updateQuoteAmountPresentation(card));
        input.addEventListener('change', () => updateQuoteAmountPresentation(card));
      });
      refreshQuoteFxRate(card).then(() => updateQuoteAmountPresentation(card));
    });

    // CREATE FOUNDER-CONTROLLED MULTI-CURRENCY QUOTE SNAPSHOTS
    view.querySelectorAll('[data-quote-create]').forEach(button => {
      button.addEventListener('click', async () => {
        const card = button.closest('[data-project-card]');
        const workflowId = button.dataset.quoteCreate;
        const currency = card.querySelector('[data-quote-currency]').value;
        const exchangeRate = Number(card.querySelector('[data-quote-rate]').value);
        const rateSource = card.querySelector('[data-quote-source]').value.trim();
        const validUntil = card.querySelector('[data-quote-validity]').value || null;
        const customerNotes = card.querySelector('[data-quote-notes]').value.trim();
        const pricing = calculateProjectPrice(card);
        updateQuoteAmountPresentation(card);
        const quotationAmount = Number(card.querySelector('[data-quote-amount]').value);
        const baseRupees = pricing.finalINR;
        const baseAmountPaise = Math.round(baseRupees * 100);
        const supportedCurrencies = ['INR', 'USD', 'GBP', 'EUR', 'AED', 'CAD'];
        const specialApproval = card.querySelector('[data-pricing-special-approval]').checked;
        const discountReason = card.querySelector('[data-pricing-discount-reason]').value.trim();
        const notes = [
          'Scope: ' + pricing.item.label + '; ' + pricing.pages + ' pages/screens; ' + pricing.features + ' extra features; ' + pricing.integrations + ' integrations; complexity: ' + pricing.complexity + '; delivery: ' + pricing.urgency + '.',
          'Estimated development time: ' + pricing.dayEstimate + ' working days.',
          'Pricing subtotal (INR): ₹' + pricing.subtotal.toFixed(2) + '; discount: ' + pricing.discount + '% (₹' + pricing.discountAmount.toFixed(2) + '); final INR estimate: ₹' + pricing.finalINR.toFixed(2) + '.',
          pricing.discount > 10 ? 'Special founder approval: confirmed. Reason: ' + discountReason : 'Standard discount approval limit: 10%.',
          customerNotes ? 'Additional notes: ' + customerNotes : ''
        ].filter(Boolean).join('\n');

        if (pricing.discount > 10 && (!specialApproval || discountReason.length < 8)) {
          showError('10% se zyada discount ke liye special founder approval tick karein aur kam se kam 8 characters ka reason likhein.');
          return;
        }
        if (pricing.discount > 30) {
          showError('Discount 30% se zyada nahi ho sakta.');
          return;
        }
        if (!Number.isFinite(quotationAmount) || quotationAmount <= 0 || !Number.isSafeInteger(Math.round(quotationAmount * 100))) {
          showError('Selected currency mein calculated quotation amount valid nahi hai.');
          return;
        }
        if (!Number.isFinite(baseRupees) || baseRupees <= 0 || !Number.isSafeInteger(baseAmountPaise)) {
          showError('Exchange rate se calculated INR base amount valid nahi hai.');
          return;
        }
        if (!supportedCurrencies.includes(currency)) {
          showError('Quotation currency supported nahi hai.');
          return;
        }
        if (!Number.isFinite(exchangeRate) || exchangeRate <= 0 || !rateSource || rateSource.length > 120) {
          showError('Valid FX rate aur rate source enter karein.');
          return;
        }
        if (currency === 'INR' && exchangeRate !== 1) {
          showError('INR quotation ke liye FX rate exactly 1 hona chahiye.');
          return;
        }
        if (validUntil && validUntil < new Date().toISOString().slice(0, 10)) {
          showError('Quote validity ki date aaj ya future mein honi chahiye.');
          return;
        }
        const quoteAmountMinor = Math.round(quotationAmount * 100);
        if (!Number.isSafeInteger(quoteAmountMinor) || quoteAmountMinor <= 0) {
          showError('Calculated quotation amount valid range mein nahi hai.');
          return;
        }
        const existingQuotes = quoteRowsByWorkflow.get(workflowId) || [];
        const nextVersion = existingQuotes.reduce((max, quote) => Math.max(max, Number(quote.quote_version) || 0), 0) + 1;
        const quoteNumber = 'PHQ-' + new Date().getFullYear() + '-' + Date.now().toString().slice(-8);
        const { data: authData, error: authError } = await sb.auth.getUser();
        if (authError) { showError(authError.message); return; }
        if (!authData?.user?.id) { showError('Admin session unavailable. Please login again.'); return; }

        if (!confirm('Create this quotation as DRAFT only? Customer quotation: ' + currency + ' ' + (quoteAmountMinor / 100).toFixed(2) + '; final INR price after discount: ₹' + (baseAmountPaise / 100).toFixed(2) + '; estimated development: ' + pricing.dayEstimate + ' days; discount: ' + pricing.discount + '%. It will not be sent to the customer and will not mark any payment as received.')) return;
        button.disabled = true;
        try {
          const { data, error } = await sb.from('phoonex_project_quotes').insert({
            workflow_id: workflowId,
            quote_version: nextVersion,
            quote_number: quoteNumber,
            customer_name: card.dataset.quoteCustomer || 'Customer',
            customer_email: card.dataset.quoteEmail || null,
            customer_country: card.dataset.quoteCountry || null,
            project_title: card.querySelector('h3')?.textContent?.trim() || 'Project',
            service_type: card.dataset.quoteService || null,
            base_amount_paise: baseAmountPaise,
            currency,
            exchange_rate: exchangeRate,
            exchange_rate_source: rateSource,
            exchange_rate_as_of: new Date().toISOString(),
            quoted_amount_minor: quoteAmountMinor,
            status: 'draft',
            valid_until: validUntil,
            notes,
            created_by: authData.user.id
          }).select('id').single();
          if (error) throw error;
          if (!data?.id) throw new Error('Quotation save response missing.');
          showMessage('Draft quotation saved. It has not been sent to the customer.');
          await render();
        } catch (error) {
          showError(error.message || 'Draft quotation save nahi hui.');
          button.disabled = false;
        }
      });
    });

    // ISSUE A ONE-TIME CUSTOMER QUOTATION REVIEW LINK
    view.querySelectorAll('[data-quote-link]').forEach(button => {
      button.addEventListener('click', async () => {
        const quoteId = button.dataset.quoteLink;
        if (!confirm('A new secure customer link will be created. Any previous link for this quotation will stop working. Continue?')) return;
        button.disabled = true;
        try {
          const { data, error } = await sb.functions.invoke('phoonex-quote-review', {
            body: { action: 'create_link', quote_id: quoteId }
          });
          if (error) {
            let detail = error.message || 'Could not create quote link.';
            try { if (error.context?.json) detail += '\\n' + JSON.stringify(await error.context.json(), null, 2); } catch (_) {}
            throw new Error(detail);
          }
          if (!data?.success || !data?.token) throw new Error(data?.error || 'Quote link was not created.');
          const link = new URL('../quote.html', window.location.href);
          link.searchParams.set('token', data.token);
          const linkText = link.toString();
          try {
            await navigator.clipboard.writeText(linkText);
            showMessage('Secure customer quotation link copied. Share it with the customer via your approved channel.');
          } catch (_) {
            window.prompt('Copy this secure customer quotation link:', linkText);
          }
          await render();
        } catch (error) {
          showError(error.message || 'Customer quote link could not be created.');
          button.disabled = false;
        }
      });
    });

    // MANUAL UPI PAYMENT RECORDING AND VERIFICATION
    view.querySelectorAll('[data-payment-save]').forEach(button => {
      button.addEventListener('click', async () => {
        const card = button.closest('[data-project-card]');
        const workflowId = button.dataset.paymentSave;
        const milestone = card.querySelector('[data-payment-milestone]').value;
        const amountRupees = Number(card.querySelector('[data-payment-amount]').value);
        const reference = card.querySelector('[data-payment-reference]').value.trim();
        const amountPaise = Math.round(amountRupees * 100);

        if (!['advance_50', 'final_50'].includes(milestone)) {
          showError('Payment milestone invalid hai.');
          return;
        }
        if (!Number.isFinite(amountRupees) || amountRupees <= 0 || !Number.isSafeInteger(amountPaise)) {
          showError('Valid received amount enter karein.');
          return;
        }
        if (!reference || reference.length > 120) {
          showError('UPI UTR / transaction reference required hai (max 120 characters).');
          return;
        }

        const existing = (paymentRowsByWorkflow.get(workflowId) || []).find(row => row.milestone === milestone);
        if (existing?.status === 'verified') {
          showError('Ye milestone pehle hi verified hai. Verified payment record overwrite nahi hoga.');
          return;
        }
        if (!confirm('Payment ko sirf AWAITING VERIFICATION ke roop mein save karein? Is step se payment verified nahi hogi.')) return;

        button.disabled = true;
        try {
          const payload = {
            amount_paise: amountPaise,
            currency: 'INR',
            payment_method: 'upi_id',
            provider: 'manual_upi',
            provider_reference: reference,
            status: 'verification_required',
            verified_by: null,
            verified_at: null,
            metadata: { verification_method: 'manual_receiving_bank_check', submitted_from: 'admin_console' },
            updated_at: new Date().toISOString()
          };
          let result;
          if (existing) {
            result = await sb.from('phoonex_project_payments')
              .update(payload)
              .eq('id', existing.id)
              .neq('status', 'verified')
              .select('id')
              .maybeSingle();
          } else {
            result = await sb.from('phoonex_project_payments')
              .insert({ ...payload, workflow_id: workflowId, milestone })
              .select('id')
              .single();
          }
          if (result.error) throw result.error;
          if (!result.data?.id) throw new Error('Payment record save nahi hua. Refresh karke existing milestone check karein.');
          showMessage('Payment record saved as awaiting verification. Delivery gate abhi locked rahega.');
          await render();
        } catch (error) {
          showError(error.message || 'Payment record save nahi hua.');
          button.disabled = false;
        }
      });
    });

    view.querySelectorAll('[data-payment-verify]').forEach(button => {
      button.addEventListener('click', async () => {
        const paymentId = button.dataset.paymentVerify;
        if (!confirm('Confirm karein: kya aapne receiving bank/UPI account mein actual credit verify kar liya hai aur UTR match kiya hai? Sirf screenshot ya customer ke claim par verify na karein.')) return;

        button.disabled = true;
        try {
          const { data: authData, error: authError } = await sb.auth.getUser();
          if (authError) throw authError;
          if (!authData?.user?.id) throw new Error('Admin session unavailable. Please login again.');
          const now = new Date().toISOString();
          const { data, error } = await sb.from('phoonex_project_payments')
            .update({ status: 'verified', verified_by: authData.user.id, verified_at: now, updated_at: now })
            .eq('id', paymentId)
            .in('status', ['pending', 'verification_required'])
            .select('id')
            .maybeSingle();
          if (error) throw error;
          if (!data?.id) throw new Error('Payment verify nahi hua. Ho sakta hai record already update ho chuka ho; refresh karein.');
          showMessage('Payment manually verified and recorded. Ensure the UTR and bank credit were checked.');
          await render();
        } catch (error) {
          showError(error.message || 'Payment verification failed.');
          button.disabled = false;
        }
      });
    });

    // SAVE PROJECT STAGE
    view.querySelectorAll('[data-stage-save]').forEach(button => {
      button.addEventListener('click', async () => {
        const card = button.closest('[data-project-card]');
        const status = card.querySelector('[data-pipeline-status]').value;

        if (!pipelineStatuses.includes(status)) {
          showError('Invalid project stage.');
          return;
        }
        if (status === 'delivered') {
          const workflowId = button.dataset.stageSave;
          const customerReview = latestReviewByWorkflow.get(workflowId);
          const latestQa = latestQaByWorkflow.get(workflowId);
          const verifiedPaymentCount = verifiedMilestonesByWorkflow.get(workflowId)?.size || 0;
          if (customerReview?.review_status !== 'approved') { showError('Delivery blocked: customer must approve the latest draft first.'); return; }
          if (latestQa?.status !== 'passed') { showError('Delivery blocked: latest isolated E2B QA must pass first.'); return; }
          if (verifiedPaymentCount < 2) { showError('Delivery blocked: verify both 50% payment milestones before final delivery.'); return; }
          if (!confirm('Customer approval, latest QA pass aur dono payment milestones verified hain. Kya project ko DELIVERED mark karna hai?')) return;
        }
        button.disabled = true;        showMessage('Updating project stage...');

        try {
          const { data, error } = await sb
            .from('agent_workflows')
            .update({
              status,
              progress_percentage: {
                approved: 10,
                building: 25,
                testing: 70,
                ready_for_review: 90,
                delivered: 100
              }[status] ?? Number(
                card.querySelector('[data-progress-input]').value
              ) ?? 0,
              updated_at: new Date().toISOString()
            })
            .eq('id', button.dataset.stageSave)
            .eq('admin_approved', true)
            .select('id');

          if (error) throw error;

          if (!data || data.length === 0) {
            throw new Error('Project stage update nahi hua. Permissions check karein.');
          }

          showMessage('Project stage updated successfully.');
          await render();

        } catch (error) {
          button.disabled = false;
          showError(error.message || 'Project stage update nahi ho paya.');
        }
      });
    });

    // SAVE DEVELOPMENT TRACKING
    view.querySelectorAll('[data-tracking-save]').forEach(button => {
      button.addEventListener('click', async () => {
        const card = button.closest('[data-project-card]');

        const startedDate =
          card.querySelector('[data-started-date]').value || null;

        const completionDate =
          card.querySelector('[data-completion-date]').value || null;

        const developmentNotes =
          card.querySelector('[data-development-notes]').value.trim();

        const testingNotes =
          card.querySelector('[data-testing-notes]').value.trim();

        if (startedDate && completionDate && completionDate < startedDate) {
          showError('Completion date, start date se pehle nahi ho sakti.');
          return;
        }

        button.disabled = true;
        showMessage('Saving development tracking...');

        try {
          const { data, error } = await sb
            .from('agent_workflows')
            .update({
              development_started_at: startedDate,
              estimated_completion_date: completionDate,
              development_notes: developmentNotes || null,
              testing_notes: testingNotes || null,
              updated_at: new Date().toISOString()
            })
            .eq('id', button.dataset.trackingSave)
            .eq('admin_approved', true)
            .select('id');

          if (error) throw error;

          if (!data || data.length === 0) {
            throw new Error('Tracking save nahi hui. Permissions check karein.');
          }

          showMessage('Development tracking saved successfully.');
          button.disabled = false;

        } catch (error) {
          button.disabled = false;
          showError(error.message || 'Development tracking save nahi hui.');
        }
      });
    });

    // SAVE PROJECT PROGRESS
    view.querySelectorAll('[data-progress-save]').forEach(button => {
      button.addEventListener('click', async () => {
        const card = button.closest('[data-project-card]');
        const input = card.querySelector('[data-progress-input]');
        const progress = Number(input.value);

        if (
          input.value.trim() === '' ||
          !Number.isInteger(progress) ||
          progress < 0 ||
          progress > 100
        ) {
          showError('Progress 0 se 100 ke beech whole number hona chahiye.');
          return;
        }

        button.disabled = true;
        showMessage('Saving project progress...');

        try {
          const { data, error } = await sb
            .from('agent_workflows')
            .update({
              progress_percentage: progress,
              updated_at: new Date().toISOString()
            })
            .eq('id', button.dataset.progressSave)
            .eq('admin_approved', true)
            .select('id');

          if (error) throw error;

          if (!data || data.length === 0) {
            throw new Error('Progress save nahi hua. Permissions check karein.');
          }

          card.querySelector('[data-progress-bar]').style.width =
            progress + '%';

          card.querySelector('[data-progress-label]').textContent =
            progress + '%';

          showMessage('Project progress saved successfully.');
          button.disabled = false;

        } catch (error) {
          button.disabled = false;
          showError(error.message || 'Progress save nahi ho paya.');
        }
      });
    });
  }
  // =====================================
// AI PROJECT DRAFTS
// =====================================

async function renderAIDrafts() {
  const { data, error } = await sb
    .from('ai_project_drafts')
    .select('id, workflow_id, project_title, version, status, file_count, created_at')
    .order('created_at', { ascending: false });

  if (error) throw error;

  const drafts = data || [];

  view.innerHTML = `
    <div class="content-panel">
      <h2>AI Project Drafts</h2>

      <p class="muted-small">
        PHOONEX AI Developer द्वारा generate और privately saved projects.
      </p>

      <p><strong>Total Saved Drafts: ${drafts.length}</strong></p>

      <button class="secondary" id="refresh-ai-drafts">
        Refresh Drafts
      </button>

      <div style="margin-top:20px">
        ${drafts.map(item => `
          <div class="content-panel"
            style="margin-bottom:18px;border:1px solid #24415e">

            <h3>${esc(item.project_title)}</h3>

            <p><strong>Version:</strong> ${esc(item.version)}</p>

            <p><strong>Files:</strong> ${esc(item.file_count)}</p>

            <p><strong>Status:</strong> ${esc(item.status)}</p>

            <p><strong>Workflow ID:</strong>
              <span style="overflow-wrap:anywhere">
                ${esc(item.workflow_id)}
              </span>
            </p>

            <p><strong>Saved:</strong>
              ${esc(item.created_at
                ? new Date(item.created_at).toLocaleString()
                : 'Not available')}
            </p>

            <button class="primary"
              data-download-draft="${esc(item.id)}">
              Download Project ZIP
            </button>

            <p class="muted-small">
              ZIP download button agle step mein activate hoga.
            </p>
          </div>
        `).join('') || `
          <div class="content-panel">
            <h3>No AI Drafts Found</h3>
            <p class="muted-small">
              Abhi koi project AI Developer se save nahi hua.
            </p>
          </div>
        `}
      </div>
    </div>
  `;

  document.getElementById('refresh-ai-drafts')
    .addEventListener('click', render);
  // =====================================
// DOWNLOAD AI PROJECT ZIP
// =====================================

view.querySelectorAll('[data-download-draft]').forEach(button => {
  button.addEventListener('click', async () => {
    const draftId = button.dataset.downloadDraft;

    button.disabled = true;
    showMessage('Project ZIP download prepare ho raha hai...');

    try {
      const { data: sessionData, error: sessionError } =
        await sb.auth.getSession();

      if (sessionError) throw sessionError;

      const session = sessionData?.session;

      if (!session?.access_token) {
        throw new Error('Admin session expire ho gayi. Dobara login karein.');
      }

      const response = await fetch(
        `${window.PHOONEX_CONFIG.supabaseUrl}/functions/v1/phoonex-download-draft`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
            'apikey': window.PHOONEX_CONFIG.supabasePublishableKey
          },
          body: JSON.stringify({
            draft_id: draftId
          })
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage = errorText;

        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.error || errorData.message || errorText;
        } catch {}

        throw new Error(errorMessage || 'ZIP download failed.');
      }

      const blob = await response.blob();

      if (!blob.size) {
        throw new Error('Downloaded ZIP file empty hai.');
      }

      const disposition =
        response.headers.get('Content-Disposition') || '';

      const filenameMatch =
        disposition.match(/filename="?([^";]+)"?/i);

      const filename =
        filenameMatch?.[1] || `PHOONEX-Project-${draftId}.zip`;

      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = downloadUrl;
      link.download = filename;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(downloadUrl), 60000);

      showMessage('Project ZIP download start ho gaya.');

    } catch (error) {
      console.error('ZIP download error:', error);
      showError(error.message || 'ZIP download nahi ho paya.');
    } finally {
      button.disabled = false;
    }
  });
});
}


  // =====================================
  // PHOONEX AI WORKFORCE CONTROL PANEL
  // =====================================
  async function renderAIAgent() {
    const { data: agents, error: agentError } = await sb
      .from('phoonex_ai_agents')
      .select('agent_key, display_name, responsibility, status, last_run_at, requires_founder_approval')
      .order('agent_key');
    if (agentError) throw agentError;
    const { data: recentRuns, error: runsError } = await sb
      .from('phoonex_ai_agent_runs')
      .select('id, agent_key, workflow_id, action, status, input_summary, output_summary, started_at, completed_at, created_at')
      .order('created_at', { ascending: false })
      .limit(15);
    if (runsError) throw runsError;

    const agentLabels = {
      central_manager: 'Central AI Manager', frontend_developer: 'Frontend Developer',
      backend_developer: 'Backend Developer', qa_reviewer: 'QA Reviewer',
      security_guard: 'Security Agent', payments_manager: 'Payments Agent',
      marketing_growth: 'Marketing & Traffic', ads_revenue: 'Ads & Revenue'
    };

    view.innerHTML = `
      <div class="content-panel">
        <h2>PHOONEX AI Workforce</h2>
        <p class="muted-small">Central Manager, employee agents, security checks aur project validation ka control panel.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin:16px 0">
          <button class="secondary" id="pho-agent-refresh">Refresh Agents</button>
          <button class="primary" id="pho-import-v25">Import Komal Project V25 Draft</button>
          <button class="primary" id="pho-import-v26">Import Komal Project V26 Draft</button>
          <button class="primary" id="pho-import-v27">Import Komal Project V27 Draft</button>
          <button class="primary" id="pho-import-v28">Import Komal Project V28 Draft</button>
          <button class="secondary" id="pho-agent-scan">Scan Enquiries & Workflows</button>
          <button class="secondary" id="pho-agent-prepare">AI-Prepare New Enquiries</button>
          <button class="secondary" id="pho-security-scan">Run Security Draft Scan</button>
          <button class="secondary" id="pho-marketing-audit">Run Marketing SEO Audit</button>
          <button class="secondary" id="pho-ads-revenue-audit">Run Ads & Revenue Readiness Audit</button>
          <button class="primary" id="pho-agent-build">Build Next Founder-Approved Project</button>
          <button class="secondary" id="pho-agent-internal-test">Run Internal AI Agent Test</button>
          <button class="secondary" id="pho-agent-retest-saved">Retest Latest Founder-Approved Draft</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>AI Employee</th><th>Responsibility</th><th>Status</th><th>Founder approval</th></tr></thead>
            <tbody>
              ${(agents || []).map(agent => `
                <tr>
                  <td>${esc(agent.display_name)}</td>
                  <td>${esc(agent.responsibility)}</td>
                  <td>${esc(agent.status)}</td>
                  <td>${agent.requires_founder_approval ? 'Required' : 'Not required'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <h3 style="margin-top:22px">Recent Agent Runs</h3>
        <p class="muted-small">Actual independent Frontend/Backend coding runs, integrated private draft aur independent E2B QA results.</p>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Agent</th><th>Action</th><th>Status</th><th>Started</th><th>Result</th></tr></thead>
            <tbody>
              ${(recentRuns || []).map(run => `
                <tr>
                  <td>${esc(agentLabels[run.agent_key] || run.agent_key)}</td>
                  <td>${esc(run.action)}</td>
                  <td>${esc(run.status)}</td>
                  <td>${esc(run.started_at ? new Date(run.started_at).toLocaleString() : new Date(run.created_at).toLocaleString())}</td>
                  <td>${esc(run.output_summary || run.input_summary || 'Queued')}</td>
                </tr>
              `).join('') || '<tr><td colspan="5">No agent runs recorded yet.</td></tr>'}
            </tbody>
          </table>
        </div>
        <div id="pho-agent-result" class="content-panel" style="margin-top:16px">
          <p class="muted-small">Run a scan to see current enquiries, project approvals and security results.</p>
        </div>
        <p class="muted-small">Safety lock: no production deployment, customer delivery, refunds or paid advertising is performed by these controls.</p>
      </div>
    `;

    const resultBox = document.getElementById('pho-agent-result');
    const showResult = (label, data) => {
      const pre = document.createElement('pre');
      pre.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;max-height:520px;overflow:auto;font-size:12px';
      pre.textContent = JSON.stringify(data, null, 2);
      resultBox.replaceChildren();
      const heading = document.createElement('h3');
      heading.textContent = label;
      resultBox.append(heading, pre);
    };

    document.getElementById('pho-import-v25').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!confirm('Komal Real Estate workflow ke liye GitHub backup se V25 private draft import hoga. Existing V24 preserve rahega. Koi live customer system deploy ya deliver nahi hoga. Continue?')) return;
      button.disabled = true;
      showMessage('Admin session verify karke V25 private draft import ho raha hai...');
      try {
        const { data, error } = await sb.functions.invoke('phoonex-import-v25-draft', { body: {} });
        if (error) throw error;
        if (!data?.success) throw new Error(data?.error || 'V25 import failed');
        showResult('Komal Real Estate V25 draft import', data);
        showMessage('V25 import request successful. Draft record and files are being verified.');
      } catch (error) {
        showError(error.message || 'V25 import failed.');
      } finally {
        button.disabled = false;
      }
    });

    document.getElementById('pho-import-v26').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!confirm('Komal Real Estate workflow ke liye GitHub backup se V26 private draft import hoga. Existing V25 preserve rahega. Koi live customer system deploy ya deliver nahi hoga. Continue?')) return;
      button.disabled = true;
      showMessage('Admin session verify karke V26 private draft import ho raha hai...');
      try {
        const { data, error } = await sb.functions.invoke('phoonex-import-v26-draft', { body: {} });
        if (error) throw error;
        if (!data?.success) throw new Error(data?.error || 'V26 import failed');
        showResult('Komal Real Estate V26 draft import', data);
        showMessage('V26 import successful. Draft record and files are being verified.');
      } catch (error) {
        showError(error.message || 'V26 import failed.');
      } finally {
        button.disabled = false;
      }
    });

    document.getElementById('pho-import-v27').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!confirm('Komal Real Estate workflow ke liye V27 role-based dashboard integration private draft import hoga. V26 preserve rahega. Koi live customer system deploy ya deliver nahi hoga. Continue?')) return;
      button.disabled = true;
      showMessage('Admin session verify karke V27 private draft import ho raha hai...');
      try {
        const { data, error } = await sb.functions.invoke('phoonex-import-v27-draft', { body: {} });
        if (error) throw error;
        if (!data?.success) throw new Error(data?.error || 'V27 import failed');
        showResult('Komal Real Estate V27 dashboard draft import', data);
        showMessage('V27 import successful. Draft record and files are being verified.');
      } catch (error) {
        showError(error.message || 'V27 import failed.');
      } finally {
        button.disabled = false;
      }
    });

    document.getElementById('pho-import-v28').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!confirm('Komal Real Estate workflow ke liye V28 AI chat source private draft import hoga. V27 preserve rahega. Koi live chatbot, WhatsApp message ya production deployment activate nahi hoga. Continue?')) return;
      button.disabled = true;
      showMessage('Admin session verify karke V28 private draft import ho raha hai...');
      try {
        const { data, error } = await sb.functions.invoke('phoonex-import-v28-draft', { body: {} });
        if (error) throw error;
        if (!data?.success) throw new Error(data?.error || 'V28 import failed');
        showResult('Komal Real Estate V28 AI chat draft import', data);
        showMessage('V28 import successful. Private draft saved; E2B and security verification still required.');
      } catch (error) {
        showError(error.message || 'V28 import failed.');
      } finally {
        button.disabled = false;
      }
    });

    document.getElementById('pho-agent-refresh').addEventListener('click', () => render());
    document.getElementById('pho-agent-scan').addEventListener('click', async event => {
      const button = event.currentTarget;
      button.disabled = true;
      showMessage('AI Manager is scanning enquiries and workflows...');
      try {
        const { data, error } = await sb.functions.invoke('phoonex-ai-agent', { body: { action: 'scan' } });
        if (error) throw error;
        if (!data?.success) throw new Error(data?.error || 'Agent scan failed');
        showResult('Enquiries and workflow scan', data);
        showMessage('AI Manager scan completed.');
      } catch (error) {
        showError(error.message || 'Agent scan failed.');
      } finally { button.disabled = false; }
    });


    document.getElementById('pho-agent-prepare').addEventListener('click', async event => {
      const button=event.currentTarget;
      if(!confirm('AI will analyse up to 10 unlinked new website enquiries and create internal workflows for review. No customer will be contacted and no project will be approved, built, paid, deployed or delivered. Continue?')) return;
      button.disabled=true; showMessage('AI Manager is preparing new enquiry summaries...');
      try{
        const {data,error}=await sb.functions.invoke('phoonex-ai-agent',{body:{action:'prepare_enquiries'}});
        if(error) throw error;
        if(!data?.success) throw new Error(data?.error||'Enquiry preparation failed');
        showResult('AI-prepared enquiry workflows',data);
        showMessage((data.summary?.workflows_created||0)+' internal enquiry workflows prepared. Founder review remains required.');
      }catch(error){showError(error.message||'Enquiry preparation failed.');}
      finally{button.disabled=false;}
    });

    document.getElementById('pho-marketing-audit').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!confirm('PHOONEX public website ka SEO audit aur 30-day content plan generate hoga. Koi page, metadata, social post ya advertisement publish/change nahi hoga. Continue?')) return;
      button.disabled = true;
      showMessage('Marketing Agent public website analyse kar raha hai...');
      try {
        const { data, error } = await sb.functions.invoke('phoonex-marketing-agent', { body: { action: 'site_audit' } });
        if (error) {
          let detail = error.message || 'Marketing audit failed';
          try { if (error.context?.json) detail += '\\n' + JSON.stringify(await error.context.json(), null, 2); } catch (_) {}
          throw new Error(detail);
        }
        if (!data?.success) throw new Error(data?.error || 'Marketing audit failed');
        showResult('Marketing & Organic Growth Audit', data);
        showMessage('SEO audit aur content plan history mein save ho gaya. Publishing Founder approval ke bina nahi hogi.');
        await render();
      } catch (error) {
        showError(error.message || 'Marketing audit failed.');
      } finally { button.disabled = false; }
    });

    document.getElementById('pho-ads-revenue-audit').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!confirm('Ads & Revenue Agent PHOONEX website ki AdSense readiness, privacy disclosure, crawler files aur safe placement plan check karega. Koi ad code, analytics tag, cookie, campaign ya spending enable nahi hogi. Continue?')) return;
      button.disabled = true;
      showMessage('Ads & Revenue Agent website readiness scan kar raha hai...');
      try {
        const { data, error } = await sb.functions.invoke('phoonex-ads-revenue-agent', { body: { action: 'readiness_audit' } });
        if (error) {
          let detail = error.message || 'Ads readiness audit failed';
          try { if (error.context?.json) detail += '\\n' + JSON.stringify(await error.context.json(), null, 2); } catch (_) {}
          throw new Error(detail);
        }
        if (!data?.success) throw new Error(data?.error || 'Ads readiness audit failed');
        showResult('Ads & Revenue Readiness Audit', data);
        showMessage('Readiness audit history mein save ho gaya. Ads aur paid campaigns disabled hain; revenue reporting account connection ke baad hi available hogi.');
        await render();
      } catch (error) {
        showError(error.message || 'Ads readiness audit failed.');
      } finally { button.disabled = false; }
    });

    document.getElementById('pho-security-scan').addEventListener('click', async event => {
      const button = event.currentTarget;
      button.disabled = true;
      showMessage('Security Agent is scanning private project drafts...');
      try {
        const { data, error } = await sb.functions.invoke('phoonex-security-agent', { body: { action: 'scan' } });
        if (error) throw error;
        if (!data?.success) throw new Error(data?.error || 'Security scan failed');
        showResult('Security scan result', data);
        showMessage('Security draft scan completed. Review findings before marking them fixed.');
      } catch (error) {
        showError(error.message || 'Security scan failed.');
      } finally { button.disabled = false; }
    });

    document.getElementById('pho-agent-internal-test').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!confirm('Sirf PHOONEX ke synthetic internal test project par Frontend + Backend agents, integration aur isolated E2B QA run hoga. Koi real customer data, contact, payment, deployment ya delivery nahi hogi. Test shuru karein?')) return;
      button.disabled = true;
      showMessage('Internal AI Workforce test is running. Result load hone tak page open rakhein...');
      const startedAt = Date.now();
      try {
        // Refresh the Supabase session before invoking the admin-only Edge Function.
        // Pass the refreshed access token explicitly so a stale SDK session is not reused.
        let { data: sessionData, error: sessionError } = await sb.auth.refreshSession();
        if (sessionError) throw new Error('Admin session refresh failed. Please log out and sign in again: ' + sessionError.message);
        let activeSession = sessionData?.session;
        if (!activeSession?.access_token) {
          const current = await sb.auth.getSession();
          if (current.error) throw current.error;
          activeSession = current.data?.session;
        }
        if (!activeSession?.access_token) {
          throw new Error('Admin session missing. Please log out and sign in again.');
        }
        const workflowId = '2d82e2b9-8985-4c41-840e-6d6cec9d1b82';
        const authHeaders = { Authorization: 'Bearer ' + activeSession.access_token };
        const invokeChecked = async (slug, body) => {
          const result = await sb.functions.invoke(slug, { body, headers: authHeaders });
          if (result.error) {
            let detail = result.error.message || (slug + ' request failed');
            try {
              if (result.error.context && typeof result.error.context.json === 'function') {
                detail += '\\n' + JSON.stringify(await result.error.context.json(), null, 2);
              }
            } catch (_) {}
            throw new Error(detail);
          }
          if (!result.data) throw new Error(slug + ' returned an empty response');
          return result.data;
        };
        const stage = async (name, extra = {}) => invokeChecked('phoonex-ai-agent', {
          action: 'internal_stage', stage: name, workflow_id: workflowId, ...extra
        });
        showMessage('Stage 1/5: internal test claim ho raha hai...');
        await stage('start');
        let specialistResults;
        try {
          showMessage('Stage 2/5: Frontend aur Backend agents independently kaam kar rahe hain...');
          specialistResults = await Promise.all([
            invokeChecked('phoonex-frontend-agent', { workflow_id: workflowId }),
            invokeChecked('phoonex-backend-agent', { workflow_id: workflowId })
          ]);
          if (specialistResults.some(x => !x.success)) throw new Error('One or more specialist agents did not complete successfully.');
        } catch (workerError) {
          try { await stage('specialists_failed', { reason: workerError.message || String(workerError) }); } catch (_) {}
          throw workerError;
        }
        showMessage('Stage 3/5: Developer integration private draft save kar raha hai...');
        const integration = await stage('integrate');
        if (!integration.success || !integration.draft_id) throw new Error('Integration did not return a saved private draft: ' + JSON.stringify(integration));
        let finalDraftId = integration.draft_id;
        showMessage('Stage 4/5: Isolated E2B QA test chal raha hai...');
        let qa = await stage('qa_test', { draft_id: finalDraftId });
        if (!qa.passed && qa.repair_required) {
          showMessage('Stage 5/5: QA fail hua; repair alag request mein chal raha hai...');
          const repair = await stage('qa_repair', { draft_id: finalDraftId });
          if (repair.success && repair.repaired_draft_id) {
            finalDraftId = repair.repaired_draft_id;
            showMessage('Repaired private draft ka E2B retest chal raha hai...');
            qa = await stage('qa_retest', { draft_id: finalDraftId });
          } else {
            qa.repair_result = repair;
          }
        }
        const data = {
          success: true,
          built: true,
          workflow_id: workflowId,
          stages: { specialists: specialistResults, integration, qa },
          automated_validation: { final_draft_id: finalDraftId, passed: qa.passed === true },
          deployed: false,
          delivered_to_customer: false,
          founder_approval_required: true
        };
        await render();
        showResult('Internal AI Workforce test result', data || { success: false, message: 'Function returned an empty response.' });
        if (!data?.success) {
          showError(data?.error || data?.message || 'Internal test failed. Details are shown below.');
        } else {
          showMessage(data.automated_validation?.passed
            ? 'Internal specialist generation, integration and isolated QA completed successfully.'
            : 'Internal build completed, but QA did not pass. Review the result below.');
        }
      } catch (error) {
        const detail = { error: error.message || 'Internal AI Workforce test failed.', elapsed_seconds: Math.round((Date.now() - startedAt) / 1000) };
        showError(detail.error + ' — detailed response neeche dekhein.');
        showResult('Internal AI Workforce request error', detail);
      } finally {
        button.disabled = false;
      }
    });


    async function runDirectDraftQA(workflowId, draftId, existingRunId = null) {
      const startedAt = new Date().toISOString();
      let run;
      if (existingRunId) {
        const { data, error } = await sb
          .from('phoonex_ai_agent_runs')
          .update({
            status: 'running',
            started_at: startedAt,
            input_summary: 'Direct isolated E2B QA request for saved private draft ' + draftId,
            output_summary: null,
            evidence: { final_draft_id: draftId, dispatch: 'direct_dashboard_invocation' }
          })
          .eq('id', existingRunId)
          .eq('status', 'queued')
          .select('id')
          .single();
        if (error) throw error;
        run = data;
      } else {
        const { data, error } = await sb
          .from('phoonex_ai_agent_runs')
          .insert({
            agent_key: 'qa_reviewer',
            workflow_id: workflowId,
            action: 'independent_isolated_qa',
            status: 'running',
            input_summary: 'Direct isolated E2B QA request for saved private draft ' + draftId,
            started_at: startedAt
          })
          .select('id')
          .single();
        if (error) throw error;
        run = data;
      }

      try {
        // Call the authenticated E2B runner directly, outside the Central Manager request.
        const { data, error } = await sb.functions.invoke('phoonex-ai-test-draft', {
          body: { workflow_id: workflowId, draft_id: draftId }
        });
        if (error) {
          let detail = error.message || 'Direct E2B QA request failed';
          try {
            if (error.context?.json) detail += '\\n' + JSON.stringify(await error.context.json(), null, 2);
          } catch (_) {}
          throw new Error(detail);
        }

        const passed = data?.success === true && data?.execution?.status === 'passed';
        const completedAt = new Date().toISOString();
        const { error: runUpdateError } = await sb
          .from('phoonex_ai_agent_runs')
          .update({
            status: passed ? 'passed' : 'failed',
            output_summary: passed
              ? 'Direct isolated E2B QA passed. Founder review remains required.'
              : ('Direct isolated E2B QA did not pass: ' + String(data?.execution?.details || data?.error || 'No execution details')).slice(0, 1800),
            evidence: { final_draft_id: draftId, execution_status: data?.execution?.status || 'not_run', test_result: data },
            completed_at: completedAt
          })
          .eq('id', run.id);
        if (runUpdateError) throw runUpdateError;

        const { error: workflowUpdateError } = await sb
          .from('agent_workflows')
          .update({
            status: passed ? 'ready_for_review' : 'building',
            progress_percentage: passed ? 90 : 75,
            testing_notes: passed
              ? 'Founder-approved customer project passed isolated E2B QA for the saved private draft. Founder review required; no deployment or delivery.'
              : 'Founder-approved customer project did not pass isolated E2B QA. Review and repair required; no deployment or delivery.',
            updated_at: completedAt
          })
          .eq('id', workflowId)
          .eq('admin_approved', true);
        if (workflowUpdateError) throw workflowUpdateError;

        return { ...data, qa_run_id: run.id };
      } catch (error) {
        const completedAt = new Date().toISOString();
        await sb.from('phoonex_ai_agent_runs').update({
          status: 'failed',
          output_summary: ('Direct E2B QA invocation failed: ' + String(error?.message || error)).slice(0, 1800),
          evidence: { final_draft_id: draftId, invocation_error: String(error?.message || error) },
          completed_at: completedAt
        }).eq('id', run.id);
        throw error;
      }
    }

    document.getElementById('pho-agent-retest-saved').addEventListener('click', async event => {
      const button = event.currentTarget;
      button.disabled = true;
      const startedAt = Date.now();
      try {
        const { data: workflows, error: workflowError } = await sb
          .from('agent_workflows')
          .select('id, project_title, customer_name, status, admin_approved, requirements, updated_at')
          .eq('admin_approved', true)
          .in('status', ['approved', 'building', 'ready_for_review'])
          .order('updated_at', { ascending: false })
          .limit(50);
        if (workflowError) throw workflowError;
        const eligibleWorkflows = (workflows || []).filter(workflow =>
          workflow.requirements?.pho_internal_test !== true
        );
        if (!eligibleWorkflows.length) {
          throw new Error('Koi Founder-approved customer project QA ke liye eligible nahi mila.');
        }
        const workflowById = new Map(eligibleWorkflows.map(workflow => [workflow.id, workflow]));
        const { data: drafts, error: draftError } = await sb
          .from('ai_project_drafts')
          .select('id, workflow_id, version, file_count, created_at')
          .in('workflow_id', eligibleWorkflows.map(workflow => workflow.id))
          .order('created_at', { ascending: false })
          .limit(100);
        if (draftError) throw draftError;
        const draft = (drafts || []).find(item => workflowById.has(item.workflow_id));
        if (!draft?.id) throw new Error('Eligible Founder-approved customer project ka saved private draft nahi mila.');
        const workflow = workflowById.get(draft.workflow_id);
        const workflowId = workflow.id;

        const label = (workflow.project_title || 'Customer project') +
          ' — ' + (workflow.customer_name || 'Customer') +
          ' — V' + draft.version;
        if (!confirm('Run isolated E2B QA on this existing private draft?\n' + label +
          '\nNo new version, deployment, or customer delivery will be created.')) return;

        showMessage('Saved private draft ka direct isolated E2B QA chal raha hai; Central Manager timeout path bypass kiya gaya hai...');
        const qaData = await runDirectDraftQA(workflowId, draft.id);
        await render();
        showResult('Customer private draft E2B QA retest', qaData);
        showMessage(qaData?.success && qaData?.execution?.status === 'passed'
          ? 'Customer private draft passed isolated E2B QA. Founder review remains required.'
          : 'Customer draft QA did not pass. No deployment or delivery occurred.');
      } catch (error) {
        showError(error.message || 'Customer draft retest failed.');
        showResult('Customer private draft retest error', { error: error.message, elapsed_seconds: Math.round((Date.now() - startedAt) / 1000) });
      } finally {
        button.disabled = false;
      }
    });

    document.getElementById('pho-agent-build').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!confirm('Only an already Founder-approved project will be built. It will remain a private draft; no deployment or customer delivery will occur. Continue?')) return;
      button.disabled = true;
      showMessage('AI Manager is building and validating the next approved project...');
      try {
        const { data, error } = await sb.functions.invoke('phoonex-ai-agent', { body: { action: 'build_next' } });
        if (error) throw error;
        if (!data?.success) throw new Error(data?.message || data?.error || 'Build failed');
        if (data.built && data.draft_id) {
          showResult('Private draft saved; QA queued', data);
          showMessage('Private draft saved. Ab isolated E2B QA ko separate request mein chala rahe hain...');
          const qaData = await runDirectDraftQA(data.workflow_id, data.draft_id, data.qa_run_id || null);
          const combined = {
            ...data,
            automated_validation: {
              final_draft_id: data.draft_id,
              passed: qaData?.success === true && qaData?.execution?.status === 'passed'
            },
            qa_result: qaData
          };
          showResult('Build and independent E2B QA result', combined);
          showMessage(combined.automated_validation.passed
            ? 'Build aur isolated E2B QA pass. Founder review abhi bhi required hai.'
            : 'Draft save hua, lekin E2B QA pass nahi hua. No deployment or delivery occurred.');
        } else {
          showResult('Build and validation result', data);
          showMessage(data.message || 'No approved project is waiting for development.');
        }
      } catch (error) {
        showError(error.message || 'Build failed.');
      } finally { button.disabled = false; }
    });
  }

  // =====================================
  // MAIN RENDER FUNCTION
  // =====================================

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
              Use navigation to manage enquiries, project reviews, services and projects.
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
            <p class="muted-small">Genuine leads ko new/contacted/completed rakhein. Test ya spam submissions ko alag mark karein; record delete nahi hoga.</p>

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
                      <td>
                        ${esc(item.created_at
                          ? new Date(item.created_at).toLocaleDateString()
                          : '')}
                      </td>

                      <td>
                        ${esc(item.name)}<br>
                        ${esc(item.email)}<br>
                        ${esc(item.phone)}<br>
                        ${esc(item.country || 'Country not provided')}
                      </td>

                      <td>
                        ${esc(item.subject)}<br>
                        ${esc(item.message)}
                      </td>

                      <td>${item.status === 'test_spam' ? '<span style="color:#87CEEB;font-weight:700">Test / Spam</span>' : esc(item.status)}</td>

                      <td>
                        <select data-status="${esc(item.id)}">
                          <option value="new" ${item.status === 'new' ? 'selected' : ''}>new</option>
                          <option value="contacted" ${item.status === 'contacted' ? 'selected' : ''}>contacted</option>
                          <option value="completed" ${item.status === 'completed' ? 'selected' : ''}>completed</option>
                          <option value="test_spam" ${item.status === 'test_spam' ? 'selected' : ''}>Test / Spam</option>
                        </select>

                        <button
                          class="secondary"
                          data-save-status="${esc(item.id)}"
                        >Save</button>
                      </td>
                    </tr>
                  `).join('') || `
                    <tr><td colspan="5">No enquiries yet.</td></tr>
                  `}
                </tbody>
              </table>
            </div>
          </div>
        `;

        view.querySelectorAll('[data-save-status]').forEach(button => {
          button.addEventListener('click', async () => {
            button.disabled = true;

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
              showError(error.message || 'Enquiry status update nahi hua.');
            } finally {
              button.disabled = false;
            }
          });
        });

      } else if (current === 'reviews') {
        await renderReviews();

      } else if (current === 'customer-draft-reviews') {
        await renderCustomerDraftReviews();

      } else if (current === 'pipeline') {
        await renderPipeline();
        
      } else if (current === 'onhold') {
        await renderOnHold();
        
      } else if (current === 'ai-drafts') {
        await renderAIDrafts();

      } else if (current === 'ai-agent') {
        await renderAIAgent();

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
              <input
                name="title"
                required
                maxlength="150"
                placeholder="Title"
              >

              ${!isServices ? `
                <input name="project_url" placeholder="Project URL">

                <label>
                  Project Image (Maximum 5 MB)
                  <input type="file" name="image" accept="image/*">
                </label>
              ` : ''}

              <textarea
                name="description"
                rows="2"
                placeholder="Description"
              ></textarea>

              <label>
                <input type="checkbox" name="is_published">
                Publish publicly
              </label>

              <button class="primary" type="submit">
                Add ${isServices ? 'service' : 'project'}
              </button>

              <button
                class="secondary"
                type="button"
                id="cancel-edit"
                hidden
              >Cancel Edit</button>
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
                        <button
                          class="secondary"
                          data-edit="${esc(item.id)}"
                        >Edit</button>

                        <button
                          class="danger"
                          data-delete="${esc(item.id)}"
                        >Delete</button>
                      </td>
                    </tr>
                  `).join('') || `
                    <tr>
                      <td colspan="${isServices ? '4' : '5'}">
                        No items yet.
                      </td>
                    </tr>
                  `}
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
              row.project_url =
                formData.get('project_url')?.trim() || null;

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

            showMessage(
              isServices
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

            form.elements.namedItem('title').value =
              item.title || '';

            form.elements.namedItem('description').value =
              item.description || '';

            form.elements.namedItem('is_published').checked =
              !!item.is_published;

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

            button.disabled = true;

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
              button.disabled = false;
              showError(error.message || 'Item delete nahi ho paya.');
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
          <p>${esc(
            error.message ||
            'Database permissions ya table columns check karein.'
          )}</p>
        </div>
      `;
    }
  }

  init();

})();
