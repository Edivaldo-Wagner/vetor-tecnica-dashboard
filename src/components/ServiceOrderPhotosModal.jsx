import React, { useEffect, useState } from "react";
import { Camera, Upload, Trash2, X, Loader2, Image, CheckCircle2 } from "lucide-react";
import api from "../services/api";
import { useNotifications } from "../contexts/NotificationContext";

export default function ServiceOrderPhotosModal({
  isOpen,
  onClose,
  serviceOrder,
  onUpdated
}) {
  const { showSuccess, showError, showConfirm } = useNotifications();

  const [photos, setPhotos] = useState([]);
  const [deletedIds, setDeletedIds] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPhotos(
        (serviceOrder?.photos || []).map((photo) => ({
          ...photo,
          isNew: false,
          originalLabel: photo.label || ""
        }))
      );
      setDeletedIds([]);
    }
  }, [isOpen, serviceOrder?.id]);

  if (!isOpen) return null;

  const handleClose = () => {
    photos.filter((photo) => photo.isNew).forEach((photo) => {
      URL.revokeObjectURL(photo.preview);
    });
    setPhotos([]);
    setDeletedIds([]);
    onClose();
  };

  const handleUpload = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";

    if (!files.length) return;

    const newPhotos = files.map((file) => ({
      id: `new-${Date.now()}-${Math.random()}`,
      file,
      preview: URL.createObjectURL(file),
      label: "",
      isNew: true
    }));

    setPhotos((current) => [...current, ...newPhotos]);
  };

  const handleRemove = async (photo) => {
    const confirmed = await showConfirm(
      "Remover fotografia",
      "Esta fotografia será removida quando clicar em Concluir. Deseja continuar?",
      "Remover"
    );

    if (!confirmed) return;

    if (photo.isNew) {
      URL.revokeObjectURL(photo.preview);
    } else {
      setDeletedIds((current) => [...current, photo.id]);
    }

    setPhotos((current) => current.filter((item) => item.id !== photo.id));
  };

  const handleConclude = async () => {
    if (!serviceOrder?.id || saving) return;

    setSaving(true);

    try {
      // 1. Enviar fotografias novas.
      for (const photo of photos.filter((item) => item.isNew)) {
        const formData = new FormData();
        formData.append("service_order", serviceOrder.id);
        formData.append("label", photo.label || "");
        formData.append("image", photo.file);

        const response = await api.post("inspection-photos/", formData, {
          headers: { "Content-Type": "multipart/form-data" }
        });

        URL.revokeObjectURL(photo.preview);

        setPhotos((current) =>
          current.map((item) =>
            item.id === photo.id
              ? { ...response.data, isNew: false, originalLabel: response.data.label || "" }
              : item
          )
        );
      }

      // 2. Guardar legendas alteradas.
      const existingPhotos = photos.filter(
        (photo) => !photo.isNew && !deletedIds.includes(photo.id)
      );

      for (const photo of existingPhotos) {
        const label = photo.label || "";

        if (label !== (photo.originalLabel || "")) {
          await api.patch(`inspection-photos/${photo.id}/`, { label });

          setPhotos((current) =>
            current.map((item) =>
              item.id === photo.id
                ? { ...item, originalLabel: label }
                : item
            )
          );
        }
      }

      // 3. Eliminar fotografias seleccionadas.
      for (const photoId of deletedIds) {
        await api.delete(`inspection-photos/${photoId}/`);
      }

      // 4. Actualizar a O.S. com os dados definitivos.
      const response = await api.get(`service-orders/${serviceOrder.id}/`);
      onUpdated?.(response.data);

      showSuccess("As fotografias e legendas foram guardadas com sucesso.");
      handleClose();
    } catch (error) {
      console.error("Erro ao concluir gestão de fotografias:", error);
      showError(
        error.response?.data?.detail ||
        "Não foi possível concluir todas as alterações. Verifique a ligação e tente novamente."
      );
    } finally {
      setSaving(false);
    }
  };

  const visiblePhotos = photos;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#C8D4E1] bg-[#DCE5EF] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#C8D4E1] bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <Camera size={21} className="text-cyan-300" />
            <div>
              <h2 className="text-base font-bold">Fotografias da Ordem de Serviço</h2>
              <p className="text-xs text-slate-300">
                O.S. {serviceOrder?.os_number || ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-700 hover:text-white disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#AABACC] bg-[#E8EEF5] px-5 py-8 text-center transition hover:border-cyan-500 hover:bg-white">
            <Upload className="mb-2 text-cyan-700" size={28} />
            <span className="text-sm font-bold text-slate-700">
              Seleccionar fotografias
            </span>
            <span className="mt-1 text-xs text-slate-500">
              Pode seleccionar várias imagens. Serão enviadas ao clicar em Concluir.
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={saving}
              onChange={handleUpload}
              className="hidden"
            />
          </label>

          {visiblePhotos.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <Image size={36} className="mx-auto mb-2 opacity-50" />
              <p className="text-sm">Esta Ordem de Serviço ainda não tem fotografias.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visiblePhotos.map((photo, index) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-[#C8D4E1] bg-[#E8EEF5] shadow-sm"
                >
                  <div className="flex h-48 items-center justify-center bg-slate-200">
                    <img
                      src={photo.isNew ? photo.preview : photo.image}
                      alt={`Fotografia ${index + 1}`}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <div className="space-y-2 p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                        Fotografia {index + 1}
                      </p>
                      {photo.isNew && (
                        <span className="rounded-full bg-cyan-100 px-2 py-1 text-[9px] font-bold text-cyan-800">
                          NOVA
                        </span>
                      )}
                    </div>

                    <input
                      type="text"
                      maxLength={100}
                      value={photo.label || ""}
                      placeholder="Descrição / legenda"
                      disabled={saving}
                      onChange={(event) => {
                        const value = event.target.value;
                        setPhotos((current) =>
                          current.map((item) =>
                            item.id === photo.id
                              ? { ...item, label: value }
                              : item
                          )
                        );
                      }}
                      className="w-full rounded-lg border border-[#C8D4E1] bg-white px-3 py-2 text-xs text-slate-700 outline-none focus:border-cyan-500 disabled:opacity-60"
                    />

                    <button
                      type="button"
                      onClick={() => handleRemove(photo)}
                      disabled={saving}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      <Trash2 size={14} />
                      Remover fotografia
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-[#C8D4E1] bg-[#E8EEF5] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs font-semibold text-slate-600">
            Total: {photos.length} fotografia(s)
            {deletedIds.length > 0 && (
              <span className="ml-2 text-rose-700">
                ({deletedIds.length} para remover)
              </span>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={saving}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleConclude}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-cyan-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  A guardar...
                </>
              ) : (
                <>
                  <CheckCircle2 size={15} />
                  Concluir
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
