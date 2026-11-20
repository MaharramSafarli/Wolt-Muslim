/** 2540 -> "25,40 ₼" */
export const formatAzn = (q: number) => `${(q / 100).toFixed(2).replace('.', ',')} ₼`;

export const formatTime = (d: Date) =>
  new Intl.DateTimeFormat('az-AZ', { timeZone: 'Asia/Baku', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
