const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,32}$/;

export function normalizeUsername(username: string): string {
  return username.trim();
}

export function validateUsername(username: string): string | null {
  const value = normalizeUsername(username);
  if (!USERNAME_PATTERN.test(value)) {
    return 'Username must be 3–32 characters and use letters, numbers, dots, underscores, or hyphens.';
  }
  return null;
}

export function validateSecretPhrase(phrase: string): string | null {
  const value = phrase.trim();
  if (value.length < 8) {
    return 'Secret phrase must be at least 8 characters.';
  }
  if (value.length > 128) {
    return 'Secret phrase is too long.';
  }
  return null;
}

export function validateMasterPassword(password: string): string | null {
  if (password.length < 8) {
    return 'Master password must be at least 8 characters.';
  }
  if (password.length > 128) {
    return 'Master password is too long.';
  }
  return null;
}
