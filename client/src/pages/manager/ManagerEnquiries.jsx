import React, { useEffect, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import Layout from '../../components/Layout';
import StatusBadge from '../../components/StatusBadge';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function ManagerEnquiries() {
  const { addToast } = useToast();
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState({});

  const loadEnquiries = () => {
    setLoading(true);
    apiRequest('/enquiries')
      .then((res) => setEnquiries(res.enquiries || []))
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadEnquiries(); }, []);

  const handleReply = async (id) => {
    const text = (replyText[id] || '').trim();
    if (!text) return;
    try {
      await apiRequest(`/enquiries/${id}/reply`, {
        method: 'PATCH',
        body: JSON.stringify({ reply: text })
      });
      addToast('Reply sent to customer.', 'success');
      loadEnquiries();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <Layout title="Customer Enquiries" subtitle="View and respond to questions from prospective event organizers">
      {loading ? (
        <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      ) : enquiries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="font-bold text-navy-900">No Enquiries Yet</p>
          <p className="text-xs text-slate-500 mt-1">Customer enquiries for your hall will appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {enquiries.map((e) => (
            <div key={e.id} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div>
                  <h3 className="text-sm font-bold text-navy-900">{e.subject}</h3>
                  <p className="text-xs text-slate-500">{e.customer_name} ({e.customer_email}) • {e.hall_name}</p>
                </div>
                <StatusBadge status={e.status === 'Replied' ? 'Approved' : 'Pending'} />
              </div>
              <p className="text-xs text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-100">{e.message}</p>

              {e.reply ? (
                <div className="mt-3 p-3 rounded-xl bg-teal-50 border border-teal-100 text-xs">
                  <span className="font-bold text-navy-900 block">Your Reply:</span>
                  <span className="text-slate-700">{e.reply}</span>
                </div>
              ) : (
                <div className="mt-3 flex gap-2">
                  <input
                    value={replyText[e.id] || ''}
                    onChange={(ev) => setReplyText({ ...replyText, [e.id]: ev.target.value })}
                    placeholder="Write a reply to the customer..."
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                  <button onClick={() => handleReply(e.id)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">
                    <Send className="w-3.5 h-3.5" /> Reply
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}
