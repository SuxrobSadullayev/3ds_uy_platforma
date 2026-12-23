import type uz from '../uz/auth'

const messages: typeof uz = {
  loginTitle: 'Вход в систему',
  loginSubtitle: 'Введите данные, чтобы войти в кабинет',
  registerTitle: 'Регистрация',
  registerSubtitle: 'Создайте аккаунт за пару минут',
  totpTitle: 'Двухэтапная проверка',
  totpSubtitle: 'Введите 6-значный код из приложения-аутентификатора',
  totpCode: 'Код подтверждения',
  email: 'Email',
  phone: 'Телефон',
  password: 'Пароль',
  passwordHint: 'Не менее 10 символов, буквы и цифры',
  fullName: 'Имя и фамилия',
  role: 'Я регистрируюсь как',
  orgHint: 'Кабинет организации активируется после проверки администратором',
  organizationName: 'Название организации',
  organizationTin: 'ИНН',
  referralCode: 'Код приглашения (необязательно)',
  acceptTermsSuffix: '— ознакомлен(а) и согласен(на)',
  loginSubmit: 'Войти',
  registerSubmit: 'Зарегистрироваться',
  noAccount: 'Нет аккаунта?',
  haveAccount: 'Уже есть аккаунт?',
}

export default messages
