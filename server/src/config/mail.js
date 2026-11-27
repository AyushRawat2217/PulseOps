import nodemailer from 'nodemailer'

export function createMailer(config) {
  const { host, port, user, password } = config.smtp
  return nodemailer.createTransport({
    disableFileAccess: true, disableUrlAccess: true,
    host, port, secure: port === 465, requireTLS: config.production && port !== 465,
    auth: user ? { user, pass: password } : undefined,
    connectionTimeout: 6000, greetingTimeout: 6000, socketTimeout: 8000,
  })
}
