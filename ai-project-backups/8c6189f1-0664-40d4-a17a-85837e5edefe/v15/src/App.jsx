import React, { useState } from 'react';

export default function App() {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', budget: '', location: '' });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

  const handleChatbotSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${apiBaseUrl}/api/chatbot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      setResult(data);
      setStep(2);
    } catch (err) {
      alert('Error connecting to PHOONEX server');
    } finally {
      setLoading(false);
    }
  };

  const whatsappUrl = `https://wa.me/${import.meta.env.VITE_WHATSAPP_BUSINESS_NUMBER || '919736258427'}?text=Hi%20PHOONEX%20Team,%20I%20am%20interested%20in%20properties.`;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      <header className="mb-8 text-center">
        <h1 className="text-4xl font-extrabold text-cyan-400">PHOONEX</h1>
        <p className="text-slate-400 mt-2">AI-Powered Real Estate Assistant</p>
      </header>

      <main className="w-full max-w-xl bg-slate-800 p-8 rounded-2xl shadow-xl border border-slate-700">
        {step === 1 ? (
          <form onSubmit={handleChatbotSubmit} className="space-y-4">
            <h2 className="text-xl font-semibold mb-4 text-cyan-300">Find Your Dream Property</h2>
            <div>
              <label className="block text-sm font-medium mb-1">Full Name</label>
              <input required type="text" className="w-full p-3 rounded bg-slate-900 border border-slate-700" value={formData.name} onChange={e=>setFormData({...formData, name: e.target.value})} placeholder="Komal Verma" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Indian Mobile Number</label>
              <input required type="tel" className="w-full p-3 rounded bg-slate-900 border border-slate-700" value={formData.phone} onChange={e=>setFormData({...formData, phone: e.target.value})} placeholder="9736258427" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email Address</label>
              <input type="email" className="w-full p-3 rounded bg-slate-900 border border-slate-700" value={formData.email} onChange={e=>setFormData({...formData, email: e.target.value})} placeholder="Komalverma09@gmail.com" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Max Budget (₹)</label>
                <input type="number" className="w-full p-3 rounded bg-slate-900 border border-slate-700" value={formData.budget} onChange={e=>setFormData({...formData, budget: e.target.value})} placeholder="5000000" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Preferred Location</label>
                <input type="text" className="w-full p-3 rounded bg-slate-900 border border-slate-700" value={formData.location} onChange={e=>setFormData({...formData, location: e.target.value})} placeholder="Mumbai" />
              </div>
            </div>
            <button type="submit" disabled={loading} className="w-full py-3 bg-cyan-500 hover:bg-cyan-600 font-bold rounded transition">
              {loading ? 'Analyzing with AI...' : 'Submit & Find Matches'}
            </button>
          </form>
        ) : (
          <div className="space-y-6 text-center">
            <h2 className="text-2xl font-bold text-emerald-400">Thank you, {formData.name}!</h2>
            <p className="text-slate-300">Your requirements have been saved and qualified.</p>
            
            <div className="bg-slate-900 p-4 rounded text-left">
              <h3 className="font-bold text-cyan-300 mb-2">Matching Properties ({result?.matches?.length || 0}):</h3>
              {result?.matches?.length > 0 ? (
                result.matches.map(p => (
                  <div key={p.id} className="border-b border-slate-800 py-2">
                    <p className="font-semibold">{p.title} - ₹{p.budget}</p>
                    <p className="text-sm text-slate-400">Location: {p.location}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-400">Our sales agent will contact you with custom property matches.</p>
              )}
            </div>

            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-block w-full py-3 bg-emerald-600 hover:bg-emerald-700 font-bold rounded transition">
              Chat with Agent on WhatsApp
            </a>
            <button onClick={() => setStep(1)} className="text-sm text-cyan-400 underline">Start New Search</button>
          </div>
        )}
      </main>
    </div>
  );
}