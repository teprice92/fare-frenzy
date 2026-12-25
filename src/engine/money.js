// Integer cents to text.
export const cash = (cents) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Short form for signs and class prices. */
export const dollars = (cents) => `$${Math.round(cents / 100).toLocaleString('en-US')}`;
