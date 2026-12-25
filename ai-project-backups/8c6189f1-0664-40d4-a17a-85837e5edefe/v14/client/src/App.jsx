import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL || '';
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export default function App() {
  const [session, setSession] = useState(null);
  const [role, setRole] = useState(null);
  const [leads, setLeads] = useState([]);
  const [properties, setProperties] = useState([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatStep, setChatStep] = useState(0);
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', budget: '', location: '' });
  const [chatMessages, setChatMessages] = useState([
    { sender: 'bot', text: 'Hello! Welcome to PHOONEX Real Estate. Looking for your dream property? Let us match you in seconds.' }
  ]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) fetchRoleAndData(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) fetchRoleAndData(session);
      else setRole(null);
    });

    fetchProperties();
    return () => subscription.unsubscribe();
  }, []);

  async function fetchRoleAndData(currentSession) {
    const { data } = await supabase.from('profiles').select('role').eq('id', currentSession.user.id).single();
    if (data) setRole(data.role);
    
    const res = await fetch('http://localhost:5000/api/leads', {
      headers: { Authorization: `Bearer ${currentSession.access_token}` }
    });
    if (res.ok) {
      const leadsData = await res.json();
      setLeads(leadsData);
    }
  }

  async function fetchProperties() {
    const res = await fetch('http://localhost:5000/api/properties');
    if (res.ok) {
      const data = await res.json();
      setProperties(data);
    }
  }

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    const userInput = e.target.userInput.value;
    if (chatStep === 0) {
      setFormData(prev => ({ ...prev, name: userInput }));
      setChatMessages(prev => [...prev, { sender: 'user', text: userInput }, { sender: 'bot', text: 'Great! What is your email address?' }]);
      setChatStep(1);
    } else if (chatStep === 1) {
      setFormData(prev => ({ ...prev, email: userInput }));
      setChatMessages(prev => [...prev, { sender: 'user', text: userInput }, { sender: 'bot', text: 'Got it. What is your mobile number?' }]);
      setChatStep(2);
    } else if (chatStep === 2) {
      setFormData(prev => ({ ...prev, phone: userInput }));
      setChatMessages(prev => [...prev, { sender: 'user', text: userInput }, { sender: 'bot', text: 'What is your preferred location and budget?' }]);
      setChatStep(3);
    } else if (chatStep === 3) {
      const finalData = { ...formData, location: userInput, budget: 5000000 };
      setChatMessages(prev => [...prev, { sender: 'user', text: userInput }, { sender: 'bot', text: 'Thank you! Saving your requirements and matching properties...' }]);
      
      await fetch('http://localhost:5000/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalData)
      });

      setChatMessages(prev => [...prev, { sender: 'bot', text: 'Lead saved successfully! Our team will contact you shortly.' }]);
      setChatStep(4);
    }
    e.target.reset();
  };

  const whatsappNumber = process.env.REACT_APP_WHATSAPP_NUMBER || '';
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent('Hello PHOONEX, I am interested in your real estate listings.')}`;

  return (
    <div className="min-h-screen bg-slate-900 text-white font-sans">
      <header className="bg-slate-800 border-b border-slate-700 p-4 flex justify-between items-center">
        <h1 className="text-xl font-bold tracking-wider text-cyan-400">PHOONEX REAL ESTATE</h1>
        <div className="flex gap-4 items-center">
          <a href={whatsappUrl} target="_blank" rel="noreferrer" className="bg-green-600 px-3 py-1.5 rounded text-sm font-semibold hover:bg-green-500">WhatsApp Us</a>
          {session ? (
            <button onClick={() => supabase.auth.signOut()} className="bg-red-600 px-3 py-1.5 rounded text-sm">Sign Out</button>
          ) : (
            <button onClick={() => supabase.auth.signInWithOAuth({ provider: 'google' })} className="bg-cyan-600 px-3 py-1.5 rounded text-sm">Sign In</button>
          )}
        </div>
      </header>

      <main className="p-6 max-w-6xl mx-auto">
        <section className="mb-10 text-center py-12 bg-slate-800 rounded-xl border border-slate-700">
          <h2 className="text-3xl font-extrabold mb-4">Find Your Dream Property with AI</h2>
          <p className="text-slate-400 mb-6">Explore verified listings or talk to our intelligent assistant.</p>
          <button onClick={() => setChatOpen(true)} className="bg-cyan-500 text-slate-900 font-bold px-6 py-3 rounded-lg hover:bg-cyan-400">Launch AI Assistant</button>
        </section>

        {session && role && (
          <section className="mb-10 bg-slate-800 p-6 rounded-xl border border-slate-700">
            <h3 className="text-xl font-bold mb-4 text-cyan-400">Dashboard ({role} View)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-700 uppercase text-xs">
                  <tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Phone</th><th className="p-3">Status</th></tr>
                </thead>
                <tbody>
                  {leads.map(lead => (
                    <tr key={lead.id} className="border-b border-slate-700">
                      <td className="p-3">{lead.name}</td>
                      <td className="p-3">{lead.email}</td>
                      <td className="p-3">{lead.phone}</td>
                      <td className="p-3">{lead.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section>
          <h3 className="text-2xl font-bold mb-4">Available Properties</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {properties.map(prop => (
              <div key={prop.id} className="bg-slate-800 p-4 rounded-xl border border-slate-700">
                <h4 className="font-bold text-lg text-cyan-300">{prop.title}</h4>
                <p className="text-slate-400 text-sm">{prop.location}</p>
                <p className="mt-2 font-semibold">₹ {prop.price.toLocaleString()}</p>
                <div className="mt-2 text-xs text-slate-400">{prop.bedrooms} BHK | {prop.sqft} sq.ft.</div>
              </div>
            ))}
          </div>
        </section>

        {chatOpen && (
          <div className="fixed bottom-6 right-6 w-80 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl flex flex-col h-96">
            <div className="bg-slate-700 p-3 flex justify-between items-center rounded-t-xl">
              <span className="font-bold text-sm text-cyan-300">PHOONEX AI Assistant</span>
              <button onClick={() => setChatOpen(false)} className="text-slate-400 hover:text-white">×</button>
            </div>
            <div className="flex-1 p-3 overflow-y-auto space-y-3 text-sm">
              {chatMessages.map((m, idx) => (
                <div key={idx} className={`p-2 rounded-lg ${m.sender === 'bot' ? 'bg-slate-700 text-slate-200' : 'bg-cyan-600 text-white ml-auto max-w-[80%]'}`}>
                  {m.text}
                </div>
              ))}
            </div>
            {chatStep < 4 && (
              <form onSubmit={handleChatSubmit} className="p-3 border-t border-slate-700 flex gap-2">
                <input name="userInput" type="text" placeholder="Type your answer..." className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-1.5 text-sm text-white" required />
                <button type="submit" className="bg-cyan-500 text-slate-900 px-3 py-1.5 rounded text-sm font-bold">Send</button>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}