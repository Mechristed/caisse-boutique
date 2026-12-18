export function formaterFCFA(montant: number, devise = 'FCFA'): string {
  const arrondi = Math.round(montant);
  const abs = Math.abs(arrondi).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const signe = arrondi < 0 ? '-' : '';
  return `${signe}${abs} ${devise}`;
}

export function formaterDateHeure(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formaterDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function libelleModePaiement(mode: 'especes' | 'mobile_money'): string {
  return mode === 'mobile_money' ? 'Mobile Money' : 'Espèces';
}
