export const SIGN_UP_CLOSED_CODE = 'SIGN_UP_CLOSED'
export const SIGN_UP_CLOSED_MESSAGE =
  'O cadastro não está aberto. Só e-mails autorizados podem criar uma conta.'

const MESSAGES: Record<string, string> = {
  [SIGN_UP_CLOSED_CODE]: SIGN_UP_CLOSED_MESSAGE,
  INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
  INVALID_EMAIL: 'Informe um e-mail válido.',
  PASSWORD_TOO_SHORT: 'A senha precisa ter pelo menos 8 caracteres.',
  PASSWORD_TOO_LONG: 'A senha é longa demais.',
  USER_ALREADY_EXISTS: 'Já existe uma conta com esse e-mail. Tente entrar.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Já existe uma conta com esse e-mail. Tente entrar.',
}

// Error messages shown on the sign-in screen, in Portuguese, chosen by error code.
export function authErrorMessage(error: { code?: string; status?: number }): string {
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code]
  if (error.status === 429) return 'Muitas tentativas. Espere um pouco e tente de novo.'
  return 'Não foi possível continuar. Tente de novo.'
}
