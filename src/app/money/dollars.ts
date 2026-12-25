const exact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const short = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact" });

export const dollars = (amount: number) => exact.format(amount).replace("-", "−");
export const wholeDollars = (amount: number) => whole.format(amount).replace("-", "−");
export const shortDollars = (amount: number) => short.format(amount).replace("-", "−");
