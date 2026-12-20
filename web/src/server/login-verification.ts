const MAX_CONCURRENT_PASSWORD_CHECKS = 8;
let activePasswordChecks = 0;
const activeAccounts = new Set<string>();

export const runPasswordCheck = async (email: string, check: () => Promise<boolean>) => {
  if (activeAccounts.has(email) || activePasswordChecks >= MAX_CONCURRENT_PASSWORD_CHECKS) return null;
  activePasswordChecks++;
  activeAccounts.add(email);
  try {
    return await check();
  } finally {
    activePasswordChecks--;
    activeAccounts.delete(email);
  }
};
