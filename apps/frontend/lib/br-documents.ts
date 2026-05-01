/**
 * CPF/CNPJ — validação com dígitos verificadores (alinhado ao backend `br_documents.py`).
 */

function cpfChecksum(d10: string, weights: number[]): number {
  let total = 0
  for (let i = 0; i < weights.length; i++) {
    total += parseInt(d10[i]!, 10) * weights[i]!
  }
  const r = total % 11
  return r < 2 ? 0 : 11 - r
}

export function isValidCpf(d: string): boolean {
  if (d.length !== 11) return false
  if (d === d[0]!.repeat(11)) return false
  const w1 = [10, 9, 8, 7, 6, 5, 4, 3, 2]
  const w2 = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]
  if (cpfChecksum(d.slice(0, 9), w1) !== parseInt(d[9]!, 10)) return false
  return cpfChecksum(d.slice(0, 10), w2) === parseInt(d[10]!, 10)
}

function cnpjChecksum(digits: string, length: number): number {
  const weights = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const sub = digits.slice(0, length)
  const offset = 13 - length
  const w = weights.slice(offset)
  let total = 0
  for (let i = 0; i < sub.length; i++) {
    total += parseInt(sub[i]!, 10) * w[i]!
  }
  const r = total % 11
  return r < 2 ? 0 : 11 - r
}

export function isValidCnpj(d: string): boolean {
  if (d.length !== 14) return false
  if (new Set(d).size === 1) return false
  if (cnpjChecksum(d, 12) !== parseInt(d[12]!, 10)) return false
  return cnpjChecksum(d, 13) === parseInt(d[13]!, 10)
}

/** Após remover máscara: 11 ou 14 dígitos e checksum válido. */
export function isValidCpfOrCnpjDigits(digits: string): boolean {
  if (digits.length === 11) return isValidCpf(digits)
  if (digits.length === 14) return isValidCnpj(digits)
  return false
}
