const bytes = (v: string) => new TextEncoder().encode(v);
export async function signPayment(fields: Record<string, string>, key: string) {
  const message = Object.keys(fields)
    .filter((k) => k.startsWith("vads_"))
    .sort()
    .map((k) => fields[k])
    .concat(key)
    .join("+");
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    bytes(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return btoa(
    String.fromCharCode(
      ...new Uint8Array(
        await crypto.subtle.sign("HMAC", cryptoKey, bytes(message)),
      ),
    ),
  );
}
export async function verifyPayment(
  fields: Record<string, string>,
  key: string,
) {
  if (!key || !fields.signature) return false;
  const signature = await signPayment(fields, key);
  if (signature.length !== fields.signature.length) return false;
  let result = 0;
  for (let i = 0; i < signature.length; i++)
    result |= signature.charCodeAt(i) ^ fields.signature.charCodeAt(i);
  return result === 0;
}
