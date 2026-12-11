// Test-only module hooks: replace 'stripe' and 'nodemailer' with local fakes.
const FAKES = {
  stripe: new URL('./stripe.mjs', import.meta.url).href,
  nodemailer: new URL('./nodemailer.mjs', import.meta.url).href,
};
export async function resolve(specifier, context, next) {
  if (FAKES[specifier]) return { url: FAKES[specifier], shortCircuit: true };
  return next(specifier, context);
}
