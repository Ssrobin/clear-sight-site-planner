export function whatsappOrderLink(phone: string, order: number, code: string, total: number, method: string) {
  let number = phone.replace(/\D/g, "");
  if (number.startsWith("0")) number = "92" + number.slice(1);
  if (!/^\d{10,15}$/.test(number)) return null;
  const text = `Optoline order #${order}\nTracking ID: ${code}\nTotal: Rs ${total}\nPayment: ${method}\nPlease confirm my order.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}