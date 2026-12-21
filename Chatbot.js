
// PHOONEX HYBRID AI CHATBOT + CUSTOMER ENQUIRY CAPTURE

(() => {
  const chatToggle = document.getElementById("pho-chat-toggle");
  const chatWindow = document.getElementById("pho-chat-window");
  const chatClose = document.getElementById("pho-chat-close");
  const chatForm = document.getElementById("pho-chat-form");
  const chatInput = document.getElementById("pho-chat-input");
  const chatMessages = document.getElementById("pho-chat-messages");

  if (!chatToggle || !chatWindow || !chatClose ||
      !chatForm || !chatInput || !chatMessages) return
  
  // NEW CHAT BUTTON
  const newChatButton = document.createElement("button");

  newChatButton.type = "button";
  newChatButton.textContent = "+ New Chat";
  newChatButton.id = "pho-new-chat";

  newChatButton.style.cssText = `
    display: block;
    margin: 10px 12px;
    padding: 9px 16px;
    border: 1px solid #64748b;
    border-radius: 8px;
    background: #07152d;
    color: white;
    cursor: pointer;
    font-size: 14px;
  `;

  chatMessages.parentElement.insertBefore(
    newChatButton,
    chatMessages
  );

  newChatButton.addEventListener("click", () => {
    if (isSending || isSavingLead) return;

    // Clear previous workflow from this browser
    activeWorkflowId = null;
    localStorage.removeItem("pho_active_workflow_id");
    activeWorkflowToken = null;
    localStorage.removeItem("pho_active_workflow_token");

    // Clear displayed conversation
    chatHistory = [];
    chatMessages.innerHTML = "";

    // Reset enquiry form state
    resetLead();

    addMessage(
      "Welcome to PHOONEX Technologies! How can I help you today?",
      "bot"
    );

    chatInput.focus();
  });


  let client = null;
  let chatHistory = [];
  // PHOONEX LEGACY WORKFLOW RECOVERY
const recoveryParams = new URLSearchParams(
  window.location.hash.slice(1)
);

const recoveryWorkflowId = recoveryParams.get("pho_workflow");
const recoveryToken = recoveryParams.get("pho_token");

if (recoveryWorkflowId && recoveryToken) {
  localStorage.setItem("pho_active_workflow_id", recoveryWorkflowId);
  localStorage.setItem("pho_active_workflow_token", recoveryToken);

  history.replaceState(
    null,
    "",
    window.location.pathname + window.location.search
  );
}
  let activeWorkflowId = localStorage.getItem("pho_active_workflow_id");
  
  let activeWorkflowToken = localStorage.getItem("pho_active_workflow_token");
  let isSending = false;

  // CUSTOMER ENQUIRY STATE
  let leadStep = null;
  let isSavingLead = false;
  let leadData = {
    name: "",
    email: "",
    phone: "",
    requirement: ""
  };

  function getClient() {
    if (client) return client;

    if (
      !window.supabase?.createClient ||
      !window.PHOONEX_CONFIG?.supabaseUrl ||
      !window.PHOONEX_CONFIG?.supabasePublishableKey
    ) return null;

    client = window.supabase.createClient(
      window.PHOONEX_CONFIG.supabaseUrl,
      window.PHOONEX_CONFIG.supabasePublishableKey
    );

    return client;
  }

  chatToggle.addEventListener("click", () => {
    chatWindow.hidden = false;
    chatToggle.hidden = true;
    chatInput.focus();
  });

  chatClose.addEventListener("click", () => {
    chatWindow.hidden = true;
    chatToggle.hidden = false;
  });

  function addMessage(message,sender) {
    const div = document.createElement("div");

    div.className = sender === "user"
      ? "pho-user-message"
      : "pho-bot-message";

    div.textContent = message;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    return div;
  }
      async function restoreConversation() {
        // Clear old workflow if its access token is missing
if (!activeWorkflowId || !activeWorkflowToken) {
  activeWorkflowId = null;
  activeWorkflowToken = null;

  localStorage.removeItem("pho_active_workflow_id");
  localStorage.removeItem("pho_active_workflow_token");

  return;
}
        console.log("Saved Workflow ID:", activeWorkflowId);
    //if (!activeWorkflowId) return;
        
    if (!activeWorkflowId) return;

    const sb = getClient();
    if (!sb) return;

    try {
      const { data, error } = await sb.functions.invoke(
        "phoonex-ai-chat",
        {
          body: {
            action: "get_history",
            workflow_id: activeWorkflowId,
            access_token: activeWorkflowToken
          }
        }
      );
      if (data?.workflow_id) {
        activeWorkflowId = data.workflow_id;

        localStorage.setItem(
          "pho_active_workflow_id",
          activeWorkflowId
      );
    }

    if (data?.access_token) {
     activeWorkflowToken = data.access_token;

      localStorage.setItem(
        "pho_active_workflow_token",
        activeWorkflowToken
     );
   }

      if (error) throw error;
      

      if (data?.workflow_id) {
        activeWorkflowId = data.workflow_id;
      }
      alert("Restored messages: " + (data?.messages?.length || 0));

      const messages = (data?.messages || []).sort((a, b) => {
         return new Date(a.created_at) - new Date(b.created_at);
      });

      messages.forEach((item) => {
         const sender = item.sender === "customer" ? "user" : "bot";

         addMessage(item.message, sender);

         chatHistory.push({
         role: item.sender === "customer" ? "user" : "model",
         text: item.message
       });
    });

    chatHistory = chatHistory.slice(-8);

    } catch (error) {
      console.error("Conversation restore error:", error);
      alert("History Error: " + error.message);
    }
  }
  
  function getBotReply(question) {
    const q = question.toLowerCase();

    if (
      q.includes("hello") || q.includes("hi") ||
      q.includes("hey") || q.includes("नमस्ते")
    ) return "Hello! Welcome to PHOONEX Technologies. How can I help you?";

    if (q.includes("service") || q.includes("services"))
      return "PHOONEX offers AI Automation, Website Development, Software Solutions and Data Analytics.";

    if (q.includes("website") || q.includes("web development"))
      return "We create modern and responsive websites for businesses. Contact us to discuss your website project.";

    if (q.includes("automation") || q.includes("ai"))
      return "We offer AI Automation solutions to simplify repetitive business tasks and workflows.";

    if (q.includes("software"))
      return "PHOONEX provides simple and customized software solutions for business needs.";

    if (q.includes("data") || q.includes("analytics"))
      return "We help businesses organize information and create useful data reports.";

    if (q.includes("project") || q.includes("portfolio"))
      return "Our demo concepts include Business Website Demo, Sales Dashboard Demo and AI Chatbot Demo.";

    if (
      q.includes("contact") || q.includes("email") ||
      q.includes("phone") || q.includes("whatsapp")
    ) return "Contact PHOONEX: phoonex.technology@gmail.com | WhatsApp: +91 78385 72099";

    if (
      q.includes("price") || q.includes("cost") ||
      q.includes("charges")
    ) return "Please contact our team with your project requirements to discuss pricing.";

    return "Thanks for contacting PHOONEX! I can help with Services, Projects, Website Development and AI Automation.";
  }

    
async function getAIReply(question) {
  const sb = getClient();

  if (!sb) throw new Error("Supabase client not configured");

  const { data, error } = await sb.functions.invoke(
    "phoonex-ai-chat",
    {
      body: {
        message: question,
        history: chatHistory,
        workflow_id: activeWorkflowId,
        access_token: activeWorkflowToken
      }
    }
  );

  // Save workflow ID before checking AI reply
  if (data?.workflow_id) {
    activeWorkflowId = data.workflow_id;
    localStorage.setItem(
      "pho_active_workflow_id",
      data.workflow_id
    );
  }
  if (data?.access_token) {
  activeWorkflowToken = data.access_token;
  localStorage.setItem(
    "pho_active_workflow_token",
    activeWorkflowToken
  );
}

  if (error) throw error;

  if (!data || !data.reply) {
    throw new Error("Invalid AI response");
  }

  return data.reply;
}


  // START ENQUIRY WHEN CUSTOMER SHOWS CLEAR INTENT
  function wantsToContact(message) {
    const q = message.toLowerCase();

    return /get a quote|request a quote|start a project|start my project|hire you|hire pho(o)?nex|want to contact|contact your team|contact me|i need a website|i want a website|i want your service|i need your service|book a service|submit an enquiry|send an enquiry|quotation|contact karna|baat karni|kaam karwana|project banwana|website banwani|enquiry karni|mujhe website chahiye|mujhe contact karna hai/.test(q);
  }

  function resetLead() {
    leadStep = null;
    leadData = {
      name: "",
      email: "",
      phone: "",
      requirement: ""
    };
  }

  
async function saveEnquiry() {
    const sb = getClient();

    if (!sb) throw new Error("Supabase client not configured");

    const message =
      "Project Requirement: " + leadData.requirement +
      "\n\nSubmitted via PHOONEX AI Chatbot.";

    const { data, error } = await sb.functions.invoke(
      "phoonex-submit-enquiry",
      {
        body: {
          name: leadData.name,
          email: leadData.email,
          phone: leadData.phone || "",
          subject: "Chatbot Enquiry",
          message: message
        }
      }
    );

    if (error) throw error;

    if (!data || !data.success) {
      throw new Error(data?.error || "Enquiry submission failed.");
    }
  console.log("ENQUIRY WORKFLOW ID:", data.workflow_id);
return {
  workflowId: data.workflow_id || null,
  accessToken: data.access_token || null
};
}

  // HANDLE CUSTOMER ENQUIRY CONVERSATION
  async function handleLeadMessage(message) {
    const answer = message.trim();
    const q = answer.toLowerCase();

    if (q === "cancel" || q === "cancel enquiry" || q === "रद्द") {
      resetLead();
      addMessage("Your enquiry has been cancelled. How else can I help you?", "bot");
      return;
    }

    if (leadStep === "name") {
      if (answer.length < 2 || answer.length > 100) {
        addMessage("Please enter a valid name.", "bot");
        return;
      }

      leadData.name = answer;
      leadStep = "email";
      addMessage("Thanks! Please enter your email address.", "bot");
      return;
    }

    if (leadStep === "email") {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(answer)) {
        addMessage("Please enter a valid email address.", "bot");
        return;
      }

      leadData.email = answer;
      leadStep = "phone";
      addMessage("Please enter your phone number, or type SKIP if you don't want to share it.", "bot");
      return;
    }

    if (leadStep === "phone") {
      if (q !== "skip") {
        const digits = answer.replace(/\D/g, "");

        if (digits.length < 7 || digits.length > 15) {
          addMessage("Please enter a valid phone number or type SKIP.", "bot");
          return;
        }

        leadData.phone = answer;
      }

      leadStep = "requirement";
      addMessage("Please describe your project or what service you need.", "bot");
      return;
    }

    if (leadStep === "requirement") {
      if (answer.length < 5 || answer.length > 2000) {
        addMessage("Please describe your requirement in at least 5 characters (maximum 2000).", "bot");
        return;
      }

      leadData.requirement = answer;
      leadStep = "confirm";

      addMessage(
        "Please confirm your enquiry:\n\n" +
        "Name: " + leadData.name +
        "\nEmail: " + leadData.email +
        "\nPhone: " + (leadData.phone || "Not provided") +
        "\nProject: " + leadData.requirement +
        "\n\nType YES to submit or NO to cancel.",
        "bot"
      );
      return;
    }

    if (leadStep === "confirm") {
      if (["yes", "yes submit", "haan", "ha", "हाँ"].includes(q)){
        if (isSavingLead) return;
         isSavingLead = true;
         leadStep = "saving"; 
        const thinking = addMessage("Submitting your enquiry...", "bot");

        try {
          const savedEnquiry = await saveEnquiry();
          if (!savedEnquiry.workflowId || !savedEnquiry.accessToken) {
  throw new Error("Workflow access token was not created.");
}

          activeWorkflowId = savedEnquiry.workflowId;

          if (activeWorkflowId && savedEnquiry.accessToken) {
            activeWorkflowToken = savedEnquiry.accessToken;
            localStorage.setItem(
              "pho_active_workflow_id",
              activeWorkflowId
          );

          localStorage.setItem(
            "pho_active_workflow_token",
            savedEnquiry.accessToken
         );
       }

         if (activeWorkflowId) {
           localStorage.setItem(
            "pho_active_workflow_id",
           activeWorkflowId
          );
         }
          thinking.textContent =
            "Thank you! Your enquiry has been submitted successfully. Our PHOONEX team will contact you soon.";
          resetLead();
          isSavingLead = false;
        } catch (error) {
          console.error("Enquiry submission error:", error);
          leadStep = "confirm";
          isSavingLead = false;
          thinking.textContent =
            "Sorry, your enquiry could not be submitted. Please try again later or email phoonex.technology@gmail.com.";
        }

        return;
      }

      if (["no", "no cancel", "nahi", "नहीं"].includes(q)) {
        resetLead();
        addMessage("Your enquiry was not submitted. You can start again whenever you like.", "bot");
        return;
      }

      addMessage("Please type YES to submit or NO to cancel.", "bot");
    }
  }

  chatForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const question = chatInput.value.trim();

    if (!question || isSending) return;

    if (question.length > 1500) {
      addMessage("Please keep your message under 1500 characters.", "bot");
      return;
    }

    addMessage(question, "user");
    chatInput.value = "";

    // PROCESS ACTIVE ENQUIRY
    if (leadStep) {
      await handleLeadMessage(question);
      chatInput.focus();
      return;
    }

    // START NEW ENQUIRY
    if (wantsToContact(question)) {
      leadStep = "name";
      addMessage(
        "We would love to help you! Let's submit your project enquiry.\n\nFirst, may I know your name?\n\nType CANCEL anytime to stop.",
        "bot"
      );
      chatInput.focus();
      return;
    }

    isSending = true;

    const button = chatForm.querySelector('button[type="submit"]');
    if (button) button.disabled = true;

    const thinking = addMessage("PHOONEX AI is thinking...", "bot");

    try {
      const reply = await getAIReply(question);
      thinking.textContent = reply;

      chatHistory.push(
        { role: "user", text: question },
        { role: "model", text: reply }
      );

      chatHistory = chatHistory.slice(-8);

    } catch (error) {
      console.error("PHOONEX AI error:", error);

      thinking.textContent =
        getBotReply(question) +
        "\n\n(AI is temporarily unavailable. FAQ backup is active.)";

    } finally {
      isSending = false;
      if (button) button.disabled = false;
      chatInput.focus();
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  
  });
  // Restore saved conversation only once when chatbot loads
  restoreConversation();

})();
