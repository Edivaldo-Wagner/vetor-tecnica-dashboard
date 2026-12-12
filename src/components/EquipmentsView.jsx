import React, { useState } from "react";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { useEquipments } from "../hooks/useEquipments";
import NewEquipmentModal from "./NewEquipmentModal";

export default function EquipmentsView() {
  const { equipments, loading, error, addEquipment, editEquipment, removeEquipment } = useEquipments();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [equipmentToEdit, setEquipmentToEdit] = useState(null);

  const handleOpenCreate = () => {
    setEquipmentToEdit(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (eq) => {
    setEquipmentToEdit(eq);
    setIsModalOpen(true);
  };

  const handleDelete = async (id, name) => {
    if (window.confirm(`Tem certeza que deseja eliminar o equipamento "${name}"?`)) {
      try {
        await removeEquipment(id);
        window.location.reload()
      } catch (err) {
        alert("Erro ao eliminar o equipamento.");
      }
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
      <div className="bg-transparent md:bg-white rounded-xl md:border border-gray-100 md:shadow-sm overflow-hidden p-0 md:p-6">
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
          <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-100 text-[10px] font-mono text-gray-400 uppercase tracking-wider">
                <th className="pb-4 font-semibold w-1/4">SISTEMA / EQUIPAMENTO</th>
                <th className="pb-4 font-semibold w-1/4">CLIENTE ASSOCIADO</th>
                <th className="pb-4 font-semibold w-1/5">TIPO / MODELO</th>
                <th className="pb-4 font-semibold w-1/5">LOCALIZAÇÃO</th>
                <th className="pb-4 font-semibold w-1/10 text-right pr-4">AÇÕES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 text-xs">
              {equipments.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-6 text-center text-gray-400 font-mono"
                  >
                    Nenhum equipamento cadastrado na base de dados.
                  </td>
                </tr>
              ) : (
                equipments.map((eq) => (
                  <tr
                    key={eq.id}
                    className="hover:bg-gray-50/50 transition"
                  >
                    {/* Nome do Equipamento/Sistema */}
                    <td className="py-4 font-bold text-slate-800">
                      {eq.name}
                      {eq.serial_number && (
                        <span className="block text-[10px] font-mono font-normal text-gray-400">
                          S/N: {eq.serial_number}
                        </span>
                      )}
                    </td>

                    {/* Cliente */}
                    <td className="py-4 text-gray-600 font-medium">
                      {eq.client_name || `Cliente ID #${eq.client}`}
                    </td>

                    {/* Tipo / Modelo */}
                    <td className="py-4 text-gray-500 font-mono text-[11px]">
                      <div>{eq.system_type}</div>
                      {eq.model && (
                        <div className="text-[10px] text-gray-400">{eq.model}</div>
                      )}
                    </td>

                    {/* Localização */}
                    <td className="py-4 text-gray-500 font-mono text-[11px]">
                      {eq.location || "Não especificada"}
                    </td>

                    {/* Ações (Editar e Apagar) */}
                    <td className="py-4 text-right pr-4 space-x-2">
                      <button
                        onClick={() => handleOpenEdit(eq)}
                        className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                        title="Editar Equipamento"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        onClick={() => handleDelete(eq.id, eq.name)}
                        className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                        title="Apagar Equipamento"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>

          {/* Cartões mobile de Equipamentos */}
          <div className="md:hidden space-y-3">
            {equipments.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-sm text-gray-400">
                Nenhum equipamento cadastrado na base de dados.
              </div>
            ) : (
              equipments.map((eq) => (
                <article key={eq.id} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-4">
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

                  <div className="grid grid-cols-2 gap-3 border-t border-gray-100 pt-3">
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

                  <div className="border-t border-gray-100 pt-3 space-y-2">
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