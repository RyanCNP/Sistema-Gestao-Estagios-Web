export function requireText(value, fieldName, options = {}) {
  const text = String(value ?? "").trim();
  if (!text) throw new Error(`${fieldName} é obrigatório.`);
  if (options.minLength && text.length < options.minLength) {
    throw new Error(`${fieldName} deve ter ao menos ${options.minLength} caracteres.`);
  }
  if (options.maxLength && text.length > options.maxLength) {
    throw new Error(`${fieldName} excede o limite de ${options.maxLength} caracteres.`);
  }
  return text;
}

export function requireInteger(value, fieldName, options = {}) {
  const number = Number(value);
  if (!Number.isInteger(number)) throw new Error(`${fieldName} deve ser um número inteiro.`);
  if (options.positive && number <= 0) throw new Error(`${fieldName} deve ser maior que zero.`);
  return number;
}

export function requireNullableInteger(value, fieldName) {
  if (value === null || value === undefined || value === "") return null;
  return requireInteger(value, fieldName);
}

export function requireBoolean(value, fieldName) {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${fieldName} deve ser booleano.`);
}

export function requireEnum(value, allowedValues, fieldName) {
  if (!allowedValues.includes(value)) {
    throw new Error(`${fieldName} possui um valor inválido.`);
  }
  return value;
}
