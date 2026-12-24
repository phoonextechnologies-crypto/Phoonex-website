function sendMessage() {
  const input = document.getElementById('user-input');
  const chatBox = document.getElementById('chat-box');
  if (!input.value.trim()) return;
  
  const userMsg = document.createElement('div');
  userMsg.className = 'message user';
  userMsg.textContent = input.value;
  chatBox.appendChild(userMsg);
  
  const text = input.value;
  input.value = '';
  
  setTimeout(() => {
    const botMsg = document.createElement('div');
    botMsg.className = 'message bot';
    botMsg.textContent = "Thank you! Our system has recorded your preference. An agent will contact you shortly via WhatsApp.";
    chatBox.appendChild(botMsg);
    chatBox.scrollTop = chatBox.scrollHeight;
  }, 1000);
}