import { body } from 'express-validator'

const name = () => body('name').isString().withMessage('Enter your full name.').bail().trim().isLength({ min: 1, max: 100 }).withMessage('Name must contain 1 to 100 characters.')
const email = () => body('email').isString().bail().trim().isEmail().withMessage('Enter a valid email address.').bail().isLength({ max: 254 }).toLowerCase()
const password = (field = 'password', minimum = 12) => body(field)
  .isString().withMessage('Enter your password.').bail()
  .isLength({ min: minimum }).withMessage(`Password must contain at least ${minimum} character${minimum === 1 ? '' : 's'}.`).bail()
  .custom((value) => Buffer.byteLength(value) <= 72).withMessage('Password must be 72 bytes or less.')

export const registerInput = [
  name(), email(), password(),
  body('confirmPassword').custom((value, { req }) => typeof value === 'string' && value === req.body.password).withMessage('Passwords must match.'),
]
export const loginInput = [email(), password('password', 1)]
export const profileInput = [
  name().optional(), email().optional(),
  body().custom((value) => value && ('name' in value || 'email' in value)).withMessage('Provide a name or email to update.'),
]
export const passwordInput = [password('currentPassword', 1), password()]
