export interface PasswordChecks {
  hasMinLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
}

export interface PasswordStrengthConfig {
  level: 'none' | 'weak' | 'medium' | 'strong';
  label: string;
  textColor: string;
  bars: [string, string, string];
  checks: PasswordChecks;
}

export function evaluatePassword(password: string): PasswordStrengthConfig {
  const checks: PasswordChecks = {
    hasMinLength: password.length >= 6,
    hasUppercase: /[A-Z]/.test(password),
    hasLowercase: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasSpecial: /[!@#$%^&*(),.?":{}|<>_\-+=~`[\]\\/]/.test(password),
  };

  let metCount = 0;
  if (checks.hasMinLength) metCount++;
  if (checks.hasUppercase) metCount++;
  if (checks.hasLowercase) metCount++;
  if (checks.hasNumber) metCount++;
  if (checks.hasSpecial) metCount++;

  if (!password) {
    return {
      level: 'none',
      label: 'Required',
      textColor: 'text-black/60',
      bars: ['bg-slate-200', 'bg-slate-200', 'bg-slate-200'],
      checks,
    };
  }

  if (metCount === 5) {
    return {
      level: 'strong',
      label: 'Strong',
      textColor: 'text-green-600',
      bars: ['bg-green-600', 'bg-green-600', 'bg-green-600'],
      checks,
    };
  }

  if (metCount >= 3) {
    return {
      level: 'medium',
      label: 'Medium',
      textColor: 'text-orange-500',
      bars: ['bg-orange-500', 'bg-orange-500', 'bg-slate-200'],
      checks,
    };
  }

  return {
    level: 'weak',
    label: 'Weak',
    textColor: 'text-red-600',
    bars: ['bg-red-500', 'bg-slate-200', 'bg-slate-200'],
    checks,
  };
}

export function getPasswordValidationError(password: string, confirmPassword: string): string | null {
  const { checks } = evaluatePassword(password);

  if (!checks.hasMinLength) {
    return 'Password must be at least 6 characters long.';
  }
  if (!checks.hasUppercase) {
    return 'Password must contain at least one uppercase letter (A-Z).';
  }
  if (!checks.hasLowercase) {
    return 'Password must contain at least one lowercase letter (a-z).';
  }
  if (!checks.hasNumber) {
    return 'Password must contain at least one number (0-9).';
  }
  if (!checks.hasSpecial) {
    return 'Password must contain at least one special character (e.g. @, #, $, !).';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match. Please re-check.';
  }

  return null;
}
