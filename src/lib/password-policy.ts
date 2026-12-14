/**
 * Palabras base débiles: si la contraseña (ignorando mayúsculas, dígitos y
 * símbolos que la "adornen") coincide con alguna, se rechaza. Cubre el patrón
 * `Password1`, `Admin123`, `Qwerty2024`, etc.
 */
const WEAK_BASE_WORDS = new Set([
  'password', 'passw0rd', 'pa55word', 'pass', 'admin', 'administrator', 'root',
  'letmein', 'welcome', 'qwerty', 'asdf', 'zxcv', 'abc', 'monkey', 'dragon',
  'master', 'iloveyou', 'sunshine', 'princess', 'football', 'baseball', 'soccer',
  'superman', 'batman', 'login', 'secret', 'changeme', 'test', 'guest', 'user',
  'default', 'god', 'love', 'sex', 'money', 'freedom', 'whatever', 'computer',
  'starwars', 'pokemon', 'hello', 'shadow', 'hunter', 'jordan', 'michael',
  'jennifer', 'michelle', 'andrew', 'daniel', 'charlie', 'thomas', 'robert',
  'harley', 'jessica', 'amanda', 'ashley', 'nicole', 'chelsea', 'melissa',
  'samantha', 'victoria', 'jasmine', 'winter', 'summer', 'spring', 'autumn',
  'flower', 'pepper', 'ginger', 'cookie', 'peanut', 'butter', 'cheese', 'banana',
  'apple', 'orange', 'purple', 'silver', 'golden', 'diamond', 'rocket', 'tiger',
  'liverpool', 'arsenal', 'yankees', 'cowboys', 'steelers', 'packers', 'raiders',
  'lakers', 'eagles', 'mustang', 'ferrari', 'porsche', 'corvette', 'camaro',
  'yamaha', 'toyota', 'samsung', 'iphone', 'android', 'google', 'facebook',
  'instagram', 'twitter', 'linkedin', 'youtube', 'netflix', 'amazon',
  'microsoft', 'windows', 'linux', 'ubuntu', 'internet', 'matrix', 'merlin',
  'wizard', 'knight', 'ninja', 'samurai', 'warrior', 'ranger', 'falcon', 'phoenix',
  'dragon1', 'monkey1', 'master1', 'shadow1', 'sunshine1', 'princess1',
  'soccer1', 'baseball1', 'football1', 'batman1', 'superman1', 'spiderman',
  'harrypotter', 'starwars1', 'pokemon1', 'welcome1', 'letmein1', 'whatever1',
  'freedom1', 'secret1', 'changeme1', 'test1', 'guest1', 'user1', 'login1',
])

const COMMON_PASSWORDS = new Set([
  '123456', '12345678', '123456789', '1234567890', '1234567', '12345', '1234',
  '123123', '123321', '123654', '123123123', '112233', '111111', '11111111',
  '1111', '000000', '00000000', '0000', '121212', '131313', '222222', '333333',
  '444444', '555555', '55555', '666666', '696969', '777777', '7777777', '888888',
  '88888888', '999999', '101010', '159753', '159357', '789456', '987654',
  '987654321', '9876543210', '654321', '6543210', '87654321', 'qwerty',
  'qwertyuiop', 'qwertyui', 'qwerty123', 'qwerty1234', 'qwerty1', 'qwe123',
  '1qaz2wsx', '1q2w3e4r', '1q2w3e4r5t', '1q2w3e4r5t6y', 'q1w2e3r4', 'q1w2e3',
  'qazwsx', 'qazwsxedc', 'qazxsw', 'qaz123', 'qwaszx', 'qweasdzxc', '1qazxsw2',
  '12qwaszx', 'zaq12wsx', 'zxcvbn', 'zxcvbnm', 'zxcvbnm1', 'asdfgh', 'asdfghjkl',
  'asdfghjkl1', 'asdfasdf', 'abc123', 'abc12345', 'abc123456', 'abcd1234',
  '123abc', '123abc123', 'a123456', 'aaaaaa', 'aaaa1111', '111111a', 'gfhjkm',
  'ghbdtn', 'ncc1701', 'thx1138', '8675309', '2000', '1990', '1991', '1992',
  'princess123', 'dragon123', 'monkey123', 'baseball123', 'football123',
  'superman123', 'batman123', 'harrypotter1', 'iloveyou1', 'iloveyou2',
  'iloveyou123', 'letmein123', 'letmein1234', 'password1', 'password2',
  'password123', 'password!', 'passw0rd1', 'p@ssw0rd', 'p@ssword', 'password1234',
  'admin123', 'admin1234', 'administrator1', 'root123', 'rootroot', 'test123',
  'test1234', 'hello123', 'hello1234', 'charlie1', 'charlie123', 'samsung1',
  'iphone1', 'google1', 'facebook1', 'instagram1', 'twitter1', 'linkedin1',
  'youtube1', 'netflix1', 'amazon1', 'microsoft1', 'windows1', 'linux1',
  'ubuntu1', 'welcome123', 'welcome1', 'secret123', 'changeme123', 'guest123',
  'user123', 'login123', '123456a', '123456a1', '12345a', '123456789a',
  'qwerty12345', '1qaz2wsx3edc', 'qazwsx123', 'wsx123', 'edc123', 'rfv123',
  'tgb123', 'yhn123', 'ujm123', 'babygirl', 'honey', 'angel', 'angel1',
  'diamond1', 'monkey1234', 'dragon1234', 'baseball1', 'football1', 'soccer1',
])

/** Caracteres débiles usados en secuencias (filas de teclado / alfabeto / números). */
const KEYBOARD_SEQUENCES = [
  'qwertyuiop', 'qwerty', 'asdfghjkl', 'asdf', 'zxcvbnm', 'zxcv', '1qaz',
  'abcdefghijklmnopqrstuvwxyz', '0123456789', '9876543210', '1234567890',
]

function normalizeForComparison(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

/**
 * Determina si una contraseña es demasiado común o está en listas de
 * contraseñas filtradas. Es un chequeo local (sin red) como primera línea;
 * para máxima cobertura se puede complementar con HIBP k-anonymity.
 */
export function isPasswordBreached(password: string): boolean {
  const normalized = normalizeForComparison(password)

  if (!normalized) return false
  if (COMMON_PASSWORDS.has(normalized)) return true

  // Quitar dígitos y símbolos para detectar `Password1`, `1Password`, `Admin2024`.
  const base = normalized.replace(/[0-9]+/g, '')
  if (base && WEAK_BASE_WORDS.has(base)) return true

  // Rechaza secuencias repetidas o puramente secuenciales.
  for (const seq of KEYBOARD_SEQUENCES) {
    if (normalized === seq) return true
    if (normalized.length >= 6 && seq.includes(normalized)) return true
  }

  // Todos los caracteres iguales (`aaaaaaa`, `11111111`).
  if (normalized.length >= 6 && new Set(normalized).size === 1) return true

  return false
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres'
  if (!/[A-Z]/.test(password)) return 'La contraseña debe incluir al menos 1 mayúscula'
  if (!/[a-z]/.test(password)) return 'La contraseña debe incluir al menos 1 minúscula'
  if (!/[0-9]/.test(password)) return 'La contraseña debe incluir al menos 1 número'
  // Caracteres permitidos: ASCII visibles sin espacios ("!" a "~")
  if (!/^[\x21-\x7E]+$/.test(password)) {
    return 'La contraseña solo puede contener caracteres visibles sin espacios'
  }
  if (isPasswordBreached(password)) {
    return 'Esta contraseña es demasiado común o aparece en filtraciones. Elige una diferente.'
  }
  return null
}
