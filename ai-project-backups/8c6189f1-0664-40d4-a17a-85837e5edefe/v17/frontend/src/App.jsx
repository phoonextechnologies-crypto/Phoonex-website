import React, { useState, useEffect } from 'react';
import { Building2, MessageSquare, ShieldCheck, Users, PhoneCall, Send, LogOut, CheckCircle2 } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('chatbot');
  const [messages, setMessages] = useState([
    { sender: 'bot', text: 'Welcome to PHOONEX Real Estate Lead Form! Please enter your preferred property location to get started.' }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [leadData, setLeadData] = useState({ name: '', email: '', phone: '', budget: '', location: '', property_size: '' });
  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [properties, setProperties] = useState([]);

  // Lead qualification form flow (clearly labeled as a structured lead intake wizard)
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const userMsg = inputMessage;
    setMessages(prev => [...prev, { sender: 'user', text: userMsg }]);
    setInputMessage('');

    if (step === 1) {
      setLeadData(prev => ({ ...prev, location: userMsg }));
      setMessages(prev => [...prev, { sender: 'bot', text: 'Great! What is your maximum budget (in INR)?' }]);
      setStep(2);
    } else if (step === 2) {
      setLeadData(prev => ({ ...prev, budget: userMsg }));
      setMessages(prev => [...prev, { sender: 'bot', text: 'Got it. What preferred property size (e.g. 2BHK, 3BHK)?' }]);
      setStep(3);
    } else if (step === 3) {
      setLeadData(prev => ({ ...prev, property_size: userMsg }));
      setMessages(prev => [...prev, { sender: 'bot', text: 'Almost done! Please provide your Full Name.' }]);
      setStep(4);
    } else if (step === 4) {
      setLeadData(prev => ({ ...prev, name: userMsg }));
      setMessages(prev => [...prev, { sender: 'bot', text: 'Thank you! What is your Email Address?' }]);
      setStep(5);
    } else if (step === 5) {
      setLeadData(prev => ({ ...prev, email: userMsg }));
      setMessages(prev => [...prev, { sender: 'bot', text: 'Finally, what is your Indian Mobile Number?' }]);
      setStep(6);
    } else if (step === 6) {
      const finalLead = { ...leadData, phone: userMsg };
      setLeadData(finalLead);
      
      try {
        const apiBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
        const res = await fetch(`${apiBaseUrl}/api/leads`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(finalLead)
        });
        if (res.ok) {
          setSubmitted(true);
          setMessages(prev => [...prev, { sender: 'bot', text: 'Thank you! Your requirements have been saved. Our expert agent will contact you soon.' }]);
        } else {
          setMessages(prev => [...prev, { sender: 'bot', text: 'Error saving your details. Please verify your input and try again.' }]);
        }
      } catch (err) {
        setMessages(prev => [...prev, { sender: 'bot', text: 'Error connecting to server. Please try again later.' }]);
      }
    }
  };

  const whatsappLink = `https://wa.me/919736258427?text=${encodeURIComponent('Hello PHOONEX Team, I am interested in exploring properties.')}`;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans">
      <header className="bg-slate-800 border-b border-slate-700 p-4 flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <Building2 className="h-8 w-8 text-cyan-400" />
          <h1 className="text-xl font-bold tracking-wider">PHOONEX <span className="text-cyan-400">REAL ESTATE PLATFORM</span></h1>
        </div>
        <div className="flex space-x-4">
          <button onClick={() => setActiveTab('chatbot')} className={`px-4 py-2 rounded-lg font-medium transition ${activeTab === 'chatbot' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-700 hover:bg-slate-600'}`}>Lead Form Assistant</button>
          <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-lg font-medium bg-emerald-600 hover:bg-emerald-500 flex items-center space-x-2">
            <PhoneCall className="h-4 w-4" /><span>WhatsApp Chat</span>
          </a>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-6 mt-6">
        {activeTab === 'chatbot' && (
          <div className="bg-slate-800 border border-slate-700 rounded-2xl shadow-xl overflow-hidden flex flex-col h-[600px]">
            <div className="bg-slate-700 p-4 border-b border-slate-600 flex items-center space-x-2">
              <MessageSquare className="h-5 w-5 text-cyan-400" />
              <span className="font-semibold">PHOONEX Structured Lead Qualification Intake</span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((m, idx) => (
                <div key={idx} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-md p-3 rounded-2xl ${m.sender === 'user' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-700 text-slate-100'}`}>
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            {!submitted ? (
              <form onSubmit={handleSendMessage} className="p-4 bg-slate-700 border-t border-slate-600 flex space-x-2">
                <input 
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder="Type your answer here..."
                  className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-4 py-2 text-slate-100 focus:outline-none focus:border-cyan-400"
                />
                <button type="submit" className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 px-4 py-2 rounded-lg flex items-center justify-center">
                  <Send className="h-5 w-5" />
                </button>
              </form>
            ) : (
              <div className="p-4 bg-emerald-900/50 border-t border-emerald-700 text-center text-emerald-300 font-medium">
                <CheckCircle2 className="inline-block h-5 w-5 mr-2" /> Qualification complete! Our team has received your details.
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
