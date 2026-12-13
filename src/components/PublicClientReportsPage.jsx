import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  ArrowLeft, CalendarDays, CheckCircle2, ClipboardList,
  Download, FileText, MapPin, Search, ShieldCheck, X
} from "lucide-react";
import { buildServiceOrderReportHtml } from "../utils/serviceOrderReportHtml";
import { downloadPublicPortalWord } from "../utils/publicPortalWord";

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("pt-PT");
};

export default function PublicClientReportsPage({ token }) {
  const [portal, setPortal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedReport, setSelectedReport] = useState(null);
  const [search, setSearch] = useState("");
  const [wordLoading, setWordLoading] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadPortal() {
      setLoading(true);
      setError("");

      try {
        const response = await axios.get(
          `${API_BASE}/api/public/portal-relatorios/${token}/`
        );
        if (active) setPortal(response.data);
      } catch (err) {
        if (active) {
          setError(
            err.response?.status === 404
              ? "Este link não é válido ou já não está disponível."
              : "Não foi possível carregar os relatórios. Verifique a ligação e tente novamente."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    if (token) loadPortal();
    return () => { active = false; };
  }, [token]);

  const reports = useMemo(() => {
    const list = Array.isArray(portal?.reports) ? portal.reports : [];
    const term = search.trim().toLowerCase();

    if (!term) return list;

    return list.filter((report) =>
      [
        report.os_number,
        report.execution_address,
        report.scope,
        report.conclusions
      ].filter(Boolean).some((value) =>
        String(value).toLowerCase().includes(term)
      )
    );
  }, [portal, search]);

  const handlePDF = (report) => {
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      window.alert("Permita janelas pop-up para gerar o PDF.");
      return;
    }

    const html = buildServiceOrderReportHtml(
      report,
      [],
      { autoPrint: true }
    );

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleWord = async (report) => {
    if (wordLoading) return;

    setWordLoading(true);

    try {
      await downloadPublicPortalWord(report);
    } catch (err) {
      console.error("Erro ao gerar Word:", err);
      window.alert("Não foi possível gerar o documento Word.");
    } finally {
      setWordLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="text-center">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-blue-200 border-t-blue-700" />
          <p className="text-sm text-slate-600">A carregar relatórios...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-100 p-6">
        <section className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <ShieldCheck className="mx-auto mb-4 text-slate-400" size={38} />
          <h1 className="text-lg font-bold">Portal de Relatórios</h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
        </section>
      </main>
    );
  }

  const client = portal?.client || {};

  return (
    <main className="min-h-screen bg-slate-100 text-slate-800">
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-5 sm:px-6">
          {client.logo ? (
            <img
              src={client.logo}
              alt={`Logótipo ${client.name || "cliente"}`}
              className="h-14 w-14 rounded-xl border border-slate-200 object-contain p-1"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-blue-50 text-xl font-black text-blue-700">
              {(client.name || "C").charAt(0).toUpperCase()}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-blue-700">
              Portal do Cliente
            </p>
            <h1 className="truncate text-xl font-extrabold sm:text-2xl">
              {client.name || "Relatórios de Serviço"}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Consulte e descarregue os relatórios dos serviços concluídos.
            </p>
          </div>

          <div className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 sm:flex">
            <ShieldCheck size={15} /> Consulta segura
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-bold">Relatórios de serviços</h2>
            <p className="mt-1 text-sm text-slate-500">
              {portal?.reports?.length || 0} relatório(s) disponível(is)
            </p>
          </div>

          <label className="relative block w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Pesquisar por O.S. ou serviço..."
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </label>
        </div>

        {reports.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <ClipboardList className="mx-auto mb-3 text-slate-300" size={42} />
            <h3 className="font-semibold text-slate-700">
              {portal?.reports?.length
                ? "Nenhum resultado encontrado"
                : "Ainda não existem relatórios disponíveis"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {portal?.reports?.length
                ? "Experimente outro termo de pesquisa."
                : "Quando existirem serviços concluídos, os relatórios aparecerão aqui."}
            </p>
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {reports.map((report) => (
              <article
                key={report.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Ordem de Serviço
                    </p>
                    <h3 className="mt-1 text-xl font-extrabold">
                      N.º {report.os_number}
                    </h3>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                    <CheckCircle2 size={13} /> Concluída
                  </span>
                </div>

                <div className="mt-4 grid gap-3 text-xs text-slate-600 sm:grid-cols-2">
                  <div className="flex items-start gap-2">
                    <CalendarDays size={15} className="mt-0.5 shrink-0 text-slate-400" />
                    <span>
                      <b className="block text-[10px] uppercase text-slate-400">Início da execução</b>
                      {formatDate(report.execution_start)}
                    </span>
                  </div>

                  <div className="flex items-start gap-2">
                    <MapPin size={15} className="mt-0.5 shrink-0 text-slate-400" />
                    <span>
                      <b className="block text-[10px] uppercase text-slate-400">Local</b>
                      {report.execution_address || "Não indicado"}
                    </span>
                  </div>
                </div>

                {report.scope && (
                  <p className="mt-4 line-clamp-2 text-sm text-slate-600">
                    {report.scope}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  <button
                    onClick={() => setSelectedReport(report)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white hover:bg-slate-700"
                  >
                    <FileText size={15} /> Ver relatório
                  </button>

                  <button
                    onClick={() => handlePDF(report)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download size={15} /> PDF
                  </button>

                  <button
                    onClick={() => handleWord(report)}
                    disabled={wordLoading}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Download size={15} /> Word
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <p className="mt-8 text-center text-[11px] text-slate-400">
          Portal de consulta de relatórios · {client.name || "Cliente"}
        </p>
      </div>

      {selectedReport && (
        <div className="fixed inset-0 z-[150] flex flex-col bg-slate-100">
          <div className="flex min-h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-6">
            <button
              onClick={() => setSelectedReport(null)}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <ArrowLeft size={16} /> Voltar
            </button>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">
                Relatório da O.S. n.º {selectedReport.os_number}
              </p>
              <p className="text-[10px] text-slate-500">{client.name}</p>
            </div>

            <button
              onClick={() => handlePDF(selectedReport)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Download size={15} />
              <span className="hidden sm:inline">Exportar PDF</span>
            </button>

            <button
              onClick={() => handleWord(selectedReport)}
              disabled={wordLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download size={15} />
              <span className="hidden sm:inline">Word</span>
            </button>

            <button
              onClick={() => setSelectedReport(null)}
              aria-label="Fechar relatório"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            >
              <X size={18} />
            </button>
          </div>

          <iframe
            title={`Relatório da O.S. ${selectedReport.os_number}`}
            className="min-h-0 w-full flex-1 bg-white"
            srcDoc={buildServiceOrderReportHtml(selectedReport, [], { autoPrint: false })}
          />
        </div>
      )}
    </main>
  );
}
