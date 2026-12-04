import type { Database } from "@/types/database.types";

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type UserRole = Database["public"]["Enums"]["user_role"];

export type AuthActionResult = {
  success: boolean;
  message?: string;
  redirectTo?: string;
};
