import React, { useState } from "react";
import { Plus, Edit2, Trash2, FileText } from "lucide-react";
import { useClients } from "../hooks/useClients";
import NewClientModal from "../components/NewClientModal";

export default function ClientesView({ setCurrentTab }) {
  const { clients, loading, error, addClient, editClient, removeClient } = useClients();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [clientToEdit, setClientToEdit] = useState(null);

  const handleOpenCreate = () => {
    setClientToEdit(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (client) => {
    setClientToEdit(client);
    setIsModalOpen(true);
  };

  const handleDelete = async (id, name) => {
    if (window.confirm(`Tem certeza que deseja eliminar o cliente "${name}"?`)) {
      try {
        await removeClient(id);
        window.location.reload();
      } catch (err) {
        alert("Erro ao eliminar o cliente.");
      }
    }
  };

  const handleFormSubmit = async (formData) => {
    if (clientToEdit) {
      await editClient(clientToEdit.id, formData);
    } else {
      await addClient(formData);
    }
  };

  const handleCreateOSForClient = (clientId) => {
    sessionStorage.setItem("@vetortecnica:preselectedClientId", clientId);
    if (setCurrentTab) {
      setCurrentTab("os");
    }
  };

  return (
    <div className="mt-6">
      {/* Subtítulo e Cabeçalho da Seção */}
      <div className="flex justify-between items-end mb-6">
        <div>
          <p className="text-[10px] font-mono text-gray-400 uppercase tracking-wider mb-1">
            GESTÃO DE CONTAS
          </p>
          <h2 className="text-3xl font-bold text-slate-800">Clientes</h2>
        </div>
        <button
          onClick={handleOpenCreate}
          className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4 py-2.5 rounded-lg flex items-center gap-1.5 transition"
        >
          <Plus size={14} /> Novo cliente
        </button>
      </div>

      {/* Tabela de Clientes */}
      <div className="bg-transparent md:bg-white rounded-xl md:border border-gray-100 md:shadow-sm overflow-hidden p-0 md:p-6">
        {loading && (
          <p className="text-xs text-gray-500 py-4 font-mono">
            A carregar clientes da base de dados...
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
                <th className="pb-4 font-semibold w-1/3">CLIENTE</th>
                <th className="pb-4 font-semibold w-1/4">CONTRATO</th>
                <th className="pb-4 font-semibold w-1/6">ORDENS ATIVAS</th>
                <th className="pb-4 font-semibold w-1/6 text-center">STATUS</th>
                <th className="pb-4 font-semibold w-1/6 text-right pr-4">AÇÕES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 text-xs">
              {clients.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-6 text-center text-gray-400 font-mono"
                  >
                    Nenhum cliente cadastrado na base de dados.
                  </td>
                </tr>
              ) : (
                clients.map((client) => {
                  const isAtivo = (client.status || "ativo") === "ativo";

                  return (
                    <tr
                      key={client.id}
                      className="hover:bg-gray-50/50 transition"
                    >
                      {/* Nome do Cliente */}
                      <td className="py-4 font-bold text-slate-800">
                        {client.name}
                      </td>

                      {/* Código do Contrato / Data */}
                      <td className="py-4 text-gray-400 font-mono text-[11px]">
                        {client.contract_code || "—"}
                      </td>

                      {/* Ordens Ativas */}
                      <td className="py-4 text-gray-500 font-mono text-[11px] pl-4">
                        {client.active_orders_count}
                      </td>

                      {/* Status */}
                      <td className="py-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1 rounded-full justify-center ${
                            isAtivo
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-100/70 text-amber-800"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isAtivo ? "bg-emerald-500" : "bg-amber-500"
                            }`}
                          ></span>
                          {client.status}
                        </span>
                      </td>

                      {/* Ações (Criar O.S., Editar e Apagar) */}
                      <td className="py-4 text-right pr-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleCreateOSForClient(client.id)}
                            className="p-1.5 text-gray-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition"
                            title="Criar Ordem de Serviço para este Cliente"
                          >
                            <FileText size={15} />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(client)}
                            className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Editar Cliente"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => handleDelete(client.id, client.name)}
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                            title="Apagar Cliente"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          </div>

          {/* Cartões mobile de Clientes */}
          <div className="md:hidden space-y-3">
            {clients.length === 0 ? (
              <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-sm text-gray-400">
                Nenhum cliente cadastrado na base de dados.
              </div>
            ) : (
              clients.map((client) => {
                const isAtivo = (client.status || "ativo") === "ativo";

                return (
                  <article key={client.id} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                          Cliente
                        </p>
                        <h3 className="text-base font-bold text-slate-800 break-words">
                          {client.name}
                        </h3>
                      </div>

                      <span className={`shrink-0 inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                        isAtivo ? "bg-emerald-50 text-emerald-700" : "bg-amber-100/70 text-amber-800"
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${isAtivo ? "bg-emerald-500" : "bg-amber-500"}`}></span>
                        {client.status || "ativo"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 border-t border-gray-100 pt-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                          Contrato
                        </p>
                        <p className="text-xs text-gray-600 font-mono break-words">
                          {client.contract_code || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                          Ordens ativas
                        </p>
                        <p className="text-xs text-gray-600 font-mono">
                          {client.active_orders_count ?? 0}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-gray-100 pt-3 space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Ações do cliente
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => handleCreateOSForClient(client.id)}
                          className="min-h-11 px-1 py-2 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition"
                        >
                          <FileText size={16} />
                          Criar O.S.
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(client)}
                          className="min-h-11 px-1 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition"
                        >
                          <Edit2 size={16} />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(client.id, client.name)}
                          className="min-h-11 px-1 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition"
                        >
                          <Trash2 size={16} />
                          Eliminar
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
          </>
        )}
      </div>

      {/* Modal de Adição/Edição de Cliente */}
      <NewClientModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleFormSubmit}
        clientToEdit={clientToEdit}
      />
    </div>
  );
}