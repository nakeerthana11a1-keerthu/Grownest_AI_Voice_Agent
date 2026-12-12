import React, { useEffect, useState } from 'react';
import {
  Brain,
  Edit3,
  History,
  PhoneCall,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { api, formatCurrencyINR } from '../services/api';
import type { CallRecord, CustomerDocument, InterestLevel, Language, LeadTier } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export const CustomersPage: React.FC<{
  onCallCustomer: (customer: CustomerDocument) => void;
}> = ({ onCallCustomer }) => {
  const [customers, setCustomers] = useState<CustomerDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<CustomerDocument | null>(null);
  const [customerCalls, setCustomerCalls] = useState<CallRecord[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    name: '',
    phone: '',
    company: '',
    email: '',
    preferred_language: 'en' as Language,
    requirements: '',
    budget: '',
    interest_level: 'medium' as InterestLevel,
    lead_tier: 'warm_lead' as LeadTier,
    preferred_callback_time: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.listCustomers({
        search: search || undefined,
        status: statusFilter,
      });
      setCustomers(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const openDetail = async (c: CustomerDocument) => {
    setSelected(c);
    try {
      const calls = await api.getCustomerCalls(c.id);
      setCustomerCalls(calls);
    } catch {
      setCustomerCalls([]);
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setFormError('');
    setForm({
      name: '',
      phone: '',
      company: '',
      email: '',
      preferred_language: 'en',
      requirements: '',
      budget: '',
      interest_level: 'medium',
      lead_tier: 'warm_lead',
      preferred_callback_time: '',
    });
    setShowModal(true);
  };

  const openEdit = (c: CustomerDocument, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(c.id);
    setFormError('');
    setForm({
      name: c.name,
      phone: c.phone,
      company: c.company || '',
      email: c.email || '',
      preferred_language: c.preferred_language,
      requirements: c.requirements || '',
      budget: c.budget !== null && c.budget !== undefined ? String(c.budget) : '',
      interest_level: c.interest_level,
      lead_tier: c.lead_tier || 'warm_lead',
      preferred_callback_time: c.preferred_callback_time || '',
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = form.phone.replace(/\D/g, '');
    if (!form.name.trim() || digits.length < 8) {
      setFormError('Please enter a valid customer name and at least an 8-digit phone number.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      company: form.company.trim() || undefined,
      email: form.email.trim() || undefined,
      preferred_language: form.preferred_language,
      requirements: form.requirements.trim(),
      budget: form.budget ? Number(form.budget) : undefined,
      interest_level: form.interest_level,
      lead_tier: form.lead_tier,
      preferred_callback_time: form.preferred_callback_time.trim() || undefined,
    };

    if (editingId) {
      const updated = await api.updateCustomer(editingId, payload);
      if (selected?.id === editingId) setSelected(updated);
    } else {
      await api.createCustomer({
        ...payload,
        memory_notes: form.requirements.trim() ? [`Interested in ${form.requirements.trim()}`] : [],
      });
    }

    setShowModal(false);
    load();
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await api.deleteCustomer(id);
    if (selected?.id === id) setSelected(null);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="ai-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search customers by name, phone, company, requirements..."
            className="ai-input w-full pl-9 pr-3 py-2 rounded-xl text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ai-input rounded-xl px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Qualification</option>
            <option value="qualified">Qualified</option>
            <option value="warm">Warm</option>
            <option value="needs_follow_up">Needs Follow-up</option>
            <option value="disqualified">Disqualified</option>
          </select>

          <button
            onClick={load}
            className="px-3.5 py-2 rounded-xl border border-indigo-200 bg-white/80 text-xs font-semibold text-slate-700 hover:bg-white transition"
          >
            Search
          </button>

          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 text-white text-xs font-semibold shadow-sm hover:brightness-110 transition"
          >
            <Plus className="h-3.5 w-3.5" /> Add Customer
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div
          className={`${
            selected ? 'lg:col-span-2' : 'lg:col-span-3'
          } ai-card rounded-2xl overflow-hidden`}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gradient-to-r from-sky-100/75 via-indigo-50/75 to-violet-100/75 border-b border-indigo-200/60 text-slate-700">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Customer</th>
                  <th className="py-3.5 px-4 font-semibold">Requirements</th>
                  <th className="py-3.5 px-4 font-semibold">Budget & Callback</th>
                  <th className="py-3.5 px-4 font-semibold">Interest / Lang</th>
                  <th className="py-3.5 px-4 font-semibold">Lead Qualification</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-100/70">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-600">
                      Loading customers...
                    </td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-600">
                      No customers found.
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => openDetail(c)}
                      className={`cursor-pointer transition ${
                        selected?.id === c.id ? 'bg-sky-100/75' : 'hover:bg-sky-50/70'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#0F172A]">{c.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {c.phone} {c.company ? `• ${c.company}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-[210px] truncate text-slate-700">
                        {c.requirements || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-teal-700">{formatCurrencyINR(c.budget)}</div>
                        <div className="text-[11px] text-slate-500">
                          {c.preferred_callback_time || 'No callback set'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 space-y-1">
                        <div>
                          <StatusBadge value={c.interest_level} />
                        </div>
                        <div>
                          <StatusBadge value={c.preferred_language} />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 space-y-1">
                        <div className="flex items-center gap-1 flex-wrap">
                          <StatusBadge value={c.lead_tier || 'cold_lead'} />
                          <StatusBadge value={c.qualification_status} />
                        </div>
                        <span className="block text-[11px] text-slate-500">
                          Score: {c.qualification_score}/100 • {c.total_calls} calls
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onCallCustomer(c);
                            }}
                            title="Call with Memory"
                            className="p-1.5 rounded-lg text-teal-600 hover:bg-teal-100/70"
                          >
                            <PhoneCall className="h-4 w-4" />
                          </button>
                          <button
                            onClick={(e) => openEdit(c, e)}
                            title="Edit customer"
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-sky-100/70"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={(e) => handleDelete(c.id, e)}
                            title="Delete customer"
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-100/70"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Customer Memory Side Panel */}
        {selected && (
          <div className="ai-card rounded-2xl p-5 space-y-4 h-fit sticky top-20">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 text-white flex items-center justify-center shadow-sm">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">{selected.name}</h3>
                  <p className="text-xs text-slate-500">{selected.phone}</p>
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white/80"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <StatusBadge value={selected.lead_tier || 'cold_lead'} />
              <StatusBadge value={selected.qualification_status} />
              <StatusBadge value={selected.preferred_language} />
            </div>

            <button
              onClick={() => onCallCustomer(selected)}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-600 hover:brightness-110 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition"
            >
              <PhoneCall className="h-4 w-4" /> Call Customer with Memory Recall
            </button>

            <div className="space-y-2 text-xs border-t border-indigo-100 pt-3">
              <div>
                <span className="text-slate-500">Requirements:</span>{' '}
                <span className="font-medium text-[#0F172A]">{selected.requirements || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500">Budget:</span>{' '}
                <span className="font-bold text-teal-700">{formatCurrencyINR(selected.budget)}</span>
              </div>
              <div>
                <span className="text-slate-500">Purchase Intention:</span>{' '}
                <span className="font-medium text-[#0F172A] capitalize">
                  {selected.purchase_intention || 'unknown'}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Callback Preference:</span>{' '}
                <span className="font-medium text-[#0F172A]">
                  {selected.preferred_callback_time || '—'}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-gradient-to-r from-violet-100/70 to-sky-100/70 border border-indigo-200/70 p-3">
              <div className="text-xs font-bold text-blue-700 flex items-center gap-1.5 mb-2">
                <Brain className="h-3.5 w-3.5 text-violet-600" /> Persistent Customer Memory
              </div>
              {selected.memory_notes.length === 0 ? (
                <p className="text-xs text-slate-600">No memory notes recorded yet.</p>
              ) : (
                <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                  {selected.memory_notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              )}
            </div>

            {selected.requirement_history.length > 0 && (
              <div className="rounded-xl bg-teal-50/85 border border-teal-200 p-3">
                <div className="text-xs font-bold text-teal-800 mb-1.5">Requirement / Budget History</div>
                <div className="space-y-1.5 text-xs">
                  {selected.requirement_history.map((h, i) => (
                    <div key={i} className="text-slate-700">
                      <span className="font-semibold text-[#0F172A]">{h.field}:</span> {String(h.old_value)} →{' '}
                      <span className="font-semibold text-teal-700">{String(h.new_value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-2">
                <History className="h-3.5 w-3.5 text-blue-600" /> Past Interactions ({customerCalls.length})
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {customerCalls.map((call) => (
                  <div key={call.id} className="p-2.5 rounded-xl bg-white/80 border border-indigo-100 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <StatusBadge value={call.outcome} />
                      <StatusBadge value={call.language} />
                    </div>
                    <p className="text-slate-600 line-clamp-2">{call.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Customer Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-indigo-950/25 backdrop-blur-sm">
          <form
            onSubmit={handleSave}
            className="ai-card rounded-2xl max-w-lg w-full p-6 space-y-4 text-[#0F172A]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F172A]">
                {editingId ? 'Update Customer Record' : 'Add New Customer'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 text-slate-500 hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input
                required
                placeholder="Full Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="ai-input rounded-xl px-3 py-2"
              />
              <input
                required
                placeholder="Phone Number *"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="ai-input rounded-xl px-3 py-2"
              />
              <input
                placeholder="Company"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="ai-input rounded-xl px-3 py-2"
              />
              <input
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="ai-input rounded-xl px-3 py-2"
              />
              <select
                value={form.preferred_language}
                onChange={(e) => setForm({ ...form, preferred_language: e.target.value as Language })}
                className="ai-input rounded-xl px-3 py-2"
              >
                <option value="en">English (EN)</option>
                <option value="ta">Tamil (தமிழ்)</option>
              </select>
              <input
                type="number"
                placeholder="Budget (INR)"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
                className="ai-input rounded-xl px-3 py-2"
              />
              <input
                placeholder="Requirements"
                value={form.requirements}
                onChange={(e) => setForm({ ...form, requirements: e.target.value })}
                className="ai-input sm:col-span-2 rounded-xl px-3 py-2"
              />
              <select
                value={form.interest_level}
                onChange={(e) => setForm({ ...form, interest_level: e.target.value as InterestLevel })}
                className="ai-input rounded-xl px-3 py-2"
              >
                <option value="high">High Interest</option>
                <option value="medium">Medium Interest</option>
                <option value="low">Low Interest</option>
              </select>
              <select
                value={form.lead_tier}
                onChange={(e) => setForm({ ...form, lead_tier: e.target.value as LeadTier })}
                className="ai-input rounded-xl px-3 py-2"
              >
                <option value="hot_lead">Hot Lead</option>
                <option value="warm_lead">Warm Lead</option>
                <option value="cold_lead">Cold Lead</option>
              </select>
              <input
                placeholder="Preferred Callback Time"
                value={form.preferred_callback_time}
                onChange={(e) => setForm({ ...form, preferred_callback_time: e.target.value })}
                className="ai-input sm:col-span-2 rounded-xl px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-indigo-200 bg-white/80 text-xs font-semibold text-slate-700 hover:bg-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-teal-600 text-white text-xs font-semibold hover:brightness-110"
              >
                {editingId ? 'Save Updates' : 'Create Customer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
