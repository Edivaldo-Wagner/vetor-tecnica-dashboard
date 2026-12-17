import assignMain from "../assets/assign-main.png";
import markWater from "../assets/water-mark.png";
import companyLogo from "../assets/logo.jpg";

export function buildServiceOrderReportHtml(os, templates = [], { autoPrint = false } = {}) {
  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleString("pt-PT");
  };

  const techNames =
    os.technicians_details && os.technicians_details.length > 0
      ? os.technicians_details.map((t) => t.name || t.email).join(", ")
      : Array.isArray(os.technicians) && os.technicians.length > 0
      ? os.technicians.join(", ")
      : "Aguardando atribuição";

  const renderEquipmentsHtml = () => {
    if (!os.order_equipments || os.order_equipments.length === 0) {
      return `
        <div style="text-align: center; padding: 15px; font-style: italic; color: #666; border: 1.5px dashed #000; margin-bottom: 10px;">
          Nenhum checklist/equipamento associado a esta Ordem de Serviço.
        </div>
      `;
    }

    return os.order_equipments
      .map((eqItem) => {
        const categories = eqItem.categories || [];
        const matchedTemplate = templates.find(
          (t) => t.id === eqItem.template || t.name === eqItem.template_name
        );
        const photos =
          eqItem.photos ||
          (matchedTemplate && matchedTemplate.photos) ||
          (eqItem.template && eqItem.template.photos) ||
          [];

        if (categories.length === 0 && photos.length === 0) {
          return `
            <div class="section-title">Equipamento: ${eqItem.equipment_name || eqItem.equipment}</div>
            <div style="text-align: center; padding: 10px; font-style: italic; color: #666; border: 1px solid #000; margin-bottom: 8px;">
              Template de checklist não vinculado ou sem categorias.
            </div>
          `;
        }

        const categoriesHtml = categories
          .map((cat) => {
            const items = cat.items || [];
            const itemsHtml =
              items.length > 0
                ? items
                    .map(
                      (item) => `
                <tr>
                  <td class="col-label">${item.label}</td>
                  <td class="col-status">${item.status || "SIM"}</td>
                  <td class="col-obs">${item.observation || item.value || ""}</td>
                </tr>
              `
                    )
                    .join("")
                : `
                <tr>
                  <td colspan="3" style="text-align: center; font-style: italic; color: #666;">Nenhum item nesta categoria.</td>
                </tr>
              `;

            return `
            <table class="checklist-table">
              <thead>
                <tr class="cat-header">
                  <th colspan="3" style="text-align: left;">${cat.title}</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
              </tbody>
            </table>
          `;
          })
          .join("");

        const photosHtml =
          photos.length > 0
            ? `
          <div class="photo-section-title">Relatório Fotográfico - ${eqItem.equipment_name || "Equipamento"}</div>
          <table class="photo-grid">
            ${photos
              .reduce((rows, photo, index) => {
                if (index % 2 === 0) rows.push([]);
                rows[rows.length - 1].push(photo);
                return rows;
              }, [])
              .map(
                (row) => `
              <tr>
                ${row
                  .map(
                    (p) => `
                  <td class="photo-cell">
                    <div class="photo-container">
                      <img src="${p.image}" class="photo-img" alt="Foto de Inspeção" />
                    </div>
                    <div class="photo-caption">${p.label || "Sem descrição"}</div>
                  </td>
                `
                  )
                  .join("")}
                ${row.length === 1 ? '<td class="photo-cell" style="border: 1.5px solid #000;"></td>' : ""}
              </tr>
            `
              )
              .join("")}
          </table>
        `
            : "";

        return `
          <div class="section-title">Equipamento: ${eqItem.equipment_name || eqItem.equipment}</div>
          ${categoriesHtml}
          ${photosHtml}
        `;
      })
      .join("");
  };

  const clientSig = os.signature_details?.client_signature || os.signature?.client_signature || null;
  const technicianSig =
    os.signature_details?.technician_signature ||
    os.signature?.technician_signature ||
    null;

  const technicianSignerName =
    os.signature_details?.technician_name ||
    os.signature?.technician_name ||
    techNames;

  const clientSignerName =
    os.signature_details?.client_name ||
    os.signature?.client_name ||
    os.client_name ||
    "Cliente / Responsável";

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Ordem de Serviço - #${os.os_number}</title>
        <style>
          body {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 10px;
            color: #000;
            margin: 0;
            padding: 12px;
            position: relative;
            background: #fff;
          }
          .header-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 5px;
          }
          .header-table td {
            border: 1.5px solid #000;
            padding: 4px 6px;
            vertical-align: middle;
          }
          .title-box {
            font-weight: bold;
            text-transform: uppercase;
          }
          .title-main {
            font-size: 13px;
            margin-bottom: 2px;
          }
          .title-sub {
            font-size: 9px;
          }
          .logo-cell {
            width: 130px;
            text-align: center;
            padding: 2px !important;
          }
          .watermark-container {
            display: flex;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            align-items: center;
            justify-content: center;
            z-index: -1;
            pointer-events: none;
          }
          .watermark-img {
            max-width: 85%;
            max-height: 85%;
            object-fit: contain;
            opacity: 0.12;
          }
          @media print {
            body { padding: 0; min-height: 100vh; }
            .watermark-img {
              width: 210mm;
              height: 220mm;
              max-width: none;
              max-height: none;
              object-fit: fill;
              opacity: 1;
            }
            .signature-page {
              page-break-before: always;
              height: 100vh;
              display: flex;
              flex-direction: column;
              justify-content: flex-end;
              box-sizing: border-box;
              padding-bottom: 30px;
            }
          }
          .logo-img {
            max-height: 45px;
            max-width: 120px;
            object-fit: contain;
          }
          .info-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
          }
          .info-table td {
            border: 1.5px solid #000;
            padding: 4px 5px;
            font-size: 8.5px;
          }
          .bg-gray {
            background-color: #e5e5e5;
            font-weight: bold;
          }
          .checklist-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 8px;
          }
          .checklist-table td, .checklist-table th {
            border: 1.5px solid #000;
            padding: 3px 5px;
            font-size: 9px;
          }
          .cat-header {
            background-color: #e5e5e5;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 9.5px;
          }
          .col-label { width: 55%; text-align: left; }
          .col-status { width: 15%; text-align: center; font-weight: bold; }
          .col-obs { width: 30%; text-align: left; }
          .section-title {
            font-weight: bold;
            font-size: 10px;
            text-transform: uppercase;
            background-color: #e5e5e5;
            border: 1.5px solid #000;
            padding: 4px 6px;
            margin-top: 10px;
            margin-bottom: 4px;
          }
          .text-box {
            border: 1.5px solid #000;
            padding: 6px;
            font-size: 9px;
            margin-bottom: 10px;
            min-height: 25px;
          }
          .photo-section-title {
            font-size: 10.5px;
            font-weight: bold;
            text-transform: uppercase;
            background-color: #333;
            color: #fff;
            padding: 4px 6px;
            margin-top: 10px;
            margin-bottom: 4px;
            border: 1.5px solid #000;
          }
          .photo-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
            table-layout: fixed;
          }
          .photo-cell {
            width: 50%;
            border: 1.5px solid #000;
            padding: 6px;
            vertical-align: top;
            text-align: center;
          }
          .photo-container {
            width: 100%;
            max-width: 300px;
            height: 160px;
            background-color: #f9f9f9;
            border: 1px solid #ccc;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0 auto 4px;
            overflow: hidden;
          }
          .photo-img {
            display: block;
            width: 100%;
            height: 100%;
            object-fit: cover;
            object-position: center;
          }
          .photo-caption {
            font-size: 9px;
            font-weight: bold;
            color: #222;
            text-align: center;
            margin-top: 2px;
            padding: 2px 4px;
            background: #f0f0f0;
            border: 1px solid #ddd;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .signature-page {
            margin-top: 16px;
          }
          .signature-section {
            page-break-inside: avoid;
          }
          .signature-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 5px;
          }
          .signature-cell {
            width: 50%;
            border: 1.5px solid #000;
            padding: 10px;
            text-align: center;
            vertical-align: bottom;
          }
          .signature-img-box {
            height: 60px;
            display: flex;
            align-items: center;
            justify-content: center;
            margin-bottom: 5px;
          }
          .signature-img {
            max-height: 50px;
            max-width: 180px;
            object-fit: contain;
          }
          .signature-line {
            border-top: 1px solid #000;
            margin-top: 5px;
            padding-top: 4px;
            font-weight: bold;
            font-size: 9px;
          }
        </style>
      </head>
      <body>
        <div class="watermark-container">
          <img src="${markWater}" class="watermark-img" alt="Marca d'água" />
        </div>
        <table class="header-table">
          <tr>
            <td class="title-box">
              <div class="title-main">RELATÓRIO DE EXECUÇÃO DE SERVIÇO</div>
              <div class="title-sub">ORDEM DE SERVIÇO Nº ${os.os_number}</div>
            </td>
            <td class="logo-cell" style="width: 100px;">
              <div style="font-size: 7px; color: #666; margin-bottom: 2px; font-weight: bold;">EMPRESA</div>
              <img src="${companyLogo}" class="logo-img" alt="Logo Empresa" />
            </td>
            <td class="logo-cell" style="width: 100px;">
              <div style="font-size: 7px; color: #666; margin-bottom: 2px; font-weight: bold;">CLIENTE</div>
              ${
                os.client_logo
                  ? `<img src="${os.client_logo}" class="logo-img" alt="Logo Cliente" />`
                  : `<div style="font-size: 8px; font-style: italic; color: #999; height: 35px; display: flex; align-items: center; justify-content: center;">Sem logo</div>`
              }
            </td>
          </tr>
        </table>

        <table class="info-table">
          <tr>
            <td class="bg-gray" style="width: 12%;">CLIENTE</td>
            <td style="width: 53%; font-weight: bold;">${os.client_name || "—"}</td>
            <td class="bg-gray" style="width: 10%;">OS Nº</td>
            <td style="width: 25%; font-weight: bold;">#${os.os_number}</td>
          </tr>
          <tr>
            <td class="bg-gray">DATA/HORA</td>
            <td>Início: ${formatDate(os.execution_start)} - ${formatDate(os.execution_end)}</td>
            <td class="bg-gray">CHECK-IN / OUT</td>
            <td>In: ${formatDate(os.check_in)} | Out: ${formatDate(os.check_out)}</td>
          </tr>
          <tr>
            <td class="bg-gray">TÉCNICO</td>
            <td colspan="3">${techNames}</td>
          </tr>
        </table>

        ${
          os.execution_address
            ? `<div class="section-title">Local da Execução</div><div class="text-box">${os.execution_address}</div>`
            : ""
        }
        ${
          os.scope
            ? `<div class="section-title">Escopo do Serviço</div><div class="text-box">${os.scope}</div>`
            : ""
        }
        ${
          os.instructions
            ? `<div class="section-title">Instruções / Observações Técnicas</div><div class="text-box">${os.instructions}</div>`
            : ""
        }

        ${renderEquipmentsHtml()}

        ${
          os.complementary_services
            ? `<div class="section-title">Serviços Complementares Executados</div><div class="text-box">${os.complementary_services}</div>`
            : ""
        }
        ${
          os.conclusions
            ? `<div class="section-title">Conclusões Técnicas / Parecer Final</div><div class="text-box">${os.conclusions}</div>`
            : ""
        }

        <div class="signature-page">
          <div class="signature-section">
            <div class="section-title">Assinaturas e Validação</div>
            <table class="signature-table">
              <tr>
                <td class="signature-cell">
                  <div class="signature-img-box">
                    ${
                      `<img src="${technicianSig || assignMain}" class="signature-img" alt="Assinatura Técnico" />`
                    }
                  </div>
                  <div class="signature-line">
                    ${technicianSignerName}<br/>
                    <span style="font-weight: normal; font-size: 8px;">Técnico Responsável</span>
                  </div>
                </td>
                <td class="signature-cell">
                  <div class="signature-img-box">
                    ${
                      clientSig
                        ? `<img src="${clientSig}" class="signature-img" alt="Assinatura Cliente" />`
                        : `<div style="display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; background-color: #fef2f2; color: #dc2626; border: 1px solid #fecaca; border-radius: 9999px; font-size: 10px; font-weight: 600;"><span>Ainda não assinado pelo cliente</span></div>`
                    }
                  </div>
                  <div class="signature-line">
                    ${clientSignerName}<br/>
                    <span style="font-weight: normal; font-size: 8px;">Representante do Cliente</span>
                  </div>
                </td>
              </tr>
            </table>
          </div>
        </div>

        ${
          autoPrint
            ? `<script>window.onload = function() { window.print(); };</script>`
            : ""
        }
      </body>
    </html>
  `;
}