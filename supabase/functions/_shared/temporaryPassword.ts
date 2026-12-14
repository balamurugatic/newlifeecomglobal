import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

type Supa = ReturnType<typeof createClient>;

export function generateTemporaryPassword(): string {
  const upper = "ABCDEFGHJKMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const pick = (characters: string, count: number) =>
    Array.from(
      { length: count },
      () => characters[crypto.getRandomValues(new Uint32Array(1))[0] % characters.length],
    ).join("");
  return `${pick(upper, 2)}${pick(lower, 3)}${pick(digits, 4)}!`;
}

/** Set a one-time password without storing it anywhere outside Supabase Auth. */
export async function setTemporaryPassword(
  admin: Supa,
  userId: string,
  password = generateTemporaryPassword(),
): Promise<string> {
  const { data: target, error: readError } = await admin.auth.admin.getUserById(userId);
  if (readError || !target.user) throw new Error(readError?.message || "User not found");

  const { error } = await admin.auth.admin.updateUserById(userId, {
    password,
    app_metadata: {
      ...(target.user.app_metadata || {}),
      must_change_password: true,
    },
  });
  if (error) throw new Error(error.message);
  return password;
}
