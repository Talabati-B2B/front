// رقم الهوية الفلسطينية: 9 أرقام آخرها رقم تحقق. نفس خوارزمية السيرفر
// (App\Rules\PalestinianIdNumber): تُضرب الأرقام بالتناوب في 1 ثم 2، وإن
// تجاوز الناتج 9 تُجمع خانتاه، ويجب أن يقبل المجموع القسمة على 10.
export function isValidPalestinianId(value) {
  const digits = String(value ?? "").replace(/[\s-]/g, "");

  if (!/^\d{9}$/.test(digits)) return false;

  const sum = [...digits].reduce((total, digit, index) => {
    const product = Number(digit) * (index % 2 === 0 ? 1 : 2);
    return total + (product > 9 ? product - 9 : product);
  }, 0);

  return sum % 10 === 0;
}
