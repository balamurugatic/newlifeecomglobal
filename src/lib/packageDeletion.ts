import { supabase } from "@/integrations/supabase/client";

export type PackageDeletionPreview = {
  id: string;
  name: string;
  pv: number;
  linked_epins: number;
  items: number;
  replacement_packages: number;
};

export function packageConfirmationMatches(entered: string, name: string): boolean {
  return name.length > 0 && entered === name;
}

export async function previewPackageDeletion(id: string): Promise<PackageDeletionPreview> {
  const { data, error } = await supabase.rpc("admin_delete_package", { p_package_id: id });
  if (error) throw new Error(error.message);
  if (!data || typeof data !== "object" || !("id" in data) || !("name" in data)) throw new Error("Could not check package");
  return data as unknown as PackageDeletionPreview;
}

export async function permanentlyDeletePackage(id: string, entered: string, name: string) {
  if (!packageConfirmationMatches(entered, name)) throw new Error("Type the exact package name to confirm deletion");
  const { data, error } = await supabase.rpc("admin_delete_package", { p_package_id: id, p_confirm_name: entered });
  if (error) throw new Error(error.message);
  if (!data || typeof data !== "object" || !("ok" in data) || data.ok !== true) throw new Error("Package deletion was not confirmed");
  return data;
}