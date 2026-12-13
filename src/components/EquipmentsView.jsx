import React, { useState } from "react";
import { useNotifications } from "../contexts/NotificationContext";
import { Plus, Edit2, Trash2, Pencil } from "lucide-react";
import { useEquipments } from "../hooks/useEquipments";
import NewEquipmentModal from "./NewEquipmentModal";

export default function EquipmentsView() {
  const { equipments, loading, error, addEquipment, editEquipment, removeEquipment } = useEquipments();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [equipmentToEdit, setEquipmentToEdit] = useState(null);
  const { showError, showConfirm } = useNotifications();

  const handleOpenCreate = () => {
    setEquipmentToEdit(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (eq) => {
    setEquipmentToEdit(eq);
    setIsModalOpen(true);
  };

  const handleDelete = async (id, name) => {
    const confirmed = await showConfirm(
      "Eliminar equipamento?",
      `Tem certeza que deseja eliminar o equipamento "${name}"?`,
      "Eliminar equipamento"
    );
    if (!confirmed) return;

    try {
      await removeEquipment(id);
      window.location.reload();
    } catch (err) {
      showError("Erro ao eliminar o equipamento.");
    }
  };

  const handleFormSubmit = async (formData) => {
    if (equipmentToEdit) {
      await editEquipment(equipmentToEdit.id, formData);
    } else {
      await addEquipment(formData);
    }
  };

  return (
    <div className="mt-6">
      {/* Subtítulo e Cabeçalho da Seção */}
      <div className="flex justify-between items-end mb-6">
        <div>
          <p className="text-[10px] font-mono text-gray-400 uppercase tracking-wider mb-1">
            GESTÃO TÉCNICA
          </p>
          <h2 className="text-3xl font-bold text-slate-800">
            Equipamentos / Sistemas
          </h2>
        </div>
        <button
          onClick={handleOpenCreate}
          className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2.5 rounded-lg flex items-center gap-1.5 transition"
        >
          <Plus size={14} /> + Novo equipamento
        </button>
      </div>

      {/* Tabela de Equipamentos */}
      <div className="bg-transparent md:bg-[#DCE5EF] rounded-xl md:border border-[#D8E1EB] md:shadow-sm overflow-hidden p-0 md:p-6">
        {loading && (
          <p className="text-xs text-gray-500 py-4 font-mono">
            A carregar equipamentos da base de dados...
          </p>
        )}

        {error && (
          <p className="text-xs text-red-500 py-4 font-mono">
            Erro ao conectar com o servidor Django.
          </p>
        )}

        {!loading && !error && (
          <>
          <div className="hidden md:block rounded-2xl bg-[#E8EEF5] p-4">
            {equipments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-8 py-12 text-center">
                <p className="text-sm font-semibold text-slate-600">
                  Nenhum equipamento cadastrado na base de dados.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
                {equipments.map((eq) => (
                  <article
                    key={eq.id}
                    className="group rounded-2xl border border-slate-200 bg-[#DCE5EF] p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                          <span className="text-lg font-bold">⚙</span>
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-slate-800">
                            {eq.name}
                          </h3>
                          <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                            Equipamento / Sistema
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => handleOpenEdit(eq)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-100"
                          title="Editar Equipamento"
                        >
                          <Pencil size={14} /><span>Editar</span>
                        </button>
                        <button
                          onClick={() => handleDelete(eq.id, eq.name)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100"
                          title="Apagar Equipamento"
                        >
                          <Trash2 size={14} /><span>Excluir</span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-5 space-y-3">
                      <div className="rounded-xl bg-[#E8EEF5] px-3.5 py-3">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          Cliente associado
                        </p>
                        <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                          {eq.client_name || `Cliente ID #${eq.client}`}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-[#E8EEF5] p-3">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                            Tipo / Modelo
                          </p>
                          <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                            {eq.system_type || "—"}
                          </p>
                          {eq.model && (
                            <p className="mt-1 truncate text-[10px] text-slate-500">
                              {eq.model}
                            </p>
                          )}
                        </div>
                        <div className="rounded-xl bg-[#E8EEF5] p-3">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                            Localização
                          </p>
                          <p className="mt-1 line-clamp-2 text-xs font-semibold text-slate-700">
                            {eq.location || "Não especificada"}
                          </p>
                        </div>
                      </div>

                      {eq.serial_number && (
                        <div className="flex items-center justify-between border-t border-[#D8E1EB] pt-3">
                          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                            Número de série
                          </span>
                          <span className="text-[10px] font-semibold text-slate-600">
                            {eq.serial_number}
                          </span>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

      {/* Cartões mobile de Equipamentos */}
          <div className="md:hidden space-y-3">
            {equipments.length === 0 ? (
              <div className="bg-[#DCE5EF] rounded-xl border border-[#D8E1EB] p-8 text-center text-sm text-gray-400">
                Nenhum equipamento cadastrado na base de dados.
              </div>
            ) : (
              equipments.map((eq) => (
                <article key={eq.id} className="bg-[#DCE5EF] rounded-xl border border-[#D8E1EB] shadow-sm p-4 space-y-4">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                      Equipamento / Sistema
                    </p>
                    <h3 className="text-base font-bold text-slate-800 break-words">
                      {eq.name}
                    </h3>
                    {eq.serial_number && (
                      <p className="text-[10px] font-mono text-gray-400 mt-1">
                        S/N: {eq.serial_number}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-t border-[#D8E1EB] pt-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                        Cliente associado
                      </p>
                      <p className="text-xs text-gray-600 font-medium break-words">
                        {eq.client_name || `Cliente ID #${eq.client}`}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                        Tipo / Modelo
                      </p>
                      <p className="text-xs text-gray-600 break-words">
                        {eq.system_type || "—"}
                        {eq.model && <span className="block text-[10px] text-gray-400 mt-0.5">{eq.model}</span>}
                      </p>
                    </div>
                    <div className="col-span-2 min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                        Localização
                      </p>
                      <p className="text-xs text-gray-600 break-words">
                        {eq.location || "Não especificada"}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-[#D8E1EB] pt-3 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Ações do equipamento
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(eq)}
                        className="min-h-11 px-3 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <Edit2 size={16} /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(eq.id, eq.name)}
                        className="min-h-11 px-3 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <Trash2 size={16} /> Eliminar
                      </button>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
          </>
        )}
      </div>

      {/* Modal de Adição/Edição de Equipamento */}
      <NewEquipmentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleFormSubmit}
        equipmentToEdit={equipmentToEdit}
      />
    </div>
  );
}