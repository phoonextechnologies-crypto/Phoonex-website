let chatStep = 0;
let leadData = { name: '', budget: '', location: '', phone: '' };

function switchTab(tabName) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  if (tabName === 'chatbot') {
    document.getElementById('chatbot-section').classList.add('active');
  } else {
    document.getElementById('dashboard-section').classList.add('active');
    fetchLeads();
  }
}

function appendMessage(sender, text) {
  const messagesDiv = document.getElementById('chat-messages');
  const msgDiv = document.createElement('div');
  msgDiv.className = `message ${sender}`;
  msgDiv.innerText = text;
  messagesDiv.appendChild(msgDiv);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

function initChat() {
  appendMessage('bot', 'Hello! Welcome to PHOONEX Real Estate. I am your AI Property Assistant. What is your full name?');
}

function handleKeyPress(e) {
  if (e.key === 'Enter') sendMessage();
}

function sendMessage() {
  const input = document.getElementById('user-input');
  const text = input.value.trim();
  if (!text) return;

  appendMessage('user', text);
  input.value = '';

  setTimeout(() => {
    processChatFlow(text);
  }, 500);
}

function processChatFlow(text) {
  if (chatStep === 0) {
    leadData.name = text;
    chatStep++;
    appendMessage('bot', `Nice to meet you, ${leadData.name}! What is your preferred location (e.g., Downtown, Suburbs)?`);
  } else if (chatStep === 1) {
    leadData.location = text;
    chatStep++;
    appendMessage('bot', 'Great! What is your approximate budget range?');
  } else if (chatStep === 2) {
    leadData.budget = text;
    chatStep++;
    appendMessage('bot', 'Got it. Lastly, please share your Indian mobile number for instant WhatsApp property suggestions.');
  } else if (chatStep === 3) {
    leadData.phone = text;
    chatStep++;
    appendMessage('bot', `Thank you ${leadData.name}! Based on your budget of ${leadData.budget} in ${leadData.location}, we found 3 matching properties. Our sales agent will contact you via WhatsApp shortly!`);
    
    // Save lead to backend
    fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: leadData.name,
        email: `${leadData.name.toLowerCase().replace(/\s+/g, '')}@example.com`,
        phone: leadData.phone,
        budget: leadData.budget,
        location: leadData.location,
        agent: 'Assigned AI Agent'
      })
    });
  } else {
    appendMessage('bot', 'Our team has received your details. Feel free to explore our dashboard or start a new query!');
  }
}

async function fetchLeads() {
  try {
    const res = await fetch('/api/leads');
    const leads = await res.json();
    document.getElementById('stat-total-leads').innerText = leads.length;
    const tbody = document.getElementById('leads-tbody');
    tbody.innerHTML = '';
    leads.forEach(lead => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${lead.name}</td>
        <td>${lead.email}</td>
        <td>${lead.phone}</td>
        <td>${lead.budget}</td>
        <td>${lead.location}</td>
        <td>${lead.status}</td>
        <td><button onclick="alert('WhatsApp notification simulated for ${lead.name}')">WhatsApp Follow-up</button></td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error('Error fetching leads:', err);
  }
}

function updateRoleView() {
  const role = document.getElementById('user-role').value;
  console.log('Switched view to role:', role);
}

window.onload = () => {
  initChat();
};