import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import SignatureCanvas from "react-signature-canvas";
import { buildServiceOrderReportHtml } from "../utils/serviceOrderReportHtml";
import { RotateCcw, Upload, CheckCircle2, FileText, Download, X } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL;

export default function PublicSignOrderPage({ token }) {
  const [osInfo, setOsInfo] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [clientName, setClientName] = useState("");
  const [signUrl, setSignUrl] = useState(null);
  const [hasSignatureModified, setHasSignatureModified] = useState(false);
  const [loadingOs, setLoadingOs] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  const clientSigRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function fetchPublicOs() {
      setLoadingOs(true);
      setErrorMsg("");
      setHasSignatureModified(false);
      try {
        const res = await axios.get(`${API_BASE}/api/public/os/${token}/`);
        if (!active) return;

        const existingSig =
          res.data.signature?.client_signature ||
          res.data.signature_details?.client_signature ||
          null;
        const existingName =
          res.data.signature?.client_name ||
          res.data.signature_details?.client_name ||
          res.data.client_name ||
          "";

        setOsInfo(res.data);
        setClientName(existingName);
        setSignUrl(existingSig);

        // Tenta buscar templates caso o endpoint esteja acessível sem autenticação
        try {
          const resTemplates = await axios.get(`${API_BASE}/api/inspection-templates/`);
          if (active && Array.isArray(resTemplates.data)) {
            setTemplates(resTemplates.data);
          }
        } catch {
          // Ignora se exigir autenticação; eqItem.photos no serializer resolve na rota pública
        }
      } catch (err) {
        if (!active) return;
        setErrorMsg("Link de assinatura inválido ou Ordem de Serviço não encontrada.");
      } finally {
        if (active) setLoadingOs(false);
      }
    }
    if (token) fetchPublicOs();
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (loadingOs || !osInfo || !clientSigRef.current) return;

    const timer = setTimeout(() => {
      const sigPad = clientSigRef.current;
      if (!sigPad) return;

      const canvas = sigPad.getCanvas();
      const ctx = canvas.getContext("2d");
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        canvas.width = rect.width;
        canvas.height = rect.height;
      }

      if (!signUrl) {
        sigPad.clear();
        return;
      }

      const img = new Image();
      if (!signUrl.startsWith("data:")) {
        img.crossOrigin = "anonymous";
      }
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.onerror = () => {
        const fallbackImg = new Image();
        fallbackImg.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(fallbackImg, 0, 0, canvas.width, canvas.height);
        };
        fallbackImg.src = signUrl;
      };
      img.src = signUrl;
    }, 120);

    return () => clearTimeout(timer);
  }, [loadingOs, osInfo, signUrl]);

  const handleDownloadReport = async () => {
    if (!token && !osInfo) return;

    let latestOs = osInfo;
    try {
      if (token) {
        const res = await axios.get(`${API_BASE}/api/public/os/${token}/`);
        if (res?.data) {
          latestOs = res.data;
          setOsInfo(res.data);
        }
      }
    } catch (err) {
      console.error("Erro ao atualizar dados da O.S. para o relatório:", err);
    }

    if (!latestOs) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const htmlContent = buildServiceOrderReportHtml(latestOs, templates, { autoPrint: true });
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !clientSigRef.current) return;

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const base64Image = uploadEvent.target.result;
      setSignUrl(base64Image);
      setHasSignatureModified(true);
      setErrorMsg("");

      const canvas = clientSigRef.current.getCanvas();
      const ctx = canvas.getContext("2d");
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (file.type === "image/jpeg" || file.type === "image/jpg") {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = base64Image;
    };
    reader.readAsDataURL(file);
  };

  const handleClearSignature = () => {
    if (clientSigRef.current) {
      clientSigRef.current.clear();
    }
    setSignUrl(null);
    setHasSignatureModified(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!hasSignatureModified) {
      setErrorMsg("Adicione ou modifique a assinatura antes de confirmar.");
      return;
    }

    const signaturePad = clientSigRef.current;
    const isCanvasEmpty = signaturePad ? signaturePad.isEmpty() : true;

    let clientSignatureData = null;
    if (!isCanvasEmpty && signaturePad) {
      clientSignatureData = signaturePad.toDataURL("image/png");
    } else if (signUrl) {
      clientSignatureData = signUrl;
    }

    if (!clientSignatureData) {
      setErrorMsg("Desenhe a assinatura no quadro ou carregue uma imagem antes de confirmar.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await axios.post(`${API_BASE}/api/public/os/${token}/sign/`, {
        client_name: clientName.trim(),
        client_signature: clientSignatureData,
      });
      const updatedSigUrl = res.data.client_signature || clientSignatureData;
      setSignUrl(updatedSigUrl);
      setHasSignatureModified(false);
      setOsInfo((prev) =>
        prev
          ? {
              ...prev,
              signature: {
                ...prev.signature,
                client_name: clientName.trim(),
                client_signature: updatedSigUrl,
                signed_at: res.data.signed_at,
              },
              signature_details: {
                ...(prev.signature_details || {}),
                client_name: clientName.trim(),
                client_signature: updatedSigUrl,
              },
            }
          : prev
      );
      setSuccessMsg(res.data.message || "Assinatura registada com sucesso!");
      setShowSuccessModal(true);
    } catch (err) {
      setErrorMsg(
        err.response?.data?.error || "Não foi possível enviar a assinatura. Tente novamente."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingOs) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-600 text-sm">
        A carregar Ordem de Serviço...
      </div>
    );
  }

  if (errorMsg && !osInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="bg-white border border-red-200 text-red-700 rounded-xl p-6 max-w-md text-center text-sm shadow-sm">
          {errorMsg}
        </div>
      </div>
    );
  }

  const reportHtml = osInfo ? buildServiceOrderReportHtml(osInfo, templates) : "";
  const hasExistingSignature = Boolean(
    osInfo?.signature?.client_signature || osInfo?.signature_details?.client_signature
  );
  const isConfirmDisabled = submitting || !hasSignatureModified;

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Cabeçalho */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-slate-800 font-bold text-lg">
              <FileText className="w-5 h-5 text-amber-500" />
              <span>Ordem de Serviço #{osInfo?.os_number}</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Cliente: <strong className="text-slate-700">{osInfo?.client_name}</strong>
              {osInfo?.execution_address ? ` · ${osInfo.execution_address}` : ""}
            </p>
          </div>
          {hasExistingSignature && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700 self-start">
              <CheckCircle2 className="w-4 h-4" /> Assinatura já registada
            </span>
          )}
        </div>

        {/* 1. Relatório Embutido na Mesma Página */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
              Pré-visualização do Relatório
            </h2>
          </div>
          <iframe
            srcDoc={reportHtml}
            title={`Relatório Ordem de Serviço #${osInfo?.os_number || ""}`}
            className="w-full h-[650px] border border-slate-300 rounded-lg bg-white"
          />
        </div>

        {/* 2. Bloco de Assinatura do Cliente Logo Abaixo */}
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
            Assinatura do Responsável / Cliente
          </h3>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-xs font-medium">
              {successMsg}
            </div>
          )}

          <div className="space-y-2 border p-4 rounded-xl bg-slate-50/50">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700">
                ASSINATURA DO RESPONSÁVEL / CLIENTE
              </label>
              <label className="cursor-pointer text-[11px] text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1 bg-blue-50 px-2.5 py-1 rounded border border-blue-200 transition">
                <Upload size={12} /> Carregar Imagem
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </label>
            </div>

            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Nome do Representante do Cliente"
              className="w-full px-3 py-2 border rounded-lg text-xs bg-white"
              required
            />

            <div
              onPointerDown={() => {
                setHasSignatureModified(true);
                setErrorMsg("");
              }}
              className="border border-slate-300 rounded-lg bg-white relative"
            >
              <SignatureCanvas
                ref={clientSigRef}
                canvasProps={{
                  className: "w-full h-36 rounded-lg cursor-crosshair",
                }}
              />
              <button
                type="button"
                onClick={handleClearSignature}
                className="absolute bottom-2 right-2 px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded text-[10px] flex items-center gap-1"
                title="Limpar assinatura"
              >
                <RotateCcw size={12} /> Limpar
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500">
              {!hasSignatureModified
                ? "Desenhe ou carregue uma assinatura para habilitar a confirmação."
                : "Assinatura pronta para confirmação."}
            </span>
            <button
              type="submit"
              disabled={isConfirmDisabled}
              className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg text-xs transition disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {submitting ? "A enviar assinatura..." : "Confirmar Assinatura"}
            </button>
          </div>
        </form>
      </div>

      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-green-50/60">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-green-100 text-green-700 flex items-center justify-center">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    Assinatura Confirmada
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Ordem de Serviço #{osInfo?.os_number}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSuccessModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <p className="text-xs text-slate-600 leading-relaxed">
                {successMsg || "A assinatura foi registada com sucesso e o relatório já está atualizado."}
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowSuccessModal(false)}
                  className="px-4 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="px-4 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition shadow-sm"
                >
                  <Download size={14} /> Baixar Relatório
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}