// A deleted person who is on past bills stays as an anonymous placeholder, so balances still add up.
export const DELETED_DOMAIN = "@deleted.invalid";
export const isDeleted = (email: string) => email.endsWith(DELETED_DOMAIN);
