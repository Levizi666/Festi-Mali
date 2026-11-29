import {
  CRENEAU_SHORT_LABELS,
  MODE_PAIEMENT_LABELS,
  PAIEMENT_TYPE_LABELS,
  type Espace,
  type Paiement,
  type Reservation,
} from '../types/app';
import { formatISOToFR } from './format';

function formatAmountPDF(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
}

export async function downloadReceiptPDF(params: {
  espace: Espace;
  reservation: Reservation | undefined;
  paiement: Paiement;
  totalPayeLocation: number;
  resteAPayer: number;
}) {
  const { espace, reservation, paiement, totalPayeLocation, resteAPayer } = params;
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const margin = 18;
  const pageWidth = 210;
  const rightX = pageWidth - margin;

  // Bandeau supérieur sobre
  doc.setFillColor(122, 28, 51);
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('RECU DE PAIEMENT', margin, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`N° ${paiement.numeroRecu}`, margin, 21);
  doc.text(`Date : ${formatISOToFR(paiement.datePaiementISO)}`, rightX, 21, {
    align: 'right',
  });

  // Établissement
  let y = 40;
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(espace.nom, margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(75, 85, 99);
  y += 6;
  doc.text(`Adresse : ${espace.quartier}`, margin, y);
  y += 5;
  doc.text(`Telephone : ${espace.telephone}`, margin, y);

  // Ligne séparatrice
  y += 8;
  doc.setDrawColor(229, 231, 235);
  doc.line(margin, y, rightX, y);

  // Bloc Client & Événement
  y += 10;
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Informations client et reservation', margin, y);

  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Client : ${paiement.clientNom}`, margin, y);
  y += 6;
  doc.text(`Telephone : ${paiement.clientTelephone}`, margin, y);
  y += 6;
  doc.text(`Date de l'evenement : ${formatISOToFR(paiement.dateEvenementISO)}`, margin, y);

  if (reservation) {
    y += 6;
    doc.text(
      `Prestation : ${reservation.typeEvenement} (${CRENEAU_SHORT_LABELS[reservation.creneau]})`,
      margin,
      y
    );
  }

  // Encadré paiement
  y += 12;
  doc.setFillColor(249, 250, 251);
  doc.setDrawColor(209, 213, 219);
  doc.roundedRect(margin, y, rightX - margin, 42, 2, 2, 'FD');

  let boxY = y + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text(`Type de versement : ${PAIEMENT_TYPE_LABELS[paiement.type]}`, margin + 6, boxY);

  boxY += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Mode de paiement : ${MODE_PAIEMENT_LABELS[paiement.modePaiement]}`, margin + 6, boxY);

  if (paiement.reference) {
    boxY += 7;
    doc.text(`Reference transaction : ${paiement.reference}`, margin + 6, boxY);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(122, 28, 51);
  doc.text(formatAmountPDF(paiement.montant), rightX - 6, y + 18, { align: 'right' });

  // Récapitulatif solde si réservation disponible
  y += 54;
  if (reservation && (paiement.type === 'acompte' || paiement.type === 'solde')) {
    doc.setTextColor(17, 24, 39);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Situation financiere de la reservation', margin, y);

    y += 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Prix convenu :', margin, y);
    doc.text(formatAmountPDF(reservation.prixConvenu), rightX, y, { align: 'right' });

    y += 6;
    doc.text('Total verse a ce jour :', margin, y);
    doc.text(formatAmountPDF(totalPayeLocation), rightX, y, { align: 'right' });

    y += 7;
    doc.setFont('helvetica', 'bold');
    doc.text('Reste a payer :', margin, y);
    doc.text(formatAmountPDF(resteAPayer), rightX, y, { align: 'right' });
    y += 10;
  }

  // Pied de page + signature
  y = Math.max(y + 15, 220);
  doc.setDrawColor(229, 231, 235);
  doc.line(margin, y, rightX, y);
  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(107, 114, 128);
  doc.text('Signature / Cachet de la direction :', margin, y);
  doc.text('Recu genere via Festi Mali', rightX, y, { align: 'right' });

  doc.save(`Recu-${paiement.numeroRecu}.pdf`);
}
