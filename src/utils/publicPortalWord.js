const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("pt-PT");
};

async function imageAsDataUrl(source) {
  if (!source) return "";
  if (source.startsWith("data:")) return source;

  try {
    const response = await fetch(source);
    if (!response.ok) return source;

    const blob = await response.blob();

    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result || source);
      reader.onerror = () => resolve(source);
      reader.readAsDataURL(blob);
    });
  } catch {
    return source;
  }
}

export async function downloadPublicPortalWord(os) {
  const companyLogo = await imageAsDataUrl(
    new URL("../assets/logo.jpg", import.meta.url).href
  );
  const clientLogo = await imageAsDataUrl(os.client_logo);
  const clientSignature = await imageAsDataUrl(
    os.signature_details?.client_signature
  );
  const technicianSignature = await imageAsDataUrl(
    os.signature_details?.technician_signature
  );

  const technicianName =
    os.signature_details?.technician_name ||
    (os.technicians_details || []).map((item) => item.name).filter(Boolean).join(", ") ||
    "Técnico Responsável";

  const equipments = await Promise.all(
    (os.order_equipments || []).map(async (equipment) => {
      const categories = (equipment.categories || []).map((category) => `
        <table>
          <tr><th colspan="3">${escapeHtml(category.title || "Checklist")}</th></tr>
          ${(category.items || []).map((item) => `
            <tr>
              <td>${escapeHtml(item.label)}</td>
              <td class="status">${escapeHtml(item.status || "—")}</td>
              <td>${escapeHtml(item.observation || item.value || "")}</td>
            </tr>
          `).join("") || '<tr><td colspan="3">Sem itens registados.</td></tr>'}
        </table>
      `).join("");

      const photos = await Promise.all(
        (equipment.photos || []).map(async (photo) => ({
          ...photo,
          wordImage: await imageAsDataUrl(photo.image)
        }))
      );

      const photoHtml = photos.length
        ? `
          <h3>Relatório fotográfico — ${escapeHtml(equipment.equipment_name || "Equipamento")}</h3>
          <table class="photos">
            <tr>
              ${photos.map((photo) => `
                <td>
                  <img src="${photo.wordImage}" />
                  <p>${escapeHtml(photo.label || "Sem descrição")}</p>
                </td>
              `).join("")}
            </tr>
          </table>
        `
        : "";

      return `
        <h2>Equipamento: ${escapeHtml(equipment.equipment_name || "Não identificado")}</h2>
        <p class="muted">
          Local: ${escapeHtml(equipment.equipment_location || "—")}
          · Modelo: ${escapeHtml(equipment.template_name || "—")}
        </p>
        ${categories}
        ${photoHtml}
      `;
    })
  );

  const technicians = (os.technicians_details || [])
    .map((item) => item.name || item.email)
    .filter(Boolean)
    .join(", ") || "Aguardando atribuição";

  const sections = [
    ["Local da Execução", os.execution_address],
    ["Escopo do Serviço", os.scope],
    ["Instruções / Observações Técnicas", os.instructions],
    ["Serviços Complementares Executados", os.complementary_services],
    ["Conclusões Técnicas / Parecer Final", os.conclusions],
  ]
    .filter(([, value]) => value)
    .map(([title, value]) => `
      <h2>${title}</h2>
      <div class="text-box">${escapeHtml(value).replace(/\n/g, "<br>")}</div>
    `)
    .join("");

  const signatureName =
    os.signature_details?.client_name || "Cliente / Responsável";

  const html = `
    <!doctype html>
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:w="urn:schemas-microsoft-com:office:word">
    <head>
      <meta charset="utf-8">
      <title>Relatório OS ${escapeHtml(os.os_number)}</title>
      <style>
        @page { size: A4; margin: 1.5cm; }
        body { font-family: Arial, sans-serif; font-size: 10pt; color: #111; }
        table { width: 100%; border-collapse: collapse; margin: 8px 0; }
        td, th { border: 1px solid #222; padding: 6px; text-align: left; }
        th { background: #e8edf3; }
        .brand td { width: 33%; text-align: center; }
        .brand img { max-width: 130px; max-height: 65px; object-fit: contain; }
        .title { font-size: 16pt; font-weight: bold; }
        .text-box { border: 1px solid #222; padding: 8px; }
        .status { text-align: center; font-weight: bold; width: 15%; }
        .photos td { text-align: center; width: 50%; }
        .photos img { max-width: 250px; max-height: 180px; object-fit: contain; }
        .muted { color: #666; font-size: 9pt; }
        .signatures td { text-align: center; height: 100px; vertical-align: bottom; }
        .signatures img { max-width: 180px; max-height: 65px; object-fit: contain; }
        .signatures p { border-top: 1px solid #222; padding-top: 5px; }
      </style>
    </head>
    <body>
      <table class="brand">
        <tr>
          <td><img src="${companyLogo}" /></td>
          <td>
            <div class="title">RELATÓRIO DE EXECUÇÃO DE SERVIÇO</div>
            <b>ORDEM DE SERVIÇO Nº ${escapeHtml(os.os_number)}</b>
          </td>
          <td>
            ${clientLogo
              ? `<img src="${clientLogo}" />`
              : escapeHtml(os.client_name || "Cliente")}
          </td>
        </tr>
      </table>

      <table>
        <tr>
          <th>CLIENTE</th><td>${escapeHtml(os.client_name || "—")}</td>
          <th>OS Nº</th><td>${escapeHtml(os.os_number)}</td>
        </tr>
        <tr>
          <th>INÍCIO</th><td>${formatDate(os.execution_start)}</td>
          <th>FIM</th><td>${formatDate(os.execution_end)}</td>
        </tr>
        <tr>
          <th>CHECK-IN</th><td>${formatDate(os.check_in)}</td>
          <th>CHECK-OUT</th><td>${formatDate(os.check_out)}</td>
        </tr>
        <tr>
          <th>TÉCNICOS</th><td colspan="3">${escapeHtml(technicians)}</td>
        </tr>
      </table>

      ${sections}
      ${equipments.join("")}

      <h2>Assinaturas e Validação</h2>
      <table class="signatures">
        <tr>
          <td>
            ${technicianSignature
              ? `<img src="${technicianSignature}" /><p>${escapeHtml(technicianName)}<br>Técnico Responsável</p>`
              : `<p>${escapeHtml(technicianName)}<br>Técnico Responsável<br>Sem assinatura registada</p>`}
          </td>
          <td>
            ${clientSignature
              ? `<img src="${clientSignature}" /><p>${escapeHtml(signatureName)}<br>Representante do Cliente</p>`
              : `<p>${escapeHtml(signatureName)}<br>Representante do Cliente<br>Sem assinatura registada</p>`}
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  const blob = new Blob(["\ufeff", html], {
    type: "application/msword"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `Relatorio_OS_${String(os.os_number || "servico").replace(/[^a-zA-Z0-9_-]/g, "_")}.doc`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
