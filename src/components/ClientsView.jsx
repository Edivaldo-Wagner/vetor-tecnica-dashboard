import React, { useState } from "react";
import { createClientReportsPortal } from "../services/api";
import { useNotifications } from "../contexts/NotificationContext";
import { Plus, Edit2, Trash2, FileText, FilePlus2, Pencil, Link2 } from "lucide-react";
import { useClients } from "../hooks/useClients";
import NewClientModal from "../components/NewClientModal";

export default function ClientesView({ setCurrentTab }) {
  const { clients, loading, error, addClient, editClient, removeClient } = useClients();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [clientToEdit, setClientToEdit] = useState(null);
  const { showSuccess, showError, showConfirm } = useNotifications();
  const [portalLoading, setPortalLoading] = useState(null);

  const handleOpenCreate = () => {
    setClientToEdit(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (client) => {
    setClientToEdit(client);
    setIsModalOpen(true);
  };

  const handleDelete = async (id, name) => {
    const confirmed = await showConfirm(
      "Eliminar cliente?",
      `Tem certeza que deseja eliminar o cliente "${name}"?`,
      "Eliminar cliente"
    );
    if (!confirmed) return;

    try {
      await removeClient(id);
      window.location.reload();
    } catch (err) {
      showError("Erro ao eliminar o cliente.");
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

  const handleClientPortal = async (client) => {
    if (portalLoading) return;

    setPortalLoading(client.id);

    try {
      const response = await createClientReportsPortal(client.id);

      const portalUrl = `${window.location.origin}/portal-relatorios/${response.data.token}`;

      try {
        await navigator.clipboard.writeText(portalUrl);
        showSuccess(
          `Link do portal de ${client.name} copiado para a área de transferência.`
        );
      } catch {
        window.prompt(
          "Copie o link do portal de relatórios:",
          portalUrl
        );
      }
    } catch (err) {
      const message =
        err.response?.data?.detail ||
        "Não foi possível gerar o portal de relatórios deste cliente.";

      showError(message);
    } finally {
      setPortalLoading(null);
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
      <div className="bg-transparent md:bg-[#DCE5EF] rounded-xl md:border border-[#D8E1EB] md:shadow-sm overflow-hidden p-0 md:p-6">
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
          <div className="hidden md:block rounded-2xl bg-[#E8EEF5] p-4">
            {clients.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-8 py-12 text-center">
                <p className="text-sm font-semibold text-slate-600">
                  Nenhum cliente cadastrado na base de dados.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
                {clients.map((client) => {
                  const isAtivo = (client.status || "ativo") === "ativo";

                  return (
                    <article
                      key={client.id}
                      className="group rounded-2xl border border-slate-200 bg-[#DCE5EF] p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-[52px] w-[52px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#C8D4E1] bg-white p-1.5 shadow-sm">
                            {client.logo ? (
                              <img
                                src={client.logo.startsWith("http")
                                  ? client.logo
                                  : `${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}${client.logo.startsWith("/") ? "" : "/"}${client.logo}`}
                                alt={`Logótipo de ${client.name}`}
                                className="h-full w-full object-contain"
                                loading="lazy"
                              />
                            ) : (
                              <span className="text-base font-extrabold text-blue-700">
                                {(client.name || "C").charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-bold text-slate-800">
                              {client.name}
                            </h3>
                            <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                              Cliente
                            </p>
                          </div>
                        </div>

                        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          isAtivo
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${
                            isAtivo ? "bg-emerald-500" : "bg-amber-500"
                          }`} />
                          {client.status || "ativo"}
                        </span>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-[#E8EEF5] p-3">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                            Contrato
                          </p>
                          <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                            {client.contract_code || "—"}
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#E8EEF5] p-3">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                            Ordens ativas
                          </p>
                          <p className="mt-1 text-lg font-extrabold leading-none text-slate-800">
                            {client.active_orders_count ?? 0}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#D8E1EB] pt-4">
                        <span className="text-[10px] font-medium text-slate-400">
                          Gestão do cliente
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            onClick={() => handleClientPortal(client)}
                            disabled={portalLoading === client.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-[11px] font-semibold text-violet-700 transition hover:bg-violet-100 disabled:opacity-50"
                            title="Gerar ou copiar o portal de relatórios do cliente"
                          >
                            <Link2 size={14} />
                            <span>{portalLoading === client.id ? "Aguarde..." : "Portal"}</span>
                          </button>
                          <button
                            onClick={() => handleCreateOSForClient(client.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
                            title="Criar Ordem de Serviço para este Cliente"
                          >
                            <FilePlus2 size={14} /><span>Criar OS</span>
                          </button>
                          <button
                            onClick={() => handleOpenEdit(client)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-100"
                            title="Editar Cliente"
                          >
                            <Pencil size={14} /><span>Editar</span>
                          </button>
                          <button
                            onClick={() => handleDelete(client.id, client.name)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100"
                            title="Apagar Cliente"
                          >
                            <Trash2 size={14} /><span>Excluir</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

      {/* Cartões mobile de Clientes */}
          <div className="md:hidden space-y-3">
            {clients.length === 0 ? (
              <div className="bg-[#DCE5EF] rounded-xl border border-[#D8E1EB] p-8 text-center text-sm text-gray-400">
                Nenhum cliente cadastrado na base de dados.
              </div>
            ) : (
              clients.map((client) => {
                const isAtivo = (client.status || "ativo") === "ativo";

                return (
                  <article key={client.id} className="bg-[#DCE5EF] rounded-xl border border-[#D8E1EB] shadow-sm p-4 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#C8D4E1] bg-white p-1.5 shadow-sm">
                          {client.logo ? (
                            <img
                              src={client.logo.startsWith("http")
                                ? client.logo
                                : `${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}${client.logo.startsWith("/") ? "" : "/"}${client.logo}`}
                              alt={`Logótipo de ${client.name}`}
                              className="h-full w-full object-contain"
                              loading="lazy"
                            />
                          ) : (
                            <span className="text-base font-extrabold text-blue-700">
                              {(client.name || "C").charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                            Cliente
                          </p>
                          <h3 className="text-base font-bold text-slate-800 break-words">
                            {client.name}
                          </h3>
                        </div>
                      </div>

                      <span className={`shrink-0 inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                        isAtivo ? "bg-emerald-50 text-emerald-700" : "bg-amber-100/70 text-amber-800"
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${isAtivo ? "bg-emerald-500" : "bg-amber-500"}`}></span>
                        {client.status || "ativo"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 border-t border-[#D8E1EB] pt-3">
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

                    <div className="border-t border-[#D8E1EB] pt-3 space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Ações do cliente
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <button
                          type="button"
                          onClick={() => handleClientPortal(client)}
                          disabled={portalLoading === client.id}
                          className="min-h-11 px-1 py-2 bg-violet-50 text-violet-700 hover:bg-violet-100 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition disabled:opacity-50"
                        >
                          <Link2 size={16} />
                          {portalLoading === client.id ? "Aguarde..." : "Portal"}
                        </button>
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