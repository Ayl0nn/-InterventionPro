import { PDFDocument, StandardFonts, rgb } from '../vendor/pdf-lib.mjs';

const green = rgb(.07, .35, .25);
const ink = rgb(.1, .14, .12);
const margin = 44, width = 595.28, height = 841.89;
const bodyWidth = width - 2 * margin;

export async function makeReport(row, photos, acknowledgement) {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Rapport d’intervention");
  pdf.setCreator('InterventionPro');
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page, y;
  function newPage() {
    page = pdf.addPage([width, height]);
    page.drawText('InterventionPro', { x: margin, y: height - 46, font: bold, size: 14, color: green });
    page.drawLine({ start: { x: margin, y: height - 58 }, end: { x: width-margin, y: height - 58 }, thickness: 1, color: green });
    y = height - 88;
  }
  function room(points) { if (y - points < 48) newPage(); }
  // Les polices PDF standard couvrent le français. Le navigateur dessine
  // les lignes qui contiennent d’autres alphabets avec ses polices locales.
  function browserText(line, size) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Dessin du texte impossible');
    ctx.font = size + 'px sans-serif';
    const measured = ctx.measureText(line).width;
    return { canvas, ctx, measured };
  }
  function measure(line, size) {
    try { return normal.widthOfTextAtSize(line, size); }
    catch { return browserText(line, size).measured; }
  }
  async function line(text) {
    const size = 11;
    room(16);
    if (text) {
      try { normal.encodeText(text); page.drawText(text, { x: margin, y, size, font: normal, color: ink }); }
      catch {
        const { canvas, ctx, measured } = browserText(text, size);
        canvas.width = Math.ceil(measured * 3) + 2; canvas.height = 54;
        ctx.scale(3,3); ctx.font = size + 'px sans-serif'; ctx.fillStyle = '#19241f'; ctx.fillText(text, 0, 13);
        const bitmap = await pdf.embedPng(canvas.toDataURL('image/png'));
        page.drawImage(bitmap, { x: margin, y: y-5, width: canvas.width/3, height: 18 });
      }
    }
    y -= 16;
  }
  async function paragraph(value) {
    for (const block of value.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g,' ').replace(/[\x00-\x09\x0b-\x1f\x7f]/g,'').split('\n')) {
      let buffer = '';
      for (const word of block.split(' ')) {
        const next = buffer ? buffer + ' ' + word : word;
        if (measure(next,11) <= bodyWidth) { buffer = next; continue; }
        if (buffer) await line(buffer);
        buffer = '';
        for (const char of word) {
          if (buffer && measure(buffer + char,11) > bodyWidth) { await line(buffer); buffer = ''; }
          buffer += char;
        }
      }
      await line(buffer);
    }
  }
  function heading(title, contentHeight = 18) {
    room(34 + contentHeight); y -= 10;
    page.drawText(title, { x: margin, y, font: bold, size: 13, color: green }); y -= 21;
  }
  newPage();
  page.drawText('Rapport d’intervention', { x: margin, y, font: bold, size: 24, color: ink }); y -= 27;
  await line('Référence : ' + row.id);
  await line('Intervention du ' + row.intervention_date.split('-').reverse().join('/'));
  if (row.business_name) {
    heading('Entreprise intervenante');
    await paragraph(row.business_name);
    await paragraph(row.business_contact);
  }
  heading('Client et lieu d’intervention');
  await paragraph(row.client_name); await paragraph(row.address);
  heading('Travail réalisé'); await paragraph(row.description);
  for (const [i, photo] of photos.entries()) {
    const image = await pdf.embedJpg(await photo.blob.arrayBuffer());
    const scale = Math.min(bodyWidth / image.width, 290 / image.height);
    const h = image.height * scale;
    heading('Photo ' + (i + 1) + ' sur ' + photos.length, h + 8);
    page.drawImage(image, { x: margin, y: y-h, width: image.width * scale, height: h });
    y -= h + 8;
  }
  heading('Décision du client', row.client_decision === 'signed' ? 170 : 40);
  const decisions = { signed: 'Signé par le client', declined: 'Le client préfère ne pas signer', absent: 'Client absent' };
  await line(decisions[row.client_decision] ?? 'Aucune décision enregistrée');
  if (row.client_decided_at) await line('Date : ' + new Date(row.client_decided_at).toLocaleString('fr-FR', { timeZone:'Europe/Paris' }) + ' (heure de Paris)');
  if (row.client_decision === 'signed') {
    if (!row.client_strokes) throw new Error('Signature manquante');
    await paragraph(acknowledgement);
    page.drawSvgPath(row.client_strokes, { x: margin, y, scale:.44, borderWidth:2.5, borderColor:ink });
    y -= 82;
  }
  const pages = pdf.getPages();
  pages.forEach((p,i) => p.drawText('Page ' + (i+1) + ' / ' + pages.length, { x: margin, y: 27, size:9, font:normal, color:green }));
  return pdf.save();
}
