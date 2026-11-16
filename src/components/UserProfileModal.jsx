// src/components/UserProfileModal.jsx
import React, { useState, useEffect } from 'react';
import { X, User, Mail, Check, Loader2 } from 'lucide-react';
import { getMyProfile, updateMyProfile } from '../services/api';

export default function UserProfileModal({ isOpen, onClose, onProfileUpdated }) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    username: ''
  });

  useEffect(() => {
    if (isOpen) {
      loadProfile();
    }
  }, [isOpen]);

  const loadProfile = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const response = await getMyProfile();
      const user = response.data;
      
      // Pega o first_name guardado (que contém o nome completo) ou o username
      setFormData({
        full_name: user.first_name || user.username || '',
        email: user.email || '',
        username: user.username || ''
      });
    } catch (err) {
      setErrorMsg('Erro ao carregar dados do perfil.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg('');
    setErrorMsg('');

    try {
      // Envia o nome completo diretamente para o first_name e limpa o last_name para evitar cortes
      const response = await updateMyProfile({
        first_name: formData.full_name.trim(),
        last_name: '', 
        email: formData.email
      });
      
      setSuccessMsg('Perfil atualizado com sucesso!');
      if (onProfileUpdated) {
        onProfileUpdated(response.data);
      }
      setTimeout(() => {
        onClose();
        setSuccessMsg('');
      }, 1200);
    } catch (err) {
      setErrorMsg('Erro ao atualizar perfil. Verifique os dados.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
      <div className="bg-[#151c24] border border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
        {/* Header da Modal */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <User size={18} className="text-amber-500" />
            <span>Editar Meu Perfil</span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition p-1 rounded-lg hover:bg-slate-800"
          >
            <X size={20} />
          </button>
        </div>

        {/* Conteúdo */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-amber-500" size={32} />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {successMsg && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-xl flex items-center gap-2">
                <Check size={16} /> {successMsg}
              </div>
            )}
            {errorMsg && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-xl">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Nome de Utilizador (Login)</label>
              <input
                type="text"
                disabled
                value={formData.username}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-500 text-xs cursor-not-allowed"
              />
              <span className="text-[10px] text-slate-500 mt-0.5 block">O nome de utilizador não pode ser alterado.</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Nome Completo</label>
              <div className="relative">
                <User size={16} className="absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 bg-[#1e2732] border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 transition"
                  placeholder="Insira o seu nome completo"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">E-mail</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 bg-[#1e2732] border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 transition"
                  required
                />
              </div>
            </div>

            {/* Ações */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800 mt-6">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl transition flex items-center gap-2 disabled:opacity-50"
              >
                {saving && <Loader2 size={14} className="animate-spin" />}
                Salvar Alterações
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}