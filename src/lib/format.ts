export function formatDateSafe(val: any): string {
  if (!val) return 'Recent';
  try {
    const timeMs = val?.seconds ? val.seconds * 1000 : (typeof val === 'string' ? new Date(val).getTime() : Number(val));
    if (isNaN(timeMs)) return 'Recent';
    const d = new Date(timeMs);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return 'Recent';
  }
}
